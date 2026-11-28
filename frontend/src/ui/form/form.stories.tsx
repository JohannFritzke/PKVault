import { Stack } from '@mantine/core';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { UIFileExplorerPopover } from './globs-input/ui-file-explorer-popover';
import { UIPathButton } from './globs-input/ui-path-button';
import { UIGlobsInputItem } from './globs-input/ui-globs-input-item';
import { UIGlobsInputList } from './globs-input/ui-globs-input-list';
import { UISelect } from './select/ui-select';
import { UISwitch } from './switch/ui-switch';
import { UITextInput } from './text-input/ui-text-input';

const meta = {
    title: 'UI/Form',
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;


export const Primary: Story = {
    render: () => <Stack w={500} py='md' m='auto'>

        <UISelect
            controlLabel='Select'
            name='select'
            value='english'
            data={[
                {
                    value: 'english',
                    label: 'English',
                },
                {
                    value: 'francais',
                    label: 'Français',
                },
                {
                    value: 'foobar',
                    label: 'Foobar',
                },
            ]}
            onChange={console.log}
        />

        <UITextInput
            name='text-input'
        />

        <UISwitch
            controlLabel='Switch'
            name='switch'
        />

        <UIGlobsInputList
            id='saves'
            title='Save folders and files'
            description='Where PKVault looks for your saves.'
            addLabel='Add folder or file'
            addType='file-folder'
            empty='No saves'
            onAdd={async (...params) => console.log(...params)}
            canUseDesktopFileExplorer//={false}
        >
            <UIGlobsInputItem
                name='1'
                value={'./**/*.sav'}
                onRemove={() => console.log('remove')}
                // disabled={disabled}
                count='100 saves'
            >
                {props => <UIFileExplorerPopover
                    name='1-explorer'
                    value={'./**/*.sav'}
                    onChange={console.log}
                    reloadData={console.log}
                    // loading
                    dataDirectoryPaths={[ './foo', './bar' ]}
                    dataFilePaths={[ './toto.txt', './tata.sav' ]}
                    pkvaultPath=''
                    uploadPath=''
                    setDropdownOpened={console.log}
                >
                    {otherProps => <UIPathButton
                        {...props}
                        {...otherProps}
                        value={'./**/*.sav'}
                        onClick={e => {
                            props.onClick?.(e);
                            otherProps.onClick?.(e);
                        }}
                        pkvaultPath=''
                        uploadPath=''
                    />}
                </UIFileExplorerPopover>}
            </UIGlobsInputItem>

            <UIGlobsInputItem
                name='2'
                value={'./foo/bar.bin'}
                onRemove={() => console.log('remove')}
                // disabled={disabled}
                count='100 saves'
            >
                {props => <UIFileExplorerPopover
                    name='2-explorer'
                    value={'./**/*.sav'}
                    onChange={console.log}
                    reloadData={console.log}
                    // loading
                    dataDirectoryPaths={[ './foo', './bar' ]}
                    dataFilePaths={[ './toto.txt', './tata.sav' ]}
                    pkvaultPath=''
                    uploadPath=''
                    setDropdownOpened={console.log}
                >
                    {otherProps => <UIPathButton
                        {...props}
                        {...otherProps}
                        value={'./**/*.sav'}
                        onClick={e => {
                            props.onClick?.(e);
                            otherProps.onClick?.(e);
                        }}
                        pkvaultPath=''
                        uploadPath=''
                    />}
                </UIFileExplorerPopover>}
            </UIGlobsInputItem>

            <UIGlobsInputItem
                name='3'
                value={'!./**/*.bin'}
                onRemove={() => console.log('remove')}
                // disabled={disabled}
                count='100 saves'
            >
                {props => <UIFileExplorerPopover
                    name='3-explorer'
                    value={'./**/*.sav'}
                    onChange={console.log}
                    reloadData={console.log}
                    // loading
                    dataDirectoryPaths={[ './foo', './bar' ]}
                    dataFilePaths={[ './toto.txt', './tata.sav' ]}
                    pkvaultPath=''
                    uploadPath=''
                    setDropdownOpened={console.log}
                >
                    {otherProps => <UIPathButton
                        {...props}
                        {...otherProps}
                        value={'./**/*.sav'}
                        onClick={e => {
                            props.onClick?.(e);
                            otherProps.onClick?.(e);
                        }}
                        pkvaultPath=''
                        uploadPath=''
                    />}
                </UIFileExplorerPopover>}
            </UIGlobsInputItem>
        </UIGlobsInputList>

    </Stack>
};
