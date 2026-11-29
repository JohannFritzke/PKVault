import { Box, Tooltip } from '@mantine/core';
import { BellIcon } from 'lucide-react';
import type React from 'react';
import { UIActionIcon } from '../form/button/ui-action-icon';
import classes from './ui-notifications.module.css';

type UINotificationsButtonProps = {
    label: string;
    opened: boolean;
    /** unread notifications, shown as a small count */
    count: number;
    onClick: () => void;
} & Omit<React.ComponentProps<'div'>, 'onClick'>;

/** Header bell: always enabled, opens the notifications dropdown. */
// ref and props are given by the popover target
export const UINotificationsButton: React.FC<UINotificationsButtonProps> = ({ label, opened, count, onClick, ...rest }) => {
    return <Tooltip label={label} disabled={opened}>
        <Box {...rest} className={classes.buttonTarget}>
            <UIActionIcon
                name='alerts-btn'
                controlLabel={label}
                onClick={onClick}
                variant={opened ? 'filled' : 'default'}
                color={opened ? 'primary' : undefined}
                size={36}
            >
                <BellIcon />
            </UIActionIcon>
            {count > 0 && <span className={classes.badge}>{count > 99 ? '99+' : count}</span>}
        </Box>
    </Tooltip>;
};
