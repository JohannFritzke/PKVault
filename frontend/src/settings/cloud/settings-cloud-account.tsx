import { Anchor, Group, Loader, Text } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import { CloudIcon, LogInIcon, LogOutIcon, RefreshCwIcon } from 'lucide-react';
import React from 'react';
import { cloudProviderLabel } from '../../cloud/cloud-provider-label';
import { getProfileState } from '../../cloud/get-profile-state';
import { useCloudLogin, useCloudLogout, useCloudStatus, useCloudSync } from '../../data/sdk/cloud/cloud.gen';
import { BackupProviderPushState, CloudLoginError, CloudLoginState, CloudSyncError, CloudSyncState, type CloudStatusDTO } from '../../data/sdk/model';
import { useTranslate } from '../../translate/i18n';
import { UIButton } from '../../ui/form/button/ui-button';
import { UISettingsSection } from '../../ui/settings/section/ui-settings-section';
import classes from '../../ui/settings/ui-settings.module.css';
import { renderDate, renderTime } from '../../util/render-date-time';
import cloudClasses from './settings-cloud-account.module.css';

const providers = [ 'google', 'github' ] as const;

const isBusy = (status?: CloudStatusDTO) => status?.loginState === CloudLoginState.WAITING_BROWSER
    || status?.backupState === BackupProviderPushState.PENDING
    || status?.syncState === CloudSyncState.CHECKING
    || status?.syncState === CloudSyncState.PULLING;

/**
 * Cloud account: who is connected, a colored box with the state of the cloud, login, and the server.
 */
export const SettingsCloudAccount: React.FC = () => {
    const { t } = useTranslate();
    const queryClient = useQueryClient();

    const statusQuery = useCloudStatus({
        query: {
            refetchInterval: query => isBusy(query.state.data?.data) ? 1500 : 10_000,
        },
    });
    const status = statusQuery.data?.data;

    const loginMutation = useCloudLogin();
    const logoutMutation = useCloudLogout();
    const syncMutation = useCloudSync();

    const [ authUrl, setAuthUrl ] = React.useState<string>();

    // logged back in: trades, profile button etc. read the cloud state too
    const loggedIn = !!status?.loggedIn;
    React.useEffect(() => {
        if (loggedIn)
            void queryClient.invalidateQueries();
    }, [ loggedIn, queryClient ]);

    const login = async (provider: string) => {
        const result = await loginMutation.mutateAsync({ data: { provider } });
        setAuthUrl(result.data.authUrl);
        if (!result.data.browserOpened)
            window.open(result.data.authUrl, '_blank', 'noopener');
        await statusQuery.refetch();
    };

    const syncNow = async () => {
        await syncMutation.mutateAsync();
        await statusQuery.refetch();
    };

    const logout = async () => {
        await logoutMutation.mutateAsync();
        setAuthUrl(undefined);
        await statusQuery.refetch();
    };

    if (!status) {
        return <UISettingsSection padded>
            <Loader size='sm' />
        </UISettingsSection>;
    }

    const state = getProfileState(status);
    const known = state !== 'local';
    const waiting = status.loginState === CloudLoginState.WAITING_BROWSER;

    const loginErrorText = status.loginState === CloudLoginState.ERROR && status.loginError !== undefined && state === 'local'
        ? {
            [ CloudLoginError.TIMEOUT ]: t('cloud.login.error.timeout'),
            [ CloudLoginError.DENIED ]: t('cloud.login.error.denied'),
            [ CloudLoginError.SERVER ]: t('cloud.login.error.server'),
            [ CloudLoginError.EXPIRED ]: t('cloud.login.error.expired'),
        }[ status.loginError ]
        : undefined;

    const renderBackup = () => {
        if (status.backupState === BackupProviderPushState.PENDING)
            return <Group gap='xs'><Loader size='xs' />{t('cloud.backup.pending')}</Group>;

        if (status.backupState === BackupProviderPushState.SUCCESS && status.lastBackupAt) {
            const date = new Date(status.lastBackupAt);
            return t('cloud.backup.success', { date: renderDate(date), time: renderTime(date) });
        }

        if (status.backupState === BackupProviderPushState.FAILED)
            return t('cloud.backup.failed', { error: status.backupError ?? '' });

        return t('cloud.backup.none');
    };

    const renderSync = () => {
        switch (status.syncState) {
            case CloudSyncState.CHECKING:
                return <Group gap='xs'><Loader size='xs' />{t('cloud.sync.checking')}</Group>;
            case CloudSyncState.PULLING:
                return <Group gap='xs'><Loader size='xs' />{t('cloud.sync.pulling')}</Group>;
            case CloudSyncState.WAITING_LOCAL_CHANGES:
                return t('cloud.sync.waiting-local');
            case CloudSyncState.WAITING_APPROVAL:
                return t('cloud.sync.waiting-approval');
            case CloudSyncState.ERROR:
                return <>
                    {{
                        [ CloudSyncError.SERVER ]: t('cloud.sync.error.server'),
                        [ CloudSyncError.INVALID_BACKUP ]: t('cloud.sync.error.invalid'),
                        [ CloudSyncError.UNSUPPORTED_PATHS ]: t('cloud.sync.error.paths'),
                    }[ status.syncError ?? CloudSyncError.SERVER ]}
                    {status.syncErrorDetail && <Text size='xs' c='dimmed' className={classes.mono}>{status.syncErrorDetail}</Text>}
                </>;
        }

        const lines: string[] = [];
        if (status.lastPulledDevice && status.lastPulledBackupAt) {
            const date = new Date(status.lastPulledBackupAt);
            lines.push(t('cloud.sync.pulled', { device: status.lastPulledDevice, date: renderDate(date), time: renderTime(date) }));
            if (status.lastPulledSavesSkipped > 0)
                lines.push(t('cloud.sync.saves-skipped', { count: status.lastPulledSavesSkipped }));
        }
        if (status.lastSyncAt) {
            const date = new Date(status.lastSyncAt);
            lines.push(t('cloud.sync.checked', { date: renderDate(date), time: renderTime(date) }));
        }
        return lines.length > 0
            ? lines.map(line => <div key={line}>{line}</div>)
            : t('cloud.sync.never');
    };

    const provider = status.provider ? cloudProviderLabel(status.provider) : undefined;

    const box = {
        connected: {
            title: t('cloud.state.connected.title'),
            text: <>
                <div>{renderBackup()}</div>
                {renderSync()}
            </>,
            action: <UIButton
                name='cloud-sync'
                controlLabel={t('cloud.sync.now')}
                onClick={syncNow}
                loading={syncMutation.isPending}
                disabled={status.syncState === CloudSyncState.CHECKING || status.syncState === CloudSyncState.PULLING}
                leftSection={<RefreshCwIcon />}
            >
                {t('cloud.sync.now')}
            </UIButton>,
        },
        local: {
            title: t('cloud.profile.local.title'),
            text: t('cloud.state.local.description'),
            action: null,
        },
        expired: {
            title: t('cloud.profile.expired.title'),
            text: t('cloud.state.expired.description'),
            action: status.provider && <UIButton
                name='cloud-relogin'
                controlLabel={t('cloud.profile.relogin')}
                onClick={() => login(status.provider!)}
                loading={loginMutation.isPending}
                leftSection={<LogInIcon />}
                variant='filled'
            >
                {t('cloud.profile.relogin')}
            </UIButton>,
        },
        pending: {
            title: t('cloud.approval.pending.title'),
            text: t('cloud.profile.pending.description'),
            action: <UIButton
                name='cloud-check'
                controlLabel={t('cloud.approval.check')}
                onClick={() => statusQuery.refetch()}
                loading={statusQuery.isFetching}
                leftSection={<RefreshCwIcon />}
            >
                {t('cloud.approval.check')}
            </UIButton>,
        },
        blocked: {
            title: t('cloud.approval.blocked.title'),
            text: t('cloud.approval.blocked.description'),
            action: null,
        },
    }[ state ];

    const sub = known && provider
        ? [
            t('cloud.account.signed-in', { provider }),
            state === 'connected' && t('cloud.account.approved'),
        ].filter(Boolean).join(' · ')
        : t('cloud.account.none');

    return <>
        <UISettingsSection>
            <div className={cloudClasses.account}>
                <div className={cloudClasses.avatar}>
                    {known ? (status.userName?.[ 0 ] ?? '?').toUpperCase() : '?'}
                </div>

                <div className={classes.listGrow}>
                    <div className={cloudClasses.name}>
                        {known ? status.userName || status.userEmail || '-' : t('cloud.profile.local.name')}
                    </div>
                    <div className={classes.rowDescription}>{sub}</div>
                </div>

                {known && <UIButton
                    name='cloud-logout'
                    controlLabel={t('cloud.profile.logout')}
                    onClick={logout}
                    loading={logoutMutation.isPending}
                    leftSection={<LogOutIcon />}
                    c='dimmed'
                >
                    {t('cloud.profile.logout')}
                </UIButton>}
            </div>

            <div className={cloudClasses.state} data-state={state}>
                <CloudIcon className={cloudClasses.stateIcon} />

                <div className={classes.listGrow}>
                    <div className={cloudClasses.stateTitle}>{box.title}</div>
                    <div className={classes.rowDescription}>{box.text}</div>

                    {waiting && <Group gap='xs' mt={6} fz='sm'>
                        <Loader size='xs' />
                        {t('cloud.login.waiting', { provider: cloudProviderLabel(status.loginProvider) })}
                        {authUrl && <Anchor href={authUrl} target='_blank' rel='noopener' fz='sm'>{t('cloud.login.open-link')}</Anchor>}
                    </Group>}

                    {loginErrorText && <Text size='sm' c='yellow' mt={6}>
                        {loginErrorText}
                        {status.loginErrorDetail && <Text span size='xs' c='dimmed' className={classes.mono}> {status.loginErrorDetail}</Text>}
                    </Text>}
                </div>

                {box.action}
            </div>

            {!known && <div className={cloudClasses.providers}>
                <div className={classes.rowDescription}>{t('cloud.login.same-provider')}</div>

                <Group gap='sm'>
                    {providers.map((provider, i) => <UIButton
                        key={provider}
                        name={`cloud-login-${provider}`}
                        controlLabel={t('cloud.login.with', { provider: cloudProviderLabel(provider) })}
                        onClick={() => login(provider)}
                        loading={loginMutation.isPending && loginMutation.variables?.data.provider === provider}
                        disabled={loginMutation.isPending}
                        variant={i === 0 ? 'filled' : 'default'}
                        leftSection={<LogInIcon />}
                    >
                        {t('cloud.login.with', { provider: cloudProviderLabel(provider) })}
                    </UIButton>)}
                </Group>
            </div>}

            <div className={classes.tableRow}>
                <span className={classes.tableLabel}>{t('cloud.server.label')}</span>
                <span className={classes.mono}>{status.serverUrl}</span>
            </div>
        </UISettingsSection>
    </>;
};
