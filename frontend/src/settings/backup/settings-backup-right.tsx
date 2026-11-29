import { Tooltip } from '@mantine/core';
import { ArchiveIcon } from 'lucide-react';
import type React from "react";
import { useBackupCreate, useBackupDelete, useBackupGetAll, useBackupRestore } from '../../data/sdk/backup/backup.gen';
import { useSettingsGet } from '../../data/sdk/settings/settings.gen';
import { useTranslate } from '../../translate/i18n';
import { UIButton } from '../../ui/form/button/ui-button';
import { UIBackupItem } from '../../ui/settings/backups/ui-backup-item';
import { UISettingsSection } from '../../ui/settings/section/ui-settings-section';
import classes from '../../ui/settings/ui-settings.module.css';
import { renderDate, renderTime } from '../../util/render-date-time';

/** Names the backend gives to the backups it creates by itself. */
const reasonKeys = {
    backup_before_save: 'settings.backups.reason.before-save',
    backup_manually: 'settings.backups.reason.manual',
    backup_before_restore: 'settings.backups.reason.before-restore',
    before_cloud_sync: 'settings.backups.reason.before-sync',
    backup_before_sample_cleanup: 'settings.backups.reason.sample-cleanup',
} as const;

const isKnownReason = (name: string): name is keyof typeof reasonKeys => name in reasonKeys;

export const SettingsBackupRight: React.FC = () => {
    const { t } = useTranslate();

    const settingsQuery = useSettingsGet();
    const settings = settingsQuery.data?.data;

    const backupQuery = useBackupGetAll();

    const backupCreateMutation = useBackupCreate();
    const backupRestoreMutation = useBackupRestore();
    const backupDeleteMutation = useBackupDelete();

    const today = renderDate(new Date());

    const sortedBackups = [ ...backupQuery.data?.data ?? [] ]
        .sort((a, b) => a.createdAt < b.createdAt ? 1 : -1);

    const renderWhen = (createdAt: string) => {
        const date = new Date(createdAt);
        const time = renderTime(date).slice(0, 5);
        const day = renderDate(date);
        return day === today
            ? t('settings.backups.today', { time })
            : `${day}, ${time}`;
    };

    return <>
        <UISettingsSection
            title={t('settings.backups.title')}
            description={<>
                {t('settings.backups.description')}{' '}
                <span className={classes.mono}>{settings?.settingsMutable.backuP_PATH ?? '-'}</span>
            </>}
            actions={<Tooltip
                label={t('action.not-possible')}
                disabled={settings?.canCreateBackup}
            >
                <UIButton
                    name='create-backup'
                    controlLabel={t('settings.backups.create')}
                    onClick={() => backupCreateMutation.mutateAsync()}
                    disabled={!settings?.canCreateBackup}
                    loading={backupCreateMutation.isPending}
                    leftSection={<ArchiveIcon />}
                >
                    {t('settings.backups.create')}
                </UIButton>
            </Tooltip>}
        >
            {sortedBackups.length === 0 && <div className={classes.listEmpty}>
                {t('settings.backups.empty')}
            </div>}

            {/* only the list scrolls when there are many backups, the page stays put */}
            {sortedBackups.length > 0 && <div className={classes.listScroll}>
            {sortedBackups.map((backup, i) => <UIBackupItem
                key={backup.filepath}
                order={i}
                date={renderWhen(backup.createdAt)}
                reason={isKnownReason(backup.name) ? t(reasonKeys[ backup.name ]) : backup.name}
                path={backup.filepath}
                onRestore={() => backupRestoreMutation.mutateAsync({ params: { createdAt: backup.createdAt } })}
                onDelete={() => backupDeleteMutation.mutateAsync({ params: { createdAt: backup.createdAt } })}
                disabled={settings?.demoMode}
            />)}
            </div>}
        </UISettingsSection>

        <p className={classes.note}>{t('settings.backups.hint')}</p>
    </>;
};
