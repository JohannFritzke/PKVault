import { Code, Group, Modal, Stack, Text } from '@mantine/core';
import { TrashIcon } from 'lucide-react';
import type React from 'react';
import { useTranslate } from '../../translate/i18n';
import { UIButton } from '../../ui/form/button/ui-button';
import { FocusScope } from '../../ui/interaction/focus/scope/focus-scope';

/**
 * Confirms deleting a save file from the disk. The PKVault storage (database) is not touched.
 * The server refuses it while there are pending actions, so the dialog says so instead.
 */
export const SaveDeleteDialog: React.FC<{
    path?: string;
    blocked: boolean;
    onClose: () => void;
    onConfirm: () => Promise<unknown>;
}> = ({ path, blocked, onClose, onConfirm }) => {
    const { t } = useTranslate();

    const fileName = path?.split(/[\\/]/).pop() ?? '';

    return <Modal
        opened={!!path}
        onClose={onClose}
        centered
        size={440}
        title={<Text fw={700} size='lg'>{t('saves.delete.title')}</Text>}
    >
        <FocusScope id='save-delete-dialog' focusOnMount restoreMode='none'>
            <Stack gap='sm'>
                <Text c='dimmed' lh={1.5}>
                    {t('saves.delete.description.1')} <Code>{fileName}</Code> {t('saves.delete.description.2')}
                </Text>

                {blocked
                    ? <Text size='sm' c='yellow'>{t('saves.delete.blocked')}</Text>
                    : <Text size='sm' c='red'>{t('saves.delete.irreversible')}</Text>}

                <Group justify='flex-end' gap='xs' mt='xs'>
                    <UIButton
                        name='save-delete-cancel'
                        controlLabel={t('action.cancel')}
                        onClick={onClose}
                        variant='default'
                    >
                        {t('action.cancel')}
                    </UIButton>

                    <UIButton
                        name='save-delete-confirm'
                        controlLabel={t('saves.delete.confirm')}
                        onClick={onConfirm}
                        disabled={blocked}
                        color='red'
                        variant='filled'
                        leftSection={<TrashIcon />}
                    >
                        {t('saves.delete.confirm')}
                    </UIButton>
                </Group>
            </Stack>
        </FocusScope>
    </Modal>;
};
