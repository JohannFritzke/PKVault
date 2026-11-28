import { Alert, Menu } from '@mantine/core';
import { ChevronDownIcon, FilePlusIcon, FolderPlusIcon, PenOffIcon, PlusIcon } from 'lucide-react';
import React from 'react';
import { useTranslate } from '../../../translate/i18n';
import { UIMenu } from '../../popover/ui-menu';
import { UISettingsSection } from '../../settings/section/ui-settings-section';
import settingsClasses from '../../settings/ui-settings.module.css';
import { UIButton } from '../button/ui-button';
import type { UIGlobType } from './util/get-desktop-file-type-infos';

export type UIGlobsInputListProps = {
    id: string;
    title: React.ReactNode;
    description: React.ReactNode;
    addLabel: string;
    /**
     * What the add button adds. 'file-folder' asks which one on desktop.
     */
    addType: 'file-folder' | 'folder';
    onAdd: (type: UIGlobType, paths: string[]) => void;
    disabled?: boolean;
    canUseDesktopFileExplorer?: boolean;
    empty: React.ReactNode;
    children: React.ReactNode;
};

/**
 * Settings card listing paths: title + add button, then one row per path.
 */
export const UIGlobsInputList: React.FC<UIGlobsInputListProps> = ({
    id, title, description, addLabel, addType, onAdd, disabled, canUseDesktopFileExplorer, empty, children,
}) => {
    const { t } = useTranslate();

    const placeholders = {
        file: './file',
        folder: './',
        'file-folder': './file-or-folder',
    } as const;

    const add = (type: Exclude<UIGlobType, 'exclude'>) => onAdd(type, [ placeholders[ type ] ]);

    const button = (onClick?: () => void, withMenu?: boolean) => <UIButton
        name={`${id}-add`}
        controlLabel={addLabel}
        variant='default'
        disabled={disabled}
        onClick={onClick}
        leftSection={<PlusIcon />}
        rightSection={withMenu ? <ChevronDownIcon /> : undefined}
    >
        {addLabel}
    </UIButton>;

    // desktop dialogs pick either a folder or a file: ask which one first
    const actions = canUseDesktopFileExplorer && addType === 'file-folder'
        ? <UIMenu position='bottom-end' dropdown={<>
            <Menu.Item leftSection={<FolderPlusIcon />} onClick={() => add('folder')}>{t('settings.paths.add-folder')}</Menu.Item>
            <Menu.Item leftSection={<FilePlusIcon />} onClick={() => add('file')}>{t('settings.paths.add-file')}</Menu.Item>
        </>}>
            {button(undefined, true)}
        </UIMenu>
        : button(() => add(canUseDesktopFileExplorer ? addType : 'file-folder'));

    const rows = React.Children.toArray(children).filter(Boolean);

    return <div id={id}>
        <UISettingsSection title={title} description={description} actions={actions}>
            {disabled && <Alert variant='outline' color='blue' icon={<PenOffIcon />} m='md'>
                {t('action.edit-not-possible')}
            </Alert>}

            {rows.length > 0
                ? rows.map((row, i) => <div key={i} className={settingsClasses.listRow}>{row}</div>)
                : <div className={settingsClasses.listEmpty}>{empty}</div>}
        </UISettingsSection>
    </div>;
};
