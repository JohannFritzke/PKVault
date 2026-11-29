import { Box, Tooltip } from '@mantine/core';
import { UsersIcon } from 'lucide-react';
import type React from 'react';
import { UIActionIcon } from '../form/button/ui-action-icon';
import classes from './ui-friends-drawer.module.css';

type UIFriendsButtonProps = {
    label: string;
    opened: boolean;
    /** requests received, shown as a small count */
    count: number;
    onClick: () => void;
};

/** Header button next to the bell: opens the friends drawer. */
export const UIFriendsButton: React.FC<UIFriendsButtonProps> = ({ label, opened, count, onClick }) => {
    return <Tooltip label={label} disabled={opened}>
        <Box className={classes.buttonTarget}>
            <UIActionIcon
                name='friends-btn'
                controlLabel={label}
                onClick={onClick}
                variant={opened ? 'filled' : 'default'}
                color={opened ? 'primary' : undefined}
                size={36}
            >
                <UsersIcon />
            </UIActionIcon>
            {count > 0 && <span className={classes.badge}>{count}</span>}
        </Box>
    </Tooltip>;
};
