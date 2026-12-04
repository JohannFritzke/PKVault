import { SaveCloudState, type SaveCloudStatusDTO } from '../../data/sdk/model';
import { renderDate } from '../../util/render-date-time';

/** "dd/mm/yy hh:mm" */
export const renderSyncDate = (value?: string) => {
    if (!value)
        return '';
    const date = new Date(value);
    return `${renderDate(date)} ${date.getHours().toString().padStart(2, '0')}:${date.getMinutes().toString().padStart(2, '0')}`;
};

/** Green when synced, amber when the user must choose, red on error. */
export const SAVE_CLOUD_COLORS: Record<SaveCloudState, string> = {
    [ SaveCloudState.ON ]: 'light-dark(var(--mantine-color-green-7), var(--mantine-color-green-6))',
    [ SaveCloudState.OFF ]: 'var(--mantine-color-dimmed)',
    [ SaveCloudState.SENDING ]: 'var(--mantine-color-text)',
    [ SaveCloudState.WAITING ]: 'var(--mantine-color-dimmed)',
    [ SaveCloudState.CONFLICT ]: 'light-dark(var(--mantine-color-yellow-8), var(--mantine-color-yellow-6))',
    [ SaveCloudState.ERROR ]: 'var(--mantine-color-red-6)',
    [ SaveCloudState.FOUND ]: 'light-dark(var(--mantine-color-yellow-8), var(--mantine-color-yellow-6))',
};

export const getSaveCloudFooterTone = (save: SaveCloudStatusDTO) =>
    save.state === SaveCloudState.CONFLICT || save.state === SaveCloudState.FOUND
        ? 'attention' as const
        : save.state === SaveCloudState.ERROR ? 'danger' as const : 'default' as const;
