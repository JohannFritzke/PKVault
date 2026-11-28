import React from "react";
import { withErrorCatcher } from "../../error/with-error-catcher";
import { Route } from "../../routes/pokedex";
import { UIPokedexItem } from '../../ui/pokedex/pokedex-item/ui-pokedex-item';
import { DexFormItem } from "./dex-item/dex-form-item";
import type { SpeciesFormItem } from "./hooks/use-pokedex-items";

export type PokedexItemProps = {
  species: number;
  speciesName: string;
  isSeen: boolean;
  items: SpeciesFormItem[];
};

const sameItem = (a: SpeciesFormItem, b: SpeciesFormItem) => (Object.keys(a) as (keyof SpeciesFormItem)[])
  .every(key => key === 'genders'
    ? a.genders.join() === b.genders.join()
    : a[ key ] === b[ key ])
  && Object.keys(a).length === Object.keys(b).length;

/**
 * Items are recomputed (new objects) on every filter change:
 * compare their content so only the cards that really change render again.
 */
const sameProps = (prev: PokedexItemProps, next: PokedexItemProps) => prev.species === next.species
  && prev.speciesName === next.speciesName
  && prev.isSeen === next.isSeen
  && prev.items.length === next.items.length
  && prev.items.every((item, i) => sameItem(item, next.items[ i ]!));

export const PokedexItem: React.FC<PokedexItemProps> = withErrorCatcher("item", React.memo(({ species, speciesName, isSeen, items }) => {
  const navigate = Route.useNavigate();

  const selected = Route.useSearch({ select: (search) => search.selected === species });

  const onClick = React.useMemo(() => isSeen
    ? () =>
      navigate({
        search: {
          selected: selected ? undefined : species,
        },
      })
    : undefined,
    [ navigate, isSeen, selected, species ],
  );

  return <UIPokedexItem
    id={`species-${species}`}
    species={species}
    // form={}
    label={speciesName}
    selected={selected}
    unseen={!isSeen}
    onClick={onClick}
  >
    {items.map((item) => (
      <DexFormItem key={item.id} {...item} />
    ))}
  </UIPokedexItem>;
}, sameProps));
