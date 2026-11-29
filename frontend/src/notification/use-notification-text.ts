import { NotificationKind, TradeKind, type NotificationDTO, type TradePokemonSummaryDTO } from '../data/sdk/model';
import { useStaticData } from '../hooks/use-static-data';
import { getFormatContext } from '../trades/trade-util';
import { useTranslate } from '../translate/i18n';
import type { UINotificationIconKind } from '../ui/notifications/ui-notifications';

export type NotificationText = {
    icon: UINotificationIconKind;
    /** other user, in bold before the title */
    who?: string;
    title: string;
    text?: string;
    /** where a click goes */
    target?: 'trades' | 'friends' | 'cloud';
};

/** Texts of a bell notification (server or local), in the app language. */
export const useNotificationText = () => {
    const { t } = useTranslate();
    const staticData = useStaticData();

    const pokemonName = (pokemon?: TradePokemonSummaryDTO | null) => {
        if (!pokemon)
            return '';

        const forms = staticData.species[ pokemon.species ]?.forms[ getFormatContext(pokemon.format) ];
        const speciesName = (forms?.[ pokemon.form ] ?? forms?.[ 0 ])?.name ?? `#${pokemon.species}`;
        const name = pokemon.nickname && pokemon.nickname.toUpperCase() !== speciesName.toUpperCase()
            ? `${pokemon.nickname} (${speciesName})`
            : speciesName;
        return `${pokemon.shiny ? '★ ' : ''}${name}`;
    };

    return (item: NotificationDTO): NotificationText => {
        const who = item.actorName ?? '';
        const pokemon = pokemonName(item.pokemon);
        const other = pokemonName(item.otherPokemon);
        const gift = item.tradeKind === TradeKind.GIFT;
        const back = pokemon ? t('notifications.trade.back', { pokemon }) : undefined;

        switch (item.kind) {
            case NotificationKind.TRADE_OFFERED:
                return {
                    icon: 'trade', who, target: 'trades',
                    title: gift ? t('notifications.trade.offered.gift') : t('notifications.trade.offered'),
                    text: pokemon || undefined,
                };
            case NotificationKind.TRADE_COUNTERED:
                return {
                    icon: 'trade', who, target: 'trades',
                    title: t('notifications.trade.countered'),
                    text: other ? t('notifications.trade.countered.text', { pokemon, other }) : pokemon || undefined,
                };
            case NotificationKind.TRADE_ACCEPTED:
                return gift
                    ? {
                        icon: 'trade', who, target: 'trades',
                        title: t('notifications.trade.accepted.gift'),
                        text: other || undefined,
                    }
                    : {
                        icon: 'trade', who, target: 'trades',
                        title: t('notifications.trade.accepted'),
                        text: pokemon ? t('notifications.trade.received', { pokemon }) : undefined,
                    };
            case NotificationKind.TRADE_DECLINED:
                return {
                    icon: 'trade', who, target: 'trades',
                    title: gift ? t('notifications.trade.declined.gift') : t('notifications.trade.declined'),
                    text: back,
                };
            case NotificationKind.TRADE_CANCELLED:
                return {
                    icon: 'trade', who, target: 'trades',
                    title: gift ? t('notifications.trade.cancelled.gift') : t('notifications.trade.cancelled'),
                    text: back ?? (other || undefined),
                };
            case NotificationKind.TRADE_EXPIRED:
                return {
                    icon: 'trade', target: 'trades',
                    title: t('notifications.trade.expired', { name: who }),
                    text: back,
                };
            case NotificationKind.FRIEND_REQUEST:
                return { icon: 'friend', who, target: 'friends', title: t('notifications.friend.request') };
            case NotificationKind.FRIEND_ACCEPTED:
                return { icon: 'friend', who, target: 'friends', title: t('notifications.friend.accepted') };
            case NotificationKind.CLOUD_SYNC_FAILED:
                return { icon: 'cloud', target: 'cloud', title: t('notifications.cloud.sync-failed'), text: item.detail ?? undefined };
            case NotificationKind.CLOUD_BACKUP_FAILED:
                return { icon: 'cloud', target: 'cloud', title: t('notifications.cloud.backup-failed'), text: item.detail ?? undefined };
            case NotificationKind.CLOUD_PULLED:
                return {
                    icon: 'cloud', target: 'cloud',
                    title: t('notifications.cloud.pulled'),
                    text: [
                        item.actorName && t('notifications.cloud.pulled.device', { device: item.actorName }),
                        item.count > 0 && t('notifications.cloud.pulled.skipped', { count: item.count }),
                    ].filter(Boolean).join('\n') || undefined,
                };
        }
    };
};
