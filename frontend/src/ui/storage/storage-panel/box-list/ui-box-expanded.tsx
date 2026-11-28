import { ActionIcon, Button, Group, SimpleGrid, Stack, Text, type ButtonProps } from '@mantine/core';
import { PenIcon, TrashIcon } from 'lucide-react';
import React from 'react';
import type { UIExpandableTabsData } from '../../../expandable-tabs/ui-expandable-tabs';
import { WithControlsIcons } from '../../../interaction/controls/icons/with-controls-icons';
import { getSelectControl } from '../../../interaction/focus-controls/common-controls/select-controls';
import { useFocusControls } from '../../../interaction/focus-controls/use-focus-controls';
import { UIConfirmPopover } from '../../../popover/ui-confirm-popover';
import { UIPopover } from '../../../popover/ui-popover';
import { useCurrentPanel } from '../../storage-content/context/ui-panel-context';
import { getBoxColumns } from '../get-box-columns';
import classes from './ui-box-expanded.module.css';
import { useTranslate } from '../../../../translate/i18n';
import { clsx } from 'clsx';

export type UIBoxExpandedProps = UIExpandableTabsData & {
    slotsStates: boolean[];
    selected: boolean;
    onSelect?: () => void;
    onDelete?: () => void;
    color?: ButtonProps[ 'color' ];
    editDropdown: React.ReactNode;
};

export const UIBoxExpanded: React.FC<UIBoxExpandedProps> = ({
    id, label, selected, slotsStates, onSelect, onDelete, color, editDropdown
}) => {
    const { t } = useTranslate();

    const panel = useCurrentPanel();

    const cols = getBoxColumns(slotsStates.length);

    const selectDisabled = selected || !onSelect;
    const editDisabled = !editDropdown;
    const deleteDisabled = selected || !onDelete;

    const { focusProps, controlProps, controlIcons } = useFocusControls({
        scopeNodeId: `box-expanded-${id}-actions`,
        focusOnMount: selected,
        onFocus: () => {
            panel.normalizeCurrentPanel();
        },
        controls: [
            !selectDisabled && getSelectControl({
                label: t('action.select'),
                action: () => {
                    onSelect();
                },
            }),
            !editDisabled && {
                name: 'edit' as const,
                label: t('storage.actions.edit'),
                triggers: {
                    mouse: {
                        type: 'mouse',
                        values: [ 'left-click' ],
                    },
                    gamepad: {
                        type: 'gamepad',
                        values: [ 'X' ],
                    },
                },
                spread: false,
            },
            !deleteDisabled && {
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
            },
        ],
    });

    return <Group className={clsx(
        classes.uiBoxExpanded,
        selected && classes.selected
    )} gap='xs' align='stretch'>
        <WithControlsIcons placement='out' icons={controlIcons('open')} className={classes.main}>
            <Button
                className={clsx(
                    classes.button,
                    color && classes.withColor,
                )}
                variant='default'
                c={color}
                {...focusProps}
                {...controlProps('open')}
                px='xs'
                py={6}
            >
                <Stack gap={4} w='100%'>
                    <Text component={selected ? 'b' : undefined} size='sm' truncate ta='center'>{label}</Text>

                    <div className={classes.slotsArea}>
                    <SimpleGrid
                        className={classes.slotsContainer}
                        cols={cols ?? 6}
                        spacing={2}
                        p={4}
                        w='fit-content'
                        mx='auto'
                    >
                        {slotsStates.map((state, i) => <span
                            key={i}
                            data-enabled={state || undefined}
                        />)}
                    </SimpleGrid>
                    </div>
                </Stack>
            </Button>
        </WithControlsIcons>

        {/* only the buttons that can be used (save boxes can't be edited nor deleted) */}
        {(!editDisabled || !deleteDisabled) && <ActionIcon.Group orientation="vertical">
            {!editDisabled && <UIPopover
                dropdown={editDropdown}
            >
                <WithControlsIcons placement='out' icons={controlIcons('edit')}>
                    <ActionIcon color='blue' {...controlProps('edit')} style={deleteDisabled ? undefined : {
                        borderBottomLeftRadius: 0,
                        borderBottomRightRadius: 0,
                    }}>
                        <PenIcon />
                    </ActionIcon>
                </WithControlsIcons>
            </UIPopover>}

            {!deleteDisabled && <UIConfirmPopover
                label={t('action.delete')}
                color='red'
                action={onDelete}
            >
                <WithControlsIcons placement='out' icons={controlIcons('delete')}>
                    <ActionIcon color='red' {...controlProps('delete')} style={editDisabled ? undefined : {
                        borderTopLeftRadius: 0,
                        borderTopRightRadius: 0,
                    }}>
                        <TrashIcon />
                    </ActionIcon>
                </WithControlsIcons>
            </UIConfirmPopover>}
        </ActionIcon.Group>}
    </Group>;
};
