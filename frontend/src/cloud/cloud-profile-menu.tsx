import { Divider, Group, Stack, Text } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import { useNavigate } from '@tanstack/react-router';
import { CloudIcon, LogInIcon, LogOutIcon, RefreshCwIcon, SettingsIcon } from 'lucide-react';
import type React from 'react';
import { useCloudLogin, useCloudLogout, useCloudSync } from '../data/sdk/cloud/cloud.gen';
import type { CloudStatusDTO } from '../data/sdk/model';
import { useTranslate } from '../translate/i18n';
import { UIButton } from '../ui/form/button/ui-button';
import { renderDate, renderTime } from '../util/render-date-time';
import classes from './cloud-profile-button.module.css';
import { cloudProviderLabel } from './cloud-provider-label';
import type { ProfileState } from './get-profile-state';

/**
 * Content of the header profile menu: who is logged in, the cloud state, and the next useful action.
 */
export const CloudProfileMenu: React.FC<{
    status: CloudStatusDTO;
    state: ProfileState;
    avatarText: string;
    close: () => void;
}> = ({ status, state, avatarText, close }) => {
    const { t } = useTranslate();
    const navigate = useNavigate();
    const queryClient = useQueryClient();

    const loginMutation = useCloudLogin();
    const logoutMutation = useCloudLogout();
    const syncMutation = useCloudSync();

    const openCloudSettings = () => {
        close();
        void navigate({ to: '/settings', search: { subMenu: 'cloud' } });
    };

    const relogin = async () => {
        if (!status.provider)
            return;
        const result = await loginMutation.mutateAsync({ data: { provider: status.provider } });
        if (!result.data.browserOpened)
            window.open(result.data.authUrl, '_blank', 'noopener');
        // the settings page shows the waiting state and the "open the page" link
        openCloudSettings();
    };

    const checkApproval = async () => {
        await syncMutation.mutateAsync();
        await queryClient.invalidateQueries();
        setTimeout(() => void queryClient.invalidateQueries(), 2000);
    };

    const logout = async () => {
        await logoutMutation.mutateAsync();
        await queryClient.invalidateQueries();
        close();
    };

    const provider = status.provider ? cloudProviderLabel(status.provider) : undefined;

    const name = state === 'local'
        ? t('cloud.profile.local.name')
        : status.userName || status.userEmail || provider || '-';

    const sub = state === 'local'
        ? t('cloud.account.logged-out')
        : provider && t('cloud.account.via', { provider });

    const lastBackup = status.lastBackupAt ? new Date(status.lastBackupAt) : undefined;

    const card = {
        connected: {
            title: t('cloud.profile.connected.title'),
            text: [
                lastBackup
                    ? t('cloud.backup.success', { date: renderDate(lastBackup), time: renderTime(lastBackup) })
                    : t('cloud.backup.none'),
                t('cloud.profile.connected.description'),
            ].join(' '),
        },
        local: {
            title: t('cloud.profile.local.title'),
            text: t('cloud.profile.local.description'),
        },
        expired: {
            title: t('cloud.profile.expired.title'),
            text: t('cloud.session.expired.description'),
        },
        pending: {
            title: t('cloud.approval.pending.title'),
            text: t('cloud.profile.pending.description'),
        },
        blocked: {
            title: t('cloud.approval.blocked.title'),
            text: t('cloud.approval.blocked.description'),
        },
    }[ state ];

    return <Stack gap={0}>
        <Group gap='sm' wrap='nowrap' p='sm'>
            <div className={classes.bigAvatar}>{avatarText}</div>
            <Stack gap={2} miw={0}>
                <Text fw={700} truncate>{name}</Text>
                {sub && <Text size='xs' c='dimmed' truncate>{sub}</Text>}
            </Stack>
        </Group>

        <div className={classes.stateCard} data-state={state}>
            <Group gap={8} wrap='nowrap' className={classes.stateTitle}>
                <CloudIcon size={16} />
                <Text span fw={700} size='sm' c='inherit'>{card.title}</Text>
            </Group>
            <Text size='sm' c='dimmed' lh={1.4}>{card.text}</Text>
        </div>

        <Divider />

        <Stack gap={2} p={6}>
            {state === 'local' && <UIButton
                name='cloud-profile-connect'
                controlLabel={t('cloud.profile.connect')}
                onClick={openCloudSettings}
                variant='filled'
                fullWidth
                justify='flex-start'
                leftSection={<LogInIcon />}
            >
                {t('cloud.profile.connect')}
            </UIButton>}

            {state === 'expired' && <UIButton
                name='cloud-profile-relogin'
                controlLabel={t('cloud.profile.relogin')}
                onClick={relogin}
                loading={loginMutation.isPending}
                variant='filled'
                fullWidth
                justify='flex-start'
                leftSection={<LogInIcon />}
            >
                {t('cloud.profile.relogin')}
            </UIButton>}

            {state === 'pending' && <UIButton
                name='cloud-profile-check'
                controlLabel={t('cloud.profile.check')}
                onClick={checkApproval}
                loading={syncMutation.isPending}
                variant='subtle'
                color='gray'
                fullWidth
                justify='flex-start'
                leftSection={<RefreshCwIcon />}
            >
                {t('cloud.profile.check')}
            </UIButton>}

            <UIButton
                name='cloud-profile-settings'
                controlLabel={t('cloud.profile.settings')}
                onClick={openCloudSettings}
                variant='subtle'
                color='gray'
                fullWidth
                justify='flex-start'
                leftSection={<SettingsIcon />}
            >
                {t('cloud.profile.settings')}
            </UIButton>

            {state !== 'local' && <UIButton
                name='cloud-profile-logout'
                controlLabel={t('cloud.profile.logout')}
                onClick={logout}
                loading={logoutMutation.isPending}
                variant='subtle'
                color='gray'
                fullWidth
                justify='flex-start'
                leftSection={<LogOutIcon />}
                className={classes.muted}
            >
                {t('cloud.profile.logout')}
            </UIButton>}
        </Stack>
    </Stack>;
};
