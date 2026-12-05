import type React from 'react';
import { useDexGetAll } from '../../../../data/sdk/dex/dex.gen';
import type { EntityContext } from '../../../../data/sdk/model';
import { useTranslate } from '../../../../translate/i18n';
import { UIButton } from '../../../../ui/form/button/ui-button';
import { DexFormItem } from '../../../list/dex-item/dex-form-item';
import { getSpeciesNO } from '../../../list/dex-item/util/get-species-no';
import classes from './pokedex-details-evolutions.module.css';

type DexEvolutionCardProps = {
    saveId: number;
    context: EntityContext;
    species: number;
    formIndex: number;
    name?: string;
    current: boolean;
    onSelect: (species: number, formIndex: number) => void;
};

/** One species of the evolution chain: opens it in the dialog. */
export const DexEvolutionCard: React.FC<DexEvolutionCardProps> = ({ saveId, context, species, formIndex, name, current, onSelect }) => {
    const { t } = useTranslate();

    const dex = useDexGetAll();
    const dexData = dex.data?.data[ species ]?.[ saveId ]?.forms?.[ formIndex ];

    return <UIButton
        name={`dex-evolution-${species}-${formIndex}`}
        controlLabel={t('action.select')}
        variant='default'
        className={classes.card}
        data-current={current}
        disabled={!dexData?.isSeen && !current}
        onClick={() => !current && onSelect(species, formIndex)}
    >
        <DexFormItem
            context={context}
            species={species}
            form={formIndex}
            genders={[]}
            isSeen={dexData?.isSeen}
            isCaught={dexData?.isCaught}
            isOwned={dexData?.isOwned}
            isOwnedShiny={dexData?.isOwnedShiny}
            isSeenAlpha={dexData?.isSeenAlpha}
            isSeenShiny={dexData?.isSeenShiny}
            isOwnedGigantamax={dexData?.isOwnedGigantamax}
        />
        <span className={classes.number}>#{getSpeciesNO(species)}</span>
        <strong>{name}</strong>
    </UIButton>;
};
