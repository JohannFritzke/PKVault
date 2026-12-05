import React from 'react';
import { Route } from '../../routes/pokedex';
import { UIStorageDetailsDialog } from '../../ui/storage/storage-details/dialog/ui-storage-details-dialog';
import { PokedexDetails } from './pokedex-details';

/** The Pokédex list, and the details of the selected species in a dialog (like the storage pokémon dialog). */
export const PokedexMainWrapperDetails: React.FC<{ children: React.ReactNode }> = ({ children }) => {
    const selected = Route.useSearch({ select: search => search.selected });

    const navigate = Route.useNavigate();

    // closing plays the animation first; the selection (which the content reads) is cleared after it
    const [ closingSpecies, setClosingSpecies ] = React.useState<number>();
    const closing = selected !== undefined && closingSpecies === selected;
    const close = React.useCallback(() => setClosingSpecies(selected), [ selected ]);

    return <>
        {children}

        <UIStorageDetailsDialog
            opened={selected !== undefined && !closing}
            onClose={close}
            onExited={() => {
                if (closing) {
                    setClosingSpecies(undefined);
                    void navigate({
                        search: search => ({ ...search, selected: undefined }),
                    });
                }
            }}
        >
            {selected !== undefined && <PokedexDetails key={selected} onClose={close} />}
        </UIStorageDetailsDialog>
    </>;
};
