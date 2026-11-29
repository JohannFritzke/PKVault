import { Tooltip, useComputedColorScheme, useMantineColorScheme } from '@mantine/core';
import { MoonIcon, SunIcon } from 'lucide-react';
import type React from 'react';
import { flushSync } from 'react-dom';
import { UIActionIcon, type UIActionIconProps } from '../../../form/button/ui-action-icon';
import { useTranslate } from '../../../../translate/i18n';

/**
 * Runs the theme change as a circle that grows from the theme button over the whole window
 * (View Transitions API). Falls back to an instant change where it isn't supported
 * or when the system asks to reduce motion.
 */
const switchWithCircle = (origin: HTMLElement | null, change: () => void) => {
    const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (!origin || reduceMotion || typeof document.startViewTransition !== 'function') {
        change();
        return;
    }

    const rect = origin.getBoundingClientRect();
    const x = rect.left + rect.width / 2;
    const y = rect.top + rect.height / 2;
    // far enough to cover the farthest corner of the window
    const radius = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));

    const transition = document.startViewTransition(() => flushSync(change));

    transition.ready.then(() => {
        document.documentElement.animate(
            { clipPath: [ `circle(0px at ${x}px ${y}px)`, `circle(${radius}px at ${x}px ${y}px)` ] },
            { duration: 450, easing: 'ease-in-out', pseudoElement: '::view-transition-new(root)' },
        );
    }).catch(() => { /* transition skipped: the theme is already changed */ });
};

export const UIToggleColorScheme: React.FC<Partial<UIActionIconProps>> = (props) => {
    const { t } = useTranslate();

    const colorScheme = useComputedColorScheme('light');

    const { setColorScheme } = useMantineColorScheme();

    const label = colorScheme === 'light' ? t('header.sub.theme.dark') : t('header.sub.theme.light');

    return <Tooltip label={label}>
        <UIActionIcon
            name='color-scheme'
            controlLabel={label}
            onClick={e => switchWithCircle(
                e?.currentTarget instanceof HTMLElement ? e.currentTarget : null,
                () => setColorScheme(colorScheme === 'light' ? 'dark' : 'light'),
            )}
            variant='default'
            size={24}
            {...props}
        >
            {colorScheme === 'light'
                ? <MoonIcon />
                : <SunIcon />}
        </UIActionIcon>
    </Tooltip>;
};
