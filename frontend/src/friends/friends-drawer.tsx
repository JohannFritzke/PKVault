import { useDebouncedValue } from '@mantine/hooks';
import { useQueryClient } from '@tanstack/react-query';
import { MoreHorizontalIcon, Trash2Icon } from 'lucide-react';
import React from 'react';
import { getFriendsSearchQueryKey, getFriendsStatusQueryKey, useFriendsAccept, useFriendsRemove, useFriendsRequest, useFriendsSearch } from '../data/sdk/friends/friends.gen';
import { FriendPresence, FriendRelation, FriendsError, type FriendActionResultDTO, type FriendsStatusDTO } from '../data/sdk/model';
import { getTradeStatusQueryKey } from '../data/sdk/trade/trade.gen';
import { useTranslate } from '../translate/i18n';
import { UIActionIcon } from '../ui/form/button/ui-action-icon';
import { UIButton } from '../ui/form/button/ui-button';
import { UIFriendRow, UIFriendsDrawer } from '../ui/friends/ui-friends-drawer';
import classes from '../ui/friends/ui-friends-drawer.module.css';
import { useControls } from '../ui/interaction/controls/use-controls';
import { getBackControl } from '../ui/interaction/focus-controls/common-controls/back-controls';
import { PopoverWithControls } from '../ui/interaction/focus-controls/components/popover/popover-with-controls';
import { FocusScope } from '../ui/interaction/focus/scope/focus-scope';
import { useFocusScopeContext } from '../ui/interaction/focus/scope/use-focus-scope-context';
import { formatAgo } from './format-ago';

/** Gamepad / keyboard: the drawer is its own focus scope, "back" closes it. */
const FriendsDrawerScope: React.FC<{ onBack: () => void; children: React.ReactNode }> = ({ onBack, children }) => {
    const { t } = useTranslate();
    const order = useFocusScopeContext().parentsIds.length;

    const { controlProps } = useControls('friends-drawer', true, order + 1, [
        getBackControl({ label: t('action.back'), action: onBack }),
    ], { enabled: true });

    return <FocusScope id='friends-drawer' focusOnMount>
        <div {...controlProps('back')} style={{ height: '100%' }}>
            {children}
        </div>
    </FocusScope>;
};

export const FriendsDrawer: React.FC<{ opened: boolean; onClose: () => void; status?: FriendsStatusDTO }> = ({ opened, onClose, status }) => {
    const { t, i18n } = useTranslate();
    const queryClient = useQueryClient();

    const [ adding, setAdding ] = React.useState(false);
    const [ search, setSearch ] = React.useState('');
    const [ debouncedSearch ] = useDebouncedValue(search.trim(), 300);
    const [ menuFor, setMenuFor ] = React.useState<string>();
    const [ confirmFor, setConfirmFor ] = React.useState<string>();
    const [ actionError, setActionError ] = React.useState<string>();

    const searchQuery = useFriendsSearch({ query: debouncedSearch }, {
        query: { enabled: opened && adding && debouncedSearch.length > 0 },
    });

    const requestMutation = useFriendsRequest();
    const acceptMutation = useFriendsAccept();
    const removeMutation = useFriendsRemove();

    const close = () => {
        setMenuFor(undefined);
        setConfirmFor(undefined);
        setActionError(undefined);
        onClose();
    };

    const run = async (action: () => Promise<{ data: FriendActionResultDTO }>) => {
        setActionError(undefined);
        const { data } = await action();
        if (!data.success)
            setActionError(data.errorDetail ?? t('friends.error'));
        await Promise.all([
            queryClient.invalidateQueries({ queryKey: getFriendsStatusQueryKey() }),
            queryClient.invalidateQueries({ queryKey: getFriendsSearchQueryKey() }),
            // trade recipients are the friends
            queryClient.invalidateQueries({ queryKey: getTradeStatusQueryKey() }),
        ]);
    };

    const request = (userId: string) => run(() => requestMutation.mutateAsync({ userId }));
    const accept = (userId: string) => run(() => acceptMutation.mutateAsync({ userId }));
    const remove = (userId: string) => run(() => removeMutation.mutateAsync({ userId }));

    const notice = !status
        ? undefined
        : status.error === FriendsError.NOT_LOGGED_IN || !status.loggedIn
            ? t('friends.notice.login')
            : status.error === FriendsError.NOT_APPROVED
                ? t('friends.notice.pending')
                : status.error === FriendsError.SERVER
                    ? t('friends.notice.server')
                    : undefined;

    const searchUsers = searchQuery.data?.data.users ?? [];

    return <UIFriendsDrawer
        opened={opened}
        onClose={close}
        wrapContent={content => <FriendsDrawerScope onBack={close}>{content}</FriendsDrawerScope>}
        friendsCount={status?.friends.length ?? 0}
        adding={adding}
        onToggleAdding={() => setAdding(value => !value)}
        search={search}
        onSearchChange={setSearch}
        notice={notice && <div className={classes.notice}>{notice}</div>}
        error={actionError}
        results={<>
            {debouncedSearch && searchQuery.isSuccess && searchUsers.length === 0 && <span className={classes.hint}>{t('friends.search.none')}</span>}
            {searchUsers.map(user => <UIFriendRow
                key={user.userId}
                name={user.name}
                actions={user.relation === FriendRelation.NONE
                    ? <UIButton
                        name={`friends-search-${user.userId}-add`}
                        controlLabel={t('friends.search.add')}
                        variant='filled'
                        color='primary'
                        size='compact-sm'
                        onClick={() => request(user.userId)}
                    >
                        {t('friends.search.add')}
                    </UIButton>
                    : user.relation === FriendRelation.RECEIVED
                        ? <UIButton
                            name={`friends-search-${user.userId}-accept`}
                            controlLabel={t('friends.accept')}
                            variant='filled'
                            color='primary'
                            size='compact-sm'
                            onClick={() => accept(user.userId)}
                        >
                            {t('friends.accept')}
                        </UIButton>
                        : <span className={classes.description}>
                            {user.relation === FriendRelation.SENT ? t('friends.search.sent') : t('friends.search.friend')}
                        </span>}
            />)}
        </>}
        receivedCount={status?.received.length ?? 0}
        received={status?.received.map(request => <UIFriendRow
            key={request.userId}
            name={request.name}
            description={t('friends.received.description')}
            actions={<>
                <UIButton
                    name={`friends-received-${request.userId}-decline`}
                    controlLabel={t('friends.decline')}
                    size='compact-sm'
                    onClick={() => remove(request.userId)}
                >
                    {t('friends.decline')}
                </UIButton>
                <UIButton
                    name={`friends-received-${request.userId}-accept`}
                    controlLabel={t('friends.accept')}
                    variant='filled'
                    color='primary'
                    size='compact-sm'
                    onClick={() => accept(request.userId)}
                >
                    {t('friends.accept')}
                </UIButton>
            </>}
        />)}
        friends={status?.friends.map(friend => {
            const presence = friend.status === FriendPresence.ONLINE ? 'online' : friend.status === FriendPresence.AWAY ? 'away' : 'offline';

            return <UIFriendRow
                key={friend.userId}
                name={friend.name}
                presence={presence}
                descriptionTone={presence === 'offline' ? undefined : presence}
                description={presence === 'online'
                    ? t('friends.presence.online')
                    : presence === 'away'
                        ? t('friends.presence.away', { since: friend.awaySince ? formatAgo(friend.awaySince, i18n.language) : '' })
                        : friend.lastSeen
                            ? t('friends.presence.offline-seen', { since: formatAgo(friend.lastSeen, i18n.language) })
                            : t('friends.presence.offline')}
                actions={<PopoverWithControls
                    opened={menuFor === friend.userId}
                    setOpened={value => {
                        const next = typeof value === 'function' ? value(menuFor === friend.userId) : value;
                        setMenuFor(next ? friend.userId : undefined);
                    }}
                    position='bottom-end'
                    nested
                    target={<UIActionIcon
                        name={`friends-${friend.userId}-menu`}
                        controlLabel={t('friends.more')}
                        aria-label={t('friends.more')}
                        variant='subtle'
                        color='gray'
                        onClick={() => setMenuFor(value => value === friend.userId ? undefined : friend.userId)}
                    >
                        <MoreHorizontalIcon size={16} />
                    </UIActionIcon>}
                    dropdown={<UIButton
                        name={`friends-${friend.userId}-remove`}
                        controlLabel={t('friends.remove')}
                        variant='subtle'
                        color='red'
                        c='red.6'
                        size='compact-sm'
                        leftSection={<Trash2Icon size={14} />}
                        onClick={() => {
                            setMenuFor(undefined);
                            setConfirmFor(friend.userId);
                        }}
                    >
                        {t('friends.remove')}
                    </UIButton>}
                    dropdownProps={{ p: 4 }}
                />}
                below={confirmFor === friend.userId && <div className={classes.confirm}>
                    <span>{t('friends.remove.confirm', { name: friend.name })}</span>
                    <div className={classes.confirmActions}>
                        <UIButton
                            name={`friends-${friend.userId}-remove-cancel`}
                            controlLabel={t('action.cancel')}
                            size='compact-sm'
                            onClick={() => setConfirmFor(undefined)}
                        >
                            {t('action.cancel')}
                        </UIButton>
                        <UIButton
                            name={`friends-${friend.userId}-remove-confirm`}
                            controlLabel={t('friends.remove.action')}
                            variant='filled'
                            color='red'
                            size='compact-sm'
                            leftSection={<Trash2Icon size={14} />}
                            onClick={async () => {
                                setConfirmFor(undefined);
                                await remove(friend.userId);
                            }}
                        >
                            {t('friends.remove.action')}
                        </UIButton>
                    </div>
                </div>}
            />;
        })}
        sentCount={status?.sent.length ?? 0}
        sent={status?.sent.map(request => <UIFriendRow
            key={request.userId}
            name={request.name}
            dimmed
            description={t('friends.sent.description')}
            actions={<UIButton
                name={`friends-sent-${request.userId}-cancel`}
                controlLabel={t('friends.sent.cancel')}
                size='compact-sm'
                onClick={() => remove(request.userId)}
            >
                {t('friends.sent.cancel')}
            </UIButton>}
        />)}
    />;
};
