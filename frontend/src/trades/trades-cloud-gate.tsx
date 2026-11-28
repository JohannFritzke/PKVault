import { Anchor, Group, Loader } from '@mantine/core';
import { useQueryClient } from '@tanstack/react-query';
import { CloudIcon, LogInIcon, RefreshCwIcon } from 'lucide-react';
import React from 'react';
import { cloudProviderLabel } from '../cloud/cloud-provider-label';
import { useCloudLogin, useCloudStatus } from '../data/sdk/cloud/cloud.gen';
import { CloudLoginState } from '../data/sdk/model';
import { useTranslate } from '../translate/i18n';
import { UIButton } from '../ui/form/button/ui-button';
import classes from '../pages/trades.module.css';

type TradesCloudGateProps = {
    state: 'expired' | 'pending' | 'blocked';
};

/**
 * Replaces the trades page while the cloud cannot be used: session expired, account waiting for approval, or blocked.
 */
export const TradesCloudGate: React.FC<TradesCloudGateProps> = ({ state }) => {
    const { t } = useTranslate();
    const queryClient = useQueryClient();
    const loginMutation = useCloudLogin();

    const statusQuery = useCloudStatus({
        query: {
            refetchInterval: query => query.state.data?.data.loginState === CloudLoginState.WAITING_BROWSER ? 1500 : false,
        },
    });
    const status = statusQuery.data?.data;
    const [ authUrl, setAuthUrl ] = React.useState<string>();

    const login = async (provider: string) => {
        const result = await loginMutation.mutateAsync({ data: { provider } });
        setAuthUrl(result.data.authUrl);
        if (!result.data.browserOpened)
            window.open(result.data.authUrl, '_blank', 'noopener');
        await statusQuery.refetch();
    };

    // logged back in or approved: reload trades and the rest
    const recheck = async () => {
        await statusQuery.refetch();
        await queryClient.invalidateQueries();
    };

    const loggedIn = !!status?.loggedIn;
    React.useEffect(() => {
        if (state === 'expired' && loggedIn)
            void queryClient.invalidateQueries();
    }, [ state, loggedIn, queryClient ]);

    const texts = {
        expired: [ t('cloud.session.expired.title'), t('trades.gate.expired') ],
        pending: [ t('cloud.approval.pending.title'), t('trades.gate.pending') ],
        blocked: [ t('cloud.approval.blocked.title'), t('cloud.approval.blocked.description') ],
    }[ state ];

    const waiting = status?.loginState === CloudLoginState.WAITING_BROWSER;

    return <div className={classes.gate} data-state={state}>
        <CloudIcon className={classes.gateIcon} />
        <div className={classes.gateTitle}>{texts[ 0 ]}</div>
        <div className={classes.gateText}>{texts[ 1 ]}</div>

        {state === 'expired' && status?.provider && <UIButton
            name='trades-relogin'
            controlLabel={t('cloud.profile.relogin')}
            onClick={() => login(status.provider!)}
            loading={loginMutation.isPending}
            leftSection={<LogInIcon />}
            variant='filled'
        >
            {t('cloud.profile.relogin')}
        </UIButton>}

        {state === 'expired' && waiting && <Group gap='xs' fz='sm'>
            <Loader size='xs' />
            {t('cloud.login.waiting', { provider: cloudProviderLabel(status.loginProvider) })}
            {authUrl && <Anchor href={authUrl} target='_blank' rel='noopener' fz='sm'>{t('cloud.login.open-link')}</Anchor>}
        </Group>}

        {state === 'pending' && <UIButton
            name='trades-check-approval'
            controlLabel={t('cloud.profile.check')}
            onClick={recheck}
            loading={statusQuery.isFetching}
            leftSection={<RefreshCwIcon />}
        >
            {t('cloud.profile.check')}
        </UIButton>}
    </div>;
};
