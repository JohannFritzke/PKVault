import { Loader } from '@mantine/core';
import { ArrowRightIcon } from 'lucide-react';
import React from 'react';
import { useDexGetEvolves } from '../../../../data/sdk/dex/dex.gen';
import { type EntityContext, type StaticEvolveRichItem } from '../../../../data/sdk/model';
import { useStaticData } from '../../../../hooks/use-static-data';
import { UISpriteSizeWrapper } from '../../../../ui/sprite-img/ui-sprite-size-wrapper';
import { DexEvolutionCard } from './dex-evolution-card';
import { DexEvolutionTriggerLine } from './dex-evolution-trigger-line';
import classes from './pokedex-details-evolutions.module.css';

type PokedexDetailsEvolutionsProps = {
    saveId: number;
    context: EntityContext;
    onSelect: (species: number, formIndex: number) => void;
    species: number;
    formIndex: number;
};

export const PokedexDetailsEvolutions: React.FC<PokedexDetailsEvolutionsProps> = ({ saveId, context, species, formIndex, onSelect }) => {
    const staticData = useStaticData();

    const getBaseSpecies = (species: number) => {
        const previousSpecies = staticData.evolves[ species ]?.previousSpecies;
        if (previousSpecies)
            return getBaseSpecies(previousSpecies);
        return species;
    };

    const dexEvolves = useDexGetEvolves({ species: getBaseSpecies(species) });

    const data = dexEvolves.data?.data ?? {};

    const firstSpeciesForms = Object.values(data).flatMap(d => Object.values(d)).filter(e => !e.previousSpecies);

    const getFormIndex = (species: number, formId: number): number => {
        const forms = staticData.species[ species ]?.forms[ context ];

        if (!forms)
            return -1;

        return forms.findIndex(f => f.id === formId);
    };

    const getFormName = (species: number, formIndex: number) => staticData.species[ species ]?.forms[ context ]?.[ formIndex ]?.name;

    type ChainNode = {
        species: number;
        formIndex: number;
        triggers: StaticEvolveRichItem[ 'triggers' ];
        children: ChainNode[];
    };

    const getChain = (baseSpecies: number, baseFormId: number, evolveObj?: StaticEvolveRichItem): ChainNode[] => {
        const baseFormIndex = getFormIndex(baseSpecies, baseFormId);
        const evolve = data[ baseSpecies ]?.[ baseFormId ];
        if (baseFormIndex === -1 || !evolve)
            return [];

        return [ {
            species: baseSpecies,
            formIndex: baseFormIndex,
            triggers: evolveObj?.triggers ?? [],
            children: evolve.evolves.flatMap(e => getChain(e.evolveSpecies, e.evolveForm, e)),
        } ];
    };

    const chain = firstSpeciesForms.flatMap(f => getChain(f.species, f.form));

    if (dexEvolves.isPending)
        return <Loader />;

    const renderCard = (node: ChainNode) => <DexEvolutionCard
        saveId={saveId}
        context={context}
        species={node.species}
        formIndex={node.formIndex}
        name={getFormName(node.species, node.formIndex)}
        current={node.species === species && node.formIndex === formIndex}
        onSelect={onSelect}
    />;

    const renderBranch = (node: ChainNode): React.ReactNode => <div key={`${node.species}-${node.formIndex}`} className={classes.branch}>
        {renderCard(node)}

        {node.children.length > 0 && <div className={classes.children}>
            {node.children.map(child => <div key={`${child.species}-${child.formIndex}`} className={classes.edge}>
                <div className={classes.trigger}>
                    <ArrowRightIcon size={16} />
                    {child.triggers.map((triggerData, i) => <DexEvolutionTriggerLine
                        key={i}
                        {...triggerData}
                        context={context}
                        showContexts={child.triggers.length > 1}
                    />)}
                </div>
                {renderBranch(child)}
            </div>)}
        </div>}
    </div>;

    return <UISpriteSizeWrapper component='div' speciesSize='sm' className={classes.chain}>
        <div className={classes.children}>
            {chain.map(renderBranch)}
        </div>
    </UISpriteSizeWrapper>;
};
