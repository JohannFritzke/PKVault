import { Menu } from '@mantine/core';
import { ArrowRightIcon, CloudIcon, DownloadIcon, FolderIcon, FolderSearchIcon, InfoIcon, LockIcon, PackageOpenIcon, ScanSearchIcon, TrashIcon, XIcon } from 'lucide-react';
import React from "react";
import { HistoryContext } from '../context/history-context';
import { getApiFullUrl } from '../data/mutator/custom-instance';
import { DesktopMessageType, type GameVersion, SaveCloudState, SaveConflictKind, type SaveCloudStatusDTO, type SaveInfosDTO } from '../data/sdk/model';
import { getSaveInfosDownloadUrl, useSaveInfosDelete, useSaveInfosGetAll } from '../data/sdk/save-infos/save-infos.gen';
import { useSettingsGet } from '../data/sdk/settings/settings.gen';
import { useStorageGetActions } from '../data/sdk/storage/storage.gen';
import { withErrorCatcher } from '../error/with-error-catcher';
import { useStaticData } from '../hooks/use-static-data';
import { Route } from '../routes/saves';
import { SaveCloudButton, SaveCloudFooter } from '../saves/cloud/save-cloud';
import { getSaveCloudFooterTone } from '../saves/cloud/save-cloud-util';
import { DbConflictDialog, SaveConflictDialog, SaveFoundDialog } from '../saves/cloud/save-sync-dialogs';
import { useSaveSync } from '../saves/cloud/use-save-sync';
import { SaveCard } from '../saves/save-item/save-card';
import { getGameInfos } from '../pokedex/details/util/get-game-infos';
import { UISaveCard } from '../ui/saves/save-card/ui-save-card';
import { UISyncBanner } from '../ui/saves/sync/ui-sync-banner';
import { ActionIcon, Text } from '@mantine/core';
import { SaveDeleteDialog } from '../saves/save-item/save-delete-dialog';
import { SavesUploadButton } from '../saves/saves-upload-popover/saves-upload-button';
import { useDesktopMessage } from '../settings/globs-input/hooks/use-desktop-message';
import { useTranslate } from '../translate/i18n';
import { UIButton } from '../ui/form/button/ui-button';
import { UISavesContent } from '../ui/saves/ui-saves-content';
import { UISavesEmpty, UISavesHeader, UISavesScroll, UISavesSection } from '../ui/saves/ui-saves-layout';
import { filterIsDefined } from '../util/filter-is-defined';

export const SavesPage: React.FC = withErrorCatcher('default', () => {
  const { t } = useTranslate();

  const navigate = Route.useNavigate();

  const storageHistoryValue = HistoryContext.useValue()[ '/storage' ];

  const desktopMessage = useDesktopMessage();

  const staticData = useStaticData();
  const saveInfosQuery = useSaveInfosGetAll();
  const saveDeleteMutation = useSaveInfosDelete();
  const hasPendingActions = !!useStorageGetActions().data?.data.length;

  const settingsQuery = useSettingsGet();
  const settings = settingsQuery.data?.data;

  const [ toDelete, setToDelete ] = React.useState<SaveInfosDTO>();

  // cloud (docs/fork/save-sync.md)
  const sync = useSaveSync();
  const syncStatus = sync.status;
  const [ conflictSaveId, setConflictSaveId ] = React.useState<number>();
  const [ foundSaveId, setFoundSaveId ] = React.useState<number>();
  const [ dbDialogOpened, setDbDialogOpened ] = React.useState(false);
  const [ importDismissed, setImportDismissed ] = React.useState(false);

  const gameName = (version?: number) => (version !== undefined && staticData.versions[ version ]?.name) || '';

  const openCloudChoice = (save: SaveCloudStatusDTO) => save.state === SaveCloudState.FOUND
    ? setFoundSaveId(save.saveId)
    : setConflictSaveId(save.saveId);

  const conflictSave = conflictSaveId !== undefined ? sync.get(conflictSaveId) : undefined;
  const foundSave = foundSaveId !== undefined ? sync.get(foundSaveId) : undefined;

  const openBlocked = () => {
    if (syncStatus?.dbConflict) {
      setDbDialogOpened(true);
      return;
    }
    const packageSave = syncStatus?.saves.find(save => save.conflictKind === SaveConflictKind.PACKAGE);
    if (packageSave)
      setConflictSaveId(packageSave.saveId);
  };

  const isLoading = saveInfosQuery.isPending && saveInfosQuery.isEnabled;

  const generations = [ ...new Set(Object.values(staticData.versions).map(version => version.generation)) ].sort();

  const saveInfos = Object.values(saveInfosQuery.data?.data ?? {})
    .filter(filterIsDefined)
    .sort((a, b) => {
      return a.lastWriteTime > b.lastWriteTime ? -1 : 1;
    });

  const localIds = new Set(saveInfos.map(save => save.id));
  // R13: in the cloud, not loaded here, found in an emulator folder
  const foundSaves = (syncStatus?.saves ?? []).filter(save => save.state === SaveCloudState.FOUND && !localIds.has(save.saveId));
  const importedSaves = saveInfos.filter(save => sync.get(save.id)?.imported);
  const cloudCount = saveInfos.filter(save => {
    const state = sync.get(save.id)?.state;
    return state !== undefined && state !== SaveCloudState.OFF;
  }).length;

  const openDiscovery = () => navigate({ to: '/saves/discovery' });

  const openInStorage = (save: SaveInfosDTO) => navigate({
    to: '/storage',
    search: {
      storages: [
        storageHistoryValue?.search.storages?.[ 0 ] ?? { saveId: null },
        {
          saveId: save.id,
        }
      ],
    },
  });

  const discoverButton = (name: string) => <UIButton
    name={name}
    controlLabel={t('discovery.action.open')}
    onClick={openDiscovery}
    leftSection={<ScanSearchIcon />}
    variant='filled'
  >
    {t('discovery.action.open')}
  </UIButton>;

  return <UISavesContent>
    <UISavesScroll>
      <UISavesHeader
        title={t('header.saves')}
        description={<>
          {t('saves.subtitle')}
          {sync.enabled && saveInfos.length > 0 && <Text component='span' display='flex' size='sm' c='dimmed' mt={6} style={{ alignItems: 'center', gap: 6 }}>
            <CloudIcon size={14} /> {t('save-sync.summary', { count: cloudCount, total: saveInfos.length })}
          </Text>}
        </>}
        actions={<>
          {discoverButton('discover-saves')}

          <UIButton
            name='add-game-path'
            controlLabel={t('saves.action.add-folder')}
            onClick={() => navigate({
              to: '/settings'
            })}
            leftSection={<FolderSearchIcon />}
            variant='default'
          >
            {t('saves.action.add-folder')}
          </UIButton>

          {/* web / Docker only: the app cannot read files from the user's PC */}
          {settings?.canUploadSaves && <SavesUploadButton
            disabledLabel={t('action.not-possible')}
          />}
        </>}
      />

      {syncStatus?.saveBlocked && <UISyncBanner
        tone='attention'
        icon={<LockIcon />}
        title={t('save-sync.blocked.title')}
        text={t('save-sync.blocked.text')}
        actions={<UIButton
          name='save-sync-blocked-resolve'
          controlLabel={t('save-sync.action.resolve')}
          onClick={openBlocked}
          variant='default'
        >
          {t('save-sync.action.resolve')}
        </UIButton>}
      />}

      {!importDismissed && importedSaves.length > 0 && <UISyncBanner
        tone='default'
        icon={<InfoIcon />}
        title={t('save-sync.imported.title', { count: importedSaves.length })}
        text={t('save-sync.imported.text', { count: importedSaves.length, games: importedSaves.map(save => gameName(save.displayedVersion)).join(', ') })}
        actions={<>
          {desktopMessage.openFile && <UIButton
            name='save-sync-imported-open'
            controlLabel={t('saves.action.open-folder')}
            onClick={() => desktopMessage.openFile!({
              type: DesktopMessageType.OPEN_FOLDER,
              directoryOnly: false,
              basePath: importedSaves[ 0 ]?.path ?? '',
            })}
            leftSection={<FolderIcon />}
            variant='default'
          >
            {t('saves.action.open-folder')}
          </UIButton>}
          <ActionIcon variant='subtle' color='gray' size={32} aria-label={t('action.close')} title={t('action.close')} onClick={() => setImportDismissed(true)}>
            <XIcon />
          </ActionIcon>
        </>}
      />}

      {!isLoading && saveInfos.length === 0 && foundSaves.length === 0 && <UISavesEmpty
        icon={<PackageOpenIcon />}
        title={t('saves.empty.title')}
        description={t('saves.empty.description')}
        action={discoverButton('discover-saves-empty')}
      />}

      {generations.map(generation => {
        const saves = saveInfos
          .filter(save => save.generation === generation)
          .sort((s1, s2) => s1.displayedVersion - s2.displayedVersion);
        const found = foundSaves.filter(save => save.generation === generation);
        if (saves.length === 0 && found.length === 0) {
          return null;
        }

        const maxSpecies = Math.max(0, ...saves.map(save => staticData.versions[ save.displayedVersion ]?.maxSpeciesId ?? 0));

        const regions = staticData.generations[ generation ]?.regions ?? [];

        return <UISavesSection
          key={generation}
          title={t('saves.title', { generation })}
          regions={regions}
          count={t('saves.title.species', { maxSpecies })}
        >
          {saves.map(save => <SaveCard
            key={save.id}
            saveId={save.id}
            onSelect={() => openInStorage(save)}
            cloud={sync.get(save.id) && {
              save: sync.get(save.id)!,
              sync,
              onChoose: () => openCloudChoice(sync.get(save.id)!),
            }}
            menu={<>
              <Menu.Item leftSection={<ArrowRightIcon />} onClick={() => openInStorage(save)}>
                {t('saves.action.open-storage')}
              </Menu.Item>

              {desktopMessage.openFile
                ? <Menu.Item
                  leftSection={<FolderIcon />}
                  onClick={() => desktopMessage.openFile!({
                    type: DesktopMessageType.OPEN_FOLDER,
                    directoryOnly: false,
                    basePath: save.path
                  })}
                >
                  {t('saves.action.open-folder')}
                </Menu.Item>
                : <>
                  <Menu.Item
                    leftSection={<DownloadIcon />}
                    component='a'
                    target='__blank'
                    href={getApiFullUrl(getSaveInfosDownloadUrl(save.id))}
                  >
                    {t('saves.action.download')}
                  </Menu.Item>

                  <Menu.Divider />

                  <Menu.Item
                    color='red'
                    leftSection={<TrashIcon />}
                    disabled={!settings?.canUpdateSettings}
                    onClick={() => setToDelete(save)}
                  >
                    {t('saves.action.delete')}
                  </Menu.Item>
                </>}
            </>}
          />)}

          {found.map(save => <UISaveCard
            key={`found-${save.saveId}`}
            id={save.saveId.toString()}
            generation={t('saves.title', { generation })}
            label={gameName(save.version)}
            imgSrc={getGameInfos(save.version as GameVersion).img}
            path={save.foundPath ?? ''}
            ot={save.trainerName}
            tid={save.tid}
            cloud={<SaveCloudButton save={save} sync={sync} onChoose={() => openCloudChoice(save)} />}
            footer={<SaveCloudFooter save={save} sync={sync} onChoose={() => openCloudChoice(save)} />}
            footerTone={getSaveCloudFooterTone(save)}
            attention
          />)}
        </UISavesSection>;
      })}
    </UISavesScroll>

    <SaveConflictDialog
      save={conflictSave?.state === SaveCloudState.CONFLICT ? conflictSave : undefined}
      gameName={gameName(conflictSave?.version)}
      onClose={() => setConflictSaveId(undefined)}
      onChoose={sync.resolve}
    />

    <SaveFoundDialog
      save={foundSave?.state === SaveCloudState.FOUND ? foundSave : undefined}
      gameName={gameName(foundSave?.version)}
      onClose={() => setFoundSaveId(undefined)}
      onAnswer={sync.useFound}
    />

    <DbConflictDialog
      conflict={syncStatus?.dbConflict}
      opened={dbDialogOpened}
      onClose={() => setDbDialogOpened(false)}
      onChoose={sync.resolveDb}
    />

    <SaveDeleteDialog
      path={toDelete?.path}
      blocked={hasPendingActions}
      onClose={() => setToDelete(undefined)}
      onConfirm={async () => {
        if (!toDelete)
          return;
        await saveDeleteMutation.mutateAsync({
          params: { path: toDelete.path },
        });
        setToDelete(undefined);
      }}
    />
  </UISavesContent>;
});
