import { useState, useEffect } from 'react';
import { useLibraryStore } from '../state/useLibraryStore';
import widgetInstallService from '../services/widgetInstallService';
import type { WidgetManifest } from '../types/manifest';

export function useInstalledManifests() {
    const [installedManifests, setInstalledManifests] = useState<WidgetManifest[]>([]);
    const installedWidgetIds = useLibraryStore((s) => s.installedWidgetIds);

    useEffect(() => {
        const loadManifests = async () => {
            try {
                const manifestsMap = await widgetInstallService.getInstalledManifests();
                console.log('[useInstalledManifests] Loaded manifests:', manifestsMap.size);
                setInstalledManifests(Array.from(manifestsMap.values()));
            } catch (error) {
                console.error('[useInstalledManifests] Failed to load installed manifests:', error);
            }
        };

        loadManifests();
    }, [installedWidgetIds]);

    return installedManifests;
}
