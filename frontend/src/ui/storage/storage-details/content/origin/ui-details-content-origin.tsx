import React from 'react';
import { Gender } from '../../../../../data/sdk/model';
import { useTranslate } from '../../../../../translate/i18n';
import { renderDate } from '../../../../../util/render-date-time';
import { UIGender } from '../../../../icon/ui-gender';
import { UIDetailsLevel } from '../../ui-details-level';
import { UIDetailsFacts } from '../ui-details-facts';

export type UIDetailsContentOriginProps = {
    game: React.ReactNode;
    ot: string;
    otGender: Gender;
    ht?: string;
    htGender?: Gender;
    tid: number;
    sid?: number;

    originMetLocation?: string;
    originMetLevel?: number;
    originMetDate?: string;
    fatefulEncounter?: boolean;
};

export const UIDetailsContentOrigin: React.FC<UIDetailsContentOriginProps> = ({
    game, ot, otGender, ht, htGender, tid, sid,
    originMetLocation, originMetLevel, originMetDate, fatefulEncounter,
}) => {
    const { t } = useTranslate();

    return <UIDetailsFacts columns={1} facts={[
        { label: t('details.game'), value: game },
        !!ht && { label: t('details.ht'), value: <>{ht}{htGender !== undefined && <UIGender gender={htGender} />}</> },
        { label: t('save.ot'), value: <>{ot}<UIGender gender={otGender} /></> },
        { label: t('details.tid'), value: tid },
        { label: t('details.sid'), value: sid ?? '-' },
        {
            label: t('details.location'),
            value: [
                originMetLocation,
                typeof originMetLevel === 'number' && <UIDetailsLevel level={originMetLevel} />,
                originMetDate && renderDate(new Date(originMetDate)),
                fatefulEncounter && t('details.fateful'),
            ].filter(Boolean)
                .map((item, i) => <React.Fragment key={i}>
                    {i ? ' · ' : undefined}
                    {item}
                </React.Fragment>),
        },
    ]} />;
};
