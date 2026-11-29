import { CloseButton, Drawer, Text } from '@mantine/core';
import { useReducedMotion } from '@mantine/hooks';
import { InfoIcon, SearchIcon, UserPlusIcon, UsersIcon } from 'lucide-react';
import type React from 'react';
import { useTranslate } from '../../translate/i18n';
import { UIButton } from '../form/button/ui-button';
import { UITextInput } from '../form/text-input/ui-text-input';
import classes from './ui-friends-drawer.module.css';

type UIFriendsDrawerProps = {
    opened: boolean;
    onClose: () => void;
    friendsCount: number;
    /** add-friend search shown under the title */
    adding: boolean;
    onToggleAdding: () => void;
    search: string;
    onSearchChange: (value: string) => void;
    /** search results (rows), or nothing while the search is empty */
    results?: React.ReactNode;
    received?: React.ReactNode;
    receivedCount: number;
    friends?: React.ReactNode;
    sent?: React.ReactNode;
    sentCount: number;
    /** error or "not logged in" message instead of the lists */
    notice?: React.ReactNode;
    /** last action failed */
    error?: string;
    /** wraps the content (focus scope of the drawer) */
    wrapContent?: (content: React.ReactNode) => React.ReactNode;
};

/** Friends list: drawer opened from the right by the header button next to the bell. */
export const UIFriendsDrawer: React.FC<UIFriendsDrawerProps> = ({
    opened, onClose, friendsCount, adding, onToggleAdding, search, onSearchChange, results,
    received, receivedCount, friends, sent, sentCount, notice, error, wrapContent = content => content,
}) => {
    const { t } = useTranslate();
    const reduceMotion = useReducedMotion();

    return <Drawer
        opened={opened}
        onClose={onClose}
        position='right'
        size={380}
        withCloseButton={false}
        // Escape is the "back" control of the drawer content
        closeOnEscape={false}
        padding={0}
        transitionProps={{ duration: reduceMotion ? 0 : 200, timingFunction: 'ease-out' }}
        overlayProps={{ transitionProps: { duration: reduceMotion ? 0 : 200 } }}
        classNames={{ body: classes.body }}
    >
        {wrapContent(<div className={classes.root}>
            <div className={classes.header}>
                <Text component='strong' className={classes.title}>{t('friends.title')}</Text>
                <span className={classes.count}>{friendsCount}</span>
                <div className={classes.grow} />
                {!notice && <UIButton
                    name='friends-add'
                    controlLabel={t('friends.add')}
                    variant={adding ? 'light' : 'default'}
                    size='compact-sm'
                    leftSection={<UserPlusIcon size={14} />}
                    onClick={onToggleAdding}
                >
                    {t('friends.add')}
                </UIButton>}
                <CloseButton onClick={onClose} aria-label={t('action.close')} />
            </div>

            {!notice && adding && <div className={classes.search}>
                <UITextInput
                    name='friends-search'
                    placeholder={t('friends.search.placeholder')}
                    leftSection={<SearchIcon size={14} />}
                    value={search}
                    onChange={e => onSearchChange(e.currentTarget.value)}
                    focusOnMount
                />
                {results}
                <span className={classes.hint}>{t('friends.search.hint')}</span>
            </div>}

            <div className={classes.lists}>
                {error && <span className={classes.error}>{error}</span>}
                {notice ?? <>
                    {receivedCount > 0 && <section className={classes.section}>
                        <span className={classes.label}>{t('friends.received', { count: receivedCount })}</span>
                        {received}
                    </section>}

                    <section className={classes.section}>
                        <span className={classes.label}>{t('friends.list', { count: friendsCount })}</span>
                        {friendsCount > 0
                            ? friends
                            : <div className={classes.empty}>
                                <UsersIcon size={32} strokeWidth={1.5} />
                                <strong>{t('friends.empty.title')}</strong>
                                <span>{t('friends.empty.description')}</span>
                            </div>}
                    </section>

                    {sentCount > 0 && <section className={classes.section}>
                        <span className={classes.label}>{t('friends.sent', { count: sentCount })}</span>
                        {sent}
                    </section>}
                </>}
            </div>

            <div className={classes.footer}>
                <InfoIcon size={14} />
                {t('friends.footer')}
            </div>
        </div>)}
    </Drawer>;
};

export type UIFriendRowProps = {
    name: string;
    /** online / away / offline dot on the avatar (friends only) */
    presence?: 'online' | 'away' | 'offline';
    /** line under the name */
    description?: React.ReactNode;
    descriptionTone?: 'online' | 'away';
    dimmed?: boolean;
    actions?: React.ReactNode;
    /** shown under the row (remove confirmation) */
    below?: React.ReactNode;
};

export const UIFriendRow: React.FC<UIFriendRowProps> = ({ name, presence, description, descriptionTone, dimmed, actions, below }) => {
    return <div>
        <div className={classes.row}>
            <span className={classes.avatar} data-dimmed={dimmed || undefined}>
                {name.trim()[ 0 ]?.toUpperCase() ?? '?'}
                {presence && <span className={classes.dot} data-presence={presence} />}
            </span>
            <div className={classes.who}>
                <Text component='strong' size='sm' fw={700} truncate>{name}</Text>
                {description && <span className={classes.description} data-tone={descriptionTone}>{description}</span>}
            </div>
            {actions && <div className={classes.actions}>{actions}</div>}
        </div>
        {below}
    </div>;
};
