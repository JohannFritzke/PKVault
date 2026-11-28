import { Box, Tooltip } from '@mantine/core';
import React from 'react';
import { useCloudStatus } from '../data/sdk/cloud/cloud.gen';
import { CloudLoginState } from '../data/sdk/model';
import { withErrorCatcher } from '../error/with-error-catcher';
import { useTranslate } from '../translate/i18n';
import { UIActionIcon } from '../ui/form/button/ui-action-icon';
import { PopoverWithControls } from '../ui/interaction/focus-controls/components/popover/popover-with-controls';
import classes from './cloud-profile-button.module.css';
import { CloudProfileMenu } from './cloud-profile-menu';
import { getProfileState } from './get-profile-state';

/**
 * Header avatar with a status dot: who is logged in on the PokéHome server and whether the cloud works.
 * Its menu shows the state in one card and the next useful action.
 */
export const CloudProfileButton: React.FC = withErrorCatcher('item', () => {
    const { t } = useTranslate();

    const statusQuery = useCloudStatus({
        query: {
            refetchInterval: query => query.state.data?.data.loginState === CloudLoginState.WAITING_BROWSER ? 1500 : 10_000,
        },
    });
    const status = statusQuery.data?.data;
    const state = getProfileState(status);

    const [ opened, setOpened ] = React.useState(false);

    const avatarText = state === 'local'
        ? '?'
        : (status?.userName?.trim()[ 0 ] ?? status?.userEmail?.[ 0 ] ?? '?').toUpperCase();

    const label = t('cloud.profile.label');

    return <PopoverWithControls
        opened={opened}
        setOpened={setOpened}
        position='bottom-end'
        target={<Tooltip label={label} disabled={opened}>
            <Box className={classes.target}>
                <UIActionIcon
                    name='cloud-profile'
                    controlLabel={label}
                    onClick={() => setOpened(value => !value)}
                    variant='default'
                    // the avatar is round on purpose
                    radius='50%'
                    size={34}
                    className={classes.avatar}
                >
                    <span>{avatarText}</span>
                </UIActionIcon>
                <span className={classes.dot} data-state={state} />
            </Box>
        </Tooltip>}
        dropdown={status && <CloudProfileMenu
            status={status}
            state={state}
            avatarText={avatarText}
            close={() => setOpened(false)}
        />}
        dropdownProps={{
            w: 300,
            p: 0,
        }}
    />;
});
