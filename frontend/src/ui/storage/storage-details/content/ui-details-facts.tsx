import { Tooltip } from '@mantine/core';
import type React from 'react';
import classes from './ui-details-facts.module.css';

export type UIDetailsFact = {
    label: React.ReactNode;
    value: React.ReactNode;
    /** full value on hover, for values cut by the column (long ids...) */
    title?: string;
};

/** Label / value lines in two columns (General and Origin tabs). */
export const UIDetailsFacts: React.FC<{ facts: (UIDetailsFact | false | undefined | null)[]; columns?: 1 | 2 }> = ({ facts, columns = 2 }) => {
    return <div className={classes.facts} data-columns={columns}>
        {facts.filter(fact => !!fact).map((fact, i) => <div key={i} className={classes.fact}>
            <span className={classes.label}>{fact.label}</span>
            <Tooltip label={fact.title} disabled={!fact.title}>
                <span className={classes.value}>{fact.value}</span>
            </Tooltip>
        </div>)}
    </div>;
};
