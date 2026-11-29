import { Alert, Box, Group, NumberFormatter, SimpleGrid, Stack, Text } from '@mantine/core';
import sectionClasses from '../../ui/storage/storage-details/content/ui-details-facts.module.css';
import { AlertCircleIcon, ExternalLinkIcon, InfoIcon, MapPinIcon } from 'lucide-react';
import React from 'react';
import { usePkmAttachState } from '../../data/hooks/use-pkm-attach-state';
import { usePkmIndex } from '../../data/hooks/use-pkm-index';
import { usePkmLegality } from '../../data/hooks/use-pkm-legality';
import { usePkmVariantAttach } from '../../data/hooks/use-pkm-variant-attach';
import { BoxType, PKMLoadError, type PkmSaveDTO, type PkmVariantDTO } from '../../data/sdk/model';
import { useSaveInfosGetAll } from '../../data/sdk/save-infos/save-infos.gen';
import { useStorageGetBoxes } from '../../data/sdk/storage/storage.gen';
import { withErrorCatcher } from '../../error/with-error-catcher';
import { useStaticData } from '../../hooks/use-static-data';
import { ItemImg } from '../../img/item-img';
import { Route } from '../../routes/storage';
import { useTranslate } from '../../translate/i18n';
import { UIPathLine } from '../../ui/path/ui-path-line';
import { UIPokedexIcons } from '../../ui/pokedex/icons/ui-pokedex-icons';
import { UIGameImg } from '../../ui/sprite-img/ui-game-img';
import { UIContest } from '../../ui/storage/storage-details/content/cosmetic/ui-contest';
import { UIDetailsContentCosmetic } from '../../ui/storage/storage-details/content/cosmetic/ui-details-content-cosmetic';
import { UIDetailsMoveCards } from '../../ui/storage/storage-details/content/moves/ui-details-move-cards';
import { UIDetailsContentOrigin } from '../../ui/storage/storage-details/content/origin/ui-details-content-origin';
import { UIDetailsContentStats } from '../../ui/storage/storage-details/content/stats/ui-details-content-stats';
import { UIDetailsStatsRow, type UIDetailsStatName, type UIDetailsStatsRowProps } from '../../ui/storage/storage-details/content/stats/ui-details-stats-row';
import { UIDetailsStatsTotalRow } from '../../ui/storage/storage-details/content/stats/ui-details-stats-total-row';
import { UIDetailsContent, type UIDetailsContentProps } from '../../ui/storage/storage-details/content/ui-details-content';
import { UIDetailsFacts } from '../../ui/storage/storage-details/content/ui-details-facts';
import { UISpriteSizeWrapper } from '../../ui/sprite-img/ui-sprite-size-wrapper';
import { UIDetailsInfoBox, UIDetailsInfoBoxes } from '../../ui/storage/storage-details/content/ui-details-info-box';
import { switchUtilRequired } from '../../util/switch-util';
import { useCurrentStorage } from '../panel/storage-panel-context';
import { DetailsHistory } from './details-history';
import { MoveItem } from './move-item/move-item';
import { Ribbon } from './ribbon/ribbon';

const isVariant = (pkm: PkmVariantDTO | PkmSaveDTO) => 'filepath' in pkm;

export const DetailsContent: React.FC = withErrorCatcher('default', () => {
    const { t } = useTranslate();

    const staticData = useStaticData();

    const { getSelected } = useCurrentStorage();
    const selectedSaveId = Route.useSearch({ select: search => getSelected(search.selected)?.saveId }) ?? null;
    const selectedId = Route.useSearch({ select: search => getSelected(search.selected)?.id });

    const pkmIndexQuery = usePkmIndex(selectedSaveId, data => data.data.byId[ selectedId ?? '' ]);
    const pkm = pkmIndexQuery.data;

    const getPkmVariantAttach = usePkmVariantAttach();

    const pkmLegalityQuery = usePkmLegality(selectedId, selectedSaveId ?? undefined);
    const pkmLegality = pkmLegalityQuery.data?.data;

    const boxes = useStorageGetBoxes().data?.data ?? [];
    const savesInfos = useSaveInfosGetAll().data?.data ?? {};

    const attachStateQuery = usePkmAttachState(selectedSaveId, selectedId);
    const attachState = attachStateQuery.data;

    if (!pkm || !pkmLegality)
        return null;

    const boxName = isVariant(pkm) ? boxes.find(box => box.idInt === pkm.boxId)?.name : undefined;
    const saveInfos = !isVariant(pkm) && selectedSaveId ? savesInfos[ selectedSaveId ] : undefined;
    const saveName = saveInfos && `${staticData.versions[ saveInfos.version ]?.name ?? ''} (${saveInfos.trainerName})`;

    const natureObj = pkm.nature === undefined ? undefined : staticData.natures[ pkm.nature ];

    const totalStats = pkm.stats.reduce((acc, stat) => acc + stat, 0);
    const totalIvs = pkm.iVs.reduce((acc, iv) => acc + iv, 0);
    const totalEvs = pkm.eVs.reduce((acc, ev) => acc + ev, 0);

    const statNames = [ t('details.stats.hp'), t('details.stats.atk'), t('details.stats.def'), t('details.stats.spa'), t('details.stats.spd'), t('details.stats.spe') ];
    const maxIv = staticData.versions[ pkm.contextVersion ]?.maxIV;
    const maxEvTotal = pkm.generation > 2 ? 510 : 65535 * 6;
    // "+Atk −Spe" (stat indexes start at 1, 0 = none)
    const natureUp = natureObj?.increasedStatIndex ?? 0;
    const natureDown = natureObj?.decreasedStatIndex ?? 0;
    const natureEffect = natureUp && natureDown && natureUp !== natureDown
        ? `+${statNames[ natureUp - 1 ] ?? ''} −${statNames[ natureDown - 1 ] ?? ''}`
        : undefined;

    const issues: React.ReactNode[] = [
        isVariant(pkm) && pkm.isExternal && <Alert
            variant='default' title={<Group wrap='nowrap'>
                <InfoIcon />
                {t('details.external-pkm-file.title')}
            </Group>}
        >
            <ExternalLinkIcon />{' '}
            {t('details.external-pkm-file.1')}
            <UIPathLine>{pkm.filepathAbsolute}</UIPathLine>
            <br />
            {t('details.external-pkm-file.2')}
        </Alert>,
        !pkm.isEnabled && <Alert variant='outline' color='red'
            title={<Group wrap='nowrap'>
                <AlertCircleIcon />
                {t('details.is-disabled.title')}
            </Group>}
        >
            {t('details.is-disabled')}
        </Alert>,
        isVariant(pkm) && pkm.loadError && <Alert
            variant='outline' color='red'
            title={<Group wrap='nowrap'>
                <AlertCircleIcon />
                {t('details.load-error.title')}
            </Group>}
        >
            {pkm.loadError && t('details.load-error', {
                loadError: switchUtilRequired(pkm.loadError, {
                    [ PKMLoadError.UNKNOWN ]: t('details.load-error.0'),
                    [ PKMLoadError.NOT_LOADED ]: t('details.load-error.0'),
                    [ PKMLoadError.NOT_FOUND ]: t('details.load-error.1'),
                    [ PKMLoadError.TOO_SMALL ]: t('details.load-error.2'),
                    [ PKMLoadError.TOO_BIG ]: t('details.load-error.3'),
                    [ PKMLoadError.UNAUTHORIZED ]: t('details.load-error.4'),
                }),
                filepath: pkm.filepath,
            })}
        </Alert>,
        isVariant(pkm) && pkm.isEnabled && !getPkmVariantAttach(pkm, pkm.id).isAttachedValid && <Alert
            variant='outline' color='orange'
            title={<Group wrap='nowrap'>
                <UIPokedexIcons.Warn size='xs' />
                {t('details.attached-pkm-not-found.1')}
            </Group>}
        >
            {t('details.attached-pkm-not-found.1')}
            <br />
            <br />
            {t('details.attached-pkm-not-found.2')}
        </Alert>,
        attachState.attachBroken && attachState.attachBrokenReason === 'isDuplicate' && !attachState.targetAnotherPkmId && <Alert
            variant='outline' color='orange'
            title={<Group wrap='nowrap'>
                <UIPokedexIcons.Attached attachBroken size='xs' />
                {t('details.attached-broken.1')}
            </Group>}
        >
            {t('details.attached-broken.2')}
            <Group wrap='nowrap' my='sm'>
                <UIPokedexIcons.Duplicate size='xs' /> {t('details.attached-broken.3')}
            </Group>
            {t('details.attached-broken.4')}
        </Alert>,
        pkm.isEnabled && pkmLegality && pkmLegality.illegalitiesCount > 0 && pkmLegality.validityReport && <Alert
            variant='outline' color='orange'
            title={<Group wrap='nowrap'>
                <UIPokedexIcons.Warn size='xs' />
                {t('details.legality.1')}
            </Group>}
        >
            <Box style={{ whiteSpace: 'break-spaces' }}>
                {pkmLegality.validityReport}
            </Box>
            <br />
            {t('details.legality.2')}
        </Alert>,
    ].filter(Boolean);

    const location = isVariant(pkm)
        ? t('details.location.storage', { box: boxName ?? `#${pkm.boxId + 1}`, slot: pkm.boxSlot + 1 })
        : pkm.boxId === BoxType.Party
            ? t('details.location.save-party', { save: saveName ?? '', slot: pkm.boxSlot + 1 })
            : t('details.location.save', { save: saveName ?? '', box: pkm.boxId + 1, slot: pkm.boxSlot + 1 });

    const content: UIDetailsContentProps[ 'content' ] = [
        // opens on the first tab: Status
        pkm.isEnabled && {
            name: 'stats',
            label: t('details.stats.title'),
            content: <Stack gap='md'>
                <UIDetailsInfoBoxes>
                    {pkm.generation > 2 && <UIDetailsInfoBox
                        label={t('details.nature')}
                        value={<><strong>{natureObj?.name ?? '-'}</strong> <Text span size='xs' c='dimmed'>{natureEffect}</Text></>}
                    />}
                    {maxIv !== undefined && <UIDetailsInfoBox
                        label={pkm.generation < 3 ? t('details.stats.ivs.dv') : t('details.stats.ivs')}
                        value={<><strong>{totalIvs}</strong> <Text span size='xs' c='dimmed'>{t('details.stats.of-max', { max: maxIv * 6 })}</Text></>}
                    />}
                    <UIDetailsInfoBox
                        label={t('details.stats.evs')}
                        value={<><strong><NumberFormatter value={totalEvs} /></strong> <Text span size='xs' c='dimmed'>{t('details.stats.of-max', { max: maxEvTotal.toLocaleString() })}</Text></>}
                    />
                </UIDetailsInfoBoxes>

            <UIDetailsContentStats iv ev asDv={pkm.generation < 3}>
                {([ 'hp', 'atk', 'def', 'spa', 'spd', 'spe' ] satisfies UIDetailsStatName[])
                    .map((stat, i): UIDetailsStatsRowProps => {
                        return {
                            stat,
                            level: pkm.level,
                            value: pkm.stats[ i ] ?? 0,
                            natureEffect: natureObj?.decreasedStatIndex === i + 1
                                ? 'decrease'
                                : (natureObj?.increasedStatIndex === i + 1
                                    ? 'increase'
                                    : undefined),
                            maxIv: staticData.versions[ pkm.contextVersion ]?.maxIV,
                            maxEv: staticData.versions[ pkm.contextVersion ]?.maxEV,
                            iv: pkm.iVs[ i ] ?? 0,
                            ev: pkm.eVs[ i ] ?? 0,
                        };
                    })
                    .map((props) => <UIDetailsStatsRow key={props.stat} {...props} />)}
                <UIDetailsStatsTotalRow
                    total={totalStats}
                    level={pkm.level}
                    maxIv={staticData.versions[ pkm.contextVersion ]?.maxIV}
                    maxEvTotal={maxEvTotal}
                    iv={totalIvs}
                    ev={totalEvs}
                />
            </UIDetailsContentStats>
            </Stack>,
        },
        {
            name: 'summary',
            label: <>{issues.length > 0 && <UIPokedexIcons.Warn size='xs' />} {t('details.summary.title')}</>,
            content: <Stack>
                {issues.length > 0 && <Text fw={700}>{t('details.issues.title')}</Text>}

                {issues.map((issue, i) => <React.Fragment key={i}>
                    {issue}
                </React.Fragment>)}

                <UIDetailsInfoBoxes>
                    <UIDetailsInfoBox label={t('details.location.title')} value={<Group component='span' gap={6} wrap='nowrap'><MapPinIcon size={14} />{location}</Group>} />
                    {pkm.isEnabled && <UIDetailsInfoBox
                        label={t('details.legality.title')}
                        value={pkmLegality.isValid ? t('details.legality.valid') : t('details.legality.invalid')}
                        tone={pkmLegality.isValid ? 'good' : 'warning'}
                        hint={pkmLegality.isValid ? t('details.legality.valid.hint') : t('details.legality.invalid.hint')}
                    />}
                </UIDetailsInfoBoxes>

                {pkm.isEnabled && <UIDetailsFacts facts={[
                    pkm.generation > 1 && {
                        label: t('details.held-item'),
                        value: pkm.heldItem > 0
                            ? <UISpriteSizeWrapper component='span' itemSize='1lh' style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
                                <ItemImg item={pkm.heldItem} version={pkm.contextVersion} />
                                {staticData.getItem(pkm.contextVersion, pkm.heldItem)?.name ?? '???'}
                            </UISpriteSizeWrapper>
                            : '-',
                    },
                    pkm.generation > 2 && {
                        label: t('details.nature'),
                        value: staticData.natures[ pkm.nature ]?.name ?? '-',
                    },
                    pkm.ability > 0 && {
                        label: pkm.generation === 3 ? t('details.ability.old') : t('details.ability'),
                        value: <>{staticData.abilities[ pkm.ability ]?.name} {pkm.isAbilityHidden && `(${t('details.ability.hidden')})`}</>,
                    },
                    {
                        label: pkm.isEgg ? t('details.hatch-count') : t('details.friendship'),
                        value: pkm.isEgg ? pkm.eggHatchCount : pkm.friendship,
                    },
                    pkm.pid > 0 && {
                        label: t('details.pid'),
                        value: pkm.pid,
                    },
                    {
                        label: t('details.language'),
                        value: staticData.languages[ pkm.languageID ] || '-',
                    },
                    {
                        label: t('details.home-tracker'),
                        value: pkm.homeTracker ?? '-',
                    },
                    {
                        label: t('details.id'),
                        value: pkm.id,
                        title: pkm.id,
                    },
                ]} />}
            </Stack>,
        },
        pkm.isEnabled && {
            name: 'moves',
            label: t('details.moves.title'),
            content: <UIDetailsMoveCards
                moves={pkm.moves.map((move, i) => (
                    <MoveItem
                        key={i}
                        pkmId={pkm.id}
                        saveId={selectedSaveId}
                        move={move}
                        isAlpha={pkm.alphaMove === move}
                        isValid={pkmLegality.movesLegality[ i ]}
                        asCard
                    />
                ))}
                relearnMoves={pkm.relearnMoves && pkm.relearnMoves.map((move, i) => (
                    <MoveItem
                        key={i}
                        pkmId={pkm.id}
                        saveId={selectedSaveId}
                        move={move}
                        isAlpha={pkm.alphaMove === move}
                        isValid={pkmLegality.relearnMovesLegality[ i ]}
                        asCard
                    />
                ))}
            />,
        },
        pkm.isEnabled && {
            name: 'more',
            label: t('details.origin'),
            content: <SimpleGrid cols={{ base: 1, xs: (pkm.contest || pkm.ribbons) ? 2 : 1 }} spacing={24}>
                <Stack gap={0}>
                <Text className={sectionClasses.sectionLabel}>{t('details.origin')}</Text>

                <UIDetailsContentOrigin
                game={<Group component='span' gap={6} wrap='nowrap'>
                    <UIGameImg
                        size='1lh'
                        version={pkm.version}
                        name={staticData.versions[ pkm.version ]?.name}
                    />
                    {staticData.versions[ pkm.version ]?.name}
                </Group>}
                ot={pkm.originTrainerName}
                otGender={pkm.originTrainerGender}
                ht={pkm.handlingTrainerName}
                htGender={pkm.handlingTrainerGender}
                tid={pkm.tid}
                sid={pkm.sid}
                originMetLocation={pkm.originMetLocation}
                originMetLevel={pkm.originMetLevel}
                originMetDate={pkm.originMetDate}
                fatefulEncounter={pkm.fatefulEncounter}
            />
                </Stack>

                {(pkm.contest || pkm.ribbons) && <Stack gap={0}>
                <Text className={sectionClasses.sectionLabel}>{t('details.contest')}</Text>

                <UIDetailsContentCosmetic
                contest={pkm.contest?.map((value, i) => <UIContest key={i} index={i} value={value} />)}
                ribbons={pkm.ribbons && Object.entries(pkm.ribbons)
                    .map(([ name, count ]) => <Ribbon key={name} name={name} count={count} />)}
            />
                </Stack>}
            </SimpleGrid>,
        },
        {
            name: 'history',
            label: t('details.history.title'),
            content: <DetailsHistory pkmVariantId={isVariant(pkm) ? pkm.id : undefined} />,
        },
    ].filter(item => typeof item === 'object');

    return <UIDetailsContent content={content} />;
});
