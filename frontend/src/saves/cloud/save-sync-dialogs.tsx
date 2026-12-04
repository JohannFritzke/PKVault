import { Code, Group, Modal, SimpleGrid, Stack, Text } from '@mantine/core';
import { CloudAlertIcon, FolderInputIcon } from 'lucide-react';
import React from 'react';
import { SaveChangedBy, SaveCloudState, SaveConflictKind, SaveSyncChoice, type DbConflictDTO, type SaveCloudStatusDTO, type SaveSyncSideDTO } from '../../data/sdk/model';
import { useTranslate } from '../../translate/i18n';
import { UIButton } from '../../ui/form/button/ui-button';
import { FocusScope } from '../../ui/interaction/focus/scope/focus-scope';
import { UISyncChoice, type UISyncChoiceRow } from '../../ui/saves/sync/ui-sync-choice';
import { renderSyncDate, SAVE_CLOUD_COLORS } from './save-cloud-util';
import { renderPlayTime } from './use-save-sync';

type Side = {
    title: string;
    tag: string;
    where?: string;
    rows: UISyncChoiceRow[];
    note: string;
};

/** Two versions, the user picks one. The other one stays in the backups. */
const ChoiceDialog: React.FC<{
    id: string;
    opened: boolean;
    title: string;
    text: React.ReactNode;
    local: Side;
    cloud: Side;
    onClose: () => void;
    onChoose: (choice: SaveSyncChoice) => Promise<unknown>;
}> = ({ id, opened, title, text, local, cloud, onClose, onChoose }) => {
    const { t } = useTranslate();
    const [ choice, setChoice ] = React.useState<SaveSyncChoice>();

    const close = () => {
        setChoice(undefined);
        onClose();
    };

    const chosen = choice === SaveSyncChoice.LOCAL ? local : choice === SaveSyncChoice.CLOUD ? cloud : undefined;

    return <Modal
        opened={opened}
        onClose={close}
        centered
        size={680}
        title={<Group gap='sm' wrap='nowrap' align='flex-start'>
            <CloudAlertIcon color={SAVE_CLOUD_COLORS[ SaveCloudState.CONFLICT ]} style={{ flexShrink: 0, marginTop: 2 }} />
            <Text fw={700} size='lg'>{title}</Text>
        </Group>}
    >
        <FocusScope id={id} focusOnMount restoreMode='none'>
            <Stack gap='md'>
                <Text c='dimmed' lh={1.5}>{text}</Text>

                <SimpleGrid cols={{ base: 1, sm: 2 }} spacing='sm'>
                    {[ [ SaveSyncChoice.LOCAL, local ] as const, [ SaveSyncChoice.CLOUD, cloud ] as const ].map(([ value, side ]) => <UISyncChoice
                        key={value}
                        name={`${id}-${value}`}
                        title={side.title}
                        tag={side.tag}
                        where={side.where}
                        rows={side.rows}
                        note={side.note}
                        selected={choice === value}
                        selectLabel={side.title}
                        onSelect={() => setChoice(value)}
                    />)}
                </SimpleGrid>

                <Text size='xs' c='dimmed'>{t('save-sync.conflict.backups')}</Text>

                <Group justify='flex-end' gap='xs'>
                    <UIButton
                        name={`${id}-later`}
                        controlLabel={t('save-sync.conflict.later')}
                        onClick={close}
                        variant='default'
                    >
                        {t('save-sync.conflict.later')}
                    </UIButton>

                    <UIButton
                        name={`${id}-confirm`}
                        controlLabel={chosen?.title ?? t('save-sync.conflict.pick')}
                        onClick={async () => {
                            if (choice === undefined)
                                return;
                            await onChoose(choice);
                            close();
                        }}
                        disabled={choice === undefined}
                        variant='filled'
                    >
                        {chosen?.title ?? t('save-sync.conflict.pick')}
                    </UIButton>
                </Group>
            </Stack>
        </FocusScope>
    </Modal>;
};

export const SaveConflictDialog: React.FC<{
    save?: SaveCloudStatusDTO;
    gameName: string;
    onClose: () => void;
    onChoose: (saveId: number, choice: SaveSyncChoice) => Promise<unknown>;
}> = ({ save, gameName, onClose, onChoose }) => {
    const { t } = useTranslate();

    const kind = save?.conflictKind ?? SaveConflictKind.GAME;
    const device = save?.cloud?.device ?? save?.cloudDevice ?? '';

    const changedBy = (side?: SaveSyncSideDTO) => side?.changedBy === SaveChangedBy.PKVAULT
        ? t('save-sync.conflict.changed-by.pkvault')
        : t('save-sync.conflict.changed-by.game');

    const rows = (side?: SaveSyncSideDTO, other?: SaveSyncSideDTO): UISyncChoiceRow[] => side ? [
        { label: t('save-sync.conflict.play-time'), value: renderPlayTime(side.playTime), strong: !!other && side.playTime > other.playTime },
        { label: t('save-sync.conflict.modified'), value: renderSyncDate(side.modified) },
        { label: t('save-sync.conflict.pokemon'), value: side.ownedCount ?? '-' },
        { label: t('save-sync.conflict.changed-by'), value: changedBy(side) },
    ] : [];

    const [ title, text ]: [ string, string ] = {
        [ SaveConflictKind.GAME ]: [ t('save-sync.conflict.game.title', { game: gameName }), t('save-sync.conflict.game.text', { device }) ],
        [ SaveConflictKind.TIME ]: [ t('save-sync.conflict.time.title', { game: gameName }), t('save-sync.conflict.time.text') ],
        [ SaveConflictKind.FIRST ]: [ t('save-sync.conflict.first.title', { game: gameName }), t('save-sync.conflict.first.text') ],
        [ SaveConflictKind.PACKAGE ]: [ t('save-sync.conflict.package.title', { game: gameName }), t('save-sync.conflict.package.text', { device }) ],
    }[ kind ] as [ string, string ];

    const isPackage = kind === SaveConflictKind.PACKAGE;

    return <ChoiceDialog
        id='save-conflict-dialog'
        opened={!!save}
        title={title}
        text={text}
        local={{
            title: t('save-sync.conflict.local'),
            tag: t('save-sync.conflict.tag.local'),
            where: save?.local?.path,
            rows: rows(save?.local, save?.cloud),
            note: isPackage ? t('save-sync.conflict.package.note.local') : t('save-sync.conflict.note.local'),
        }}
        cloud={{
            title: t('save-sync.conflict.cloud'),
            tag: t('save-sync.conflict.tag.cloud'),
            where: device && t('save-sync.conflict.sent-by', { device }),
            rows: rows(save?.cloud, save?.local),
            note: isPackage ? t('save-sync.conflict.package.note.cloud') : t('save-sync.conflict.note.cloud'),
        }}
        onClose={onClose}
        onChoose={async choice => {
            const saveId = save?.saveId;
            if (saveId !== undefined)
                await onChoose(saveId, choice);
        }}
    />;
};

/** R9: the PKVault data (storage) was saved here and on another device. */
export const DbConflictDialog: React.FC<{
    conflict?: DbConflictDTO;
    opened: boolean;
    onClose: () => void;
    onChoose: (choice: SaveSyncChoice) => Promise<unknown>;
}> = ({ conflict, opened, onClose, onChoose }) => {
    const { t } = useTranslate();

    const device = conflict?.cloudDevice ?? '';

    return <ChoiceDialog
        id='db-conflict-dialog'
        opened={opened && !!conflict}
        title={t('save-sync.db-conflict.title')}
        text={t('save-sync.db-conflict.text', { device })}
        local={{
            title: t('save-sync.db-conflict.local'),
            tag: t('save-sync.conflict.tag.local'),
            rows: [ { label: t('save-sync.db-conflict.saved-at'), value: renderSyncDate(conflict?.localSavedAt) } ],
            note: t('save-sync.db-conflict.note.local'),
        }}
        cloud={{
            title: t('save-sync.conflict.cloud'),
            tag: t('save-sync.conflict.tag.cloud'),
            where: device && t('save-sync.conflict.sent-by', { device }),
            rows: [ { label: t('save-sync.db-conflict.saved-at'), value: renderSyncDate(conflict?.cloudSavedAt) } ],
            note: t('save-sync.db-conflict.note.cloud'),
        }}
        onClose={onClose}
        onChoose={onChoose}
    />;
};

/** R13: the cloud save exists in an emulator folder of this computer. */
export const SaveFoundDialog: React.FC<{
    save?: SaveCloudStatusDTO;
    gameName: string;
    onClose: () => void;
    onAnswer: (saveId: number, use: boolean) => Promise<unknown>;
}> = ({ save, gameName, onClose, onAnswer }) => {
    const { t } = useTranslate();

    const saveId = save?.saveId;
    const answer = async (use: boolean) => {
        if (saveId !== undefined)
            await onAnswer(saveId, use);
        onClose();
    };

    return <Modal
        opened={!!save}
        onClose={onClose}
        centered
        size={520}
        title={<Text fw={700} size='lg'>{t('save-sync.found.title', { game: gameName })}</Text>}
    >
        <FocusScope id='save-found-dialog' focusOnMount restoreMode='none'>
            <Stack gap='sm'>
                <Text c='dimmed' lh={1.5}>{t('save-sync.found.text')}</Text>
                <Code block>{save?.foundPath}</Code>
                <Text size='sm' c='dimmed' lh={1.5}>{t('save-sync.found.help')}</Text>

                <Group justify='flex-end' gap='xs' mt='xs'>
                    <UIButton
                        name='save-found-no'
                        controlLabel={t('save-sync.found.no')}
                        onClick={() => answer(false)}
                        variant='default'
                    >
                        {t('save-sync.found.no')}
                    </UIButton>

                    <UIButton
                        name='save-found-yes'
                        controlLabel={t('save-sync.action.use-file')}
                        onClick={() => answer(true)}
                        variant='filled'
                        leftSection={<FolderInputIcon />}
                    >
                        {t('save-sync.action.use-file')}
                    </UIButton>
                </Group>
            </Stack>
        </FocusScope>
    </Modal>;
};
