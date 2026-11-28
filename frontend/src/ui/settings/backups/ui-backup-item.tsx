import { ActionIcon, Button, Tooltip } from '@mantine/core';
import { ArchiveRestoreIcon, TrashIcon } from 'lucide-react';
import type React from 'react';
import { useTranslate } from '../../../translate/i18n';
import { WithControlsIcons } from '../../interaction/controls/icons/with-controls-icons';
import { useFocusControls } from '../../interaction/focus-controls/use-focus-controls';
import { UIConfirmPopover } from '../../popover/ui-confirm-popover';
import classes from '../ui-settings.module.css';

type UIBackupItemProps = {
    order: number;
    /** e.g. "hoje, 14:02" */
    date: string;
    /** e.g. "antes de salvar" */
    reason: string;
    path: string;
    onRestore: () => void;
    onDelete: () => void;
    disabled?: boolean;
};

/**
 * One backup: date, reason, red "Restaurar" and delete.
 */
export const UIBackupItem: React.FC<UIBackupItemProps> = ({ order, date, reason, path, onRestore, onDelete, disabled }) => {
    const { t } = useTranslate();

    const { focusProps, controlProps, controlIcons } = useFocusControls({
        scopeNodeId: `bkp-${order}`,
        order,
        controls: [
            !disabled && {
                name: 'restore' as const,
                label: t('settings.backups.restore'),
                triggers: {
                    mouse: {
                        type: 'mouse',
                        values: [ 'left-click' ],
                    },
                    gamepad: {
                        type: 'gamepad',
                        values: [ 'X' ],
                    }
                },
                spread: false,
            },
            !disabled && {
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
                    }
                },
                spread: false,
            },
        ],
    });

    return <div {...focusProps} className={classes.listRow}>
        <Tooltip label={path}>
            <span className={classes.backupDate}>{date}</span>
        </Tooltip>

        <span className={classes.reason}>{reason}</span>

        <span className={classes.listGrow} />

        <UIConfirmPopover label={t('settings.backups.restore')} color='red' action={onRestore}>
            <WithControlsIcons placement='out' icons={controlIcons('restore')}>
                <Button
                    variant='outline'
                    color='red'
                    size='compact-sm'
                    leftSection={<ArchiveRestoreIcon size={14} />}
                    disabled={disabled}
                    {...controlProps('restore')}
                >
                    {t('settings.backups.restore')}
                </Button>
            </WithControlsIcons>
        </UIConfirmPopover>

        <UIConfirmPopover label={t('action.delete')} color='red' action={onDelete}>
            <WithControlsIcons placement='out' icons={controlIcons('delete')}>
                <Tooltip label={t('settings.backups.delete')}>
                    <ActionIcon variant='subtle' color='gray' aria-label={t('settings.backups.delete')} disabled={disabled} {...controlProps('delete')}>
                        <TrashIcon size={16} />
                    </ActionIcon>
                </Tooltip>
            </WithControlsIcons>
        </UIConfirmPopover>
    </div>;
};
