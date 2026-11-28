import { Divider, Stack, Text } from '@mantine/core';
import { ArrowRightIcon } from 'lucide-react';
import type React from 'react';
import { useTranslate } from '../../../../translate/i18n';
import { UIButton } from '../../../form/button/ui-button';
import classes from './ui-storage-picker-menu.module.css';

export type UIStoragePickerItem = {
    id: string;
    label: string;
    sub: string;
    imgSrc: string;
    selected: boolean;
    disabled?: boolean;
    onSelect: () => void;
};

/**
 * Compact list of storages (PKVault + saves) opened from the panel's storage picker.
 */
export const UIStoragePickerMenu: React.FC<{
    items: UIStoragePickerItem[];
    onManage: () => void;
}> = ({ items, onManage }) => {
    const { t } = useTranslate();

    return <Stack gap={2} p={6} className={classes.menu} data-expanded-overlay='menu'>
        <Text size='xs' c='dimmed' tt='uppercase' px={8} py={6} className={classes.title}>
            {t('storage.picker.title')}
        </Text>

        {items.map(item => <UIButton
            key={item.id}
            name={`storage-pick-${item.id}`}
            controlLabel={item.label}
            onClick={item.disabled ? undefined : item.onSelect}
            disabled={item.disabled}
            variant='subtle'
            color='gray'
            fullWidth
            justify='flex-start'
            className={classes.item}
            data-selected={item.selected || undefined}
            leftSection={<img src={item.imgSrc} alt='' className={classes.icon} />}
            styles={{ inner: { width: '100%' }, label: { flexGrow: 1, minWidth: 0 } }}
        >
            <span className={classes.row}>
                <span className={classes.texts}>
                    <Text span fw={700} size='sm' c='bright' truncate>{item.label}</Text>
                    <Text span size='xs' c='dimmed' truncate>{item.sub}</Text>
                </span>
                {item.selected && <Text span size='xs' c='dimmed' ml='auto'>{t('storage.picker.open')}</Text>}
            </span>
        </UIButton>)}

        <Divider my={4} />

        <UIButton
            name='storage-pick-manage'
            controlLabel={t('storage.picker.manage')}
            onClick={onManage}
            variant='subtle'
            color='gray'
            fullWidth
            justify='flex-start'
            rightSection={<ArrowRightIcon />}
            className={classes.manage}
        >
            {t('storage.picker.manage')}
        </UIButton>
    </Stack>;
};
