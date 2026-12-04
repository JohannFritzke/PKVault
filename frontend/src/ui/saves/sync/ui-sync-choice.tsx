import type React from 'react';
import { WithControlsIcons } from '../../interaction/controls/icons/with-controls-icons';
import { getSelectControl } from '../../interaction/focus-controls/common-controls/select-controls';
import { useFocusControls } from '../../interaction/focus-controls/use-focus-controls';
import classes from './ui-sync-choice.module.css';

export type UISyncChoiceRow = {
    label: React.ReactNode;
    value: React.ReactNode;
    strong?: boolean;
};

export type UISyncChoiceProps = {
    name: string;
    title: React.ReactNode;
    /** Short tag on the right: "THIS PC" / "IN THE CLOUD". */
    tag: React.ReactNode;
    /** Where this version is: path or device. */
    where?: React.ReactNode;
    rows: UISyncChoiceRow[];
    note?: React.ReactNode;
    selected: boolean;
    selectLabel: string;
    onSelect: () => void;
};

/** One of the two versions in a sync conflict dialog. */
export const UISyncChoice: React.FC<UISyncChoiceProps> = ({ name, title, tag, where, rows, note, selected, selectLabel, onSelect }) => {
    const { focusProps, controlProps, controlIcons } = useFocusControls({
        scopeNodeId: name,
        controls: [
            getSelectControl({
                label: selectLabel,
                action: () => onSelect(),
            }),
        ],
    });

    return <WithControlsIcons placement='out' icons={controlIcons('open')} className={classes.wrapper}>
        <div
            role='radio'
            aria-checked={selected}
            className={classes.choice}
            data-selected={selected}
            {...focusProps}
            {...controlProps('open')}
        >
            <div className={classes.head}>
                <span className={classes.radio} />
                <span className={classes.title}>{title}</span>
                <span className={classes.tag}>{tag}</span>
            </div>

            {where && <div className={classes.where}>{where}</div>}

            {rows.map((row, i) => <div key={i} className={classes.row}>
                <span className={classes.rowLabel}>{row.label}</span>
                <span data-strong={row.strong || undefined}>{row.value}</span>
            </div>)}

            {note && <div className={classes.note}>{note}</div>}
        </div>
    </WithControlsIcons>;
};
