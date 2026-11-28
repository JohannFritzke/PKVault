import { NavLink } from '@mantine/core';
import type React from 'react';
import { WithControlsIcons } from '../ui/interaction/controls/icons/with-controls-icons';
import { getSelectControl } from '../ui/interaction/focus-controls/common-controls/select-controls';
import { useFocusControls } from '../ui/interaction/focus-controls/use-focus-controls';
import { getHelpChapter } from './get-help-chapter';
import classes from './help-dialog.module.css';
import { useHelpNavigate, type DocsGenEnSlugs } from './hooks/use-help-navigate';

type HelpDialogMenuItemProps = {
    endPath: string;
    selected: boolean;
    title: string;
};

export const HelpDialogMenuItem: React.FC<HelpDialogMenuItemProps> = ({ endPath, selected, title }) => {
    const chapter = getHelpChapter(title);
    // stays on the current page (a root Link to '.' went to the storage page)
    const helpNavigate = useHelpNavigate();

    const { focusProps, controlProps, controlIcons } = useFocusControls({
        scopeNodeId: endPath,
        // focusOnMount,
        controls: [
            getSelectControl({
                label: title,
            }),
        ],
    });

    return <WithControlsIcons placement='out' icons={controlIcons('open')}>
        <NavLink
            component='button'
            type='button'
            {...focusProps}
            {...controlProps('open') as object}
            onClick={() => helpNavigate(endPath as DocsGenEnSlugs)}
            active={selected}
            variant="filled"
            leftSection={<span className={classes.navNum}>{chapter.num ?? '•'}</span>}
            label={chapter.title}
            className={classes.navItem}
        />
    </WithControlsIcons>;
};
