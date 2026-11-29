import { Stack } from '@mantine/core';
import type React from 'react';
import { useTranslate } from '../../../../../translate/i18n';
import classes from './ui-details-move-card.module.css';

/** Moves tab of the details dialog: the moves as cards, then the relearn moves. */
export const UIDetailsMoveCards: React.FC<{ moves: React.ReactNode; relearnMoves?: React.ReactNode }> = ({ moves, relearnMoves }) => {
    const { t } = useTranslate();

    return <Stack gap='md'>
        <div className={classes.grid}>{moves}</div>

        {relearnMoves && <>
            <span className={classes.sectionLabel}>{t('details.moves.relearn-move')}</span>
            <div className={classes.grid}>{relearnMoves}</div>
        </>}
    </Stack>;
};
