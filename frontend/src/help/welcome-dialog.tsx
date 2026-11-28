import { Anchor, Group, Modal, Stack, Text } from '@mantine/core';
import { useLocalStorage } from '@mantine/hooks';
import { useNavigate } from '@tanstack/react-router';
import { LogInIcon } from 'lucide-react';
import type React from 'react';
import { cloudProviderLabel } from '../cloud/cloud-provider-label';
import { useCloudLogin, useCloudStatus } from '../data/sdk/cloud/cloud.gen';
import { useTranslate } from '../translate/i18n';
import { UIButton } from '../ui/form/button/ui-button';
import { useControls } from '../ui/interaction/controls/use-controls';
import { getBackControl } from '../ui/interaction/focus-controls/common-controls/back-controls';
import { FocusScope } from '../ui/interaction/focus/scope/focus-scope';
import { useFocusScopeContext } from '../ui/interaction/focus/scope/use-focus-scope-context';
import { useHelpNavigate } from './hooks/use-help-navigate';

const providers = [ 'google', 'github' ] as const;

/**
 * Shown once, on the first launch: offers to connect the group's cloud, or to stay on this PC only.
 * Not shown when this PC already knows a cloud account.
 */
export const WelcomeDialog: React.FC = () => {
    const [ welcomeOpened, setWelcomeOpened ] = useLocalStorage<boolean>({
        key: 'welcome-opened',
        defaultValue: true,
    });

    const status = useCloudStatus().data?.data;
    const knownAccount = !!status && (status.loggedIn || status.sessionExpired);

    const onClose = () => setWelcomeOpened(false);

    return (
        <Modal
            opened={welcomeOpened && !!status && !knownAccount}
            keepMounted={false}
            onClose={onClose}
            size={460}
            withCloseButton={false}
            centered
        >
            <WelcomeDialogInner onClose={onClose} />
        </Modal>
    );
};

const WelcomeDialogInner: React.FC<{ onClose: () => void }> = ({ onClose }) => {
    const { t } = useTranslate();
    const navigate = useNavigate();
    const helpNavigate = useHelpNavigate();
    const loginMutation = useCloudLogin();

    const parentScope = useFocusScopeContext();
    const order = parentScope.parentsIds.length;

    const { controlProps } = useControls(
        'welcome-dialog',
        true,
        order + 1,
        [
            getBackControl({
                label: t('action.back'),
                action: onClose,
            }),
        ],
        { enabled: true },
    );

    const login = async (provider: string) => {
        const result = await loginMutation.mutateAsync({ data: { provider } });
        if (!result.data.browserOpened)
            window.open(result.data.authUrl, '_blank', 'noopener');
        onClose();
        // the cloud settings show the waiting state until the browser login ends
        void navigate({ to: '/settings', search: { subMenu: 'cloud' } });
    };

    const openHelp = () => {
        onClose();
        void helpNavigate('README.md');
    };

    return <FocusScope id='welcome-dialog' focusOnMount restoreMode='none'>
        <Stack gap='md' p='xs' {...controlProps('back')}>
            <Group gap='sm' wrap='nowrap'>
                <img src='/logo.svg' alt='' width={32} height={32} />
                <Text fw={700} size='xl'>{t('welcome.title')}</Text>
            </Group>

            <Text c='dimmed' lh={1.55}>{t('welcome.description')}</Text>

            <Stack gap={8}>
                {providers.map((provider, i) => <UIButton
                    key={provider}
                    name={`welcome-login-${provider}`}
                    controlLabel={t('cloud.login.with', { provider: cloudProviderLabel(provider) })}
                    onClick={() => login(provider)}
                    loading={loginMutation.isPending && loginMutation.variables.data.provider === provider}
                    variant={i === 0 ? 'filled' : 'default'}
                    size='md'
                    fullWidth
                    leftSection={<LogInIcon />}
                    focusOnMount={i === 0}
                >
                    {t('cloud.login.with', { provider: cloudProviderLabel(provider) })}
                </UIButton>)}
            </Stack>

            <UIButton
                name='welcome-skip'
                controlLabel={t('welcome.skip')}
                onClick={onClose}
                variant='subtle'
                color='gray'
                mx='auto'
            >
                {t('welcome.skip')}
            </UIButton>

            <Text size='xs' c='dimmed' ta='center'>
                {t('welcome.later')}
                {' '}
                <Anchor component='button' size='xs' onClick={openHelp}>{t('welcome.help')}</Anchor>
            </Text>
        </Stack>
    </FocusScope>;
};
