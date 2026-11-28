import { Box, Card, type CardProps } from '@mantine/core';
import clsx from 'clsx';
import React from 'react';
import { useStorageMode } from '../../inventory/context/storage-mode-context';
import { getScrollPadding } from '../../scrollbar-width/util/get-scroll-padding';
import classes from './ui-storage-panel.module.css';

export type UIStoragePanelProps = {
    gameTabs: React.ReactNode;
    header: React.ReactNode;
    children: React.ReactNode;
    footer: React.ReactNode;
    backgroundImageUrl?: string;
} & CardProps;

export const UIStoragePanel: React.FC<UIStoragePanelProps> = ({ gameTabs, header, children, footer, backgroundImageUrl, className, ...rest }) => {
    const storageMode = useStorageMode().state;

    return <Card
        withBorder
        radius={6}
        shadow='none'
        h='100%'
        className={clsx(classes.panel, className)}
        style={{
            borderColor: storageMode === 'inventory'
                ? 'var(--mantine-color-violet-4)'
                : undefined,
        }}
        {...rest}
    >
        {header
            // one row: storage picker on the left, current box with ‹ › in the middle, menu on the right.
            // Both open their existing lists (saves / boxes) as an overlay below the row.
            ? <Card.Section withBorder className={classes.headerRow}>
                <Box className={classes.storageCell}>
                    {gameTabs}
                </Box>
                <Box className={classes.boxCell}>
                    {header}
                </Box>
            </Card.Section>
            // no storage chosen yet: the save list fills the panel
            : <Card.Section className={classes.tabsSection}>
                {gameTabs}
            </Card.Section>}

        {children && <Card.Section inheritPadding py='lg' withBorder className={classes.content} style={{
            paddingRight: getScrollPadding('md'),
            backgroundImage: backgroundImageUrl && `url("${backgroundImageUrl}")`,
        }}>
            {children}
        </Card.Section>}

        {footer && <Card.Section inheritPadding withBorder className={classes.footer}>
            {footer}
        </Card.Section>}
    </Card>;
};
