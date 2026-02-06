/**
 * Centralized manifest cache with request deduplication and concurrency control.
 *
 * Problem: Multiple components (HomePage, LandingPage, WidgetLibraryPanel, etc.)
 * each independently fetch 80+ widget manifest.json files via Promise.all, causing
 * the browser to exhaust its connection pool (ERR_INSUFFICIENT_RESOURCES).
 *
 * Solution: This service deduplicates in-flight requests and limits concurrency
 * so the browser never has more than MAX_CONCURRENT manifest fetches at once.
 */

import type { WidgetManifest } from '../types/manifest';

const MAX_CONCURRENT = 6;

const cache = new Map<string, WidgetManifest>();
const inflight = new Map<string, Promise<WidgetManifest | null>>();

/**
 * Fetch a single widget manifest with caching and request deduplication.
 */
export function fetchManifest(widgetId: string): Promise<WidgetManifest | null> {
  if (cache.has(widgetId)) {
    return Promise.resolve(cache.get(widgetId)!);
  }

  if (inflight.has(widgetId)) {
    return inflight.get(widgetId)!;
  }

  const promise = fetch(`/test-widgets/${widgetId}/manifest.json`)
    .then((res) => {
      if (!res.ok) return null;
      return res.json() as Promise<WidgetManifest>;
    })
    .then((manifest) => {
      if (manifest) {
        cache.set(widgetId, manifest);
      }
      return manifest;
    })
    .catch(() => null)
    .finally(() => {
      inflight.delete(widgetId);
    });

  inflight.set(widgetId, promise);
  return promise;
}

/**
 * Fetch multiple widget manifests with concurrency control.
 * Limits to MAX_CONCURRENT simultaneous HTTP requests to prevent
 * browser resource exhaustion.
 */
export async function fetchManifests(widgetIds: string[]): Promise<WidgetManifest[]> {
  const results: (WidgetManifest | null)[] = new Array(widgetIds.length).fill(null);
  let cursor = 0;

  async function next(slotIndex?: number): Promise<void> {
    const idx = cursor++;
    if (idx >= widgetIds.length) return;
    results[idx] = await fetchManifest(widgetIds[idx]);
    return next();
  }

  // Launch MAX_CONCURRENT workers
  const workers = Array.from(
    { length: Math.min(MAX_CONCURRENT, widgetIds.length) },
    () => next()
  );
  await Promise.all(workers);

  return results.filter((m): m is WidgetManifest => m !== null);
}

/**
 * Fetch the test-widgets index, then load all manifests with concurrency control.
 * Falls back to a provided default list if index.json is unavailable.
 */
export async function fetchAllTestManifests(
  fallbackIds?: string[]
): Promise<WidgetManifest[]> {
  let widgetIds: string[];
  try {
    const res = await fetch('/test-widgets/index.json');
    if (res.ok) {
      widgetIds = await res.json();
    } else {
      widgetIds = fallbackIds ?? [];
    }
  } catch {
    widgetIds = fallbackIds ?? [];
  }

  if (widgetIds.length === 0) return [];
  return fetchManifests(widgetIds);
}

/**
 * Clear the manifest cache (useful for hot-reload during development).
 */
export function clearManifestCache(): void {
  cache.clear();
}
