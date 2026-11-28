import type React from "react";
import { useFormContext, useWatch } from 'react-hook-form';
import { useSettingsGet } from '../../data/sdk/settings/settings.gen';
import type { SettingsFormData } from '../../pages/settings';
import { useTranslate } from '../../translate/i18n';
import { GlobsInputList } from '../globs-input/globs-input-list';

export const SettingsMainRight: React.FC = () => {
    const { t } = useTranslate();

    const settingsQuery = useSettingsGet();
    const settings = settingsQuery.data?.data;

    const form = useFormContext<SettingsFormData>();

    const [ saveGlobs ] = useWatch({ control: form.control, name: [ 'savE_GLOBS' ] });

    return <GlobsInputList
            title={t('settings.saves.title')}
            description={t('settings.saves.description')}
            addLabel={t('settings.saves.add')}
            addType='file-folder'
            empty={t('settings.form.saves.empty')}
            countLabel={count => t('settings.saves.count', { count })}
            name='savE_GLOBS'
            value={saveGlobs}
            onChange={(value) => form.setValue('savE_GLOBS', value, { shouldDirty: true })}
            disabled={!settings?.canUpdateSettings}
            limit={200}
            extraValue={settings?.canUploadSaves ? settings.savesUploadsPath : undefined}
        />;
};
