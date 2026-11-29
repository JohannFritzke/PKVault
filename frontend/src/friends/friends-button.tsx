import React from 'react';
import { useFriendsStatus } from '../data/sdk/friends/friends.gen';
import { withErrorCatcher } from '../error/with-error-catcher';
import { useTranslate } from '../translate/i18n';
import { UIFriendsButton } from '../ui/friends/ui-friends-button';
import { FriendsDrawer } from './friends-drawer';
import { setFriendsDrawerOpened, useFriendsDrawerOpened } from './friends-drawer-store';

/** Header button next to the bell, with the count of requests received, and the friends drawer. */
export const FriendsButton: React.FC = withErrorCatcher('item', () => {
    const { t } = useTranslate();
    const opened = useFriendsDrawerOpened();
    const setOpened = setFriendsDrawerOpened;

    const status = useFriendsStatus({
        query: { refetchInterval: opened ? 5_000 : 20_000 },
    }).data?.data;

    return <>
        <UIFriendsButton
            label={t('friends.title')}
            opened={opened}
            count={status?.received.length ?? 0}
            onClick={() => setOpened(value => !value)}
        />
        <FriendsDrawer opened={opened} onClose={() => setOpened(false)} status={status} />
    </>;
});

