import { Badge, Text } from '@mantine/core';
import type React from 'react';
import { useTranslate } from '../../../../../translate/i18n';
import { UIAlphaIcon } from '../../../../icon/ui-alpha-icon';
import { UIMoveCategoryIcon } from '../../../../icon/ui-move-category-icon';
import { UIPokedexIcons } from '../../../../pokedex/icons/ui-pokedex-icons';
import { UITypeItem } from '../../../../type-item/ui-type-item';
import type { UIDetailsMoveRowProps } from './ui-details-move-row';
import classes from './ui-details-move-card.module.css';

export type UIDetailsMoveCardProps = Omit<UIDetailsMoveRowProps, 'nameWidth' | 'onClick' | 'level'>;

/** A move of the pokémon in the details dialog: type, name, category, power and accuracy. */
export const UIDetailsMoveCard: React.FC<UIDetailsMoveCardProps> = ({
    type, name, category, power, accuracy, isAlpha, isValid = true,
}) => {
    const { t } = useTranslate();

    return <div className={classes.card}>
        <div className={classes.top}>
            <UITypeItem type={type} />
            {isAlpha && <UIAlphaIcon />}
            <Text component='strong' className={classes.name} truncate>{name}</Text>
            {!isValid && <UIPokedexIcons.Warn />}
            <Badge color='dark.4' radius='sm' px='xs' styles={{ label: { display: 'flex', alignItems: 'center', overflow: 'initial' } }}>
                <UIMoveCategoryIcon category={category} />
            </Badge>
        </div>
        <div className={classes.numbers}>
            <span><span className={classes.dim}>{t('details.moves.power')}</span> <strong>{power ?? '-'}</strong></span>
            <span><span className={classes.dim}>{t('details.moves.accuracy')}</span> <strong>{accuracy ? `${accuracy}%` : '-'}</strong></span>
        </div>
    </div>;
};
