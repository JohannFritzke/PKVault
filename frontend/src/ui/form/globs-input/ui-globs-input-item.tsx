import { ActionIcon, Group, Loader, Tooltip } from '@mantine/core';
import { FileIcon, FolderIcon, TrashIcon } from 'lucide-react';
import React from 'react';
import { useTranslate } from '../../../translate/i18n';
import { WithControlsIcons } from '../../interaction/controls/icons/with-controls-icons';
import { getSelectControl } from '../../interaction/focus-controls/common-controls/select-controls';
import { useFocusControls } from '../../interaction/focus-controls/use-focus-controls';
import classes from '../../settings/ui-settings.module.css';
import type { UIPathButtonProps } from './ui-path-button';
import { PathUtil } from './util/path-util';

export type UIGlobsInputItemProps = {
    name: string;
    value: string;
    onRemove?: () => void;
    disabled?: boolean;
    /**
     * Found files, e.g. "2 saves". Hidden for exclusions.
     */
    count?: React.ReactNode;
    isLoading?: boolean;
    hasWarning?: boolean;
    hasError?: boolean;
    openFolder?: (path: string, isDirectory: boolean) => void;
    children: (props: Omit<UIPathButtonProps, 'value' | 'pkvaultPath' | 'uploadPath'>) => React.ReactNode;
};

export const UIGlobsInputItem: React.FC<UIGlobsInputItemProps> = ({
    name, value, onRemove, count, disabled, isLoading, hasWarning, hasError, openFolder, children,
}) => {
    const { t } = useTranslate();

    const isGlob = PathUtil.isGlob(value);
    const isDirectory = isGlob || PathUtil.isDirectory(value);
    const isExclude = PathUtil.isExclude(value);

    const { focusProps, controlProps, controlIcons } = useFocusControls({
        scopeNodeId: name,
        controls: [
            !disabled && getSelectControl({
                main: false,
                label: t('action.select'),
            }),
            !disabled && onRemove && {
                name: 'delete' as const,
                label: t('action.delete'),
                triggers: {
                    mouse: {
                        type: 'mouse',
                        values: [ 'left-click' ],
                    },
                    gamepad: {
                        type: 'gamepad',
                        values: [ 'Y' ],
                    },
                },
                spread: false,
                action: () => {
                    onRemove();
                },
            },
        ],
    });

    const PathIcon = isDirectory ? FolderIcon : FileIcon;

    return <Group {...focusProps} align='center' wrap='nowrap' gap='sm' bdrs='md' w='100%'>
        {openFolder && !isExclude && !isGlob
            ? <Tooltip label={t('settings.paths.open-folder')}>
                <ActionIcon size='sm' variant='subtle' color='gray' aria-label={t('settings.paths.open-folder')}
                    onClick={() => openFolder(value, isDirectory)}
                >
                    <PathIcon />
                </ActionIcon>
            </Tooltip>
            : <PathIcon className={classes.pathIcon} />}

        {children({
            icons: controlIcons('open'),
            ...controlProps('open'),
            style: { flexGrow: 1, minWidth: 0, lineBreak: 'anywhere' },
        })}

        {!isExclude && <span className={classes.listCount} data-warning={hasWarning || hasError || undefined}>
            {isLoading ? <Loader size={12} /> : count}
        </span>}

        <WithControlsIcons placement='out' icons={controlIcons('delete')}>
            <Tooltip label={t('settings.paths.remove')} disabled={disabled || !onRemove}>
                <ActionIcon
                    size='sm' variant='subtle' color='gray'
                    aria-label={t('settings.paths.remove')}
                    {...controlProps('delete')}
                >
                    <TrashIcon />
                </ActionIcon>
            </Tooltip>
        </WithControlsIcons>
    </Group>;
};
