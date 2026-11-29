import { Tooltip } from '@mantine/core';
import type React from 'react';
import { useTranslate } from '../../../translate/i18n';
import classes from './ui-details-legality.module.css';

/** Small "Legal" (green) / "issues" (amber) chip in the details header. */
export const UIDetailsLegality: React.FC<{ valid: boolean }> = ({ valid }) => {
    const { t } = useTranslate();

    return <Tooltip label={valid ? t('details.legality.valid.hint') : t('details.issues.description')}>
        <span className={classes.chip} data-tone={valid ? 'good' : 'warning'}>
            {valid ? t('details.legality.valid') : t('details.legality.invalid')}
        </span>
    </Tooltip>;
};
