import { EmptyState, Loader } from '@mantine/core';
import type React from 'react';
import { useDexGetAll, useDexGetLocations } from '../../../data/sdk/dex/dex.gen';
import { AbilityPermission, type EntityContext, type GameVersion } from '../../../data/sdk/model';
import { useStaticData } from '../../../hooks/use-static-data';
import { SpeciesImg } from '../../../img/species-img';
import { useTranslate } from '../../../translate/i18n';
import { UISpriteSizeWrapper } from '../../../ui/sprite-img/ui-sprite-size-wrapper';
import { switchUtil } from '../../../util/switch-util';
import { MapPinIcon, PackageOpenIcon } from 'lucide-react';
import classes from './pokedex-details-locations.module.css';

type PokedexDetailsLocationsProps = {
    saveId: number;
    context: EntityContext;
    version: GameVersion;
    species: number;
};

export const PokedexDetailsLocations: React.FC<PokedexDetailsLocationsProps> = ({ saveId, context, version, species }) => {
    const { t } = useTranslate();

    const staticData = useStaticData();

    const dex = useDexGetAll();

    const dexLocations = useDexGetLocations({ version, species });

    const isPending = [ dex, dexLocations ].some(q => q.isPending);

    if (isPending)
        return <Loader />;

    const dexData = dex.data?.data[ species ]?.[ saveId ]?.forms ?? [];

    const getAbilities = (forms: number[], abilitiesAllowed: AbilityPermission) => {
        type Abilities = [ number?, number?, number?];

        const abilities = forms.reduce<Abilities>((acc, form) => {
            const formItem = dexData[ form ];
            if (!formItem)
                return acc;

            const abilities: Abilities = [ ...acc ];

            formItem.abilities.forEach((a, i) => {
                if (a === formItem.abilityHidden)
                    abilities[ 2 ] = a;
                else
                    abilities[ i ] = a;
            });

            return abilities;
        }, []);

        const getName = (index: 0 | 1 | 2) => {
            const ability = abilities[ index ];
            if (ability === undefined)
                return;

            const name = staticData.abilities[ ability ]?.name;
            return index === 2 ? `${name} (${t('details.ability.hidden')})` : name;
        };

        const names: (string | undefined)[] = switchUtil(abilitiesAllowed, {
            [ AbilityPermission.Any12 ]: [ getName(0), getName(1) ],
            [ AbilityPermission.Any12H ]: [ getName(0), getName(1), getName(2) ],
            [ AbilityPermission.OnlyFirst ]: [ getName(0) ],
            [ AbilityPermission.OnlySecond ]: [ getName(1) ],
            [ AbilityPermission.OnlyHidden ]: [ getName(2) ],
        });

        return names.filter(Boolean).join(' / ');
    };

    const rows = Object.entries(dexLocations.data?.data.locations ?? {}).flatMap(([ locationName, locationsByMethod ]) =>
        Object.entries(locationsByMethod).flatMap(([ encounterMethodName, locations ]) =>
            locations.map((l, i) => <tr key={`${locationName}-${encounterMethodName}-${i}`}>
                <td>
                    <span className={classes.place}><MapPinIcon size={14} />{locationName}</span>
                </td>
                <td className={classes.method}>{encounterMethodName}</td>
                <td>
                    <span className={classes.forms}>
                        {l.forms.map(form => <SpeciesImg key={form} context={context} species={species} form={form} isEgg={l.isEgg} isShiny={l.isShiny} />)}
                    </span>
                </td>
                <td>
                    {t('details.level')} {[ ...l.levels ]
                        .sort((l1, l2) => (l1.levelMin + l1.levelMax) / 2 - (l2.levelMin + l2.levelMax) / 2)
                        .map(({ levelMin, levelMax }) => `${levelMin}${levelMax === levelMin ? '' : '–' + levelMax}`)
                        .join(', ')}
                    {l.abilitiesAllowed !== AbilityPermission.Any12 && <div className={classes.ability}>
                        {t('details.ability')}: {getAbilities(l.forms, l.abilitiesAllowed)}
                    </div>}
                </td>
            </tr>)
        )
    );

    if (rows.length === 0)
        return <EmptyState size='xs' icon={<PackageOpenIcon />} />;

    return <UISpriteSizeWrapper speciesSize='sm' component='div'>
        <table className={classes.table}>
            <thead>
                <tr>
                    <th>{t('dex.locations.place')}</th>
                    <th>{t('dex.locations.method')}</th>
                    <th />
                    <th>{t('dex.locations.level')}</th>
                </tr>
            </thead>
            <tbody>{rows}</tbody>
        </table>
        <div className={classes.note}>{t('dex.locations.note')}</div>
    </UISpriteSizeWrapper>;
};
