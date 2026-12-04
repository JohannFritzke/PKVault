import { Button, Card, Group, Text, Tooltip } from '@mantine/core';
import { ListIcon, LockIcon, SaveIcon, ShieldCheckIcon, SortDescIcon, Undo2Icon } from 'lucide-react';
import { clsx } from 'clsx';
import React from 'react';
import { useTranslate } from '../../translate/i18n';
import { UIButton } from '../form/button/ui-button';
import { WithControlsIcons } from '../interaction/controls/icons/with-controls-icons';
import { getSelectControl } from '../interaction/focus-controls/common-controls/select-controls';
import { DrawerWithControls } from '../interaction/focus-controls/components/popover/drawer-with-controls';
import { useFocusControls } from '../interaction/focus-controls/use-focus-controls';
import { FocusScope } from '../interaction/focus/scope/focus-scope';
import { usePanelControls } from '../layout/hooks/use-panel-controls';
import { UIActionsDrawerContent, type UIActionsDrawerContentProps } from './drawer/ui-actions-drawer-content';
import classes from './ui-actions-panel.module.css';

export type UIActionsPanelProps = UIActionsDrawerContentProps;

export const UIActionsPanel: React.FC<UIActionsPanelProps> = ({ data, onDelete, onSave, saveBlockedLabel }) => {
    const { panelProps, nodeId, childScopeId, controlIcons } = usePanelControls('actions');

    // floating bar, only while there is something to save
    if (data.length === 0)
        return null;

    return <WithControlsIcons placement='out' icons={controlIcons('open')} className={classes.floating}>
        <Card
            orientation='horizontal'
            p={8}
            pl='md'
            {...panelProps}
            className={clsx(classes.bar, panelProps.className)}
        >
            <FocusScope id={childScopeId} parentNodeId={nodeId}>
                <UIActionsPanelContent
                    data={data}
                    onDelete={onDelete}
                    onSave={onSave}
                    saveBlockedLabel={saveBlockedLabel}
                />
            </FocusScope>
        </Card>
    </WithControlsIcons>;
};

const UIActionsPanelContent: React.FC<UIActionsPanelProps> = ({ data, onDelete, onSave, saveBlockedLabel }) => {
    const { t } = useTranslate();

    const hasActions = data.length > 0;

    const [ opened, setOpened ] = React.useState(false);

    const onSaveAndClose = hasActions && onSave && !saveBlockedLabel
        ? (async () => {
            await onSave();
            setOpened(false);
        })
        : undefined;

    const { focusProps, controlProps, controlIcons } = useFocusControls({
        scopeNodeId: 'actions-panel',
        controls: [
            hasActions && getSelectControl({
                label: t('storage.save-actions.actions.controls-label-details'),
                action: () => {
                    setOpened(true);
                },
            }),
            onSaveAndClose && {
                name: 'save',
                label: t('action.save'),
                spread: false,
                triggers: {
                    gamepad: {
                        type: 'gamepad',
                        values: [ 'Y' ],
                    },
                },
                action: () => {
                    return onSaveAndClose();
                },
            },
        ],
    });

    const reversedData = [ ...data ].reverse();
    const lastIndex = data[ data.length - 1 ]?.index;

    return <Group gap={8} wrap='nowrap'>
        <span className={classes.dot} />
        <Text fw={700} size='sm' style={{ whiteSpace: 'nowrap' }}>
            {t('storage.save-actions.bar.count', { count: data.length })}
        </Text>
        <Text size='sm' c='dimmed' mr={8} visibleFrom='sm' style={{ whiteSpace: 'nowrap' }}>
            {t('storage.save-actions.bar.not-saved')}
        </Text>

        <DrawerWithControls
            opened={opened}
            setOpened={setOpened}
            position='right'
            title={<>
                <Group>
                    <SaveIcon />
                    <Text size='lg'>
                        {t('storage.save-actions.drawer.title', { count: data.length })}
                    </Text>
                </Group>
                <Text component='div' c='dimmed' lh={1.1}>
                    <Group>
                        <SortDescIcon />
                        {t('storage.save-actions.drawer.sort')}
                    </Group>
                </Text>
            </>}
            closeButtonProps={{ style: { alignSelf: 'flex-start' } }}
            styles={{
                content: {
                    display: 'flex',
                    flexDirection: 'column',
                },
                body: {
                    flexGrow: 1,
                    overflow: 'hidden',
                },
            }}
            target={<WithControlsIcons placement='out' icons={controlIcons('open')}>
                <Button
                    {...focusProps}
                    {...controlProps('open')}
                    variant='default'
                    size='compact-md'
                    leftSection={<ListIcon />}
                    onClick={() => setOpened(true)}
                >
                    {t('storage.save-actions.bar.view')}
                </Button>
            </WithControlsIcons>}
            dropdown={<UIActionsDrawerContent
                data={reversedData}
                onDelete={onDelete}
                onSave={onSaveAndClose}
            />}
        />

        {lastIndex !== undefined && <Tooltip label={t('storage.save-actions.bar.undo.help')}>
            <UIButton
                name='actions-undo'
                controlLabel={t('storage.save-actions.bar.undo')}
                variant='default'
                size='compact-md'
                leftSection={<Undo2Icon />}
                onClick={() => onDelete(lastIndex)}
                noLabelMobileScreen
            >
                {t('storage.save-actions.bar.undo')}
            </UIButton>
        </Tooltip>}

        <Tooltip label={saveBlockedLabel ?? <>
            <ShieldCheckIcon style={{
                verticalAlign: 'text-bottom',
                marginRight: 4,
            }} />
            {t('storage.save-actions.save.help')}
        </>}>
            <UIButton
                name='save-2'
                controlLabel={t('action.save')}
                controlIcons={[ controlIcons('save') ]}
                variant='filled'
                color='primary'
                size='compact-md'
                leftSection={saveBlockedLabel ? <LockIcon /> : <SaveIcon />}
                onClick={onSaveAndClose}
                disabled={!onSaveAndClose || !hasActions}
            >
                {t('action.save')}
            </UIButton>
        </Tooltip>
    </Group>;
};
