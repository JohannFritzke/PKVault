import { HistoryContext } from '../../../context/history-context';
import { usePkmIndex } from '../../../data/hooks/use-pkm-index';
import type { PkmBaseDTO } from '../../../data/sdk/model';
import { Route } from '../../../routes';

const isMainOrSavePkm = (pkm: PkmBaseDTO) => !('isMain' in pkm) || !!pkm.isMain;

/** Pokémon of a species in a save (or in the PKVault storage when saveId is null). */
export const useOwnedPkms = (saveId: number | null, species: number) => {
    const pkmsQuery = usePkmIndex(saveId, data => data.data.bySpecies[ species ]);

    return {
        isPending: pkmsQuery.isPending,
        pkms: (pkmsQuery.data ?? []).filter(isMainOrSavePkm),
    };
};

/** Opens a pokémon of the Pokédex in the storage page, selected. */
export const useOpenInStorage = (saveId: number | null) => {
    const navigate = Route.useNavigate();

    const storageHistoryValue = HistoryContext.useValue()[ '/storage' ];

    return (pkm: PkmBaseDTO) => saveId && 'saveId' in pkm
        ? navigate({
            to: '/storage',
            search: {
                storages: [
                    storageHistoryValue?.search.storages?.[ 0 ] ?? { saveId: null },
                    { saveId, boxId: pkm.boxId },
                ],
                selected: {
                    storage: 1,
                    saveId,
                    id: pkm.id,
                },
            },
        })
        : navigate({
            to: '/storage',
            search: {
                storages: [
                    {
                        saveId: null,
                        boxId: pkm.boxId,
                    },
                    storageHistoryValue?.search.storages?.[ 1 ],
                ].filter(v => typeof v !== 'undefined'),
                selected: {
                    storage: 0,
                    saveId: undefined,
                    id: pkm.id,
                },
            },
        });
};
