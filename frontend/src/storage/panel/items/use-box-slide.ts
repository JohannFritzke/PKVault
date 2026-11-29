import React from 'react';

const distance = 32;

/**
 * Slides the box grid in when the box changes inside the same storage:
 * from the right when going to a next box, from the left when going back.
 * Uses the Web Animations API on the element itself, so nothing is re-mounted (focus stays).
 *
 * Returns a callback ref for the grid.
 */
export const useBoxSlide = (storageKey: string, boxId: number | undefined, boxOrder: number | undefined) => {
    const [ element, setElement ] = React.useState<HTMLElement | null>(null);

    const previous = React.useRef<{ storageKey: string; boxId?: number; boxOrder?: number }>(undefined);

    React.useLayoutEffect(() => {
        const last = previous.current;
        previous.current = { storageKey, boxId, boxOrder };

        if (!element || !last
            || last.storageKey !== storageKey // another save / PKVault: no slide
            || last.boxId === boxId
            || boxOrder === undefined || last.boxOrder === undefined
        )
            return;

        if (matchMedia('(prefers-reduced-motion: reduce)').matches)
            return;

        const direction = boxOrder > last.boxOrder ? 1 : -1;

        element.animate([
            { transform: `translateX(${direction * distance}px)`, opacity: 0 },
            { transform: 'translateX(0)', opacity: 1 },
        ], { duration: 180, easing: 'ease-out' });
    }, [ element, storageKey, boxId, boxOrder ]);

    return React.useCallback((el: HTMLDivElement | null) => setElement(el), []);
};
