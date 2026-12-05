/**
 * PKHeX egg group ids (1 Monster ... 15 Undiscovered).
 * Kept in English in every language, by choice (names players know from the games' data).
 */
const EGG_GROUPS: Record<number, string> = {
    1: 'Monster',
    2: 'Water 1',
    3: 'Bug',
    4: 'Flying',
    5: 'Field',
    6: 'Fairy',
    7: 'Grass',
    8: 'Human-Like',
    9: 'Water 3',
    10: 'Mineral',
    11: 'Amorphous',
    12: 'Water 2',
    13: 'Ditto',
    14: 'Dragon',
    15: 'Undiscovered',
};

export const getEggGroupName = (group: number): string => EGG_GROUPS[ group ] ?? '-';
