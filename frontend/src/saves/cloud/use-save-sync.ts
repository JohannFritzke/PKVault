import { useQueryClient } from '@tanstack/react-query';
import React from 'react';
import { useCloudStatus } from '../../data/sdk/cloud/cloud.gen';
import { CloudAccountStatus, SaveCloudState, type SaveCloudStatusDTO, type SaveSyncChoice } from '../../data/sdk/model';
import {
    getSaveSyncStatusQueryKey,
    useSaveSyncDeleteFromCloud,
    useSaveSyncEnabled,
    useSaveSyncFound,
    useSaveSyncResolve,
    useSaveSyncResolveDb,
    useSaveSyncStatus,
} from '../../data/sdk/save-sync/save-sync.gen';

// in-memory status on the backend: cheap to ask often, so a choice shows its result quickly
const POLL_INTERVAL = 5_000;

/**
 * Cloud state of the saves (docs/fork/save-sync.md). Empty when not logged in or not approved.
 */
export const useSaveSync = () => {
    const cloud = useCloudStatus().data?.data;
    const enabled = !!cloud?.loggedIn && cloud.accountStatus === CloudAccountStatus.APPROVED;

    const statusQuery = useSaveSyncStatus({
        query: {
            enabled,
            refetchInterval: POLL_INTERVAL,
        },
    });
    const status = enabled ? statusQuery.data?.data : undefined;

    const queryClient = useQueryClient();
    const onSuccess = (response: { data: unknown }) => {
        queryClient.setQueryData(getSaveSyncStatusQueryKey(), response);
    };
    const mutationOptions = { mutation: { onSuccess } };

    const enabledMutation = useSaveSyncEnabled(mutationOptions);
    const deleteMutation = useSaveSyncDeleteFromCloud(mutationOptions);
    const resolveMutation = useSaveSyncResolve(mutationOptions);
    const resolveDbMutation = useSaveSyncResolveDb(mutationOptions);
    const foundMutation = useSaveSyncFound(mutationOptions);

    const bySaveId = React.useMemo(
        () => new Map((status?.saves ?? []).map(save => [ save.saveId, save ])),
        [ status?.saves ]
    );

    return {
        enabled,
        status,
        get: (saveId: number): SaveCloudStatusDTO | undefined => bySaveId.get(saveId),
        setEnabled: (saveId: number, value: boolean) => enabledMutation.mutateAsync({ saveId, data: { enabled: value } }),
        deleteFromCloud: (saveId: number) => deleteMutation.mutateAsync({ saveId }),
        resolve: (saveId: number, choice: SaveSyncChoice) => resolveMutation.mutateAsync({ saveId, data: { choice } }),
        resolveDb: (choice: SaveSyncChoice) => resolveDbMutation.mutateAsync({ data: { choice } }),
        useFound: (saveId: number, use: boolean) => foundMutation.mutateAsync({ saveId, data: { use } }),
    };
};

export type SaveSync = ReturnType<typeof useSaveSync>;

export const isSaveInConflict = (save?: SaveCloudStatusDTO) => save?.state === SaveCloudState.CONFLICT;

/** Play time in seconds, as "h:mm". */
export const renderPlayTime = (seconds: number) => {
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    return `${hours}:${minutes.toString().padStart(2, '0')}`;
};
