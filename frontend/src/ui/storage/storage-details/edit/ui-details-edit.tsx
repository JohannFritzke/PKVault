import { Alert, Group, InputWrapper, NumberInput, Slider, Stack, Text, useMatches, type FloatingPosition } from '@mantine/core';
import { ArrowDownIcon, ArrowUpIcon, InfoIcon, PlusIcon, Trash2Icon } from 'lucide-react';
import React from 'react';
import { useForm, useWatch } from 'react-hook-form';
import { type EditPkmVariantPayload } from '../../../../data/sdk/model';
import { useTranslate } from '../../../../translate/i18n';
import { switchUtil } from '../../../../util/switch-util';
import { UIActionIcon } from '../../../form/button/ui-action-icon';
import { UIMultiSelect } from '../../../form/select/ui-multi-select';
import { UITextInput } from '../../../form/text-input/ui-text-input';
import { usePopover } from '../../../interaction/focus-controls/components/popover/hooks/use-popover';
import { UIFormCard } from '../../../popover/popover-card/ui-form-card';
import classes from './ui-details-edit.module.css';
import type { UIDetailsStatName } from '../content/stats/ui-details-stats-row';

type UIDetailsEditProps = {
    defaultValues: EditPkmVariantPayload;
    hideCheats: boolean;
    nicknameMaxLength: number;
    minEv: number;
    maxEv: number;
    availableMoves: number[];
    /** a move line of the form, with its reorder/remove actions */
    renderMoveItem: (move: number, actions: React.ReactNode) => React.ReactNode;
    renderMoveItemOption: (move: number, selected: boolean, full: boolean) => React.ReactNode;
    onSubmit: (editPayload: EditPkmVariantPayload) => Promise<void>;
};

export const UIDetailsEdit: React.FC<UIDetailsEditProps> = ({
    defaultValues, hideCheats, nicknameMaxLength, minEv, maxEv, availableMoves, renderMoveItem, renderMoveItemOption, onSubmit: onSubmitRaw
}) => {
    const { t } = useTranslate();

    const popover = usePopover();

    const selectPosition = useMatches<FloatingPosition>({
        base: undefined,
        sm: 'right-start',
    });

    const { register, handleSubmit, formState, setValue, control } = useForm({
        defaultValues,
    });
    const [ watchEvs, watchMoves ] = useWatch({ control, name: [ 'eVs', 'moves' ] });

    const totalEVs = defaultValues.eVs.reduce((acc, ev) => acc + ev, 0);
    const totalFormEVs = watchEvs.reduce((acc, ev) => acc + ev, 0);
    const remainingEVs = Math.max(totalEVs - totalFormEVs, 0);
    const formMaxValues = watchEvs.map(ev => Math.min(ev + remainingEVs, maxEv));

    const formDisabled = !formState.isValid || remainingEVs > 0;

    // swaps the move at index with the one at index + offset
    const shiftMove = (index: number, offset: -1 | 1) => {
        const next = [ ...watchMoves ];
        const target = index + offset;
        if (target < 0 || target >= next.length)
            return;

        [ next[ index ], next[ target ] ] = [ next[ target ]!, next[ index ]! ];
        setValue('moves', next);
    };

    const addSlotRef = React.useRef<HTMLDivElement>(null);
    const openMovesList = () => addSlotRef.current?.querySelector<HTMLElement>(`.${classes.addInput}`)?.click();

    const removeMove = (index: number) => {
        if (watchMoves.length <= 1)
            return;

        setValue('moves', watchMoves.filter((_, i) => i !== index));
    };

    const onSubmit = handleSubmit(async (data) => {
        await onSubmitRaw(data);
        popover?.setOpened(false);
    });

    return <UIFormCard
        onSubmit={onSubmit}
        title={t('storage.bank.edit.title', { name: defaultValues.nickname })}
        disabled={formDisabled}
        miw={hideCheats ? 150 : 475}
    >
        <Group align='flex-start' justify='space-between'>
            <Stack className={classes.left}>
                <UITextInput
                    {...register('nickname', {
                        setValueAs: value => value.trim(),
                        maxLength: nicknameMaxLength,
                    })}
                    label={t('details.edit.nickname')}
                />

                {!hideCheats && <InputWrapper label={t('details.moves')}>
                    <div className={classes.moves}>
                        {watchMoves.map((move, i) => <React.Fragment key={move}>
                            {renderMoveItem(move, <>
                                <UIActionIcon
                                    name={`move-${i}-up`}
                                    controlLabel={t('details.edit.moves.up')}
                                    aria-label={t('details.edit.moves.up')}
                                    variant='subtle'
                                    color='gray'
                                    size='sm'
                                    disabled={i === 0}
                                    onClick={() => shiftMove(i, -1)}
                                >
                                    <ArrowUpIcon size={14} />
                                </UIActionIcon>
                                <UIActionIcon
                                    name={`move-${i}-down`}
                                    controlLabel={t('details.edit.moves.down')}
                                    aria-label={t('details.edit.moves.down')}
                                    variant='subtle'
                                    color='gray'
                                    size='sm'
                                    disabled={i === watchMoves.length - 1}
                                    onClick={() => shiftMove(i, 1)}
                                >
                                    <ArrowDownIcon size={14} />
                                </UIActionIcon>
                                <UIActionIcon
                                    name={`move-${i}-remove`}
                                    controlLabel={t('details.edit.moves.remove')}
                                    aria-label={t('details.edit.moves.remove')}
                                    variant='subtle'
                                    color='red'
                                    c='red.6'
                                    size='sm'
                                    disabled={watchMoves.length <= 1}
                                    onClick={() => removeMove(i)}
                                >
                                    <Trash2Icon size={14} />
                                </UIActionIcon>
                            </>)}
                        </React.Fragment>)}

                        {/* always 4 slots: the first empty one is the moves select, the others open it */}
                        {Array.from({ length: 4 - watchMoves.length }, (_, i) => i === 0
                            ? <div key='add' ref={addSlotRef} className={classes.addSlot}>
                                <UIMultiSelect
                                    name='moves'
                                    controlLabel={t('details.edit.moves.add', { count: watchMoves.length })}
                                    aria-label={t('details.edit.moves.add', { count: watchMoves.length })}
                                    value={watchMoves.map(String)}
                                    onChange={value => {
                                        if (value.length < 1 || value.length > 4)
                                            return;

                                        setValue('moves', value.map(Number));
                                    }}
                                    data={availableMoves.map(move => {
                                        const selected = watchMoves.includes(move);
                                        const full = watchMoves.length === 4;

                                        return {
                                            value: String(move),
                                            label: '',
                                            disabled: full && !selected,
                                        };
                                    })}
                                    maxValues={4}
                                    // the picked moves are listed above: the field only shows a "+",
                                    // as the single "pill" of the first value (a placeholder would make the input focusable,
                                    // and the focus system blurring it would close the list at once)
                                    renderPill={({ option }) => option?.value === String(watchMoves[ 0 ])
                                        ? <span className={classes.plus}><PlusIcon size={16} /></span>
                                        : null}
                                    renderOption={({ option, checked = false }) => option && renderMoveItemOption(Number(option.value), checked, watchMoves.length === 4)}
                                    // not searchable: opening the list moves the focus to the options (gamepad focus system),
                                    // and a searchable MultiSelect closes as soon as its input loses the focus
                                    className={classes.addSelect}
                                    classNames={{ input: classes.addInput }}
                                    rightSection={<span />}
                                    rightSectionPointerEvents='none'
                                    comboboxProps={{
                                        withinPortal: false,
                                        position: selectPosition,
                                        floatingHeight: "viewport"
                                    }}
                                    floatingHeight="viewport"
                                />
                            </div>
                            : <div key={`empty-${i}`} className={classes.emptySlot} onClick={openMovesList}>
                                <PlusIcon size={16} />
                            </div>)}
                    </div>
                </InputWrapper>}
            </Stack>

            {!hideCheats && <InputWrapper
                label={t('details.stats.evs')}
            >
                <Stack>
                    {([ 'hp', 'atk', 'def', 'spa', 'spd', 'spe' ] satisfies UIDetailsStatName[]).map((stat, i) => {
                        const value = watchEvs[ i ];
                        const commonParams = {
                            valueAsNumber: true,
                            min: minEv,
                            max: formMaxValues[ i ],
                        };
                        const commonProps = {
                            value,
                            onChange: (value: string | number) => setValue(`eVs.${i}`, Number(value)),
                            min: minEv,
                            max: formMaxValues[ i ],
                            disabled: totalFormEVs === 0
                                || (remainingEVs === 0 && value === 0),
                        };

                        return <Group key={stat}>
                            <Text miw={22}>{switchUtil(stat, {
                                'hp': t('details.stats.hp'),
                                'atk': t('details.stats.atk'),
                                'def': t('details.stats.def'),
                                'spa': t('details.stats.spa'),
                                'spd': t('details.stats.spd'),
                                'spe': t('details.stats.spe'),
                            })}</Text>
                            <Slider
                                {...register(`eVs.${i}`, commonParams)}
                                {...commonProps}
                                showLabelOnHover={false}
                                miw={50}
                                style={{ flexGrow: 1 }}
                            />
                            <NumberInput
                                {...register(`eVs.${i}`, commonParams)}
                                {...commonProps}
                                size='xs'
                                w='3.3rem'
                            />
                        </Group>;
                    })}

                    <Group>
                        <Text ml='auto'>
                            {t('details.edit.evs.remaining')}: {remainingEVs} / {totalEVs}
                        </Text>
                    </Group>
                </Stack>
            </InputWrapper>}

        </Group>

        {hideCheats && <Alert icon={<InfoIcon />} variant='outline' color='blue'>
            {t('details.edit.no-cheats')}
        </Alert>}
    </UIFormCard>;
};
