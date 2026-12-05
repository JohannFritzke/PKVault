import { usePokedexItems } from '../../list/hooks/use-pokedex-items';

type Neighbor = { species: number; speciesName: string };

/** Previous and next seen species in the Pokédex list, with the current filters. */
export const usePokedexNeighbors = (species: number): { prev?: Neighbor; next?: Neighbor } => {
    const { speciesItemsByGenerationList } = usePokedexItems();

    const list = speciesItemsByGenerationList
        .flatMap(generation => generation.speciesInfos)
        .filter(info => info.isSeen);

    const index = list.findIndex(info => info.species === species);
    if (index === -1)
        return {};

    const pick = (i: number) => {
        const info = list[ i ];
        return info && { species: info.species, speciesName: info.speciesName };
    };

    return {
        prev: pick(index - 1),
        next: pick(index + 1),
    };
};
