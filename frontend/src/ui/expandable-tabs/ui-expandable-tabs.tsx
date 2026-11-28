import { ActionIcon, Group, Stack, Tabs, Transition, type MantineTransition, type TabsProps } from '@mantine/core';
import { useMergedRef } from '@mantine/hooks';
import { ChevronDownIcon, ChevronUpIcon } from 'lucide-react';
import React from 'react';
import { useTranslate } from '../../translate/i18n';
import { useControls } from '../interaction/controls/use-controls';
import { getBackControl } from '../interaction/focus-controls/common-controls/back-controls';
import type { FocusScopeId } from '../interaction/focus/provider/focus-context';
import { Focus } from '../interaction/focus/provider/use-focus-context';
import { FocusScope } from '../interaction/focus/scope/focus-scope';
import { useFocusScopeContext } from '../interaction/focus/scope/use-focus-scope-context';
import { ScrollerControlled, type ScrollerControlledProps } from '../scroller-controlled/scroller-controlled';

// like a shadcn dropdown menu: fade + slight zoom from the top
const overlayTransition: MantineTransition = {
    in: { opacity: 1, transform: 'scale(1) translateY(0)' },
    out: { opacity: 0, transform: 'scale(0.96) translateY(-4px)' },
    common: { transformOrigin: 'top' },
    transitionProperty: 'opacity, transform',
};

export type UIExpandableTabsData = {
    id: string;
    label: React.ReactNode;
};

type Params<D extends UIExpandableTabsData> = {
    item: D;
    i: number;
    selected: boolean;
    select: () => void;
};

type Options = {
    expand: () => void;
    reduce: () => void;
    toggle: () => void;
};

type UIExpandableTabsOwnProps<D extends UIExpandableTabsData> = {
    value: D[ 'id' ];
    data: D[];
    onChange: (id: D[ 'id' ]) => void;
    renderTab: (params: Params<D>, opt: Options) => React.ReactNode;
    renderExpanded?: (params: Params<D>[], opt: Options) => React.ReactNode;
    left?: React.ReactNode;
    /** right before the tabs (e.g. a "previous" button) */
    middleLeft?: React.ReactNode;
    /** right after the expand chevron (e.g. a "next" button) */
    middleRight?: React.ReactNode;
    right?: React.ReactNode;
    grow?: boolean;
    /** no chevron button: the tab itself opens / closes the expanded list */
    hideExpandButton?: boolean;
    /** wraps middleLeft + tabs + middleRight in one element with this class (e.g. to center them) */
    centerClassName?: string;
    /** the expanded list behaves like a dropdown menu: animated, closes on a click outside */
    overlay?: boolean;
};

export type UIExpandableTabsProps<D extends UIExpandableTabsData> =
    UIExpandableTabsOwnProps<D>
    & Pick<ScrollerControlledProps, 'id' | 'level' | 'controlsEnabled' | 'controlsLabel'>
    & Omit<TabsProps, keyof UIExpandableTabsOwnProps<D>>
    & {
        controlsDetailsLabel?: string;
        expanded?: boolean;
        scoped?: boolean;
        autoScrollValue?: string;
    };

export function UIExpandableTabs<D extends UIExpandableTabsData = UIExpandableTabsData>({
    id, level, controlsEnabled, controlsLabel, controlsDetailsLabel, expanded: forcedExpanded,
    value, data, onChange, renderTab, renderExpanded, scoped = true, autoScrollValue = value,
    left, middleLeft, middleRight, right, grow = true, hideExpandButton, centerClassName, overlay,
    ...tabsProps
}: UIExpandableTabsProps<D>) {
    const { t } = useTranslate();

    const [ expandedInner, setExpanded ] = React.useState(false);

    const scopeIdRaw: FocusScopeId = `expandable-tabs_${id}`;
    const scopeId: FocusScopeId = scoped ? scopeIdRaw : '';

    const expanded = forcedExpanded ?? expandedInner;

    const tabsRef = React.useRef<HTMLDivElement>(null);

    const parentScope = useFocusScopeContext();
    const order = parentScope.parentsIds.length;

    const currentScopeActive = Focus.useIsScopeActive(parentScope.scopeId);
    const expandedScopeActive = Focus.useIsScopeActive(scopeId);

    controlsEnabled &&= (currentScopeActive || expandedScopeActive);
    const expandEnabled = controlsEnabled && !!controlsDetailsLabel && !!renderExpanded;

    // console.log('scroller', id, parentScope, expandEnabled, controlsEnabled, !!controlsDetailsLabel, !!renderExpanded);

    const tabsDetailedName = 'tabs-detailed-' + id;

    const { controlProps } = useControls(
        id + '-detailed',
        true,
        order,
        React.useMemo(() => [
            expandedInner && getBackControl({
                label: t('action.back'),
                action: () => {
                    setExpanded(false);
                },
            }),
            controlsDetailsLabel && {
                name: tabsDetailedName,
                label: controlsDetailsLabel,
                triggers: {
                    gamepad: {
                        type: 'gamepad',
                        values: level === 1
                            ? [ 'LB', 'RB' ]
                            : [ 'LT', 'RT' ],
                        allowPressedSuite: 4,
                    },
                },
                spread: true,
                action: () => {
                    setExpanded(value => !value)
                },
            }
        ], [ controlsDetailsLabel, expandedInner, level, t, tabsDetailedName ]),
        {
            enabled: expandEnabled || expandedScopeActive,
        },
    );

    const ref = useMergedRef(
        tabsRef,
        controlProps(tabsDetailedName, 'back').ref,
        tabsProps.ref
    );

    React.useEffect(() => {
        const selectedTab = tabsRef.current?.querySelector<HTMLButtonElement>('button[role="tab"][data-active="true"]');

        selectedTab?.scrollIntoView({
            behavior: 'instant',
            block: 'center',
            inline: 'center',
        });
    }, [ autoScrollValue ]);

    // dropdown behaviour: a click outside the tabs and their list closes it
    // (clicks in portals, e.g. a box edit popover opened from the list, do not count)
    const overlayOpened = !!overlay && expanded && forcedExpanded === undefined;
    React.useEffect(() => {
        if (!overlayOpened)
            return;

        const onPointerDown = (e: PointerEvent) => {
            const target = e.target as HTMLElement | null;
            if (!target || tabsRef.current?.contains(target) || target.closest('[data-portal]'))
                return;
            setExpanded(false);
        };

        document.addEventListener('pointerdown', onPointerDown);
        return () => document.removeEventListener('pointerdown', onPointerDown);
    }, [ overlayOpened ]);

    const renderScopedExpanded = (expandedContent: React.ReactNode) => {
        if (!scoped)
            return expandedContent;

        return <FocusScope id={scopeId}>
            {expandedContent}
        </FocusScope>;
    };

    const renderExpandedContent = () => renderExpanded && renderScopedExpanded(
        renderExpanded(
            data.map((item, i) => ({
                item,
                i,
                selected: item.id === value,
                select: () => onChange(item.id),
            })),
            {
                expand: () => setExpanded(true),
                reduce: () => setExpanded(false),
                toggle: () => setExpanded(value => !value),
            },
        )
    );

    const tabsScroller = <ScrollerControlled
        id={id} level={level} controlsEnabled={controlsEnabled}
        controlsLabel={controlsLabel}
        extraScopeId={scopeIdRaw}
        opacity={expanded ? 0.5 : undefined}
    >
        {data.map((item, i) => renderTab(
            {
                item,
                i,
                selected: item.id === value,
                select: () => onChange(item.id),
            },
            {
                expand: () => setExpanded(true),
                reduce: () => setExpanded(false),
                toggle: () => setExpanded(value => !value),
            },
        ))}
    </ScrollerControlled>;

    return <Tabs
        {...controlProps(tabsDetailedName, 'back')}
        value={value.toString()}
        onChange={tabId => tabId && onChange(tabId)}
        miw={0}
        {...tabsProps}
        ref={ref}
        style={{
            flexGrow: grow ? 1 : undefined,
            ...tabsProps.style,
        }}
    >
        <Stack gap={0}>
            <Tabs.List
                style={{
                    flexGrow: 1,
                    alignItems: 'center',
                    flexWrap: 'nowrap',
                    gap: 'var(--mantine-spacing-md)',
                }}
            >
                {left}

                {!centerClassName && middleLeft}

                {centerClassName
                    ? <Group className={centerClassName} wrap='nowrap' gap='xs'>
                        {middleLeft}
                        {tabsScroller}
                        {middleRight}
                    </Group>
                    : tabsScroller}

                {((renderExpanded && !hideExpandButton) || (middleRight && !centerClassName)) && <Group
                    align='inherit'
                    wrap='nowrap'
                    gap='sm'
                    ml={grow && !right ? 'auto' : undefined}
                >
                    {renderExpanded && !hideExpandButton && <ActionIcon
                        variant='subtle'
                        size='sm'
                        p='xs'
                        mih='1lh'
                        onClick={() => setExpanded(value => !value)}
                        color='currentcolor'
                        disabled={forcedExpanded !== undefined}
                    >
                        {expanded
                            ? <ChevronUpIcon />
                            : <ChevronDownIcon />}
                    </ActionIcon>}

                    {!centerClassName && middleRight}
                </Group>}

                {right && <Group
                    align='inherit'
                    wrap='nowrap'
                    gap='sm'
                    ml={grow ? 'auto' : undefined}
                >
                    {right}
                </Group>}
            </Tabs.List>

            {overlay && renderExpanded
                ? <Transition
                    mounted={expanded}
                    transition={overlayTransition}
                    duration={150}
                    exitDuration={100}
                    timingFunction='ease-out'
                >
                    {styles => <div data-expanded-wrapper style={styles}>
                        {renderExpandedContent()}
                    </div>}
                </Transition>
                : expanded && renderExpandedContent()}
        </Stack>
    </Tabs>;
};
