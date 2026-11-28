import { Group } from '@mantine/core';
import { ChevronDownIcon, ExternalLinkIcon, StarIcon } from 'lucide-react';
import { useDragSubmitting } from '../interaction/move/hooks/use-drag-submitting';
import { useDroppable } from '../interaction/move/hooks/use-droppable';
import type { UISubHeaderTabsData } from '../layout/header/sub-header/ui-sub-header';
import { UISubHeaderTab } from '../layout/header/sub-header/ui-sub-header-tab';

export type UIBankItemProps<C = unknown> = UISubHeaderTabsData & {
    container: C;
    isDefault?: boolean;
    isExternal?: boolean;
    /** current bank: the button that opens the bank dropdown */
    selected?: boolean;
    onToggle?: () => void;
};

export const UIBankItem: React.FC<UIBankItemProps> = ({ container, isDefault, isExternal, selected, onToggle, ...rest }) => {
    const { onClick, onPointerUp, canDrop } = useDroppable({
        targetContainer: container,
        targetPosition: -1,
        targetId: undefined,
    });

    const submitting = useDragSubmitting(container, -1);

    return <UISubHeaderTab
        {...rest}
        label={<Group wrap='nowrap'>
            {rest.label}
            {isDefault && <StarIcon color='var(--mantine-color-yellow-5)' fill='var(--mantine-color-yellow-5)' />}
            {isExternal && <ExternalLinkIcon />}
            {selected && onToggle && <ChevronDownIcon />}
        </Group>}
        onClick={selected && onToggle ? onToggle : onClick}
        onPointerUp={onPointerUp}
        disabled={canDrop === false}
        loading={submitting}
    />;
};
