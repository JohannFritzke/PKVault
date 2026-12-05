import type { TFunction } from 'i18next';

/** PKHeX egg group ids (1 Monster ... 15 Undiscovered). */
export const getEggGroupName = (t: TFunction, group: number): string => {
    switch (group) {
        case 1: return t('dex.egg-group.monster');
        case 2: return t('dex.egg-group.water1');
        case 3: return t('dex.egg-group.bug');
        case 4: return t('dex.egg-group.flying');
        case 5: return t('dex.egg-group.field');
        case 6: return t('dex.egg-group.fairy');
        case 7: return t('dex.egg-group.grass');
        case 8: return t('dex.egg-group.human-like');
        case 9: return t('dex.egg-group.water3');
        case 10: return t('dex.egg-group.mineral');
        case 11: return t('dex.egg-group.amorphous');
        case 12: return t('dex.egg-group.water2');
        case 13: return t('dex.egg-group.ditto');
        case 14: return t('dex.egg-group.dragon');
        case 15: return t('dex.egg-group.undiscovered');
        default: return '-';
    }
};
