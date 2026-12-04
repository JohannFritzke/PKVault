import type React from 'react';
import classes from './ui-sync-banner.module.css';

/** Notice above the saves: amber when it blocks something, neutral otherwise. */
export const UISyncBanner: React.FC<{
    tone: 'attention' | 'default';
    icon: React.ReactNode;
    title: React.ReactNode;
    text: React.ReactNode;
    actions?: React.ReactNode;
}> = ({ tone, icon, title, text, actions }) => {
    return <div className={classes.banner} data-tone={tone}>
        <span className={classes.icon}>{icon}</span>
        <div className={classes.body}>
            <strong>{title}</strong> <span className={classes.text}>{text}</span>
        </div>
        {actions && <div className={classes.actions}>{actions}</div>}
    </div>;
};
