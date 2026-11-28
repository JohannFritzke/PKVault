import { Group } from '@mantine/core';
import React from 'react';

type UIPokedexMainSectionProps = {
    isFirstSection: boolean;
    minSpecies: number;
    maxSpecies: number;
    children: React.ReactNode;
};

/**
 * One generation of the pokedex grid.
 * Cards render their sprites by themselves once near the screen (see `useSeenOnce`).
 */
export const UIPokedexMainSection: React.FC<UIPokedexMainSectionProps> = ({ children }) => {
    return <Group gap='sm' py='md'>
        {children}
    </Group>;
};
