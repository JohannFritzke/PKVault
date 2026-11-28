import React from 'react';

/** sprite size at multiplier 1 (px) */
const spriteBase = 96;

/**
 * Square box slots as big as the panel allows: the biggest sprite multiplier with which
 * all the rows and columns fit in the area around the grid (its parent, minus padding).
 * Recomputed when the panel is resized.
 *
 * Returns a callback ref for the grid and the style that sets the multiplier.
 */
export const useFitBoxSize = (cols: number | undefined, slotCount: number) => {
    // callback ref kept in state, so the effect reruns when the grid mounts
    const [ grid, setGrid ] = React.useState<HTMLDivElement | null>(null);
    const [ multiplier, setMultiplier ] = React.useState<number>();

    React.useEffect(() => {
        const area = grid?.parentElement;
        if (!grid || !area || !cols)
            return;

        const rows = Math.ceil(slotCount / cols);

        const observer = new ResizeObserver(() => {
            const areaStyle = getComputedStyle(area);
            const width = area.clientWidth - parseFloat(areaStyle.paddingLeft) - parseFloat(areaStyle.paddingRight);
            const height = area.clientHeight - parseFloat(areaStyle.paddingTop) - parseFloat(areaStyle.paddingBottom);
            const gap = parseFloat(getComputedStyle(grid).rowGap) || 0;

            const fit = Math.min(
                (width - (cols - 1) * gap) / (cols * spriteBase),
                (height - (rows - 1) * gap) / (rows * spriteBase),
            );

            // a hair smaller than the exact fit, so rounding never brings a scrollbar
            setMultiplier(fit > 0
                ? Math.min(2, Math.max(0.5, Math.floor(fit * 100) / 100 - 0.01))
                : undefined);
        });
        // the observer also fires once right away with the current size
        observer.observe(area);
        return () => observer.disconnect();
    }, [ grid, cols, slotCount ]);

    const style = cols && multiplier
        ? { '--sprite-species-size-multiplier': multiplier } as React.CSSProperties
        : undefined;

    return [ setGrid, style ] as const;
};
