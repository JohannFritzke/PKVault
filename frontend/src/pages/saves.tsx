import { Menu } from '@mantine/core';
import { ArrowRightIcon, DownloadIcon, FolderIcon, FolderSearchIcon, PackageOpenIcon, ScanSearchIcon, TrashIcon } from 'lucide-react';
import React from "react";
import { HistoryContext } from '../context/history-context';
import { getApiFullUrl } from '../data/mutator/custom-instance';
import { DesktopMessageType, type SaveInfosDTO } from '../data/sdk/model';
import { getSaveInfosDownloadUrl, useSaveInfosDelete, useSaveInfosGetAll } from '../data/sdk/save-infos/save-infos.gen';
import { useSettingsGet } from '../data/sdk/settings/settings.gen';
import { useStorageGetActions } from '../data/sdk/storage/storage.gen';
import { withErrorCatcher } from '../error/with-error-catcher';
import { useStaticData } from '../hooks/use-static-data';
import { Route } from '../routes/saves';
import { SaveCard } from '../saves/save-item/save-card';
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

  const isLoading = saveInfosQuery.isPending && saveInfosQuery.isEnabled;

  const generations = [ ...new Set(Object.values(staticData.versions).map(version => version.generation)) ].sort();

  const saveInfos = Object.values(saveInfosQuery.data?.data ?? {})
    .filter(filterIsDefined)
    .sort((a, b) => {
      return a.lastWriteTime > b.lastWriteTime ? -1 : 1;
    });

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
        description={t('saves.subtitle')}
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

      {!isLoading && saveInfos.length === 0 && <UISavesEmpty
        icon={<PackageOpenIcon />}
        title={t('saves.empty.title')}
        description={t('saves.empty.description')}
        action={discoverButton('discover-saves-empty')}
      />}

      {generations.map(generation => {
        const saves = saveInfos
          .filter(save => save.generation === generation)
          .sort((s1, s2) => s1.displayedVersion - s2.displayedVersion);
        if (saves.length === 0) {
          return null;
        }

        const maxSpecies = Math.max(...saves.map(save => staticData.versions[ save.displayedVersion ]?.maxSpeciesId ?? 0));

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
        </UISavesSection>;
      })}
    </UISavesScroll>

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
