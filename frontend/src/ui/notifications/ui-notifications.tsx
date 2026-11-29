import { CloseButton, Text } from '@mantine/core';
import { AlertTriangleIcon, ArrowLeftRightIcon, BellIcon, CloudIcon, DownloadIcon, UserPlusIcon } from 'lucide-react';
import React from 'react';
import { useTranslate } from '../../translate/i18n';
import classes from './ui-notifications.module.css';

type UINotificationsDropdownProps = {
    unreadCount: number;
    onClose: () => void;
    /** "now" section: warnings of this computer, while they exist */
    now?: React.ReactNode;
    hasNow: boolean;
    /** history groups (today, yesterday, older) */
    children?: React.ReactNode;
    hasHistory: boolean;
    /** the scroll container, root of the "seen" detection */
    scrollRef?: React.Ref<HTMLDivElement>;
};

/** Bell dropdown, like the approved prototype (board "10 · Notificações"). */
export const UINotificationsDropdown: React.FC<UINotificationsDropdownProps> = ({ unreadCount, onClose, now, hasNow, children, hasHistory, scrollRef }) => {
    const { t } = useTranslate();

    return <div className={classes.root}>
        <div className={classes.header}>
            <Text component='strong' className={classes.title}>{t('notifications.title')}</Text>
            {unreadCount > 0 && <span className={classes.unread}>{t('notifications.unread', { count: unreadCount })}</span>}
            <div className={classes.grow} />
            <CloseButton onClick={onClose} aria-label={t('action.close')} />
        </div>

        <div ref={scrollRef} className={classes.body}>
            {hasNow && <>
                <div className={classes.label}>{t('notifications.now')}</div>
                {now}
            </>}

            {children}

            {!hasNow && !hasHistory && <div className={classes.empty}>
                <BellIcon size={32} strokeWidth={1.5} />
                <strong>{t('notifications.empty.title')}</strong>
                <span>{t('notifications.empty.description')}</span>
            </div>}
        </div>

        {hasHistory && <div className={classes.footer}>{t('notifications.footer')}</div>}
    </div>;
};

export const UINotificationsGroup: React.FC<{ label: string; children: React.ReactNode }> = ({ label, children }) => <>
    <div className={classes.label}>{label}</div>
    {children}
</>;

type UINotificationNowProps = {
    title: React.ReactNode;
    text?: React.ReactNode;
    action?: React.ReactNode;
};

/** Warning of this computer (amber), in the "now" section. */
export const UINotificationNow: React.FC<UINotificationNowProps> = ({ title, text, action }) => {
    return <div className={classes.now}>
        <AlertTriangleIcon size={16} className={classes.nowIcon} />
        <div className={classes.content}>
            <strong className={classes.nowTitle}>{title}</strong>
            {text && <span className={classes.text}>{text}</span>}
        </div>
        {action && <div className={classes.nowAction}>{action}</div>}
    </div>;
};

export type UINotificationIconKind = 'trade' | 'friend' | 'cloud' | 'update';

const icons: Record<UINotificationIconKind, React.ReactNode> = {
    trade: <ArrowLeftRightIcon size={16} />,
    friend: <UserPlusIcon size={16} />,
    cloud: <CloudIcon size={16} />,
    update: <DownloadIcon size={16} />,
};

type UINotificationItemProps = {
    id: string;
    icon: UINotificationIconKind;
    /** other user, in bold before the title */
    who?: string;
    title: React.ReactNode;
    text?: React.ReactNode;
    when: string;
    unread: boolean;
    action?: React.ReactNode;
    onClick?: () => void;
    itemRef?: React.Ref<HTMLDivElement>;
};

export const UINotificationItem: React.FC<UINotificationItemProps> = ({ id, icon, who, title, text, when, unread, action, onClick, itemRef }) => {
    return <div
        ref={itemRef}
        data-notification-id={id}
        className={classes.item}
        data-unread={unread || undefined}
        data-clickable={onClick ? true : undefined}
        onClick={onClick}
    >
        <span className={classes.icon}>{icons[ icon ]}</span>
        <div className={classes.content}>
            <span className={classes.itemTitle}>{who && <strong>{who} </strong>}{title}</span>
            {text && <span className={classes.text}>{text}</span>}
            <span className={classes.when}>{when}</span>
            {action && <div className={classes.action} onClick={e => e.stopPropagation()}>{action}</div>}
        </div>
        <span className={classes.dot} />
    </div>;
};
