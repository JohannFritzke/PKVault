/**
 * Splits a docs title like "3 - Storage" into its chapter number and name.
 * The first page ("PKVault - Feature showcase") has no number: its name drops the "PKVault - " part.
 */
export const getHelpChapter = (title: string): { num?: string; title: string } => {
    const match = /^(\d+)\s*-\s*(.+)$/.exec(title);
    if (match)
        return { num: match[ 1 ], title: match[ 2 ]! };

    return { title: title.replace(/^PKVault\s*-\s*/, '') };
};
