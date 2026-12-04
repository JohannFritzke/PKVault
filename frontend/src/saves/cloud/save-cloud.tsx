import { ActionIcon, Badge, Group, Modal, Stack, Text } from '@mantine/core';
import { CloudOffIcon, CloudUploadIcon, LockIcon, RefreshCwIcon, TrashIcon } from 'lucide-react';
import React from 'react';
import { useCloudSync } from '../../data/sdk/cloud/cloud.gen';
import { SaveCloudState, type SaveCloudStatusDTO } from '../../data/sdk/model';
import { useTranslate } from '../../translate/i18n';
import { UIButton } from '../../ui/form/button/ui-button';
import { FocusScope } from '../../ui/interaction/focus/scope/focus-scope';
import { UIPopover } from '../../ui/popover/ui-popover';
import { SaveCloudIcon } from './save-cloud-icon';
import { renderSyncDate, SAVE_CLOUD_COLORS } from './save-cloud-util';
import classes from './save-cloud.module.css';
import type { SaveSync } from './use-save-sync';

type SaveCloudProps = {
    save: SaveCloudStatusDTO;
    sync: SaveSync;
    /** Opens the conflict dialog (CONFLICT) or the "use this file?" dialog (FOUND). */
    onChoose: () => void;
};

/** Cloud button of a save card: on/off, state details, conflict. */
export const SaveCloudButton: React.FC<SaveCloudProps> = ({ save, sync, onChoose }) => {
    const { t } = useTranslate();
    const syncMutation = useCloudSync();
    const popoverRef = React.useRef<React.Dispatch<React.SetStateAction<boolean>> | null>(null);
    const [ confirmDelete, setConfirmDelete ] = React.useState(false);

    const state = save.state;
    const texts = useStateTexts(state);
    const label = texts.title;

    const icon = <SaveCloudIcon state={state} className={state === SaveCloudState.SENDING ? classes.pulse : undefined} />;

    // the choice needs the whole dialog, not a balloon
    if (state === SaveCloudState.CONFLICT || state === SaveCloudState.FOUND) {
        return <ActionIcon variant='subtle' color='gray' size={32} aria-label={label} title={label} onClick={onChoose}>
            {icon}
        </ActionIcon>;
    }

    if (state === SaveCloudState.SENDING) {
        return <ActionIcon variant='subtle' color='gray' size={32} aria-label={label} title={label}>
            {icon}
        </ActionIcon>;
    }

    const close = () => popoverRef.current?.(false);

    const turnOff = <UIButton
        name={`save-cloud-off-${save.saveId}`}
        controlLabel={t('save-sync.action.turn-off')}
        variant='default'
        leftSection={<CloudOffIcon />}
        onClick={async () => {
            await sync.setEnabled(save.saveId, false);
            close();
        }}
    >
        {t('save-sync.action.turn-off')}
    </UIButton>;

    const rows: [ string, string ][] = [];
    if (save.cloudUpdatedAt && state !== SaveCloudState.OFF)
        rows.push([ t('save-sync.popover.last-version'), `${renderSyncDate(save.cloudUpdatedAt)}${save.cloudDevice ? ` · ${save.cloudDevice}` : ''}` ]);
    if (state === SaveCloudState.ERROR && save.errorDetail)
        rows.push([ t('save-sync.popover.error'), save.errorDetail ]);

    const dropdown = <Stack gap='sm' w={300} p={4} className={classes.popover}>
        <Group gap='xs' wrap='nowrap' fw={700}>
            <SaveCloudIcon state={state} size={18} />
            {texts.popoverTitle}
        </Group>

        <Text size='sm' c='dimmed' lh={1.5}>
            {texts.popoverText}
        </Text>

        {rows.map(([ key, value ]) => <Group key={key} justify='space-between' gap='xs' wrap='nowrap' fz='sm'>
            <Text span size='sm' c='dimmed' className={classes.label}>{key}</Text>
            <Text span size='sm' ta='right' className={classes.value}>{value}</Text>
        </Group>)}

        {state === SaveCloudState.OFF && <>
            <UIButton
                name={`save-cloud-on-${save.saveId}`}
                controlLabel={t('save-sync.action.turn-on')}
                variant='filled'
                leftSection={<CloudUploadIcon />}
                onClick={async () => {
                    await sync.setEnabled(save.saveId, true);
                    close();
                }}
            >
                {t('save-sync.action.turn-on')}
            </UIButton>

            {save.cloudUpdatedAt && <UIButton
                name={`save-cloud-delete-${save.saveId}`}
                controlLabel={t('save-sync.action.delete-cloud')}
                variant='light'
                color='red'
                leftSection={<TrashIcon />}
                onClick={() => {
                    close();
                    setConfirmDelete(true);
                }}
            >
                {t('save-sync.action.delete-cloud')}
            </UIButton>}
        </>}

        {state === SaveCloudState.ERROR && <UIButton
            name={`save-cloud-retry-${save.saveId}`}
            controlLabel={t('save-sync.action.retry')}
            variant='filled'
            leftSection={<RefreshCwIcon />}
            onClick={async () => {
                await syncMutation.mutateAsync();
                close();
            }}
        >
            {t('save-sync.action.retry')}
        </UIButton>}

        {state !== SaveCloudState.OFF && turnOff}
    </Stack>;

    return <>
        <UIPopover
            position='bottom-end'
            popoverRef={popoverRef}
            dropdown={dropdown}
        >
            <ActionIcon variant='subtle' color='gray' size={32} aria-label={label} title={label}>
                {icon}
            </ActionIcon>
        </UIPopover>

        <Modal
            opened={confirmDelete}
            onClose={() => setConfirmDelete(false)}
            centered
            size={440}
            title={<Text fw={700} size='lg'>{t('save-sync.delete.title')}</Text>}
        >
            <FocusScope id={`save-cloud-delete-dialog-${save.saveId}`} focusOnMount restoreMode='none'>
                <Stack gap='sm'>
                    <Text c='dimmed' lh={1.5}>{t('save-sync.delete.description')}</Text>
                    <Text size='sm' c='red'>{t('saves.delete.irreversible')}</Text>

                    <Group justify='flex-end' gap='xs' mt='xs'>
                        <UIButton
                            name='save-cloud-delete-cancel'
                            controlLabel={t('action.cancel')}
                            onClick={() => setConfirmDelete(false)}
                            variant='default'
                        >
                            {t('action.cancel')}
                        </UIButton>

                        <UIButton
                            name='save-cloud-delete-confirm'
                            controlLabel={t('save-sync.delete.confirm')}
                            onClick={async () => {
                                await sync.deleteFromCloud(save.saveId);
                                setConfirmDelete(false);
                            }}
                            color='red'
                            variant='filled'
                            leftSection={<TrashIcon />}
                        >
                            {t('save-sync.delete.confirm')}
                        </UIButton>
                    </Group>
                </Stack>
            </FocusScope>
        </Modal>
    </>;
};

/** Bottom line of a save card: where the save is in the cloud, and what to do. */
export const SaveCloudFooter: React.FC<SaveCloudProps> = ({ save, sync, onChoose }) => {
    const { t } = useTranslate();
    const syncMutation = useCloudSync();
    void sync;

    const state = save.state;
    const texts = useStateTexts(state);

    const text = state === SaveCloudState.ON && save.cloudUpdatedAt
        ? t('save-sync.footer.on', { date: renderSyncDate(save.cloudUpdatedAt), device: save.cloudDevice ?? '' })
        : state === SaveCloudState.FOUND
            ? t('save-sync.footer.found', { path: save.foundPath ?? '' })
            : texts.footer;

    const action = state === SaveCloudState.CONFLICT
        ? [ t('save-sync.action.resolve'), onChoose ] as const
        : state === SaveCloudState.FOUND
            ? [ t('save-sync.action.use-file'), onChoose ] as const
            : state === SaveCloudState.ERROR
                ? [ t('save-sync.action.retry'), () => syncMutation.mutateAsync() ] as const
                : undefined;

    return <>
        <span className={classes.footerText} style={{ color: state === SaveCloudState.ON || state === SaveCloudState.OFF || state === SaveCloudState.WAITING ? undefined : SAVE_CLOUD_COLORS[ state ] }}>
            {text}
        </span>
        {action && <button type='button' className={classes.footerAction} onClick={action[ 1 ]}>
            {action[ 0 ]}
        </button>}
    </>;
};

/** "from the cloud", "read only". */
export const SaveCloudBadges: React.FC<{ save: SaveCloudStatusDTO }> = ({ save }) => {
    const { t } = useTranslate();

    return <>
        {save.imported && <Badge variant='default' size='xs' className={classes.badge}>{t('save-sync.badge.imported')}</Badge>}
        {save.state === SaveCloudState.CONFLICT && <Badge
            variant='default'
            size='xs'
            className={classes.badge}
            leftSection={<LockIcon size={10} />}
            title={t('save-sync.badge.read-only.help')}
        >
            {t('save-sync.badge.read-only')}
        </Badge>}
    </>;
};

const useStateTexts = (state: SaveCloudState) => {
    const { t } = useTranslate();

    switch (state) {
        case SaveCloudState.ON: return {
            title: t('save-sync.state.on.title'),
            popoverTitle: t('save-sync.state.on.popover-title'),
            popoverText: t('save-sync.state.on.popover-text'),
            footer: t('save-sync.state.on.footer'),
        };
        case SaveCloudState.OFF: return {
            title: t('save-sync.state.off.title'),
            popoverTitle: t('save-sync.state.off.popover-title'),
            popoverText: t('save-sync.state.off.popover-text'),
            footer: t('save-sync.state.off.footer'),
        };
        case SaveCloudState.SENDING: return {
            title: t('save-sync.state.sending.title'),
            popoverTitle: '',
            popoverText: '',
            footer: t('save-sync.state.sending.footer'),
        };
        case SaveCloudState.WAITING: return {
            title: t('save-sync.state.waiting.title'),
            popoverTitle: t('save-sync.state.waiting.title'),
            popoverText: t('save-sync.state.waiting.popover-text'),
            footer: t('save-sync.state.waiting.footer'),
        };
        case SaveCloudState.CONFLICT: return {
            title: t('save-sync.action.resolve'),
            popoverTitle: '',
            popoverText: '',
            footer: t('save-sync.state.conflict.footer'),
        };
        case SaveCloudState.ERROR: return {
            title: t('save-sync.state.error.title'),
            popoverTitle: t('save-sync.state.error.title'),
            popoverText: t('save-sync.state.error.popover-text'),
            footer: t('save-sync.state.error.title'),
        };
        case SaveCloudState.FOUND: return {
            title: t('save-sync.action.use-file'),
            popoverTitle: '',
            popoverText: '',
            footer: '',
        };
    }
};
