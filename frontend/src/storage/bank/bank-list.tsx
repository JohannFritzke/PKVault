import type React from 'react';
import { Route } from '../../routes/storage';
import { useStorageCreateMainBank, useStorageGetMainBanks } from '../../data/sdk/storage/storage.gen';
import { UIBankList, type UIBankTabData } from '../../ui/bank/ui-bank-list';
import { BankContext } from './bank-context';
import type { MoveContainerValue } from '../move/move-container-fns';
import { BankExpanded } from './bank-expanded';

export const BankList: React.FC = () => {
    const banksQuery = useStorageGetMainBanks();

    const bankCreateMutation = useStorageCreateMainBank();

    const selectedBankBoxes = BankContext.useSelectedBankBoxes();
    const selectBankProps = BankContext.useSelectBankProps();

    const navigate = Route.useNavigate();

    const bankList = [ ...banksQuery.data?.data ?? [] ].sort((b1, b2) => b1.order < b2.order ? -1 : 1);

    return <UIBankList
        value={selectedBankBoxes.data?.selectedBank.id ?? ''}
        data={bankList.map(({ id, name, isDefault, isExternal }): UIBankTabData<MoveContainerValue> => {
            return {
                id,
                container: {
                    type: 'bank',
                    bankId: id,
                },
                label: name,
                isDefault,
                isExternal,
                ...selectBankProps(id),
            };
        })}
        onCreate={() => bankCreateMutation.mutateAsync()}
        // like when the storage page opens: PKVault on the left, the "choose what to show" list on the right
        onHome={() => navigate({ search: search => ({ ...search, storages: undefined, selected: undefined }) })}
        onChange={console.log}
        renderExpanded={(data) =>
            data.map(({ item, selected }) => <BankExpanded
                key={item.id}
                {...item}
                selected={selected}
            />)}
    />;
};
