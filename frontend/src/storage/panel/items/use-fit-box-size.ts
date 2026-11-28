import React from 'react';

/** sprite size at multiplier 1 (px) */
const spriteBase = 96;

/** share of the panel the box takes (1 = fills it) */
const fitRatio = 0.75;

/**
 * Square box slots as big as the panel allows: the biggest sprite multiplier with which
 * a box of `cols` x `rows` slots fits in the area around the grid (its parent, minus padding).
 * Recomputed when the panel is resized.
 *
 * Boxes without a grid layout (party...) pass the layout of the regular boxes of the same
 * game, so their slots get the very same size.
 *
 * Returns a callback ref for the grid and the style that sets the multiplier.
 */
export const useFitBoxSize = (cols: number | undefined, rows: number | undefined) => {
    // callback ref kept in state, so the effect reruns when the grid mounts
    const [ grid, setGrid ] = React.useState<HTMLDivElement | null>(null);
    const [ multiplier, setMultiplier ] = React.useState<number>();

    React.useEffect(() => {
        const area = grid?.parentElement;
        if (!grid || !area || !cols || !rows)
            return;

        const observer = new ResizeObserver(() => {
            const areaStyle = getComputedStyle(area);
            const width = area.clientWidth - parseFloat(areaStyle.paddingLeft) - parseFloat(areaStyle.paddingRight);
            const height = area.clientHeight - parseFloat(areaStyle.paddingTop) - parseFloat(areaStyle.paddingBottom);
            const gap = parseFloat(getComputedStyle(grid).rowGap) || 0;

            const fit = Math.min(
                (width - (cols - 1) * gap) / (cols * spriteBase),
                (height - (rows - 1) * gap) / (rows * spriteBase),
            );

            // 75% of the exact fit: big slots, with some air around the box
            setMultiplier(fit > 0
                ? Math.min(2, Math.max(0.5, Math.floor(fit * fitRatio * 100) / 100))
                : undefined);
        });
        // the observer also fires once right away with the current size
        observer.observe(area);
        return () => observer.disconnect();
    }, [ grid, cols, rows ]);

    const style = cols && multiplier
        ? { '--sprite-species-size-multiplier': multiplier } as React.CSSProperties
        : undefined;

    return [ setGrid, style ] as const;
};
