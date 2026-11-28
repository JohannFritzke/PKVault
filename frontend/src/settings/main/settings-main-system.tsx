import type React from "react";
import { RuntimeSystem } from '../../data/sdk/model';
import { useSettingsGet } from '../../data/sdk/settings/settings.gen';
import { useTranslate } from '../../translate/i18n';
import { UIPathButton } from '../../ui/form/globs-input/ui-path-button';
import { UIPathLine } from '../../ui/path/ui-path-line';
import { UIPopover } from '../../ui/popover/ui-popover';
import { UISettingsSection } from '../../ui/settings/section/ui-settings-section';
import classes from '../../ui/settings/ui-settings.module.css';
import { switchUtil } from '../../util/switch-util';
import { SettingsAndroidDirectory } from './settings-android-directory';

export const SettingsMainSystem: React.FC = () => {
    const { t } = useTranslate();

    const settingsQuery = useSettingsGet();
    const settings = settingsQuery.data?.data;

    const appDirectory = settings?.appDirectory ?? '-';

    const row = (label: React.ReactNode, value: React.ReactNode) => <div className={classes.tableRow}>
        <span className={classes.tableLabel}>{label}</span>
        <span className={classes.tableValue}>{value}</span>
    </div>;

    // versions and folders of the app, as a simple table
    return <UISettingsSection>
        {row('PKVault', <>v{settings?.version} · {switchUtil(settings?.runtimeSystem ?? 0, {
            [ RuntimeSystem.UNKNOWN ]: t('settings.system.unknown'),
            [ RuntimeSystem.DOCKER ]: 'Docker',
            [ RuntimeSystem.WINDOWS ]: t('settings.system.windows'),
            [ RuntimeSystem.LINUX ]: t('settings.system.linux'),
            [ RuntimeSystem.STEAMDECK ]: t('settings.system.steamdeck'),
            [ RuntimeSystem.MACOS ]: t('settings.system.macos'),
            [ RuntimeSystem.ANDROID ]: t('settings.system.android'),
        })}</>)}

        {row('PKHeX', settings?.pkhexVersion)}

        <div className={classes.tableRow}>
            <span className={classes.tableLabel}>{t('settings.relative-paths')}</span>
            {settings?.runtimeSystem === RuntimeSystem.ANDROID
                ? <UIPopover
                    dropdown={<SettingsAndroidDirectory />}
                >
                    <UIPathButton
                        value={appDirectory}
                        pkvaultPath={appDirectory}
                        uploadPath={settings.savesUploadsPath}
                        icons={null}
                    />
                </UIPopover>
                : <UIPathLine className={classes.mono}>{appDirectory}</UIPathLine>}
        </div>

        <div className={classes.tableRow}>
            <span className={classes.tableLabel}>{t('settings.form.config')}</span>
            <UIPathLine className={classes.mono}>{settings?.settingsPath ?? '-'}</UIPathLine>
        </div>
    </UISettingsSection>;
};
