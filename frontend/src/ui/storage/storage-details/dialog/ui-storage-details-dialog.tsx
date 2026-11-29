import { CloseButton, Modal, useMatches } from '@mantine/core';
import { useReducedMotion } from '@mantine/hooks';
import type React from 'react';
import classes from './ui-storage-details-dialog.module.css';

type UIStorageDetailsDialogProps = {
    opened: boolean;
    onClose: () => void;
    children: React.ReactNode;
};

/** Pokémon details in a centered dialog (replaces the side panel for a single pokémon). */
export const UIStorageDetailsDialog: React.FC<UIStorageDetailsDialogProps> = ({ opened, onClose, children }) => {
    const fullScreen = useMatches({ base: true, sm: false });

    const reduceMotion = useReducedMotion();

    return <Modal
        opened={opened}
        onClose={onClose}
        keepMounted={false}
        withCloseButton={false}
        // Escape is the "back" control of the dialog content
        closeOnEscape={false}
        size={760}
        fullScreen={fullScreen}
        padding={0}
        // fades in while growing from 95%, like the shadcn dialog
        transitionProps={{
            transition: {
                in: { opacity: 1, transform: 'scale(1)' },
                out: { opacity: 0, transform: 'scale(0.95)' },
                transitionProperty: 'opacity, transform',
            },
            duration: reduceMotion ? 0 : 150,
            // the content goes away with the selection, closing must not show an empty box shrinking
            exitDuration: 0,
            timingFunction: 'ease-out',
        }}
        overlayProps={{ transitionProps: { duration: reduceMotion ? 0 : 150, exitDuration: 0 } }}
        styles={{
            // nested popovers (trade, release...) must not be cut by the dialog
            content: { overflow: 'visible' },
        }}
    >
        {children}
    </Modal>;
};

export type UIStorageDetailsDialogLayoutProps = {
    /** Versions strip of the pokémon, only when there is a choice (renders nothing otherwise). */
    header: React.ReactNode;
    main: React.ReactNode;
    notice?: React.ReactNode;
    /** Tabs, or the edit form. */
    body: React.ReactNode;
    footer: React.ReactNode;
    onClose: () => void;
};

export const UIStorageDetailsDialogLayout: React.FC<UIStorageDetailsDialogLayoutProps> = ({ header, main, notice, body, footer, onClose }) => {
    return <div className={classes.root}>
        <div className={classes.header}>{header}</div>
        <div className={classes.main}>
            {main}
            <CloseButton className={classes.close} onClick={onClose} />
        </div>
        {notice && <div className={classes.notice}>{notice}</div>}
        <div className={classes.body}>{body}</div>
        <div className={classes.footer}>{footer}</div>
    </div>;
};
