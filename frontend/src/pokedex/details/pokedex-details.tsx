import { Group, Stack, Text } from '@mantine/core';
import { BoxIcon, ChevronLeftIcon, ChevronRightIcon, SparklesIcon } from 'lucide-react';
import React from "react";
import { Gender as GenderType } from '../../data/sdk/model';
import { useStaticData } from '../../hooks/use-static-data';
import { SpeciesImg } from '../../img/species-img';
import { Route } from "../../routes/pokedex";
import { getSpeciesNO } from '../list/dex-item/util/get-species-no';
import { TypeItem } from '../../storage/details/type-item/type-item';
import { useTranslate } from '../../translate/i18n';
import { UIActionIcon } from '../../ui/form/button/ui-action-icon';
import { UIButton } from '../../ui/form/button/ui-button';
import { UISegmentedControl } from '../../ui/form/select/ui-segmented-control';
import { UISelect } from '../../ui/form/select/ui-select';
import { UIAlphaIcon } from '../../ui/icon/ui-alpha-icon';
import { UIDynaIcon } from '../../ui/icon/ui-dyna-icon';
import { UIGender } from '../../ui/icon/ui-gender';
import { UIShinyIcon } from '../../ui/icon/ui-shiny-icon';
import { useControls } from '../../ui/interaction/controls/use-controls';
import { getBackControl } from '../../ui/interaction/focus-controls/common-controls/back-controls';
import { FocusScope } from '../../ui/interaction/focus/scope/focus-scope';
import { useFocusScopeContext } from '../../ui/interaction/focus/scope/use-focus-scope-context';
import { UIPokedexIcons } from '../../ui/pokedex/icons/ui-pokedex-icons';
import { UIPokedexDetailsChip, UIPokedexDetailsHeader, UIPokedexDetailsRowLabel } from '../../ui/pokedex/pokedex-details/ui-pokedex-details-header';
import { UIGameImg } from '../../ui/sprite-img/ui-game-img';
import { UIStorageDetailsDialogLayout } from '../../ui/storage/storage-details/dialog/ui-storage-details-dialog';
import { UIDetailsContentStats } from '../../ui/storage/storage-details/content/stats/ui-details-content-stats';
import { UIDetailsStatsRow, type UIDetailsStatsRowProps } from '../../ui/storage/storage-details/content/stats/ui-details-stats-row';
import { UIDetailsStatsTotalRow } from '../../ui/storage/storage-details/content/stats/ui-details-stats-total-row';
import { UIDetailsContent, type UIDetailsContentProps } from '../../ui/storage/storage-details/content/ui-details-content';
import { UIDetailsFacts } from '../../ui/storage/storage-details/content/ui-details-facts';
import { UIDetailsInfoBox, UIDetailsInfoBoxes } from '../../ui/storage/storage-details/content/ui-details-info-box';
import { PokedexDetailsEvolutions } from './content/evolutions/pokedex-details-evolutions';
import { PokedexDetailsLocations } from './content/pokedex-details-locations';
import { PokedexDetailsMoves } from './content/pokedex-details-moves';
import { PokedexDetailsOwned } from './content/pokedex-details-owned';
import { useOpenInStorage, useOwnedPkms } from './hooks/use-owned-pkms';
import { usePokedexDetailsSelect } from './hooks/use-pokedex-details-select';
import { usePokedexNeighbors } from './hooks/use-pokedex-neighbors';
import { getEggGroupName } from './util/egg-group-name';

type PokedexDetailsProps = {
  onClose: () => void;
};

/** Content of the Pokédex details dialog, same layout as the storage pokémon dialog. */
export const PokedexDetails: React.FC<PokedexDetailsProps> = ({ onClose }) => {
  const { t } = useTranslate();

  const navigate = Route.useNavigate();

  const staticData = useStaticData();

  const selectInfos = usePokedexDetailsSelect();

  const species = selectInfos?.selectedSpecies ?? 0;
  const ownedSaveId = selectInfos?.selectedSpeciesValue.saveId || null;
  const { pkms: ownedPkms } = useOwnedPkms(ownedSaveId, species);
  const openInStorage = useOpenInStorage(ownedSaveId);

  const { prev, next } = usePokedexNeighbors(species);
  const goTo = (target?: { species: number }) => target && navigate({
    search: search => ({ ...search, selected: target.species }),
  });

  // null: follows the Pokédex (shiny seen or not)
  const [ shinyChoice, setShinyChoice ] = React.useState<boolean | null>(null);

  // Escape first closes the save picker list, not the whole dialog
  const savePickerOpenedRef = React.useRef(false);

  const parentScope = useFocusScopeContext();
  const { controlProps } = useControls(
    'pokedex-details-dialog',
    true,
    parentScope.parentsIds.length + 1,
    [
      // the ref is read when Escape is pressed, not during render
      // eslint-disable-next-line react-hooks/refs
      getBackControl({
        label: t('action.close'),
        action: () => {
          if (!savePickerOpenedRef.current)
            onClose();
        },
      }),
      prev && {
        name: 'prev',
        label: t('dex.details.prev'),
        triggers: { gamepad: { type: 'gamepad', values: [ 'LT' ] } },
        spread: true,
        action: () => goTo(prev),
      },
      next && {
        name: 'next',
        label: t('dex.details.next'),
        triggers: { gamepad: { type: 'gamepad', values: [ 'RT' ] } },
        spread: true,
        action: () => goTo(next),
      },
    ],
    { enabled: true },
  );

  if (!selectInfos) {
    return null;
  }

  const {
    selectedSpecies,
    selectedSave,
    selectedForm,

    setSelectedSaveId,
    setSelectedFormId,
    selectedByFormIndex,

    selectedFormIndexForms,
    selectedStaticFormWithIndex,
    selectedSpeciesValue,

    gameSaves,
    staticFormsFiltered,
  } = selectInfos;

  const speciesName = staticFormsFiltered[ 0 ]?.name ?? '';

  const isMega = !!staticData.species[ selectedSpecies ]?.forms[ selectedSave.context ]?.[ selectedStaticFormWithIndex.index ]?.isMega;

  const showShiny = shinyChoice ?? selectedForm.isSeenShiny;

  const statNames = [ t('details.stats.hp'), t('details.stats.atk'), t('details.stats.def'), t('details.stats.spa'), t('details.stats.spd'), t('details.stats.spe') ];

  const baseStats = selectedForm.baseStats;
  const totalBaseStats = baseStats.reduce((acc, stat) => acc + stat, 0);

  const evYield = selectedForm.evYield
    ?.map((value, i) => value > 0 ? `${value} ${statNames[ i ] ?? ''}` : undefined)
    .filter(Boolean)
    .join(', ');

  const eggGroups = selectedForm.eggGroups?.map(group => getEggGroupName(t, group)).join(', ');

  const abilities = selectedForm.abilities.filter(ability => ability !== selectedForm.abilityHidden);

  const yesNo = (value: boolean) => value ? t('dex.details.yes') : t('dex.details.no');

  const content: UIDetailsContentProps[ 'content' ] = [
    // opens on the first tab, like the storage dialog
    {
      name: 'stats',
      label: t('details.stats.title'),
      content: <Stack gap='md'>
        <UIDetailsInfoBoxes>
          <UIDetailsInfoBox
            label={t('dex.details.base-total')}
            value={<strong>{totalBaseStats}</strong>}
          />
          {evYield && <UIDetailsInfoBox
            label={t('dex.details.ev-yield')}
            value={<strong>{evYield}</strong>}
          />}
          {eggGroups && <UIDetailsInfoBox
            label={t('dex.details.egg-groups')}
            value={<strong>{eggGroups}</strong>}
          />}
        </UIDetailsInfoBoxes>

        <UIDetailsContentStats>
          {([ 'hp', 'atk', 'def', 'spa', 'spd', 'spe' ] satisfies UIDetailsStatsRowProps[ 'stat' ][])
            .map((stat, i) => <UIDetailsStatsRow key={stat} stat={stat} value={baseStats[ i ]!} level={50} />)}
          <UIDetailsStatsTotalRow total={totalBaseStats} level={50} />
        </UIDetailsContentStats>
      </Stack>,
    },
    {
      name: 'summary',
      label: t('details.summary.title'),
      content: <UIDetailsFacts facts={[
        {
          label: t('details.abilities'),
          value: abilities.map(ability => staticData.abilities[ ability ]?.name).join(', ') || '-',
        },
        selectedForm.abilityHidden > 0 && {
          label: t('dex.details.ability-hidden'),
          value: staticData.abilities[ selectedForm.abilityHidden ]?.name ?? '-',
        },
        { label: t('dex.filters.seen'), value: yesNo(selectedForm.isSeen) },
        { label: t('dex.filters.caught'), value: yesNo(selectedForm.isCaught) },
        { label: t('dex.details.seen-shiny'), value: yesNo(selectedForm.isSeenShiny) },
        { label: t('dex.filters.owned'), value: yesNo(selectedForm.isOwned) },
      ]} />,
    },
    {
      name: 'owned',
      label: t('details.owned.title'),
      content: <PokedexDetailsOwned saveId={ownedSaveId} species={selectedSpeciesValue.species} speciesName={speciesName} />,
    },
    selectedSave.id !== 0 && {
      name: 'moves',
      label: t('details.moves.title'),
      content: <PokedexDetailsMoves
        context={selectedSave.context}
        generation={selectedSave.generation}
        species={selectedSpecies}
        formIndex={selectedStaticFormWithIndex.index}
      />,
    },
    selectedSave.id !== 0 && {
      name: 'evolutions',
      label: t('details.evo.title'),
      content: <PokedexDetailsEvolutions
        saveId={selectedSave.id}
        context={selectedSave.context}
        onSelect={(species, formIndex) => {
          if (species === selectedSpecies) {
            selectedByFormIndex(formIndex);
          } else {
            navigate({
              search: search => ({
                ...search,
                selected: species,
              }),
            });
          }
        }}
        species={selectedSpecies}
        formIndex={selectedStaticFormWithIndex.index}
      />,
    },
    selectedSave.displayedVersion !== null && {
      name: 'locations',
      label: t('details.locations.title'),
      content: <PokedexDetailsLocations
        saveId={selectedSave.id}
        context={selectedSave.context}
        version={selectedSave.displayedVersion}
        species={selectedSpecies}
      />,
    },
  ].filter(v => typeof v === 'object');

  const genderForms = selectedFormIndexForms.filter(form => form.form === selectedForm.form);

  const forms = (staticFormsFiltered.length > 1 || genderForms.length > 1) && <>
    <UIPokedexDetailsRowLabel>{t('dex.details.form')}</UIPokedexDetailsRowLabel>

    {staticFormsFiltered.length > 1 && <UISegmentedControl
      name='forms'
      controlLabel={t('details.form.change')}
      size='xs'
      data={staticFormsFiltered.map(staticForm => ({
        value: staticForm.index.toString(),
        label: staticForm.name,
        disabled: !selectedSpeciesValue.forms.find(form => form.form === staticForm.index)?.isSeen,
      }))}
      value={selectedForm.form.toString()}
      onChange={index => selectedByFormIndex(+index)}
      wrap
      gamepadControls={[ 'DPadLeft', 'DPadRight' ]}
    />}

    {genderForms.length > 1 && genderForms.map(form => <UIButton
      key={form.id}
      name={form.id}
      controlLabel={t('details.form.change')}
      size='compact-xs'
      variant={selectedForm.id === form.id ? 'filled' : 'default'}
      onClick={() => setSelectedFormId(form.id)}
      selected={selectedForm.id === form.id}
    >
      <Group wrap='nowrap' gap={4}>
        <UIGender gender={form.gender} />
        {form.isCaught && <UIPokedexIcons.Caught size='xs' />}
        {form.isOwned && <UIPokedexIcons.Owned size='xs' />}
        {form.isSeenShiny && <UIPokedexIcons.Shiny size='xs' />}
        {form.isSeenAlpha && <UIPokedexIcons.Alpha size='xs' />}
      </Group>
    </UIButton>)}
  </>;

  const saveLabel = (save: typeof gameSaves[ number ]) => save.id === 0
    ? 'PKVault'
    : `${save.displayedVersion !== null ? staticData.versions[ save.displayedVersion ]?.name ?? '' : ''} · ${save.trainerName}`;

  const dataFrom = <>
    <UIPokedexDetailsRowLabel>{t('dex.details.data-from')}</UIPokedexDetailsRowLabel>
    <UISelect
      name='dex-details-save'
      controlLabel={t('dex.details.data-from')}
      size='xs'
      w={240}
      allowDeselect={false}
      value={selectedSave.id.toString()}
      data={gameSaves.map(save => ({
        value: save.id.toString(),
        label: saveLabel(save),
        icon: save.displayedVersion !== null
          ? <UIGameImg version={save.displayedVersion} size={14} />
          : undefined,
      }))}
      onChange={id => id !== null && setSelectedSaveId(+id)}
      onDropdownOpen={() => {
        savePickerOpenedRef.current = true;
      }}
      // after the Escape that closed the list has been handled
      onDropdownClose={() => setTimeout(() => {
        savePickerOpenedRef.current = false;
      })}
    />
  </>;

  return <FocusScope id='pokedex-details-dialog' focusOnMount restoreMode='none'>
    <Stack gap={0} {...controlProps('back', 'prev', 'next')}>
      <UIStorageDetailsDialogLayout
        onClose={onClose}
        header={null}
        main={<UIPokedexDetailsHeader
          species={selectedSpecies}
          speciesName={speciesName}
          gender={selectedForm.gender}
          isMega={isMega}
          types={selectedForm.types.map(type => <TypeItem key={type} type={type} />)}
          flags={<>
            {selectedForm.isSeen && <UIPokedexDetailsChip icon={<UIPokedexIcons.Seen size='xs' />}>{t('dex.filters.seen')}</UIPokedexDetailsChip>}
            {selectedForm.isCaught && <UIPokedexDetailsChip icon={<UIPokedexIcons.Caught size='xs' />}>{t('dex.filters.caught')}</UIPokedexDetailsChip>}
            {ownedPkms.length > 0 && <UIPokedexDetailsChip icon={<UIPokedexIcons.Owned size='xs' />}>{t('dex.details.owned-count', { count: ownedPkms.length })}</UIPokedexDetailsChip>}
            {selectedForm.isSeenAlpha && <UIAlphaIcon />}
            {selectedForm.isOwnedGigantamax && <UIDynaIcon />}
            {selectedForm.isSeenShiny && <UIShinyIcon />}
          </>}
          forms={forms || undefined}
          dataFrom={dataFrom}
          shinyToggle={<UIActionIcon
            name='dex-details-shiny'
            controlLabel={showShiny ? t('dex.details.shiny.hide') : t('dex.details.shiny.show')}
            title={showShiny ? t('dex.details.shiny.hide') : t('dex.details.shiny.show')}
            variant='default'
            size='sm'
            c={showShiny ? 'red' : 'dimmed'}
            onClick={() => setShinyChoice(!showShiny)}
          >
            <SparklesIcon size={14} />
          </UIActionIcon>}
        >
          <SpeciesImg
            species={selectedSpecies}
            context={selectedForm.context}
            form={selectedForm.form}
            isFemale={selectedForm.gender === GenderType.Female}
            isShiny={showShiny}
          />
        </UIPokedexDetailsHeader>}
        body={<UIDetailsContent content={content} />}
        footer={<Group w='100%' gap='sm' wrap='nowrap'>
          <UIButton
            name='dex-details-prev'
            controlLabel={t('dex.details.prev')}
            variant='default'
            size='compact-md'
            disabled={!prev}
            onClick={() => goTo(prev)}
            leftSection={<ChevronLeftIcon />}
          >
            {prev && <><Text span c='dimmed' fz='inherit'>#{getSpeciesNO(prev.species)}</Text>&nbsp;{prev.speciesName}</>}
          </UIButton>

          <div style={{ flexGrow: 1 }} />

          <UIButton
            name='dex-details-open-storage'
            controlLabel={t('dex.details.open-storage')}
            variant='default'
            size='compact-md'
            disabled={ownedPkms.length === 0}
            onClick={() => ownedPkms[ 0 ] && openInStorage(ownedPkms[ 0 ])}
            leftSection={<BoxIcon />}
            noLabelMobileScreen
          >
            {t('dex.details.open-storage')}
          </UIButton>

          <UIButton
            name='dex-details-next'
            controlLabel={t('dex.details.next')}
            variant='default'
            size='compact-md'
            disabled={!next}
            onClick={() => goTo(next)}
            rightSection={<ChevronRightIcon />}
          >
            {next && <><Text span c='dimmed' fz='inherit'>#{getSpeciesNO(next.species)}</Text>&nbsp;{next.speciesName}</>}
          </UIButton>
        </Group>}
      />
    </Stack>
  </FocusScope>;
};
