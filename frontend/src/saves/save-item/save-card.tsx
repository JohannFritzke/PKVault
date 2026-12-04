import type React from 'react';
import { EntityContext, type SaveCloudStatusDTO } from '../../data/sdk/model';
import { useSaveInfosGetAll } from '../../data/sdk/save-infos/save-infos.gen';
import { getEntityContextGenerationName } from '../../data/util/get-entity-context-generation-name';
import { useStaticData } from '../../hooks/use-static-data';
import { getGameInfos } from '../../pokedex/details/util/get-game-infos';
import { UISaveCard, type UISaveCardProps } from '../../ui/saves/save-card/ui-save-card';
import { renderDate } from '../../util/render-date-time';
import { SaveCloudBadges, SaveCloudButton, SaveCloudFooter } from '../cloud/save-cloud';
import { getSaveCloudFooterTone } from '../cloud/save-cloud-util';
import type { SaveSync } from '../cloud/use-save-sync';
import { SaveItemEdit } from './save-item-edit';

type SaveCardProps = Pick<UISaveCardProps, 'onSelect' | 'menu'> & {
    saveId: number;
    /** Cloud state of this save (logged in only). */
    cloud?: {
        save: SaveCloudStatusDTO;
        sync: SaveSync;
        onChoose: () => void;
    };
};

export const SaveCard: React.FC<SaveCardProps> = ({ saveId, onSelect, menu, cloud }) => {
    const staticData = useStaticData();

    const saveInfosQuery = useSaveInfosGetAll();

    const loading = saveInfosQuery.isPending && saveInfosQuery.isEnabled;

    const save = saveInfosQuery.data?.data[ saveId ];
    if (!save) {
        return null;
    }

    const versionObj = staticData.versions[ save.displayedVersion ];

    const hasDuplicates = save.duplicates.length > 0;
    const hasEdit = (versionObj && !versionObj.isGameVersion) || hasDuplicates;

    return <UISaveCard
        id={save.id.toString()}
        generation={getEntityContextGenerationName(save.context ?? EntityContext.None, true)}
        label={versionObj?.name}
        imgSrc={getGameInfos(save.displayedVersion).img}
        path={save.path}
        ot={save.trainerName}
        otGender={save.trainerGender}
        tid={save.tid}
        language={staticData.languages[ save.language ]}
        caughtCount={save.dexCaughtCount}
        ownedCount={save.ownedCount}
        shinyCount={save.shinyCount}
        playTime={save.playTime}
        loading={loading}
        hasDuplicates={hasDuplicates}
        onSelect={onSelect}
        editDropdown={hasEdit && <SaveItemEdit saveId={save.id} />}
        modified={renderDate(new Date(save.lastWriteTime))}
        menu={menu}
        cloud={cloud && <SaveCloudButton {...cloud} />}
        badges={cloud && <SaveCloudBadges save={cloud.save} />}
        footer={cloud && <SaveCloudFooter {...cloud} />}
        footerTone={cloud && getSaveCloudFooterTone(cloud.save)}
        attention={cloud && getSaveCloudFooterTone(cloud.save) === 'attention'}
    />;
};
