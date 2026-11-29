import React from 'react';
import { UIDetailsMoveCard } from '../../../ui/storage/storage-details/content/moves/ui-details-move-card';
import { UIDetailsMoveSlot } from '../../../ui/storage/storage-details/content/moves/ui-details-move-slot';
import { UIDetailsMoveRow, type UIDetailsMoveRowProps } from '../../../ui/storage/storage-details/content/moves/ui-details-move-row';
import { useStaticMove } from './hooks/use-static-move';

export type MoveItemProps = Pick<UIDetailsMoveRowProps, 'nameWidth' | 'onClick' | 'isAlpha' | 'isValid'> & {
    pkmId?: string;
    saveId: number | null;
    generation?: number;
    move: number;
    level?: number;
    /** card in the details dialog, table row elsewhere (Pokédex) */
    asCard?: boolean;
    /** compact line of the edit form, with these actions at the end */
    slotActions?: React.ReactNode;
};

export const MoveItem: React.FC<MoveItemProps> = ({ pkmId, saveId, generation, move, level, isAlpha, isValid, asCard, slotActions, ...rest }) => {
    const getStaticMove = useStaticMove(saveId, pkmId, generation);

    const { staticMove, forGen } = React.useMemo(() => getStaticMove(move), [ getStaticMove, move ]);

    if (!staticMove || !forGen)
        return null;

    if (slotActions)
        return <UIDetailsMoveSlot
            type={forGen.type}
            category={forGen.category}
            name={staticMove.name}
            power={forGen.power}
            accuracy={forGen.accuracy}
            isAlpha={isAlpha}
            isValid={isValid}
            actions={slotActions}
        />;

    if (asCard)
        return <UIDetailsMoveCard
            type={forGen.type}
            category={forGen.category}
            name={staticMove.name}
            power={forGen.power}
            accuracy={forGen.accuracy}
            isAlpha={isAlpha}
            isValid={isValid}
        />;

    return <UIDetailsMoveRow
        type={forGen.type}
        category={forGen.category}
        name={staticMove.name}
        power={forGen.power}
        accuracy={forGen.accuracy}
        level={level}
        isAlpha={isAlpha}
        isValid={isValid}
        {...rest}
    />;
};
