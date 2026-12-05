import { Text } from '@mantine/core';
import type React from 'react';
import type { Gender } from '../../../data/sdk/model';
import { getSpeciesNO } from '../../../pokedex/list/dex-item/util/get-species-no';
import { UIGender } from '../../icon/ui-gender';
import { UISpriteSizeWrapper } from '../../sprite-img/ui-sprite-size-wrapper';
import mainClasses from '../../storage/storage-details/ui-details-main.module.css';
import { UIPokedexIcons } from '../icons/ui-pokedex-icons';
import classes from './ui-pokedex-details-header.module.css';

export type UIPokedexDetailsHeaderProps = {
    species: number;
    speciesName: string;
    gender: Gender;
    isMega?: boolean;
    types: React.ReactNode;
    /** status chips (seen, caught, owned) and icons (shiny, alpha...) */
    flags: React.ReactNode;
    /** form and gender choice, with its label */
    forms?: React.ReactNode;
    /** "Data from" save picker, with its label */
    dataFrom: React.ReactNode;
    /** shiny toggle, in the corner of the sprite */
    shinyToggle?: React.ReactNode;
    children: React.ReactNode;
};

/** Top of the Pokédex details dialog: sprite card on the left, species and choices on the right. */
export const UIPokedexDetailsHeader: React.FC<UIPokedexDetailsHeaderProps> = ({
    species, speciesName, gender, isMega, types, flags, forms, dataFrom, shinyToggle, children,
}) => {
    return <div className={mainClasses.root}>
        <UISpriteSizeWrapper component='div' speciesSize='md' itemSize='md' className={mainClasses.sprite}>
            {children}

            {shinyToggle && <span className={classes.shiny}>{shinyToggle}</span>}
        </UISpriteSizeWrapper>

        <div className={mainClasses.info}>
            <div className={mainClasses.nameRow}>
                <Text component='strong' className={mainClasses.name} truncate>{speciesName}</Text>
                {isMega && <UIPokedexIcons.Mega />}
                <UIGender gender={gender} />
                <span className={classes.number}>#{getSpeciesNO(species)}</span>
            </div>

            <div className={mainClasses.tagsRow}>
                {types}
                <span className={mainClasses.separator} />
                {flags}
            </div>

            {forms && <div className={classes.formsRow}>{forms}</div>}

            <div className={mainClasses.actionsRow}>{dataFrom}</div>
        </div>
    </div>;
};

export const UIPokedexDetailsChip: React.FC<{ icon: React.ReactNode; children: React.ReactNode }> = ({ icon, children }) => {
    return <span className={classes.chip}>{icon}{children}</span>;
};

export const UIPokedexDetailsRowLabel: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    return <span className={classes.rowLabel}>{children}</span>;
};
