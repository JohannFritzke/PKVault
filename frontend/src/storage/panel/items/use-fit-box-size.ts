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
 * The multiplier is written on the grid element before the browser paints (layout effect),
 * so the box shows up at its final size right away, without growing from the default one.
 *
 * Returns a callback ref for the grid.
 */
export const useFitBoxSize = (cols: number | undefined, rows: number | undefined) => {
    // callback ref kept in state, so the effect reruns when the grid mounts
    const [ grid, setGrid ] = React.useState<HTMLDivElement | null>(null);

    React.useLayoutEffect(() => {
        const area = grid?.parentElement;
        if (!grid || !area || !cols || !rows)
            return;

        const apply = () => {
            const areaStyle = getComputedStyle(area);
            const width = area.clientWidth - parseFloat(areaStyle.paddingLeft) - parseFloat(areaStyle.paddingRight);
            const height = area.clientHeight - parseFloat(areaStyle.paddingTop) - parseFloat(areaStyle.paddingBottom);
            const gap = parseFloat(getComputedStyle(grid).rowGap) || 0;

            const fit = Math.min(
                (width - (cols - 1) * gap) / (cols * spriteBase),
                (height - (rows - 1) * gap) / (rows * spriteBase),
            );

            // 75% of the exact fit: big slots, with some air around the box
            if (fit > 0)
                grid.style.setProperty('--sprite-species-size-multiplier',
                    String(Math.min(2, Math.max(0.5, Math.floor(fit * fitRatio * 100) / 100))));
            else
                grid.style.removeProperty('--sprite-species-size-multiplier');
        };

        // right now, before the first paint
        apply();

        const observer = new ResizeObserver(apply);
        observer.observe(area);
        return () => {
            observer.disconnect();
            grid.style.removeProperty('--sprite-species-size-multiplier');
        };
    }, [ grid, cols, rows ]);

    return setGrid;
};
