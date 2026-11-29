import { useQuery } from '@tanstack/react-query';
import { useSettingsGet } from '../../data/sdk/settings/settings.gen';

export const getReleaseVersionState = (releaseName: string, settingsVersion: string): 'new' | 'old' | 'same' => {
    const settingsVersionParts = settingsVersion.split('.').map(Number);
    const releaseVersionParts = releaseName.split('.').map(Number);

    for (let i = 0; i < settingsVersionParts.length; i++) {
        const settingsPart = settingsVersionParts[ i ] ?? 0;
        const releasePart = releaseVersionParts[ i ] ?? 0;

        if (releasePart === settingsPart) {
            continue;
        }

        return releasePart > settingsPart
            ? 'new'
            : 'old';
    }

    return 'same';
};

/**
 * Check any app new release from github.
 */
export const useCheckUpdate = (): string | undefined => useUpdateRelease()?.name;

/** New release from github (name like "v3.1.0" and publication date), if newer than this app. */
export const useUpdateRelease = (): { name: string; publishedAt?: string } | undefined => {
    const settingsQuery = useSettingsGet();
    const updateQuery = useQuery({
        queryKey: [ 'check-update' ],
        queryFn: () => fetch('https://api.github.com/repos/chnapy/PKVault/releases/latest')
            .then<Partial<{
                name: string;
                draft: boolean;
                prerelease: boolean;
                published_at: string;
            }> | undefined>(res => res.json()),
        enabled: !!settingsQuery.data?.data.updateUrl,
    });

    if (!updateQuery.data?.name || !settingsQuery.data) {
        return;
    }

    const { name, draft, prerelease, published_at } = updateQuery.data;

    if (draft || prerelease) {
        return;
    }

    const releaseState = getReleaseVersionState(name.substring(1), settingsQuery.data.data.version);

    return releaseState === 'new'
        ? { name, publishedAt: published_at }
        : undefined;
};
