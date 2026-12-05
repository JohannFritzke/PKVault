import { Stack, Text } from '@mantine/core';
import type React from 'react';
import { BoxType, Gender, type PkmBaseDTO } from '../../../data/sdk/model';
import { useSaveInfosGetAll } from '../../../data/sdk/save-infos/save-infos.gen';
import { useStorageGetBoxes } from '../../../data/sdk/storage/storage.gen';
import { useStaticData } from '../../../hooks/use-static-data';
import { SpeciesImg } from '../../../img/species-img';
import { useTranslate } from '../../../translate/i18n';
import { UIButton } from '../../../ui/form/button/ui-button';
import { UISpriteSizeWrapper } from '../../../ui/sprite-img/ui-sprite-size-wrapper';
import { useOpenInStorage, useOwnedPkms } from '../hooks/use-owned-pkms';
import classes from './pokedex-details-owned.module.css';

export type PokedexDetailsOwnedProps = {
    saveId: number | null;
    species: number;
    speciesName: string;
};

export const PokedexDetailsOwned: React.FC<PokedexDetailsOwnedProps> = ({ saveId, species, speciesName }) => {
    const { t } = useTranslate();

    const staticData = useStaticData();

    const { pkms } = useOwnedPkms(saveId, species);
    const openInStorage = useOpenInStorage(saveId);

    const boxes = useStorageGetBoxes().data?.data ?? [];
    const savesInfos = useSaveInfosGetAll().data?.data ?? {};
    const saveInfos = saveId ? savesInfos[ saveId ] : undefined;
    const saveName = saveInfos ? `${staticData.versions[ saveInfos.version ]?.name ?? ''} (${saveInfos.trainerName})` : '';

    const getWhere = (pkm: PkmBaseDTO) => !saveId
        ? t('details.location.storage', { box: boxes.find(box => box.idInt === pkm.boxId)?.name ?? `#${pkm.boxId + 1}`, slot: pkm.boxSlot + 1 })
        : pkm.boxId === BoxType.Party
            ? t('details.location.save-party', { save: saveName, slot: pkm.boxSlot + 1 })
            : t('details.location.save', { save: saveName, box: pkm.boxId + 1, slot: pkm.boxSlot + 1 });

    if (pkms.length === 0)
        return <Text size='sm' c='dimmed'>{t('dex.details.owned.empty', { species: speciesName })}</Text>;

    return <Stack gap='sm'>
        <Text size='sm' c='dimmed'>{t('dex.details.owned.help')}</Text>

        <UISpriteSizeWrapper component='div' speciesSize='sm' itemSize='1lh' className={classes.grid}>
            {pkms.map(pkm => <UIButton
                key={pkm.id}
                name={`dex-owned-${pkm.id}`}
                controlLabel={t('dex.details.open-storage')}
                variant='default'
                className={classes.card}
                onClick={() => openInStorage(pkm)}
            >
                <span className={classes.sprite}>
                    <SpeciesImg species={species} context={pkm.context} form={pkm.form} isFemale={pkm.gender === Gender.Female}
                        isShiny={pkm.isShiny} isEgg={pkm.isEgg} isShadow={pkm.isShadow} />
                </span>
                <span className={classes.text}>
                    <Text component='strong' size='sm' truncate>{pkm.nickname} · {t('details.level')} {pkm.level}</Text>
                    <span className={classes.where}>{getWhere(pkm)}</span>
                </span>
            </UIButton>)}
        </UISpriteSizeWrapper>
    </Stack>;
};
