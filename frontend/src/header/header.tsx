import { Divider, Group, Tooltip } from '@mantine/core';
import { useMatches, useNavigate } from '@tanstack/react-router';
import { ArchiveIcon, ArrowLeftRightIcon, BookOpenIcon, CircleHelpIcon, RefreshCwIcon, SaveIcon, SettingsIcon } from 'lucide-react';
import type React from 'react';
import { CloudProfileButton } from '../cloud/cloud-profile-button';
import { HistoryContext } from '../context/history-context';
import { useSaveInfosScan } from '../data/sdk/save-infos/save-infos.gen';
import { useSettingsGet } from '../data/sdk/settings/settings.gen';
import { useHelpNavigate } from '../help/hooks/use-help-navigate';
import { FriendsButton } from '../friends/friends-button';
import { NotificationButton } from '../notification/notification-button';
import { SettingsSubMenu } from '../settings/settings-sub-menu';
import { BankList } from '../storage/bank/bank-list';
import { useTranslate } from '../translate/i18n';
import { UIActionIcon } from '../ui/form/button/ui-action-icon';
import classes from './header.module.css';
import { UISpriteSizingButton } from '../ui/layout/header/sub-header/ui-sprite-sizing-button';
import { UIToggleColorScheme } from '../ui/layout/header/sub-header/ui-toggle-color-scheme';
import { UIHeader } from '../ui/layout/header/ui-header';
import { UIHeaderItem } from '../ui/layout/header/ui-header-item';
import { switchUtil } from '../util/switch-util';

type RemoveFirstChar<V extends string> = V extends `${string}${infer Rest}` ? Rest : '';

export const Header: React.FC = () => {
    const matches = useMatches();
    const navigate = useNavigate();
    const helpNavigate = useHelpNavigate();
    const history = HistoryContext.useValue();

    const { t } = useTranslate();

    const settings = useSettingsGet().data?.data;
    const savesScanMutation = useSaveInfosScan();

    const value = matches
        .filter(match => match.routeId !== '__root__' && match.fullPath[ 0 ] === '/')
        .map(match => match.fullPath.slice(1) as RemoveFirstChar<typeof match.fullPath>)[ 0 ]
        ?? '';

    type HeaderValue = typeof value;

    const reloadLabel = [
        t('header.reload.description'),
        !settings?.canScanSaves && t('action.not-possible'),
    ].filter(Boolean).join('\n');

    return <UIHeader
        demoMode={settings?.demoMode}
        left={<>
            <UIHeaderItem
                id={'saves' satisfies HeaderValue}
                to={"/saves"}
                selected={value === 'saves' || value === 'saves/discovery'}
                label={t('header.saves')}
                leftSection={<SaveIcon />}
                noLabelMobileScreen
            >
                {t('header.saves')}
            </UIHeaderItem>

            <UIHeaderItem
                id={'storage' satisfies HeaderValue}
                to={"/storage"}
                selected={value === 'storage'}
                label={t('header.storage')}
                leftSection={<ArchiveIcon />}
                noLabelMobileScreen
            >
                {t('header.storage')}
            </UIHeaderItem>

            <UIHeaderItem
                id={'pokedex' satisfies HeaderValue}
                to={"/pokedex"}
                selected={value === 'pokedex'}
                label={t('header.dex')}
                leftSection={<BookOpenIcon />}
                noLabelMobileScreen
            >
                {t('header.dex')}
            </UIHeaderItem>

            <UIHeaderItem
                id={'trades' satisfies HeaderValue}
                to={"/trades"}
                selected={value === 'trades'}
                label={t('header.trades')}
                leftSection={<ArrowLeftRightIcon />}
                noLabelMobileScreen
            >
                {t('header.trades')}
            </UIHeaderItem>
        </>}
        right={<Group gap={4} wrap='nowrap' align='center'>
            <Tooltip multiline label={reloadLabel}>
                <UIActionIcon
                    name='refresh-data'
                    controlLabel={t('header.reload.controls-label')}
                    // no promise returned: the icon itself spins while it works, instead of the loader
                    onClick={() => savesScanMutation.mutate()}
                    disabled={!settings?.canScanSaves || savesScanMutation.isPending}
                    className={savesScanMutation.isPending ? classes.spinning : undefined}
                    variant='default'
                    size={36}
                >
                    <RefreshCwIcon />
                </UIActionIcon>
            </Tooltip>

            <UIToggleColorScheme variant='default' size={36} />

            <Tooltip label={t('header.settings')}>
                <UIActionIcon
                    name={'settings' satisfies HeaderValue}
                    controlLabel={t('header.settings')}
                    onClick={() => navigate({ to: '/settings', search: history[ '/settings' ]?.search ?? {} })}
                    variant={value === 'settings' ? 'filled' : 'default'}
                    color={value === 'settings' ? 'primary' : undefined}
                    size={36}
                >
                    <SettingsIcon />
                </UIActionIcon>
            </Tooltip>

            <Tooltip label={t('header.help')}>
                <UIActionIcon
                    name='help'
                    controlLabel={t('header.help')}
                    onClick={() => helpNavigate('README.md')}
                    variant='default'
                    size={36}
                >
                    <CircleHelpIcon />
                </UIActionIcon>
            </Tooltip>

            <NotificationButton />

            <FriendsButton />

            <Divider orientation='vertical' mx={6} my={6} />

            <CloudProfileButton />
        </Group>}
        sub={switchUtil(value, {
            // boxes size themselves to the panel: no sprite size control here
            'storage': () => <Group wrap='nowrap' align='center' gap='sm' style={{ flexGrow: 1 }}>
                <BankList />
            </Group>,
            'pokedex': () => <Group wrap='nowrap' align='flex-start' gap='sm' style={{ flexGrow: 1 }}>
                <UISpriteSizingButton
                    localStorageKey='pokedex-sprite-size'
                    ml='auto'
                />
            </Group>,
            'saves': () => null,
            'saves/discovery': () => null,
            'settings': () => <SettingsSubMenu />,
            'trades': () => null,
            '': () => null,
        })()}
    />;
};
