import { Tooltip } from '@mantine/core';
import { CirclePlusIcon, HouseIcon } from 'lucide-react';
import type React from 'react';
import { UIActionIcon } from '../form/button/ui-action-icon';
import { UISubHeader, type UISubHeaderProps, type UISubHeaderTabsData } from '../layout/header/sub-header/ui-sub-header';
import { UIBankItem, type UIBankItemProps } from './ui-bank-item';
import { useTranslate } from '../../translate/i18n';
import classes from './ui-bank-list.module.css';

export type UIBankTabData<C = unknown> = UIBankItemProps<C> & UISubHeaderTabsData;;

export type UIBankListProps =
    & Pick<UISubHeaderProps<UIBankTabData>, 'data' | 'value' | 'onChange' | 'renderExpanded'>
    & {
        onCreate: () => void;
        /** back to the start of the storage page (PKVault on the left, "choose what to show" on the right) */
        onHome: () => void;
    };

export const UIBankList: React.FC<UIBankListProps> = ({ onCreate, onHome, renderExpanded, ...rest }) => {
    const { t } = useTranslate();

    return <UISubHeader<UIBankTabData>
        controlsLabel={t('storage.bank.controls-label')}
        controlsDetailsLabel={t('storage.bank.controls-label-details')}
        className={classes.bankList}
        left={<Tooltip label={t('storage.home')}>
            <UIActionIcon
                name='storage-home'
                controlLabel={t('storage.home')}
                variant='default'
                size={32}
                onClick={onHome}
            >
                <HouseIcon />
            </UIActionIcon>
        </Tooltip>}
        // one button with the current bank; the other banks live in its dropdown
        // (non-current tabs are only hidden by CSS: gamepad still walks through them)
        hideExpandButton
        overlay
        renderTab={({ item, selected }, opt) => <UIBankItem
            key={item.id}
            {...item}
            selected={selected}
            onToggle={opt.toggle}
        />}
        renderExpanded={(data, opt) => <div
            className={classes.expanded}
            data-expanded-overlay
            // picking a bank (a link) closes the dropdown
            onClick={e => {
                if ((e.target as HTMLElement).closest('a[href]'))
                    opt.reduce();
            }}
        >
            {renderExpanded?.(data, opt)}

            <div className={classes.create}><Tooltip label={t('storage.bank.create.label')}>
                <UIActionIcon
                    name='bank-create'
                    controlLabel={t('storage.bank.create.label')}
                    variant='default'
                    size='xl'
                    w='100%'
                    onClick={onCreate}
                >
                    <CirclePlusIcon />
                </UIActionIcon>
            </Tooltip></div>
        </div>}
        {...rest}
    />;
};
