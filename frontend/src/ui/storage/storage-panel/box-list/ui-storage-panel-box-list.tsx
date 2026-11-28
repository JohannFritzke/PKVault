import { ActionIcon, Divider, Group, Menu, Text, Tooltip } from '@mantine/core';
import { BackpackIcon, BoxIcon, CalendarSyncIcon, ChevronLeftIcon, ChevronRightIcon, CirclePlusIcon, EllipsisVerticalIcon, SortDescIcon } from 'lucide-react';
import React from 'react';
import type { BoxType } from '../../../../data/sdk/model';
import { useTranslate } from '../../../../translate/i18n';
import { UIExpandableTabs, type UIExpandableTabsData, type UIExpandableTabsProps } from '../../../expandable-tabs/ui-expandable-tabs';
import { UIActionIcon } from '../../../form/button/ui-action-icon';
import { useMoveContext } from '../../../interaction/move/context/use-move-context';
import { useSelectContextActions } from '../../../interaction/select/context/use-select-context';
import { useStorageMode, useStorageModeContext } from '../../../inventory/context/storage-mode-context';
import { UIMenu } from '../../../popover/ui-menu';
import { UIPopover } from '../../../popover/ui-popover';
import { useCurrentPanel } from '../../storage-content/context/ui-panel-context';
import classes from './ui-storage-panel-box-list.module.css';

export type UIBoxData = UIExpandableTabsData & {
    type: BoxType;
};

export type UIStoragePanelBoxListProps = Pick<UIExpandableTabsProps<UIBoxData>, 'value' | 'data' | 'renderTab' | 'renderExpanded'> & {
    onSelect: (id: string) => void;
    /** box open in the other panel: ‹ › skip it */
    disabledId?: string;
    onCreate?: () => unknown;
    advancedActionSort: React.ReactNode;
    advancedDexSync: React.ReactNode;
    openModeTooltip?: boolean;
};

export const UIStoragePanelBoxList: React.FC<UIStoragePanelBoxListProps> = ({
    value, data, renderTab, renderExpanded, onSelect, disabledId, onCreate, advancedActionSort, advancedDexSync, openModeTooltip
}) => {
    const { t } = useTranslate();

    const { isInCurrentPanel } = useCurrentPanel();

    const { clear } = useSelectContextActions();

    const { useStorageModeStore } = useStorageModeContext();
    const storageMode = useStorageMode().state;

    const enableStorageMode = useMoveContext().useMoveStore(s => s.state.status === 'idle');

    const storageModeIcon = storageMode === 'inventory'
        ? <BackpackIcon style={{ flexShrink: 0 }} />
        : <BoxIcon style={{ flexShrink: 0 }} />;

    const selectable = data.filter(item => item.id === value || item.id !== disabledId);
    const currentIndex = selectable.findIndex(item => item.id === value);
    const prev = currentIndex > 0 ? selectable[ currentIndex - 1 ] : undefined;
    const next = currentIndex > -1 ? selectable[ currentIndex + 1 ] : undefined;

    return <Group align='flex-start' wrap='nowrap'>
        <UIExpandableTabs<UIBoxData>
            id='boxes'
            level={1}
            controlsEnabled={isInCurrentPanel}
            controlsLabel={t('storage.box.controls-label')}
            controlsDetailsLabel={t('storage.box.controls-label-details')}
            className={classes.uiStoragePanelBoxList}
            variant='pills'
            radius={4}
            hideExpandButton
            overlay
            centerClassName={classes.center}
            value={value}
            data={data}
            onChange={onSelect}
            left={enableStorageMode
                ? <Tooltip label={t('storage.mode.switch')} position='bottom-start' opened={openModeTooltip} withArrow arrowSize={6}>
                    <UIActionIcon
                        name='storage-mode'
                        controlLabel={t('action.select')}
                        onClick={() => {
                            clear();
                            useStorageModeStore.getState().dispatch(storageMode === 'default' ? 'inventory' : 'default');
                        }}
                        variant={storageMode === 'inventory' ? 'filled' : 'default'}
                        color={storageMode === 'inventory' ? 'violet.9' : undefined}
                        size={24}
                    >
                        {storageModeIcon}
                    </UIActionIcon>
                </Tooltip>
                : storageModeIcon}
            middleLeft={<UIActionIcon
                name='box-prev'
                controlLabel={t('storage.box.prev')}
                onClick={prev && (() => onSelect(prev.id))}
                disabled={!prev}
                variant='default'
                size={28}
            >
                <ChevronLeftIcon />
            </UIActionIcon>}
            middleRight={<UIActionIcon
                name='box-next'
                controlLabel={t('storage.box.next')}
                onClick={next && (() => onSelect(next.id))}
                disabled={!next}
                variant='default'
                size={28}
            >
                <ChevronRightIcon />
            </UIActionIcon>}
            renderTab={renderTab}
            renderExpanded={(data, opt) => <div className={classes.expanded} data-expanded-overlay>
                {renderExpanded?.(data, opt)}

                {onCreate && <div className={classes.create}><Tooltip label={t('storage.box.create')}>
                    <UIActionIcon
                        name='create-box'
                        controlLabel={t('storage.box.create')}
                        variant='default'
                        size='xl'
                        w='100%'
                        onClick={onCreate}
                    >
                        <CirclePlusIcon />
                    </UIActionIcon>
                </Tooltip></div>}
            </div>}
            right={<>
                <Divider orientation="vertical" h='1lh' />

                <UIMenu
                    position="bottom-end"
                    closeOnItemClick={false}
                    closeOnClickOutside
                    dropdown={<>
                        <UIPopover
                            position='right-start'
                            dropdown={advancedActionSort}
                            dropdownProps={{ w: 350 }}
                            nested
                        >
                            <Menu.Item leftSection={<SortDescIcon />} fz='md'>
                                <Text>
                                    {t('storage.box.advanced.sort')}
                                </Text>
                            </Menu.Item>
                        </UIPopover>

                        <UIPopover
                            position='right-start'
                            dropdown={advancedDexSync}
                            dropdownProps={{ w: 350 }}
                            nested
                        >
                            <Menu.Item leftSection={<CalendarSyncIcon />} fz='md'>
                                <Text>
                                    {t('storage.box.advanced.dex-sync')}
                                </Text>
                            </Menu.Item>
                        </UIPopover>
                    </>}
                >
                    <ActionIcon variant='subtle' size='sm' p='xs' color='currentcolor'>
                        <EllipsisVerticalIcon />
                    </ActionIcon>
                </UIMenu>

            </>}
        />
    </Group>
};
