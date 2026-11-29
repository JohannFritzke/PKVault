import { Group, Stack, Table } from '@mantine/core';
import React from 'react';
import classes from './ui-details-content-cosmetic.module.css';

export type UIDetailsContentCosmeticProps = {
    contest: React.ReactNode;
    ribbons: React.ReactNode;
};

export const UIDetailsContentCosmetic: React.FC<UIDetailsContentCosmeticProps> = ({
    contest, ribbons,
}) => {
    return <Stack>
        <Table
            className={classes.uiDetailsContentCosmetic}
            verticalSpacing={10}
            horizontalSpacing={0}
        >
            <Table.Tbody>
                {contest}
            </Table.Tbody>
        </Table>

        {ribbons && <Group>
            {ribbons}
        </Group>}
    </Stack>;
};
