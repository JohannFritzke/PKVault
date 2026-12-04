import { CloudAlertIcon, CloudCheckIcon, CloudOffIcon, CloudUploadIcon, createLucideIcon, type LucideProps } from 'lucide-react';
import type React from 'react';
import { SaveCloudState } from '../../data/sdk/model';
import { SAVE_CLOUD_COLORS } from './save-cloud-util';

const CLOUD = 'M5 17.743A7 7 0 1 1 15.71 10h1.79a4.5 4.5 0 0 1 1.5 8.742';

/** A newer cloud version waits for the pending actions. */
const CloudPauseIcon = createLucideIcon('cloud-pause', [
    [ 'path', { d: 'M10 14v5M14 14v5', key: 'bars' } ],
    [ 'path', { d: CLOUD, key: 'cloud' } ],
]);

/** Found in an emulator folder. */
const CloudSearchIcon = createLucideIcon('cloud-search', [
    [ 'path', { d: CLOUD, key: 'cloud' } ],
    [ 'circle', { cx: '11', cy: '16', r: '3', key: 'lens' } ],
    [ 'path', { d: 'm13.2 18.2 1.8 1.8', key: 'handle' } ],
]);

const ICONS: Record<SaveCloudState, React.FC<LucideProps>> = {
    [ SaveCloudState.ON ]: CloudCheckIcon,
    [ SaveCloudState.OFF ]: CloudOffIcon,
    [ SaveCloudState.SENDING ]: CloudUploadIcon,
    [ SaveCloudState.WAITING ]: CloudPauseIcon,
    [ SaveCloudState.CONFLICT ]: CloudAlertIcon,
    [ SaveCloudState.ERROR ]: CloudAlertIcon,
    [ SaveCloudState.FOUND ]: CloudSearchIcon,
};

export const SaveCloudIcon: React.FC<LucideProps & { state: SaveCloudState }> = ({ state, ...rest }) => {
    const Icon = ICONS[ state ];
    return <Icon color={SAVE_CLOUD_COLORS[ state ]} {...rest} />;
};
