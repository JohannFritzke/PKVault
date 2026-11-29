import { Card, Stack, Tabs, Text, Tooltip } from '@mantine/core';
import { ChevronDownIcon, PanelLeftIcon, SearchIcon } from 'lucide-react';
import type React from 'react';
import { useTranslate } from '../../../../translate/i18n';
import { UIExpandableTabs, type UIExpandableTabsProps } from '../../../expandable-tabs/ui-expandable-tabs';
import { UISelect, type UISelectItem } from '../../../form/select/ui-select';
import { UITextInput } from '../../../form/text-input/ui-text-input';
import { UIPokedexIcons } from '../../../pokedex/icons/ui-pokedex-icons';
import { useCurrentPanel } from '../../storage-content/context/ui-panel-context';
import classes from './ui-storage-panel-game-list.module.css';

export type UIGameData = {
    id: string;
    label: string;
    imgSrc: string;
    hasDuplicates?: boolean;
    disabled?: boolean;
    /** second line under the name in the panel picker (bank, or OT · TID · generation) */
    sub?: string;
};

export type UIStoragePanelGameListProps = Pick<UIExpandableTabsProps<UIGameData>, 'value' | 'data' | 'onChange' | 'renderExpanded' | 'expanded'> & {
    createActions: React.ReactNode;
    /** compact list shown when the picker is opened from the panel header (not the full panel list) */
    renderMenu?: UIExpandableTabsProps<UIGameData>[ 'renderExpanded' ];
    renderHoverCard: UIExpandableTabsProps<UIGameData>[ 'renderTab' ];
    sortValue: string;
    sortData: UISelectItem<string>[];
    /** hide the sort select (e.g. no saves to sort) */
    hideSort?: boolean;
    /** shown under the list when there is no save */
    empty?: React.ReactNode;
    /** search by save or trainer name, next to the sort select */
    search: string;
    onSearchChange: (value: string) => void;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    onSortChange: (value: any) => void;
};

export const UIStoragePanelGameList: React.FC<UIStoragePanelGameListProps> = ({
    value, data, onChange, renderExpanded, renderMenu, renderHoverCard, expanded, createActions, sortValue, sortData, onSortChange, hideSort, empty, search, onSearchChange,
}) => {
    const { t } = useTranslate();

    const { isInCurrentPanel } = useCurrentPanel();

    return <UIExpandableTabs
        id='games'
        level={2}
        controlsEnabled={isInCurrentPanel}
        controlsLabel={t('save.controls-label')}
        controlsDetailsLabel={t('save.controls-label-details')}
        className={classes.uiStoragePanelGameList}
        data-choosing={expanded === true || undefined}
        // nothing chosen yet: a placeholder instead of the storage tabs (hidden by CSS, gamepad still walks through them)
        left={expanded === true && <span className={classes.choose}>
            <PanelLeftIcon />
            {t('storage.games.choose')}
            <ChevronDownIcon />
        </span>}
        value={value}
        data={data}
        onChange={onChange}
        expanded={expanded}
        hideExpandButton
        overlay={expanded !== true}
        scoped={expanded !== true}
        renderTab={(params, opt) => <Tooltip key={params.item.id} label={renderHoverCard(params, opt)} color='transparent' disabled={params.selected}>
            <Tabs.Tab
                value={params.item.id} onClick={params.selected ? opt.toggle : opt.reduce} disabled={params.item.disabled}
                leftSection={<img src={params.item.imgSrc} height={16} />}
                rightSection={(params.item.hasDuplicates || params.selected) && <>
                    {params.item.hasDuplicates && <UIPokedexIcons.Duplicate />}
                    {/* the picker arrow lives inside the button */}
                    {params.selected && <ChevronDownIcon size={14} />}
                </>}
                py={8}
            >
                {params.selected && params.item.sub
                    ? <span className={classes.pickerTexts}>
                        <Text component='b' size='sm' textWrap='nowrap'>{params.item.label}</Text>
                        <Text span size='xs' c='dimmed' truncate>{params.item.sub}</Text>
                    </span>
                    : <Text component={params.selected ? 'b' : undefined} textWrap='nowrap'>{params.item.label}</Text>}
            </Tabs.Tab>
        </Tooltip>}
        renderExpanded={(data, opt) => expanded !== true && renderMenu ? renderMenu(data, opt) : <Card withBorder={false} bdrs={0} className={classes.expanded} data-expanded-overlay>
            {!hideSort && <Card.Section inheritPadding className={classes.sort}>
                <UITextInput
                    name='saves-search'
                    placeholder={t('storage.games.search')}
                    aria-label={t('storage.games.search')}
                    value={search}
                    onChange={e => onSearchChange(e.currentTarget.value)}
                    leftSection={<SearchIcon size={14} />}
                    className={classes.search}
                    __vars={() => ({
                        '--input-height': '25px',
                        '--input-size': '25px',
                    })}
                />

                <UISelect
                    name='saves-sort'
                    controlLabel={t('action.select')}
                    value={sortValue}
                    data={sortData}
                    onChange={onSortChange}
                    __vars={() => ({
                        '--input-height': '25px',
                        '--input-size': '25px',
                    })}
                    ml='auto'
                />
            </Card.Section>}

            {/* only the save list scrolls; upload / find actions stay visible below it */}
            <Card.Section inheritPadding className={classes.list}>
                <Stack gap={10}>
                    {renderExpanded?.(data, opt)}
                    {empty}
                </Stack>
            </Card.Section>

            <Card.Section withBorder inheritPadding className={classes.actions}>
                {createActions}
            </Card.Section>
        </Card>}
    />;
};
