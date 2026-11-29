import { Anchor, Avatar, Group, Stack, Text } from '@mantine/core';
import type React from "react";
import { useTranslate } from '../../translate/i18n';
import { UILinkWithIcon } from '../../ui/link-with-icon/ui-link-with-icon';
import { UISettingsRow } from '../../ui/settings/section/ui-settings-row';
import { UISettingsSection } from '../../ui/settings/section/ui-settings-section';

const FORK_REPOSITORY = 'https://github.com/JohannFritzke/PKVault';

const GithubUser: React.FC<{ login: string; avatar: string; }> = ({ login, avatar }) =>
    <Anchor href={`https://github.com/${login}`} target='__blank'>
        <Group component='span' gap='sm'>
            <Avatar src={avatar} size='sm' />
            {login}
        </Group>
    </Anchor>;

/**
 * Credits of this fork: its author, the original PKVault project and PKHeX,
 * plus what the fork is for (personal, non-profit, local first, server access on approval).
 */
export const SettingsAboutLeft: React.FC = () => {
    const { t } = useTranslate();

    return <>
        <UISettingsSection title={t('settings.about.credits')}>
            <UISettingsRow label={t('settings.about.fork.label')}>
                <GithubUser login='JohannFritzke' avatar='https://github.com/JohannFritzke.png?size=64' />
            </UISettingsRow>

            <UISettingsRow label={t('settings.about.original.label')}>
                <Group gap='xs' justify='flex-end'>
                    <UILinkWithIcon href='https://github.com/Chnapy/PKVault' target='__blank'>
                        PKVault
                    </UILinkWithIcon>
                    {t('settings.about.by')}
                    <GithubUser login='Chnapy' avatar='https://avatars.githubusercontent.com/u/7474483?v=4' />
                </Group>
            </UISettingsRow>

            <UISettingsRow label={t('settings.about.based-on.label')}>
                <Group gap='xs' justify='flex-end'>
                    <UILinkWithIcon href='https://github.com/kwsch/PKHeX' target='__blank'>
                        PKHeX
                    </UILinkWithIcon>
                    {t('settings.about.by')} kwsch
                </Group>
            </UISettingsRow>

            <UISettingsRow label={t('settings.about.1.label')}>
                <UILinkWithIcon href={FORK_REPOSITORY} target='__blank'>
                    {t('settings.about.1.description')}
                </UILinkWithIcon>
            </UISettingsRow>

            <UISettingsRow label={t('settings.about.3.label')}>
                <Group gap='xs' justify='flex-end'>
                    <UILinkWithIcon href={`${FORK_REPOSITORY}/blob/main/LICENSE`} target='__blank'>
                        GPLv3
                    </UILinkWithIcon>
                    -
                    <UILinkWithIcon href={`${FORK_REPOSITORY}/blob/main/README.md#licenses`} target='__blank'>
                        {t('settings.about.3.description')}
                    </UILinkWithIcon>
                </Group>
            </UISettingsRow>

            <UISettingsRow label={t('settings.about.4.label')}>
                <Stack gap='xs' align='flex-end'>
                    <UILinkWithIcon href={`${FORK_REPOSITORY}/issues`} target='__blank'>
                        {t('settings.about.4.description.1')}
                    </UILinkWithIcon>
                </Stack>
            </UISettingsRow>
        </UISettingsSection>

        <UISettingsSection title={t('settings.about.project.title')} padded>
            <Stack gap='sm'>
                <Text fz='sm'>{t('settings.about.project.fork')}</Text>
                <Text fz='sm'>{t('settings.about.project.purpose')}</Text>
                <Text fz='sm'>{t('settings.about.project.local')}</Text>
                <Text c='dimmed' fz='sm'>{t('settings.about.project.trademark')}</Text>
            </Stack>
        </UISettingsSection>
    </>;
};
