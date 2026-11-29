import { Badge, Text } from '@mantine/core';
import type React from 'react';
import { UIAlphaIcon } from '../../../../icon/ui-alpha-icon';
import { UIMoveCategoryIcon } from '../../../../icon/ui-move-category-icon';
import { UIPokedexIcons } from '../../../../pokedex/icons/ui-pokedex-icons';
import { UITypeItem } from '../../../../type-item/ui-type-item';
import type { UIDetailsMoveCardProps } from './ui-details-move-card';
import classes from './ui-details-move-slot.module.css';

export type UIDetailsMoveSlotProps = UIDetailsMoveCardProps & {
    actions?: React.ReactNode;
};

/** A move in the edit form: one compact line with fixed columns, then the actions. */
export const UIDetailsMoveSlot: React.FC<UIDetailsMoveSlotProps> = ({
    type, name, category, power, accuracy, isAlpha, isValid = true, actions,
}) => {
    return <div className={classes.slot}>
        <UITypeItem type={type} />
        <div className={classes.name}>
            {isAlpha && <UIAlphaIcon />}
            <Text component='span' size='sm' fw={600} truncate>{name}</Text>
            {!isValid && <UIPokedexIcons.Warn />}
        </div>
        <Badge color='dark.4' radius='sm' px='xs' styles={{ label: { display: 'flex', alignItems: 'center', overflow: 'initial' } }}>
            <UIMoveCategoryIcon category={category} />
        </Badge>
        <span className={classes.number}>{power ?? '-'}</span>
        <span className={classes.number}>{accuracy ? `${accuracy}%` : '-'}</span>
        <div className={classes.actions}>{actions}</div>
    </div>;
};
