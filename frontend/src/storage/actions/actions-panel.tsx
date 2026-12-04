import React from 'react';
import { useSettingsGet } from '../../data/sdk/settings/settings.gen';
import { useStorageDeleteActions, useStorageGetActions, useStorageSave } from '../../data/sdk/storage/storage.gen';
import { withErrorCatcher } from '../../error/with-error-catcher';
import { useSaveSync } from '../../saves/cloud/use-save-sync';
import { useTranslate } from '../../translate/i18n';
import { UIActionsPanel } from '../../ui/actions-panel/ui-actions-panel';
import { ActionLabel } from './action-label';
import { useActionDescription } from './hooks/use-action-description';

/**
 * Display current session actions, and save button.
 */
export const ActionsPanel: React.FC = withErrorCatcher('default', () => {
    const settingsQuery = useSettingsGet();
    const actionsQuery = useStorageGetActions();
    const deleteActionsMutation = useStorageDeleteActions();
    const saveMutation = useStorageSave();
    const { t } = useTranslate();
    const saveBlocked = !!useSaveSync().status?.saveBlocked;

    const getActionDescription = useActionDescription();

    const actions = actionsQuery.data?.data ?? [];

    return <UIActionsPanel
        data={actions.map((action, index) => {
            return {
                type: action.type,
                label: <ActionLabel {...action} />,
                description: getActionDescription(action),
                index,
            };
        })}
        onDelete={(index: number) => deleteActionsMutation.mutateAsync({
            params: {
                actionIndexToRemoveFrom: index,
            },
        })}
        onSave={settingsQuery.data?.data.demoMode
            ? undefined
            : () => saveMutation.mutateAsync()}
        saveBlockedLabel={saveBlocked ? t('save-sync.blocked.save-help') : undefined}
    />;
});
