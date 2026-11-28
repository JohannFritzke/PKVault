import React from 'react';

const margin = '400px';

const callbacks = new WeakMap<Element, () => void>();

let observer: IntersectionObserver | undefined;

/**
 * One observer shared by every element: hundreds of cards cost one observer, not hundreds.
 */
const getObserver = () => {
    observer ??= new IntersectionObserver(
        entries => entries.forEach(entry => {
            if (!entry.isIntersecting)
                return;

            callbacks.get(entry.target)?.();
            callbacks.delete(entry.target);
            observer?.unobserve(entry.target);
        }),
        {
            threshold: 0,
            rootMargin: margin, // from some distance of the viewport
            scrollMargin: margin, // same inside scroll containers
        },
    );
    return observer;
};

/**
 * True once the element came near the screen, and then stays true.
 * Lets long lists (pokedex) render their heavy content a few items at a time while scrolling,
 * instead of whole sections at once, and never unmount it again.
 *
 * Returns a callback ref for the element.
 */
export const useSeenOnce = () => {
    const [ element, setElement ] = React.useState<Element | null>(null);
    const [ seen, setSeen ] = React.useState(false);

    React.useEffect(() => {
        if (!element || seen)
            return;

        callbacks.set(element, () => setSeen(true));
        getObserver().observe(element);

        return () => {
            callbacks.delete(element);
            getObserver().unobserve(element);
        };
    }, [ element, seen ]);

    return [ setElement, seen ] as const;
};
