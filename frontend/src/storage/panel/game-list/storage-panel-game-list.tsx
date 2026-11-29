import { Text } from '@mantine/core';
import { useLocalStorage } from '@mantine/hooks';
import { ArrowDown01Icon, BoxIcon, FolderSearchIcon, ScanSearchIcon, SortDescIcon } from 'lucide-react';
import React from 'react';
import type { SaveInfosDTO } from '../../../data/sdk/model';
import { useSaveInfosGetAll } from '../../../data/sdk/save-infos/save-infos.gen';
import { useSettingsGet } from '../../../data/sdk/settings/settings.gen';
import { useStaticData } from '../../../hooks/use-static-data';
import { getGameInfos } from '../../../pokedex/details/util/get-game-infos';
import { Route } from '../../../routes/storage';
import { SavesUploadButton } from '../../../saves/saves-upload-popover/saves-upload-button';
import { useTranslate } from '../../../translate/i18n';
import { UIButton } from '../../../ui/form/button/ui-button';
import type { UISelectItem } from '../../../ui/form/select/ui-select';
import { UIStoragePanelGameList, type UIGameData } from '../../../ui/storage/storage-panel/game-list/ui-storage-panel-game-list';
import { filterIsDefined } from '../../../util/filter-is-defined';
import { UIStoragePickerMenu } from '../../../ui/storage/storage-panel/game-list/ui-storage-picker-menu';
import { getEntityContextGenerationName } from '../../../data/util/get-entity-context-generation-name';
import listClasses from '../../../ui/storage/storage-panel/game-list/ui-storage-panel-game-list.module.css';
import { useFilteredBoxes } from '../hooks/use-filtered-boxes';
import { BankContext } from '../../bank/bank-context';
import { useCurrentStorage, useOtherStorage } from '../storage-panel-context';
import { GameExpanded } from './game-expanded';
import { GamePkvaultExpanded } from './game-pkvault-expanded';

type SavesSort = 'last-modified' | 'generation' | 'play-time';

const pkvaultStorageId = 'pkvault';

const sortFns: Record<SavesSort, (a: SaveInfosDTO, b: SaveInfosDTO) => number> = {
    'last-modified': (a, b) => a.lastWriteTime > b.lastWriteTime ? -1 : 1,
    'generation': (a, b) => {
        if (a.generation !== b.generation)
            return a.generation - b.generation;

        return a.displayedVersion - b.displayedVersion;
    },
    'play-time': (a, b) => b.playTimeInSeconds - a.playTimeInSeconds,
};

export const StoragePanelGameList: React.FC = () => {
    const { t } = useTranslate();

    const staticData = useStaticData();

    const settingsQuery = useSettingsGet();

    const { getStorage, setStorage } = useCurrentStorage();
    const otherStorage = useOtherStorage();
    const saveId = Route.useSearch({ select: (search) => getStorage(search.storages)?.saveId });
    const navigate = Route.useNavigate();

    const saveInfosQuery = useSaveInfosGetAll();

    const pkvaultBoxesQuery = useFilteredBoxes(null);

    const bankName = BankContext.useSelectedBankBoxes().data?.selectedBank.name;

    const value = saveId !== undefined
        ? saveId?.toString() ?? pkvaultStorageId
        : '';

    const disabledPkvault = Route.useSearch({
        select: (search) => {
            if (value === pkvaultStorageId)
                return false;

            return pkvaultBoxesQuery.isPending
                || (otherStorage.getStorage(search.storages)?.saveId === null && pkvaultBoxesQuery.data?.data.length === 1);
        }
    });

    // the storage open in the other panel gets a small tag in the list ('' = none)
    const otherValue = Route.useSearch({
        select: (search) => {
            const otherSaveId = otherStorage.getStorage(search.storages)?.saveId;
            if (otherSaveId === undefined)
                return '';
            return otherSaveId?.toString() ?? pkvaultStorageId;
        },
    });

    const sortData: UISelectItem<SavesSort>[] = [
        {
            value: 'last-modified',
            label: t('storage.games.sort.last-modified'),
            icon: <SortDescIcon />,
        },
        {
            value: 'generation',
            label: t('storage.games.sort.generation'),
            icon: <ArrowDown01Icon />,
        },
        {
            value: 'play-time',
            label: t('storage.games.sort.play-time'),
            icon: <SortDescIcon />,
        },
    ];

    const [ search, setSearch ] = React.useState('');

    const [ savesSort, setSavesSort ] = useLocalStorage<SavesSort>({
        key: 'saves-sort',
        defaultValue: 'last-modified',
    });

    if (!saveInfosQuery.data) {
        return null;
    }

    const allSaveInfos = Object.values(saveInfosQuery.data.data)
        .filter(filterIsDefined)
        .sort(sortFns[ savesSort ]);

    // search by game name (Emerald...) or trainer name
    const searchValue = search.trim().toLowerCase();
    const saveInfos = searchValue
        ? allSaveInfos.filter(({ displayedVersion, trainerName }) => [ staticData.versions[ displayedVersion ]?.name ?? '', trainerName ]
            .some(text => text.toLowerCase().includes(searchValue)))
        : allSaveInfos;

    const onChange = (id: string) => {
        const saveId = id === pkvaultStorageId ? null : Number(id);

        navigate({
            search: (search) => {
                return {
                    ...search,
                    storages: setStorage(search.storages, { saveId }),
                };
            },
        });
    };

    return <UIStoragePanelGameList
        value={value}
        data={[
            {
                id: pkvaultStorageId,
                imgSrc: '/logo.svg',
                label: 'PKVault',
                disabled: disabledPkvault,
                sub: bankName && `${t('storage.picker.bank')}: ${bankName}`,
            },
            ...saveInfos.map(({ id, displayedVersion, duplicates, trainerName, tid, context }): UIGameData => ({
                id: id.toString(),
                sub: [ `${t('save.ot')} ${trainerName}`, `${t('details.tid')} ${tid}`, getEntityContextGenerationName(context, true) ].join(' · '),
                imgSrc: getGameInfos(displayedVersion).img,
                label: staticData.versions[ displayedVersion ]?.name ?? '',
                hasDuplicates: duplicates.length > 0,
            })),
        ]}
        onChange={onChange}
        expanded={value === '' ? true : undefined}
        sortValue={savesSort}
        sortData={sortData}
        onSortChange={(v: SavesSort) => setSavesSort(v)}
        hideSort={allSaveInfos.length === 0}
        search={search}
        onSearchChange={setSearch}
        empty={allSaveInfos.length === 0 && <div className={listClasses.empty}>
            <BoxIcon className={listClasses.emptyIcon} />
            <Text fw={700}>{t('storage.games.empty.title')}</Text>
            <span className={listClasses.emptyText}>{t('storage.games.empty.description')}</span>
        </div>}
        renderHoverCard={({ item, selected }, { reduce }) => item.id === pkvaultStorageId
            ? <GamePkvaultExpanded
                {...item}
                onSelect={() => {
                    if (!selected)
                        onChange(item.id);
                    reduce();
                }}
            />
            : <GameExpanded
                {...item}
                onSelect={() => {
                    if (!selected)
                        onChange(item.id);
                    reduce();
                }}
            />}
        renderMenu={(data, { reduce }) => <UIStoragePickerMenu
            items={data.map(({ item, selected }) => {
                const save = saveInfosQuery.data?.data[ item.id ];
                return {
                    id: item.id,
                    label: item.label,
                    imgSrc: item.imgSrc,
                    selected,
                    disabled: item.disabled,
                    sub: save
                        ? [
                            `${t('save.ot')} ${save.trainerName}`,
                            `${t('details.tid')} ${save.tid}`,
                            getEntityContextGenerationName(save.context, true),
                        ].join(' · ')
                        : t('pkvault.description'),
                    onSelect: () => {
                        if (!selected)
                            onChange(item.id);
                        reduce();
                    },
                };
            })}
            onManage={() => navigate({ to: '/saves' })}
        />}
        renderExpanded={(data, { reduce }) => data.map(({ item, selected }) =>
            item.id === pkvaultStorageId
                ? <GamePkvaultExpanded
                    key={item.id}
                    {...item}
                    layout='row'
                    badge={otherValue === item.id && t('storage.games.other-panel')}
                    disabled={item.disabled}
                    selected={selected}
                    onSelect={item.disabled
                        ? undefined
                        : (() => {
                            onChange(item.id);
                            reduce();
                        })}
                />
                : <GameExpanded
                    key={item.id}
                    {...item}
                    layout='row'
                    badge={otherValue === item.id && t('storage.games.other-panel')}
                    selected={selected}
                    disabled={item.disabled}
                    onSelect={item.disabled
                        ? undefined
                        : (() => {
                            onChange(item.id);
                            reduce();
                        })}
                />)}
        createActions={<>
            <UIButton
                name='discover-saves-panel'
                controlLabel={t('discovery.action.open')}
                onClick={() => navigate({ to: '/saves/discovery' })}
                leftSection={<ScanSearchIcon />}
                variant='default'
            >
                {t('discovery.action.open')}
            </UIButton>

            {!settingsQuery.data?.data.canUploadSaves
                ? <UIButton
                    name='add-game-path'
                    controlLabel={t('settings.form.saves.add-path')}
                    onClick={() => navigate({ to: '/settings' })}
                    leftSection={<FolderSearchIcon />}
                    variant='default'
                >
                    {t('settings.form.saves.add-path')}
                </UIButton>
                : <>
                    <SavesUploadButton
                        disabledLabel={t('action.not-possible')}
                        variant='default'
                    />

                    <UIButton
                        name='add-game-path'
                        controlLabel={t('saves.action.add-path')}
                        onClick={() => navigate({ to: '/settings' })}
                        leftSection={<FolderSearchIcon />}
                        variant='default'
                    >
                        {t('saves.action.add-path')}
                    </UIButton>
                </>}
        </>}
    />;
};
