import React from 'react';
import type { UseFormRegisterReturn } from 'react-hook-form';
import { DesktopMessageType } from '../../data/sdk/model';
import { useSettingsGet } from '../../data/sdk/settings/settings.gen';
import { UIGlobsInputList, type UIGlobsInputListProps } from '../../ui/form/globs-input/ui-globs-input-list';
import { getDesktopFileTypeInfos } from '../../ui/form/globs-input/util/get-desktop-file-type-infos';
import { GlobsInputItem } from './globs-input-item';
import { useDesktopMessage } from './hooks/use-desktop-message';

export type GlobsInputListProps = Partial<Omit<UseFormRegisterReturn, 'onChange'>>
    & Pick<UIGlobsInputListProps, 'title' | 'description' | 'addLabel' | 'addType' | 'empty'>
    & {
        name: string;
        value: string;
        onChange: (value: string) => void;
        limit: number;
        /**
         * Shown per path, e.g. "2 saves".
         */
        countLabel: (count: number) => string;
        extraValue?: string;
    };

export const GlobsInputList: React.FC<GlobsInputListProps> = ({ name, value, onChange, limit, countLabel, disabled, extraValue, title, description, addLabel, addType, empty }) => {
    const settingsQuery = useSettingsGet();

    const desktopMessage = useDesktopMessage();

    const splittedValue = value.split('\n').map(value => value.trim()).filter(Boolean);

    const id = 'globs-list-' + name;

    return <UIGlobsInputList
        id={id}
        title={title}
        description={description}
        addLabel={addLabel}
        addType={addType}
        empty={empty}
        onAdd={async (type, newValue) => {

            if (desktopMessage.fileExplore) {
                const typeInfos = getDesktopFileTypeInfos(type);

                const response = await desktopMessage.fileExplore({
                    type: DesktopMessageType.FILE_EXPLORE,
                    id: typeInfos.id,
                    directoryOnly: typeInfos.directoryOnly,
                    basePath: '',
                    multiselect: false,
                });

                if (!response?.values?.[ 0 ]) {
                    return;
                }

                newValue = typeInfos.getFinalPaths(response.values);
            }

            const newValues = [ ...splittedValue, ...newValue ];
            onChange(newValues.join('\n'));

            if (!desktopMessage.fileExplore) {
                setTimeout(() => {
                    const el = document.getElementById(id)?.querySelector('[data-item-last]');
                    if (el)
                        (el as HTMLElement).click();
                }, 200);
            }
        }}
        disabled={disabled}
        canUseDesktopFileExplorer={settingsQuery.data?.data.canUseDesktopFileExplorer}
    >
        {extraValue && <GlobsInputItem
            name='extra-value'
            value={extraValue}
            disabled
            limit={limit}
            countLabel={countLabel}
        />}

        {splittedValue.map((value, i) => <GlobsInputItem key={i}
            name={`${name}-${i}`}
            value={value}
            onChange={newValue => {
                const newValues = [ ...splittedValue ];
                newValues[ i ] = newValue;
                onChange(newValues.join('\n'));
            }}
            onRemove={() => {
                const newValues = [ ...splittedValue ];
                delete newValues[ i ];
                onChange(newValues.join('\n'));
            }}
            disabled={disabled}
            limit={limit}
            countLabel={countLabel}
            data-item-last={(i === splittedValue.length - 1) || undefined}
        />)}
    </UIGlobsInputList>;
};
