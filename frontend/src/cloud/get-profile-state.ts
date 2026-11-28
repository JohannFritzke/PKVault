import { CloudAccountStatus, type CloudStatusDTO } from '../data/sdk/model';

export type ProfileState = 'connected' | 'local' | 'expired' | 'pending' | 'blocked';

export const getProfileState = (status?: CloudStatusDTO): ProfileState => {
    if (status?.loggedIn) {
        if (status.accountStatus === CloudAccountStatus.BLOCKED)
            return 'blocked';
        if (status.accountStatus === CloudAccountStatus.PENDING)
            return 'pending';
        return 'connected';
    }
    if (status?.sessionExpired && status.provider)
        return 'expired';
    return 'local';
};
