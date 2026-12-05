using PKHeX.Core;

namespace PKVault.Core;

/// <summary>
/// Fork: EV yield and egg groups of a species form, shown in the Pokédex details dialog.
/// Kept apart from the gen services so the upstream files stay mergeable.
/// </summary>
public static class DexExtraInfos
{
    public static DexItemForm WithExtraInfos(this DexItemForm value, SaveFile save, ushort species, byte form)
    {
        if (species > save.MaxSpeciesID)
            return value;

        var pi = save.Personal.GetFormEntry(species, form);

        return value with
        {
            EvYield = GetEvYield(pi),
            EggGroups = GetEggGroups(pi),
        };
    }

    /// <summary>Same order as BaseStats: HP, Atk, Def, SpA, SpD, Spe. Null before gen 3 (stat experience).</summary>
    private static int[]? GetEvYield(PersonalInfo pi) => pi is IEffortValueYield ev
        ? [ ev.EV_HP, ev.EV_ATK, ev.EV_DEF, ev.EV_SPA, ev.EV_SPD, ev.EV_SPE ]
        : null;

    /// <summary>PKHeX egg group ids (1 Monster ... 15 Undiscovered). Null in gen 1 (no breeding).</summary>
    private static int[]? GetEggGroups(PersonalInfo pi) => pi is IPersonalEgg egg
        ? [ .. new[] { egg.EggGroup1, egg.EggGroup2 }.Where(g => g > 0).Distinct() ]
        : null;
}
