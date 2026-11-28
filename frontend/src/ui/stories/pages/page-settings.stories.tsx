import { Button } from '@mantine/core';
import type { Meta, StoryObj } from '@storybook/react-vite';
import { DatabaseZapIcon, FileArchiveIcon, FileIcon, FolderIcon, FolderTreeIcon, GlobeIcon, PenOffIcon, RefreshCcwIcon, SaveIcon, ShieldOff } from 'lucide-react';
import { DataActionType } from '../../../data/sdk/model';
import { UIActionsPanel } from '../../actions-panel/ui-actions-panel';
import { UIGlobsInputItem } from '../../form/globs-input/ui-globs-input-item';
import { UIGlobsInputList } from '../../form/globs-input/ui-globs-input-list';
import { UISelect } from '../../form/select/ui-select';
import { UISwitch } from '../../form/switch/ui-switch';
import { UIBallIcon } from '../../icon/ui-ball-icon';
import { UIAppLayout } from '../../layout/app-layout/ui-app-layout';
import { UIFooter } from '../../layout/footer/ui-footer';
import { UIHeader } from '../../layout/header/ui-header';
import { WithSettingsCategories as UIHeaderSettingsStory } from '../../layout/header/ui-header.stories';
import { UIBackupItem } from '../../settings/backups/ui-backup-item';
import { UISettingsRow } from '../../settings/section/ui-settings-row';
import { UISettingsSection } from '../../settings/section/ui-settings-section';
import { UISettingsContent } from '../../settings/ui-settings-content';
import { UIPathButton } from '../../form/globs-input/ui-path-button';
import { UIFileExplorerPopover } from '../../form/globs-input/ui-file-explorer-popover';

const meta = {
    title: 'Pages/Settings',
} satisfies Meta;

export default meta;
type Story = StoryObj<typeof meta>;


export const Primary: Story = {
    render: () => <UIAppLayout
        header={<UIHeader
            {...UIHeaderSettingsStory.args}
        />}
        bottom={<UIActionsPanel
            data={[
                {
                    type: DataActionType.DATA_NORMALIZE,
                    description: 'Description',
                    label: null,
                    index: 0,
                },
                {
                    type: DataActionType.MOVE_PKM,
                    description: 'Description',
                    label: null,
                    index: 1,
                },
                {
                    type: DataActionType.MAIN_CREATE_BOX,
                    description: 'Description',
                    label: null,
                    index: 2,
                },
                {
                    type: DataActionType.EVOLVE_PKM,
                    description: 'Description',
                    label: null,
                    index: 3,
                },
                {
                    type: DataActionType.MAIN_DELETE_BANK,
                    description: 'Description',
                    label: null,
                    index: 4,
                },
            ]}
            onDelete={index => Promise.resolve(console.log(index))}
            onSave={() => Promise.resolve(console.log('save'))}
        />}
        footer={<UIFooter />}
        children={<UISettingsContent
            title='General'
            description='Application settings'
            children={<>
                <UISettingsSection>
                    <UISettingsRow icon={<GlobeIcon />} forInput='language' label='Language'>
                        <UISelect
                            name='language'
                            controlLabel='Change language'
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
                            w={220}
                        />
                    </UISettingsRow>

                    <UISettingsRow icon={<PenOffIcon />} forInput='hide-cheats' label='Hide cheats' description='Hide settings allowing illegal pokemons'>
                        <UISwitch
                            name='hide-cheats'
                            controlLabel='Hide cheats'
                        />
                    </UISettingsRow>

                    <UISettingsRow icon={<ShieldOff />} forInput='skip-legality' label='Skip legality checks'>
                        <UISwitch
                            name='skip-legality'
                            controlLabel='Skip legality checks'
                        />
                    </UISettingsRow>
                </UISettingsSection>

                <UISettingsSection padded>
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
                </UISettingsSection>
                <UISettingsSection>
                    <UISettingsRow icon={<UIBallIcon />} label='PKVault'>v2.0.0 - SteamDeck - Flatpak</UISettingsRow>
                    <UISettingsRow icon={<img src="https://projectpokemon.org/favicon.ico" />} label='PKHeX'>26.02.26</UISettingsRow>
                    <UISettingsRow icon={<FolderIcon />} label='PKVault path'>/pkvault</UISettingsRow>
                    <UISettingsRow icon={<FileIcon />} label='Config path'>/pkvault/config/pkvault.json</UISettingsRow>
                </UISettingsSection>
            </>}
            bottom={<>
                <Button>
                    Cancel
                </Button>

                <Button
                    variant='filled'
                    leftSection={<SaveIcon />}
                >
                    Save
                </Button>
            </>}
        />}
    />,
};

export const Backups: Story = {
    render: () => <UIAppLayout
        header={<UIHeader
            {...UIHeaderSettingsStory.args}
        />}
        bottom={<UIActionsPanel
            data={[
                {
                    type: DataActionType.DATA_NORMALIZE,
                    description: 'Description',
                    label: null,
                    index: 0,
                },
                {
                    type: DataActionType.MOVE_PKM,
                    description: 'Description',
                    label: null,
                    index: 1,
                },
                {
                    type: DataActionType.MAIN_CREATE_BOX,
                    description: 'Description',
                    label: null,
                    index: 2,
                },
                {
                    type: DataActionType.EVOLVE_PKM,
                    description: 'Description',
                    label: null,
                    index: 3,
                },
                {
                    type: DataActionType.MAIN_DELETE_BANK,
                    description: 'Description',
                    label: null,
                    index: 4,
                },
            ]}
            onDelete={index => Promise.resolve(console.log(index))}
            onSave={() => Promise.resolve(console.log('save'))}
        />}
        footer={<UIFooter />}
        children={<UISettingsContent
            title='Backups'
            description='PKVault creates a backup before each save'
            children={<>
            <UISettingsSection
                title='Backups on this PC'
                description='/pkvault/backups'
                actions={<Button variant='default' leftSection={<DatabaseZapIcon />}>
                    Create backup now
                </Button>}
            >
                {new Array(15).fill(0).map((_, i) => <UIBackupItem
                    key={i}
                    order={i}
                    date={`25/05/2026, 14:${i < 10 ? 0 : ''}${i}`}
                    reason='before saving'
                    path={`C:/foo/bar/backups/backup_before_save_bkp_2026-04-25T1259${i < 10 ? 0 : ''}${i}-832Z.zip`}
                    onRestore={() => console.log('restore', i)}
                    onDelete={() => console.log('delete', i)}
                />)}
            </UISettingsSection>

            <UISettingsSection>
                <UISettingsRow icon={<FolderTreeIcon />} label='Backup content' description='All saves + all storage' />
                <UISettingsRow icon={<RefreshCcwIcon />} label='Auto-backup' description='Before any file write (save)' />
                <UISettingsRow icon={<FileArchiveIcon />} label='Generic format' description='Can be opened from outside PKVault (.zip)' />
            </UISettingsSection>
            </>}
            bottom={<>
                <Button>
                    Cancel
                </Button>

                <Button
                    variant='filled'
                    leftSection={<SaveIcon />}
                >
                    Save
                </Button>
            </>}
        />}
    />,
};
