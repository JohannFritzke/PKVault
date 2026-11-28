import type React from "react";
import { useFormContext, useWatch } from 'react-hook-form';
import { useSettingsGet } from '../../data/sdk/settings/settings.gen';
import type { SettingsFormData } from '../../pages/settings';
import { useTranslate } from '../../translate/i18n';
import { GlobsInputList } from '../globs-input/globs-input-list';

export const SettingsExternalRight: React.FC = () => {
    const { t } = useTranslate();

    const settingsQuery = useSettingsGet();
    const settings = settingsQuery.data?.data;

    const form = useFormContext<SettingsFormData>();

    const [ pkmExternalGlobs ] = useWatch({ control: form.control, name: [ 'pkM_EXTERNAL_GLOBS' ] });

    return <GlobsInputList
            title={t('settings.external.title')}
            description={t('settings.external.description')}
            addLabel={t('settings.external.add')}
            addType='folder'
            empty={t('settings.external.empty')}
            countLabel={count => t('settings.external.count', { count })}
            {...form.register('pkM_EXTERNAL_GLOBS')}
            value={pkmExternalGlobs}
            onChange={(value) => form.setValue('pkM_EXTERNAL_GLOBS', value, { shouldDirty: true })}
            disabled={!settings?.canUpdateSettings}
            limit={1200}
        />;
};
