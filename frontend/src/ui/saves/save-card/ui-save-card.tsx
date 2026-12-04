import { ActionIcon, Badge, Button, Group, Loader } from '@mantine/core';
import { ClockIcon, CopyIcon, EllipsisVerticalIcon, FileIcon, PenIcon, TimerIcon } from 'lucide-react';
import type React from 'react';
import type { Gender } from '../../../data/sdk/model';
import { useTranslate } from '../../../translate/i18n';
import { UIGameIcon } from '../../game-icon/ui-game-icon';
import { useClickLoading } from '../../form/button/hooks/use-click-loading';
import { UIGender } from '../../icon/ui-gender';
import { WithControlsIcons } from '../../interaction/controls/icons/with-controls-icons';
import { getSelectControl } from '../../interaction/focus-controls/common-controls/select-controls';
import { useFocusControls } from '../../interaction/focus-controls/use-focus-controls';
import { UIPathLine } from '../../path/ui-path-line';
import { UIPokedexIcons } from '../../pokedex/icons/ui-pokedex-icons';
import { UIMenu } from '../../popover/ui-menu';
import { UIPopover } from '../../popover/ui-popover';
import classes from './ui-save-card.module.css';

export type UISaveCardProps = {
    id?: string;
    generation: string;
    label: React.ReactNode;
    imgSrc: string;
    path: string;
    ot?: string;
    otGender?: Gender;
    tid?: number;
    language?: string;
    caughtCount?: number;
    ownedCount?: number;
    shinyCount?: number;
    playTime?: string;
    loading?: boolean;
    disabled?: boolean;
    hasDuplicates?: boolean;
    onSelect?: () => unknown;
    editDropdown?: React.ReactNode;
    /** Last modification of the file, already formatted. */
    modified?: string;
    /** Items of the ⋮ menu (open, download, delete…). */
    menu?: React.ReactNode;
    /** Cloud button, left of the ⋮ menu. */
    cloud?: React.ReactNode;
    /** Small tags after the path (from the cloud, read only…). */
    badges?: React.ReactNode;
    /** Bottom line (cloud status). */
    footer?: React.ReactNode;
    footerTone?: 'default' | 'attention' | 'danger';
    /** Amber border: needs the user's choice. */
    attention?: boolean;
};

export const UISaveCard: React.FC<UISaveCardProps> = ({
    id, generation, label, imgSrc, path, ot, otGender, tid, language,
    caughtCount, ownedCount, shinyCount, playTime,
    loading: loadingInner, disabled, hasDuplicates, onSelect: onSelectInner, editDropdown, modified, menu,
    cloud, badges, footer, footerTone = 'default', attention,
}) => {
    const { t } = useTranslate();

    const { onClick: onSelect, loading } = useClickLoading(onSelectInner, loadingInner);

    const { focusProps, controlProps, controlIcons } = useFocusControls({
        scopeNodeId: `game_${path}`,
        controls: [
            !disabled && onSelect && getSelectControl({
                label: t('action.select'),
                action: () => {
                    return onSelect();
                },
            }),
            !!editDropdown && {
                name: 'edit' as const,
                label: t('storage.actions.edit'),
                triggers: {
                    mouse: {
                        type: 'mouse',
                        values: [ 'left-click' ],
                    },
                    gamepad: {
                        type: 'gamepad',
                        values: [ 'X' ],
                    },
                },
                spread: false,
            },
        ],
    });

    const title = [ id, path ].filter(Boolean).join('\n');

    const openProps = controlProps('open');
    const openOnClick = openProps.onClick;

    return <article
        className={classes.uiSaveCard}
        title={title}
        data-clickable={!disabled && !!onSelect}
        data-attention={attention || undefined}
        {...focusProps}
        {...openProps}
        // inner buttons (download, delete, edit) keep their own action
        onClick={openOnClick && ((e: React.MouseEvent<HTMLElement>) => {
            const owner = (e.target as HTMLElement).closest('[data-focus-key], button, a, input');
            if (owner && owner !== e.currentTarget && !owner.closest('[data-open-hint]'))
                return;
            openOnClick(e as never);
        })}
    >
        <div className={classes.top}>
            <WithControlsIcons placement='out' icons={controlIcons('open')}>
                <UIGameIcon src={imgSrc} />
            </WithControlsIcons>

            <div className={classes.identity}>
                <div className={classes.name} title={title}>
                    {label}
                    {hasDuplicates && <UIPokedexIcons.Duplicate size='xs' ml='xs' style={{ verticalAlign: 'middle' }} />}
                </div>

                <div className={classes.meta}>
                    <Badge variant='default' size='xs'>{generation}</Badge>
                    {ot && otGender !== undefined && tid !== undefined && <span>
                        {t('save.ot')} {ot} <UIGender gender={otGender} /> · {t('details.tid')} {tid}
                    </span>}
                    {language && <span>· {language}</span>}
                </div>
            </div>

            {loading && <Loader size='xs' />}

            {!loading && (editDropdown || menu || cloud) && <div className={classes.actions}>
                {editDropdown && <UIPopover
                    position='right'
                    dropdown={editDropdown}
                >
                    <WithControlsIcons placement='out' icons={controlIcons('edit')}>
                        <Button
                            variant='light'
                            color='blue'
                            size='compact-sm'
                            h={32}
                            {...controlProps('edit')}
                        >
                            <Group wrap='nowrap' gap='sm'>
                                {hasDuplicates && <CopyIcon color='var(--mantine-color-yellow-4)' />}
                                <PenIcon />
                            </Group>
                        </Button>
                    </WithControlsIcons>
                </UIPopover>}

                {cloud}

                {menu && <UIMenu
                    position='bottom-end'
                    dropdown={menu}
                >
                    <ActionIcon variant='subtle' color='gray' size={32} aria-label={t('action.more')}>
                        <EllipsisVerticalIcon />
                    </ActionIcon>
                </UIMenu>}
            </div>}
        </div>

        <div className={classes.stats}>
            <div className={classes.stat}>
                <div className={classes.statValue}>
                    {ownedCount ?? '-'}
                    {shinyCount !== undefined && shinyCount > 0 && <Group component='span' gap={2} wrap='nowrap' fz='sm' fw={400} c='dimmed'>
                        <UIPokedexIcons.Shiny size='xs' />{shinyCount}
                    </Group>}
                </div>
                <div className={classes.statLabel}>
                    <UIPokedexIcons.Owned size='xs' /> {t('details.owned.title')}
                </div>
            </div>

            <div className={classes.stat}>
                <div className={classes.statValue}>
                    {caughtCount ?? '-'}
                </div>
                <div className={classes.statLabel}>
                    <UIPokedexIcons.Caught size='xs' /> {t('header.dex')}
                </div>
            </div>

            <div className={classes.stat}>
                <div className={classes.statValue}>
                    {playTime ?? '-'}
                </div>
                <div className={classes.statLabel}>
                    <TimerIcon size={12} /> {t('storage.games.sort.play-time')}
                </div>
            </div>
        </div>

        <div className={classes.path}>
            <FileIcon size={12} className={classes.pathIcon} />
            <UIPathLine>{path}</UIPathLine>
            {badges}
            {modified && <span className={classes.modified}>
                <ClockIcon size={12} /> {modified}
            </span>}
        </div>

        {footer && <div className={classes.footer} data-tone={footerTone}>
            {footer}
        </div>}
    </article>;
};
