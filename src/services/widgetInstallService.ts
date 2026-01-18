/**
 * StickerNest v2 - Widget Install Service
 *
 * Handles installation of widgets from the marketplace.
 * Features:
 * - Download widget bundles from marketplace
 * - Validate widget manifests
 * - Store in IndexedDB for persistence
 * - Track installation progress
 * - Uninstall widgets
 *
 * ARCHITECTURE NOTES:
 * - Uses IndexedDB for persistent storage of installed widget bundles
 * - Integrates with useLibraryStore for installed widget tracking
 * - Validates manifests before installation
 */

import type { WidgetManifest } from '../types/manifest';

// ============================================
// Types
// ============================================

export interface MarketplaceWidgetItem {
  id: string;
  name: string;
  slug: string;
  description: string;
  version: string;
  author: string;
  authorId: string;
  thumbnailUrl: string | null;
  bundleUrl: string;
  downloadCount: number;
  rating: number;
  ratingCount: number;
  tags: string[];
  category: string;
  isFree: boolean;
  isOfficial: boolean;
  isFeatured: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface InstalledWidget {
  id: string;
  marketplaceItemId: string;
  manifest: WidgetManifest;
  bundleCode: string;
  installedAt: number;
  version: string;
  source: 'marketplace' | 'upload';
}

export interface InstallResult {
  success: boolean;
  widgetId?: string;
  error?: string;
}

export interface InstallProgress {
  stage: 'downloading' | 'validating' | 'storing' | 'complete' | 'error';
  progress: number; // 0-100
  message: string;
}

type ProgressCallback = (progress: InstallProgress) => void;

// ============================================
// IndexedDB Setup
// ============================================

const DB_NAME = 'stickernest-widgets';
const DB_VERSION = 1;
const STORE_NAME = 'installed-widgets';

let dbInstance: IDBDatabase | null = null;

async function openDB(): Promise<IDBDatabase> {
  if (dbInstance) return dbInstance;

  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);

    request.onerror = () => {
      reject(new Error('Failed to open IndexedDB'));
    };

    request.onsuccess = () => {
      dbInstance = request.result;
      resolve(dbInstance);
    };

    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;

      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('marketplaceItemId', 'marketplaceItemId', { unique: true });
        store.createIndex('installedAt', 'installedAt', { unique: false });
      }
    };
  });
}

// ============================================
// API Helpers
// ============================================

const MARKETPLACE_API = '/api/marketplace';

async function fetchMarketplaceItem(itemId: string): Promise<MarketplaceWidgetItem> {
  const response = await fetch(`${MARKETPLACE_API}/items/${itemId}`);

  if (!response.ok) {
    throw new Error(`Failed to fetch marketplace item: ${response.statusText}`);
  }

  const data = await response.json();
  return data.item;
}

async function downloadBundle(bundleUrl: string): Promise<string> {
  const response = await fetch(bundleUrl);

  if (!response.ok) {
    throw new Error(`Failed to download bundle: ${response.statusText}`);
  }

  return response.text();
}

// ============================================
// Validation
// ============================================

function validateManifest(manifest: unknown): manifest is WidgetManifest {
  if (!manifest || typeof manifest !== 'object') return false;

  const m = manifest as Record<string, unknown>;

  // Required fields
  if (typeof m.id !== 'string' || !m.id) return false;
  if (typeof m.name !== 'string' || !m.name) return false;
  if (typeof m.version !== 'string' || !m.version) return false;

  // Optional but typed fields
  if (m.description !== undefined && typeof m.description !== 'string') return false;
  if (m.author !== undefined && typeof m.author !== 'string') return false;
  if (m.tags !== undefined && !Array.isArray(m.tags)) return false;

  return true;
}

function extractManifestFromBundle(bundleCode: string): WidgetManifest | null {
  try {
    // Look for manifest in bundle (typically at the start as a comment or export)
    const manifestMatch = bundleCode.match(/\/\*\s*WIDGET_MANIFEST\s*\n([\s\S]*?)\*\//);

    if (manifestMatch) {
      const manifest = JSON.parse(manifestMatch[1]);
      if (validateManifest(manifest)) {
        return manifest;
      }
    }

    // Try looking for exported manifest object
    const exportMatch = bundleCode.match(/export\s+const\s+manifest\s*=\s*({[\s\S]*?});/);

    if (exportMatch) {
      // This is a simplified parse - in production would use AST
      const manifest = JSON.parse(exportMatch[1].replace(/'/g, '"'));
      if (validateManifest(manifest)) {
        return manifest;
      }
    }

    return null;
  } catch {
    return null;
  }
}

// ============================================
// Service Functions
// ============================================

/**
 * Install a widget from the marketplace
 */
export async function installFromMarketplace(
  itemId: string,
  onProgress?: ProgressCallback
): Promise<InstallResult> {
  const updateProgress = (progress: InstallProgress) => {
    onProgress?.(progress);
  };

  try {
    // Stage 1: Downloading
    updateProgress({
      stage: 'downloading',
      progress: 10,
      message: 'Fetching widget information...',
    });

    const item = await fetchMarketplaceItem(itemId);

    updateProgress({
      stage: 'downloading',
      progress: 30,
      message: 'Downloading widget bundle...',
    });

    const bundleCode = await downloadBundle(item.bundleUrl);

    // Stage 2: Validating
    updateProgress({
      stage: 'validating',
      progress: 50,
      message: 'Validating widget manifest...',
    });

    let manifest = extractManifestFromBundle(bundleCode);

    // If no embedded manifest, create one from marketplace data
    if (!manifest) {
      manifest = {
        id: item.slug || item.id,
        name: item.name,
        version: item.version,
        description: item.description,
        author: item.author,
        tags: item.tags,
        defaultWidth: 320,
        defaultHeight: 240,
      };
    }

    // Stage 3: Storing
    updateProgress({
      stage: 'storing',
      progress: 70,
      message: 'Saving widget to local storage...',
    });

    const db = await openDB();
    const widgetId = manifest.id;

    const installedWidget: InstalledWidget = {
      id: widgetId,
      marketplaceItemId: itemId,
      manifest,
      bundleCode,
      installedAt: Date.now(),
      version: item.version,
      source: 'marketplace',
    };

    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.put(installedWidget);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(new Error('Failed to store widget'));
    });

    // Complete
    updateProgress({
      stage: 'complete',
      progress: 100,
      message: 'Widget installed successfully!',
    });

    return {
      success: true,
      widgetId,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Installation failed';

    updateProgress({
      stage: 'error',
      progress: 0,
      message,
    });

    return {
      success: false,
      error: message,
    };
  }
}

/**
 * Uninstall a widget
 */
export async function uninstallWidget(widgetId: string): Promise<boolean> {
  try {
    const db = await openDB();

    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.delete(widgetId);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(new Error('Failed to uninstall widget'));
    });

    return true;
  } catch (error) {
    console.error('[WidgetInstall] Uninstall failed:', error);
    return false;
  }
}

/**
 * Get all installed widgets
 */
export async function getInstalledWidgets(): Promise<InstalledWidget[]> {
  try {
    const db = await openDB();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.getAll();

      request.onsuccess = () => resolve(request.result || []);
      request.onerror = () => reject(new Error('Failed to get installed widgets'));
    });
  } catch (error) {
    console.error('[WidgetInstall] Failed to get installed widgets:', error);
    return [];
  }
}

/**
 * Get a specific installed widget
 */
export async function getInstalledWidget(widgetId: string): Promise<InstalledWidget | null> {
  try {
    const db = await openDB();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.get(widgetId);

      request.onsuccess = () => resolve(request.result || null);
      request.onerror = () => reject(new Error('Failed to get widget'));
    });
  } catch (error) {
    console.error('[WidgetInstall] Failed to get widget:', error);
    return null;
  }
}

/**
 * Check if a widget is installed
 */
export async function isWidgetInstalled(widgetId: string): Promise<boolean> {
  const widget = await getInstalledWidget(widgetId);
  return widget !== null;
}

/**
 * Check if a marketplace item is installed
 */
export async function isMarketplaceItemInstalled(marketplaceItemId: string): Promise<boolean> {
  try {
    const db = await openDB();

    return new Promise((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readonly');
      const store = transaction.objectStore(STORE_NAME);
      const index = store.index('marketplaceItemId');
      const request = index.get(marketplaceItemId);

      request.onsuccess = () => resolve(request.result !== undefined);
      request.onerror = () => reject(new Error('Failed to check installation'));
    });
  } catch (error) {
    console.error('[WidgetInstall] Failed to check installation:', error);
    return false;
  }
}

/**
 * Install a widget from a local bundle (for uploads)
 */
export async function installFromBundle(
  bundleCode: string,
  manifest: WidgetManifest,
  onProgress?: ProgressCallback
): Promise<InstallResult> {
  const updateProgress = (progress: InstallProgress) => {
    onProgress?.(progress);
  };

  try {
    updateProgress({
      stage: 'validating',
      progress: 30,
      message: 'Validating widget...',
    });

    if (!validateManifest(manifest)) {
      throw new Error('Invalid widget manifest');
    }

    updateProgress({
      stage: 'storing',
      progress: 60,
      message: 'Saving widget...',
    });

    const db = await openDB();
    const widgetId = manifest.id;

    const installedWidget: InstalledWidget = {
      id: widgetId,
      marketplaceItemId: `upload-${widgetId}`,
      manifest,
      bundleCode,
      installedAt: Date.now(),
      version: manifest.version || '1.0.0',
      source: 'upload',
    };

    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction(STORE_NAME, 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const request = store.put(installedWidget);

      request.onsuccess = () => resolve();
      request.onerror = () => reject(new Error('Failed to store widget'));
    });

    updateProgress({
      stage: 'complete',
      progress: 100,
      message: 'Widget installed successfully!',
    });

    return {
      success: true,
      widgetId,
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : 'Installation failed';

    updateProgress({
      stage: 'error',
      progress: 0,
      message,
    });

    return {
      success: false,
      error: message,
    };
  }
}

/**
 * Get widget manifests for all installed widgets
 */
export async function getInstalledManifests(): Promise<Map<string, WidgetManifest>> {
  const widgets = await getInstalledWidgets();
  const manifests = new Map<string, WidgetManifest>();

  for (const widget of widgets) {
    manifests.set(widget.id, widget.manifest);
  }

  return manifests;
}

export default {
  installFromMarketplace,
  installFromBundle,
  uninstallWidget,
  getInstalledWidgets,
  getInstalledWidget,
  getInstalledManifests,
  isWidgetInstalled,
  isMarketplaceItemInstalled,
};
