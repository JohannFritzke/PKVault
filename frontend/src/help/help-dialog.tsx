import { Card, Group, Modal, Splitter, Text, useMatches } from '@mantine/core';
import { ArrowLeftIcon, ArrowRightIcon, CircleHelpIcon } from 'lucide-react';
import React from 'react';
import { Route } from '../routes/__root';
import { useTranslate } from '../translate/i18n';
import { UIButton } from '../ui/form/button/ui-button';
import { useControls } from '../ui/interaction/controls/use-controls';
import { getBackControl } from '../ui/interaction/focus-controls/common-controls/back-controls';
import { FocusScope } from '../ui/interaction/focus/scope/focus-scope';
import { useFocusScopeContext } from '../ui/interaction/focus/scope/use-focus-scope-context';
import { HelpDialogContent } from './help-dialog-content';
import { HelpDialogMenu } from './help-dialog-menu';
import classes from './help-dialog.module.css';
import { useHelpMenuItems } from './hooks/use-help-menu-items';
import { getHelpChapter } from './get-help-chapter';
import { useHelpNavigate, type DocsGenEnSlugs } from './hooks/use-help-navigate';

export const HelpDialog: React.FC = () => {
    const { t } = useTranslate();

    const opened = Route.useSearch({ select: search => !!search.help });
    const helpNavigate = useHelpNavigate();

    const onClose = () => helpNavigate(undefined);

    return (
        <Modal
            opened={opened}
            keepMounted={false}
            onClose={onClose}
            size={1040}
            radius={8}
            centered
            title={<Group gap='sm'>
                <CircleHelpIcon className={classes.titleIcon} />
                <Text fw={700}>
                    {t('header.help')}
                </Text>
            </Group>}
            classNames={{
                content: classes.helpDialogInnerContent,
                header: classes.helpDialogHeader,
                body: classes.helpDialogInnerBody,
            }}
        >
            <HelpDialogInner />
        </Modal>
    );
};

const HelpDialogInner: React.FC = () => {
    const { t } = useTranslate();

    const helpPathFallback = React.useRef('');
    const helpPath = Route.useSearch({ select: search => search.help ?? helpPathFallback.current });
    const helpNavigate = useHelpNavigate();

    // when dialog is closing,
    // avoid redirect to first page
    React.useEffect(() => {
        if (helpPath)
            helpPathFallback.current = helpPath;
    }, [ helpPath ]);

    const [ helpHash, helpAnchor ] = helpPath.split('#');

    const { language, menuItems } = useHelpMenuItems();

    const onClose = () => helpNavigate(undefined);

    const parentScope = useFocusScopeContext();
    const order = parentScope.parentsIds.length;

    const { controlProps } = useControls(
        'help-dialog',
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

    const menuItem = menuItems.find(item => item.endPath === helpHash) ?? menuItems[ 0 ]!;

    const selectedEndPath = menuItem.endPath;

    const finalSelectedPath = `/docs/${language}/${selectedEndPath}`;

    const index = menuItems.indexOf(menuItem);
    const prevItem = menuItems[ index - 1 ];
    const nextItem = menuItems[ index + 1 ];
    const chapter = getHelpChapter(menuItem.title).num;

    // a new chapter starts at the top
    const articleRef = React.useRef<HTMLElement>(null);
    React.useEffect(() => {
        articleRef.current?.scrollTo({ top: 0 });
    }, [ selectedEndPath ]);

    const getResponsiveContent = useMatches({
        base: () => <Splitter w='100%' h='calc(100vh - 160px)'>
            <Splitter.Pane defaultSize='10px' max='200px' min='10px'>
                <HelpDialogMenu
                    finalSelectedPath={finalSelectedPath}
                />
            </Splitter.Pane>

            <Splitter.Pane defaultSize={100}>
                <Card h='stretch' style={{ flexGrow: 1, overflowY: 'scroll' }}>
                    <HelpDialogContent
                        selectedEndPath={selectedEndPath}
                        finalSelectedPath={finalSelectedPath}
                        anchor={helpAnchor}
                        slugs={[ ...menuItem.slugs ]}
                    />
                </Card>
            </Splitter.Pane>
        </Splitter>,
        sm: () => <>
            <nav className={classes.nav}>
                <HelpDialogMenu
                    finalSelectedPath={finalSelectedPath}
                />
            </nav>

            <article ref={articleRef} className={classes.article}>
                <div className={classes.crumb}>
                    {chapter
                        ? t('help.crumb.chapter', { chapter })
                        : t('header.help')}
                </div>

                <HelpDialogContent
                    selectedEndPath={selectedEndPath}
                    finalSelectedPath={finalSelectedPath}
                    anchor={helpAnchor}
                    slugs={[ ...menuItem.slugs ]}
                />

                <div className={classes.pager}>
                    {prevItem
                        ? <UIButton
                            name='help-prev'
                            controlLabel={prevItem.title}
                            onClick={() => helpNavigate(prevItem.endPath as DocsGenEnSlugs)}
                            leftSection={<ArrowLeftIcon />}
                            style={{ maxWidth: '48%' }}
                        >
                            {getHelpChapter(prevItem.title).title}
                        </UIButton>
                        : <span />}

                    {nextItem && <UIButton
                        name='help-next'
                        controlLabel={nextItem.title}
                        onClick={() => helpNavigate(nextItem.endPath as DocsGenEnSlugs)}
                        rightSection={<ArrowRightIcon />}
                        style={{ maxWidth: '48%' }}
                    >
                        {getHelpChapter(nextItem.title).title}
                    </UIButton>}
                </div>
            </article>
        </>,
    });

    return <FocusScope id='help-dialog' focusOnMount>
        <div
            {...controlProps('back')}
            style={{
                display: 'flex',
                alignItems: 'stretch',
                height: '100%',
                minHeight: 0,
            }}
        >
            {getResponsiveContent()}
        </div>
    </FocusScope>;
};
