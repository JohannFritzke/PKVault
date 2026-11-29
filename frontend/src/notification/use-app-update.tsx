import { useQueryClient } from '@tanstack/react-query';
import { DownloadIcon, ExternalLinkIcon, RotateCwIcon } from 'lucide-react';
import type React from 'react';
import { getAppUpdateStatusQueryKey, useAppUpdateInstall, useAppUpdateStatus } from '../data/sdk/app-update/app-update.gen';
import { AppUpdateError, AppUpdateState, type AppUpdateStatusDTO } from '../data/sdk/model';
import { useStorageGetActions } from '../data/sdk/storage/storage.gen';
import { useTranslate } from '../translate/i18n';
import { UIButton } from '../ui/form/button/ui-button';

export type AppUpdateRow = {
    version: string;
    publishedAt?: string;
    text: string;
    action: React.ReactNode;
};

const busy = (status?: AppUpdateStatusDTO) =>
    status?.state === AppUpdateState.DOWNLOADING || status?.state === AppUpdateState.RESTARTING;

/**
 * New version of the fork on GitHub, for the bell: the Windows app downloads it, swaps its exe and restarts;
 * the others only link to the release page.
 */
export const useAppUpdate = (): AppUpdateRow | undefined => {
    const { t } = useTranslate();
    const queryClient = useQueryClient();

    const status = useAppUpdateStatus(undefined, {
        query: {
            // the check itself is done at most every hour by the backend
            refetchInterval: query => busy(query.state.data?.data) ? 1_000 : 10 * 60_000,
        },
    }).data?.data;
    const installMutation = useAppUpdateInstall();
    const hasPendingActions = !!useStorageGetActions().data?.data.length;

    if (!status?.available || !status.latestVersion)
        return;

    const install = async () => {
        const result = await installMutation.mutateAsync();
        queryClient.setQueryData(getAppUpdateStatusQueryKey(), result);
    };

    const text = status.state === AppUpdateState.RESTARTING
        ? t('notifications.update.restarting')
        : status.canInstall && hasPendingActions && !busy(status)
            ? t('notifications.update.pending-actions')
            : status.state === AppUpdateState.ERROR && status.error !== AppUpdateError.PENDING_ACTIONS
                ? t('notifications.update.error', { detail: status.errorDetail ?? '' })
                : t('notifications.update.text');

    const action = !status.canInstall
        ? <UIButton
            name='notification-update'
            controlLabel={t('notifications.update.open')}
            size='compact-sm'
            leftSection={<ExternalLinkIcon size={14} />}
            component='a'
            href={status.releaseUrl}
            target='_blank'
        >
            {t('notifications.update.open')}
        </UIButton>
        : <UIButton
            name='notification-update'
            controlLabel={t('notifications.update.action')}
            variant='filled'
            color='primary'
            size='compact-sm'
            leftSection={status.state === AppUpdateState.ERROR ? <RotateCwIcon size={14} /> : <DownloadIcon size={14} />}
            disabled={busy(status) || hasPendingActions}
            onClick={install}
        >
            {status.state === AppUpdateState.DOWNLOADING
                ? t('notifications.update.downloading', { progress: status.progress })
                : status.state === AppUpdateState.RESTARTING
                    ? t('notifications.update.restarting.action')
                    : status.state === AppUpdateState.ERROR
                        ? t('notifications.update.retry')
                        : t('notifications.update.action')}
        </UIButton>;

    return {
        version: status.latestVersion,
        publishedAt: status.publishedAt,
        text,
        action,
    };
};
