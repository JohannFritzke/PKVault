import { CloseButton } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { DownloadIcon } from 'lucide-react';
import React from 'react';
import { BackendErrorsContext } from '../data/backend-errors-context';
import { getNotificationsGetAllQueryKey, useNotificationsGetAll, useNotificationsRead } from '../data/sdk/notifications/notifications.gen';
import { useSettingsGet } from '../data/sdk/settings/settings.gen';
import { useWarningsGetWarnings } from '../data/sdk/warnings/warnings.gen';
import { withErrorCatcher } from '../error/with-error-catcher';
import { setFriendsDrawerOpened } from '../friends/friends-drawer-store';
import { formatAgo } from '../friends/format-ago';
import { useTranslate } from '../translate/i18n';
import { UIButton } from '../ui/form/button/ui-button';
import { PopoverWithControls } from '../ui/interaction/focus-controls/components/popover/popover-with-controls';
import { UINotificationsButton } from '../ui/notifications/ui-notifications-button';
import { UINotificationItem, UINotificationNow, UINotificationsDropdown, UINotificationsGroup, type UINotificationIconKind } from '../ui/notifications/ui-notifications';
import { useUpdateRelease } from './hooks/use-check-update';
import { useNotificationText, type NotificationText } from './use-notification-text';
import { PkmVariantWarning } from './warnings/pkm-variant-warning';
import { SaveChangedWarning } from './warnings/save-changed-warning';

const UPDATE_READ_KEY = 'notification-update-read';

const readUpdateSeen = () => {
    try {
        return window.localStorage.getItem(UPDATE_READ_KEY);
    } catch {
        return null;
    }
};

const writeUpdateSeen = (name: string) => {
    try {
        window.localStorage.setItem(UPDATE_READ_KEY, name);
    } catch {
        // read state of the update is only a convenience
    }
};

type Row = NotificationText & {
    id: string;
    created: Date;
    read: boolean;
    action?: React.ReactNode;
};

const startOfDay = (date: Date) => new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();

/**
 * Header bell: always enabled. Opens the notifications of the server (trades, friends) and of this computer
 * (sync, backups, app update), with the warnings of this computer on top ("now").
 * A notification counts as read once it was visible in the open dropdown.
 */
export const NotificationButton: React.FC = withErrorCatcher('item', () => {
    const { t, i18n } = useTranslate();
    const navigate = useNavigate();
    const queryClient = useQueryClient();
    const getText = useNotificationText();

    const [ opened, setOpened ] = React.useState(false);
    // seen while the dropdown is open: still highlighted until it closes
    const [ seen, setSeen ] = React.useState<ReadonlySet<string>>(new Set());

    const notifications = useNotificationsGetAll({
        query: { refetchInterval: opened ? 5_000 : 15_000 },
    }).data?.data;
    const readMutation = useNotificationsRead();

    const { errors, removeIndex } = BackendErrorsContext.useValue();
    const warnings = useWarningsGetWarnings().data?.data;
    const updateUrl = useSettingsGet().data?.data.updateUrl;
    const release = useUpdateRelease();
    const [ updateSeen, setUpdateSeen ] = React.useState(readUpdateSeen);

    const rows: Row[] = [
        ...(notifications?.items ?? []).map((item): Row => ({
            ...getText(item),
            id: item.id,
            created: new Date(item.created),
            read: item.read,
        })),
        ...(release && updateUrl ? [ {
            id: `update-${release.name}`,
            icon: 'update' as UINotificationIconKind,
            title: t('notifications.update', { version: release.name }),
            text: t('notifications.update.text'),
            created: release.publishedAt ? new Date(release.publishedAt) : new Date(),
            read: updateSeen === release.name,
            action: <UIButton
                name='notification-update'
                controlLabel={t('notifications.update.action')}
                variant='filled'
                color='primary'
                size='compact-sm'
                leftSection={<DownloadIcon size={14} />}
                component='a'
                href={updateUrl}
                target='_blank'
            >
                {t('notifications.update.action')}
            </UIButton>,
        } ] : []),
    ].sort((a, b) => b.created.getTime() - a.created.getTime());

    // the badge drops what was seen; the dropdown header keeps it until it closes
    const unreadCount = rows.filter(row => !row.read && !seen.has(row.id)).length;
    const unreadInDropdown = rows.filter(row => !row.read).length;

    // --- "seen" detection: visible in the scroll area of the open dropdown
    const [ scrollEl, setScrollEl ] = React.useState<HTMLDivElement | null>(null);
    const pending = React.useRef(new Set<string>());
    const flushTimer = React.useRef<number>(undefined);
    const { mutate: markRead } = readMutation;

    const flush = React.useCallback(() => {
        const ids = [ ...pending.current ];
        pending.current.clear();
        if (release && ids.includes(`update-${release.name}`)) {
            writeUpdateSeen(release.name);
            setUpdateSeen(release.name);
        }
        const serverIds = ids.filter(id => !id.startsWith('update-'));
        if (serverIds.length > 0)
            markRead({ data: { ids: serverIds } });
    }, [ markRead, release ]);

    const unreadIds = rows.filter(row => !row.read).map(row => row.id).join('|');

    React.useEffect(() => {
        const root = scrollEl;
        if (!opened || !root || !unreadIds)
            return;

        const observer = new IntersectionObserver(entries => {
            const visible = entries
                .filter(entry => entry.isIntersecting)
                .map(entry => (entry.target as HTMLElement).dataset.notificationId)
                .filter((id): id is string => !!id);
            if (visible.length === 0)
                return;

            visible.forEach(id => pending.current.add(id));
            setSeen(current => new Set([ ...current, ...visible ]));
            window.clearTimeout(flushTimer.current);
            flushTimer.current = window.setTimeout(flush, 400);
        }, { root, threshold: 0.6 });

        const ids = new Set(unreadIds.split('|'));
        root.querySelectorAll<HTMLElement>('[data-notification-id]').forEach(element => {
            if (ids.has(element.dataset.notificationId ?? ''))
                observer.observe(element);
        });

        return () => observer.disconnect();
    }, [ opened, scrollEl, unreadIds, flush ]);

    const setOpenedAndRefresh = (value: boolean | ((current: boolean) => boolean)) => {
        const next = typeof value === 'function' ? value(opened) : value;
        if (!next && opened) {
            window.clearTimeout(flushTimer.current);
            flush();
            setSeen(new Set());
            void queryClient.invalidateQueries({ queryKey: getNotificationsGetAllQueryKey() });
        }
        setOpened(next);
    };

    const open = (row: Row) => {
        setOpenedAndRefresh(false);
        switch (row.target) {
            case 'trades':
                void navigate({ to: '/trades' });
                break;
            case 'friends':
                setFriendsDrawerOpened(true);
                break;
            case 'cloud':
                void navigate({ to: '/settings', search: { subMenu: 'cloud' } });
                break;
        }
    };

    // --- groups: today, yesterday, older
    const today = startOfDay(new Date());
    const yesterday = today - 24 * 60 * 60 * 1000;
    const when = (date: Date) => {
        const day = startOfDay(date);
        if (day >= today)
            return formatAgo(date, i18n.language);
        const time = date.toLocaleTimeString(i18n.language, { hour: '2-digit', minute: '2-digit' });
        if (day >= yesterday)
            return t('notifications.yesterday-at', { time });
        return date.toLocaleDateString(i18n.language, { day: 'numeric', month: 'short' });
    };
    const groups = [
        { label: t('notifications.group.today'), rows: rows.filter(row => startOfDay(row.created) >= today) },
        { label: t('notifications.group.yesterday'), rows: rows.filter(row => startOfDay(row.created) === yesterday) },
        { label: t('notifications.group.older'), rows: rows.filter(row => startOfDay(row.created) < yesterday) },
    ].filter(group => group.rows.length > 0);

    // --- now: warnings of this computer
    const now = [
        ...(warnings?.saveChangedWarnings ?? []).map((warn, i) => <SaveChangedWarning key={`save-${i}`} {...warn} />),
        ...(warnings?.pkmVariantWarnings ?? []).map((warn, i) => <PkmVariantWarning key={`pkm-${i}`} {...warn} />),
        ...errors.map((error, i) => <UINotificationNow
            key={`error-${i}`}
            title={error.message}
            text={<details>
                <summary style={{ cursor: 'pointer' }}>{t('notifications.error.details')}</summary>
                {error.stack}
            </details>}
            action={<CloseButton size='sm' onClick={() => removeIndex(i)} aria-label={t('action.close')} />}
        />),
    ];

    const label = t('header.notifications.controls-label');

    return <PopoverWithControls
        opened={opened}
        setOpened={setOpenedAndRefresh}
        position='bottom-end'
        target={<UINotificationsButton
            label={label}
            opened={opened}
            count={unreadCount}
            onClick={() => setOpenedAndRefresh(value => !value)}
        />}
        dropdown={<UINotificationsDropdown
            unreadCount={unreadInDropdown}
            onClose={() => setOpenedAndRefresh(false)}
            now={now}
            hasNow={now.length > 0}
            hasHistory={rows.length > 0}
            scrollRef={setScrollEl}
        >
            {groups.map(group => <UINotificationsGroup key={group.label} label={group.label}>
                {group.rows.map(row => <UINotificationItem
                    key={row.id}
                    id={row.id}
                    icon={row.icon}
                    who={row.who}
                    title={row.title}
                    text={row.text}
                    when={when(row.created)}
                    unread={!row.read}
                    action={row.action}
                    onClick={row.target ? () => open(row) : undefined}
                />)}
            </UINotificationsGroup>)}
        </UINotificationsDropdown>}
        dropdownProps={{ p: 0 }}
    />;
});
