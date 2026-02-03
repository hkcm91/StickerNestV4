/**
 * TilesetLoader - Utility for importing tilesets from various formats
 *
 * Supports:
 * - Tiled Map Editor TMX/TSX files (XML)
 * - Tiled JSON export format
 * - Standard tileset images with auto-grid detection
 * - LDtk tileset definitions
 *
 * @module services/TilesetLoader
 */

import type { TilesetDefinition, Tile, TileProperties } from '../types/tileMap';

// ============================================================================
// Types
// ============================================================================

/** Supported tileset formats */
export type TilesetFormat = 'tiled-tsx' | 'tiled-json' | 'ldtk' | 'image' | 'auto';

/** Options for loading a tileset */
export interface TilesetLoadOptions {
  /** Format of the tileset file (auto-detect if not specified) */
  format?: TilesetFormat;
  /** Base path for resolving relative image paths */
  basePath?: string;
  /** Custom ID to assign to the tileset */
  id?: string;
  /** Custom name for the tileset */
  name?: string;
  /** Override tile width */
  tileWidth?: number;
  /** Override tile height */
  tileHeight?: number;
  /** Margin around the tileset image (pixels) */
  margin?: number;
  /** Spacing between tiles (pixels) */
  spacing?: number;
  /** First GID for this tileset (for TMX maps) */
  firstGid?: number;
  /** Whether to load tile properties/metadata */
  loadProperties?: boolean;
  /** Whether to preload the image */
  preloadImage?: boolean;
}

/** Result of loading a tileset */
export interface TilesetLoadResult {
  /** The loaded tileset definition */
  tileset: TilesetDefinition;
  /** Any warnings during loading */
  warnings: string[];
  /** Tile property mappings (tileIndex -> properties) */
  tileProperties?: Map<number, TileProperties>;
  /** Animation definitions (tileIndex -> animation frames) */
  animations?: Map<number, TileAnimation[]>;
  /** Terrain definitions from Tiled */
  terrains?: TiledTerrain[];
  /** Wang sets from Tiled (for auto-tiling) */
  wangSets?: TiledWangSet[];
}

/** Tiled animation frame */
export interface TileAnimation {
  tileId: number;
  duration: number; // milliseconds
}

/** Tiled terrain definition */
export interface TiledTerrain {
  name: string;
  tile: number;
  properties?: Record<string, unknown>;
}

/** Tiled Wang set for auto-tiling */
export interface TiledWangSet {
  name: string;
  type: 'corner' | 'edge' | 'mixed';
  tile: number;
  colors: TiledWangColor[];
  wangTiles: TiledWangTile[];
}

export interface TiledWangColor {
  name: string;
  color: string;
  tile: number;
  probability: number;
}

export interface TiledWangTile {
  tileId: number;
  wangId: number[];
}

/** Parsed Tiled TSX data */
interface ParsedTiledTileset {
  name: string;
  tileWidth: number;
  tileHeight: number;
  tileCount: number;
  columns: number;
  margin: number;
  spacing: number;
  imageSource: string;
  imageWidth: number;
  imageHeight: number;
  tiles: ParsedTiledTile[];
  terrains: TiledTerrain[];
  wangSets: TiledWangSet[];
}

interface ParsedTiledTile {
  id: number;
  type?: string;
  probability?: number;
  properties?: Record<string, unknown>;
  animation?: TileAnimation[];
  objectGroup?: unknown; // Collision shapes
  terrain?: number[]; // [topLeft, topRight, bottomLeft, bottomRight]
}

/** Parsed Tiled JSON tileset */
interface TiledJsonTileset {
  name: string;
  tilewidth: number;
  tileheight: number;
  tilecount: number;
  columns: number;
  margin?: number;
  spacing?: number;
  image: string;
  imagewidth: number;
  imageheight: number;
  tiles?: TiledJsonTile[];
  terrains?: Array<{ name: string; tile: number; properties?: Array<{ name: string; value: unknown }> }>;
  wangsets?: TiledJsonWangSet[];
}

interface TiledJsonTile {
  id: number;
  type?: string;
  probability?: number;
  properties?: Array<{ name: string; type: string; value: unknown }>;
  animation?: Array<{ tileid: number; duration: number }>;
  objectgroup?: unknown;
  terrain?: number[];
}

interface TiledJsonWangSet {
  name: string;
  type: string;
  tile: number;
  colors: Array<{ name: string; color: string; tile: number; probability: number }>;
  wangtiles: Array<{ tileid: number; wangid: number[] }>;
}

/** LDtk tileset definition */
interface LdtkTilesetDef {
  identifier: string;
  uid: number;
  relPath: string;
  pxWid: number;
  pxHei: number;
  tileGridSize: number;
  spacing: number;
  padding: number;
  tags: string[];
  enumTags: Array<{ enumValueId: string; tileIds: number[] }>;
}

// ============================================================================
// TilesetLoader Class
// ============================================================================

export class TilesetLoader {
  private cache: Map<string, TilesetLoadResult> = new Map();
  private imageCache: Map<string, HTMLImageElement> = new Map();

  /**
   * Load a tileset from a file or URL
   */
  async load(source: string | File, options: TilesetLoadOptions = {}): Promise<TilesetLoadResult> {
    const cacheKey = typeof source === 'string' ? source : source.name;

    // Check cache
    if (this.cache.has(cacheKey) && !options.id) {
      return this.cache.get(cacheKey)!;
    }

    let content: string;
    let fileName: string;
    let basePath: string;

    if (typeof source === 'string') {
      // URL or path
      if (source.startsWith('data:')) {
        // Data URL - extract content
        const match = source.match(/^data:[^;]+;base64,(.+)$/);
        if (match) {
          content = atob(match[1]);
        } else {
          throw new Error('Invalid data URL format');
        }
        fileName = 'data-url';
        basePath = options.basePath || '';
      } else {
        // Fetch from URL
        const response = await fetch(source);
        if (!response.ok) {
          throw new Error(`Failed to fetch tileset: ${response.statusText}`);
        }
        content = await response.text();
        fileName = source.split('/').pop() || source;
        basePath = options.basePath || source.substring(0, source.lastIndexOf('/') + 1);
      }
    } else {
      // File object
      content = await source.text();
      fileName = source.name;
      basePath = options.basePath || '';
    }

    // Detect format
    const format = options.format || this.detectFormat(content, fileName);

    let result: TilesetLoadResult;

    switch (format) {
      case 'tiled-tsx':
        result = this.parseTiledTsx(content, basePath, options);
        break;
      case 'tiled-json':
        result = this.parseTiledJson(content, basePath, options);
        break;
      case 'ldtk':
        result = this.parseLdtk(content, basePath, options);
        break;
      case 'image':
        result = await this.loadFromImage(source as string, options);
        break;
      default:
        throw new Error(`Unknown tileset format: ${format}`);
    }

    // Apply option overrides
    if (options.id) {
      result.tileset.id = options.id;
    }
    if (options.name) {
      result.tileset.name = options.name;
    }

    // Preload image if requested
    if (options.preloadImage && result.tileset.imageUrl) {
      await this.preloadImage(result.tileset.imageUrl);
    }

    // Cache result
    this.cache.set(cacheKey, result);

    return result;
  }

  /**
   * Load multiple tilesets in parallel
   */
  async loadMultiple(
    sources: Array<{ source: string | File; options?: TilesetLoadOptions }>
  ): Promise<TilesetLoadResult[]> {
    return Promise.all(sources.map(({ source, options }) => this.load(source, options)));
  }

  /**
   * Load tileset directly from an image with auto-detection
   */
  async loadFromImage(
    imageSource: string | File,
    options: TilesetLoadOptions = {}
  ): Promise<TilesetLoadResult> {
    const warnings: string[] = [];

    // Get image URL
    let imageUrl: string;
    if (typeof imageSource === 'string') {
      imageUrl = imageSource;
    } else {
      imageUrl = URL.createObjectURL(imageSource);
    }

    // Load image to get dimensions
    const image = await this.preloadImage(imageUrl);

    // Auto-detect or use provided tile dimensions
    const tileWidth = options.tileWidth || this.detectTileSize(image.width);
    const tileHeight = options.tileHeight || this.detectTileSize(image.height);

    if (!options.tileWidth || !options.tileHeight) {
      warnings.push(`Auto-detected tile size: ${tileWidth}x${tileHeight}. Specify tileWidth/tileHeight for accuracy.`);
    }

    const margin = options.margin || 0;
    const spacing = options.spacing || 0;

    // Calculate grid
    const columns = Math.floor((image.width - margin * 2 + spacing) / (tileWidth + spacing));
    const rows = Math.floor((image.height - margin * 2 + spacing) / (tileHeight + spacing));
    const tileCount = columns * rows;

    const tileset: TilesetDefinition = {
      id: options.id || this.generateId(imageSource),
      name: options.name || this.extractName(imageSource),
      imageUrl,
      tileWidth,
      tileHeight,
      columns,
      rows,
      margin,
      spacing,
      tileCount,
    };

    return { tileset, warnings };
  }

  /**
   * Parse a Tiled TSX file (XML format)
   */
  private parseTiledTsx(
    content: string,
    basePath: string,
    options: TilesetLoadOptions
  ): TilesetLoadResult {
    const warnings: string[] = [];
    const parser = new DOMParser();
    const doc = parser.parseFromString(content, 'text/xml');

    // Check for parse errors
    const parseError = doc.querySelector('parsererror');
    if (parseError) {
      throw new Error(`XML parse error: ${parseError.textContent}`);
    }

    const tilesetEl = doc.querySelector('tileset');
    if (!tilesetEl) {
      throw new Error('No <tileset> element found in TSX file');
    }

    const parsed = this.parseTilesetElement(tilesetEl, basePath);

    // Build tileset definition
    const tileset: TilesetDefinition = {
      id: options.id || this.sanitizeId(parsed.name),
      name: options.name || parsed.name,
      imageUrl: this.resolveImagePath(parsed.imageSource, basePath),
      tileWidth: options.tileWidth || parsed.tileWidth,
      tileHeight: options.tileHeight || parsed.tileHeight,
      columns: parsed.columns,
      rows: Math.ceil(parsed.tileCount / parsed.columns),
      margin: options.margin ?? parsed.margin,
      spacing: options.spacing ?? parsed.spacing,
      tileCount: parsed.tileCount,
    };

    // Extract tile properties
    const tileProperties = new Map<number, TileProperties>();
    const animations = new Map<number, TileAnimation[]>();

    for (const tile of parsed.tiles) {
      if (tile.properties && Object.keys(tile.properties).length > 0) {
        tileProperties.set(tile.id, this.convertProperties(tile.properties));
      }
      if (tile.animation && tile.animation.length > 0) {
        animations.set(tile.id, tile.animation);
      }
    }

    return {
      tileset,
      warnings,
      tileProperties: tileProperties.size > 0 ? tileProperties : undefined,
      animations: animations.size > 0 ? animations : undefined,
      terrains: parsed.terrains.length > 0 ? parsed.terrains : undefined,
      wangSets: parsed.wangSets.length > 0 ? parsed.wangSets : undefined,
    };
  }

  /**
   * Parse tileset element from TSX/TMX
   */
  private parseTilesetElement(tilesetEl: Element, basePath: string): ParsedTiledTileset {
    const name = tilesetEl.getAttribute('name') || 'Untitled';
    const tileWidth = parseInt(tilesetEl.getAttribute('tilewidth') || '32', 10);
    const tileHeight = parseInt(tilesetEl.getAttribute('tileheight') || '32', 10);
    const tileCount = parseInt(tilesetEl.getAttribute('tilecount') || '0', 10);
    const columns = parseInt(tilesetEl.getAttribute('columns') || '1', 10);
    const margin = parseInt(tilesetEl.getAttribute('margin') || '0', 10);
    const spacing = parseInt(tilesetEl.getAttribute('spacing') || '0', 10);

    // Get image info
    const imageEl = tilesetEl.querySelector('image');
    const imageSource = imageEl?.getAttribute('source') || '';
    const imageWidth = parseInt(imageEl?.getAttribute('width') || '0', 10);
    const imageHeight = parseInt(imageEl?.getAttribute('height') || '0', 10);

    // Parse individual tile definitions
    const tiles: ParsedTiledTile[] = [];
    const tileEls = tilesetEl.querySelectorAll(':scope > tile');

    for (const tileEl of tileEls) {
      const id = parseInt(tileEl.getAttribute('id') || '0', 10);
      const type = tileEl.getAttribute('type') || undefined;
      const probability = tileEl.hasAttribute('probability')
        ? parseFloat(tileEl.getAttribute('probability')!)
        : undefined;

      // Parse properties
      const properties: Record<string, unknown> = {};
      const propsEl = tileEl.querySelector('properties');
      if (propsEl) {
        const propEls = propsEl.querySelectorAll('property');
        for (const propEl of propEls) {
          const propName = propEl.getAttribute('name') || '';
          const propType = propEl.getAttribute('type') || 'string';
          const propValue = propEl.getAttribute('value') || propEl.textContent || '';
          properties[propName] = this.parsePropertyValue(propValue, propType);
        }
      }

      // Parse animation
      const animation: TileAnimation[] = [];
      const animEl = tileEl.querySelector('animation');
      if (animEl) {
        const frameEls = animEl.querySelectorAll('frame');
        for (const frameEl of frameEls) {
          animation.push({
            tileId: parseInt(frameEl.getAttribute('tileid') || '0', 10),
            duration: parseInt(frameEl.getAttribute('duration') || '100', 10),
          });
        }
      }

      // Parse terrain
      const terrainAttr = tileEl.getAttribute('terrain');
      const terrain = terrainAttr
        ? terrainAttr.split(',').map(t => t === '' ? -1 : parseInt(t, 10))
        : undefined;

      tiles.push({
        id,
        type,
        probability,
        properties: Object.keys(properties).length > 0 ? properties : undefined,
        animation: animation.length > 0 ? animation : undefined,
        terrain,
      });
    }

    // Parse terrains
    const terrains: TiledTerrain[] = [];
    const terrainsEl = tilesetEl.querySelector('terraintypes');
    if (terrainsEl) {
      const terrainEls = terrainsEl.querySelectorAll('terrain');
      for (const terrainEl of terrainEls) {
        terrains.push({
          name: terrainEl.getAttribute('name') || '',
          tile: parseInt(terrainEl.getAttribute('tile') || '-1', 10),
        });
      }
    }

    // Parse Wang sets
    const wangSets: TiledWangSet[] = [];
    const wangSetsEl = tilesetEl.querySelector('wangsets');
    if (wangSetsEl) {
      const wangSetEls = wangSetsEl.querySelectorAll('wangset');
      for (const wangSetEl of wangSetEls) {
        const colors: TiledWangColor[] = [];
        const colorEls = wangSetEl.querySelectorAll('wangcolor');
        for (const colorEl of colorEls) {
          colors.push({
            name: colorEl.getAttribute('name') || '',
            color: colorEl.getAttribute('color') || '#000000',
            tile: parseInt(colorEl.getAttribute('tile') || '-1', 10),
            probability: parseFloat(colorEl.getAttribute('probability') || '1'),
          });
        }

        const wangTiles: TiledWangTile[] = [];
        const wangTileEls = wangSetEl.querySelectorAll('wangtile');
        for (const wangTileEl of wangTileEls) {
          const wangIdAttr = wangTileEl.getAttribute('wangid') || '';
          wangTiles.push({
            tileId: parseInt(wangTileEl.getAttribute('tileid') || '0', 10),
            wangId: wangIdAttr.split(',').map(n => parseInt(n, 10)),
          });
        }

        wangSets.push({
          name: wangSetEl.getAttribute('name') || '',
          type: (wangSetEl.getAttribute('type') as 'corner' | 'edge' | 'mixed') || 'corner',
          tile: parseInt(wangSetEl.getAttribute('tile') || '-1', 10),
          colors,
          wangTiles,
        });
      }
    }

    return {
      name,
      tileWidth,
      tileHeight,
      tileCount,
      columns,
      margin,
      spacing,
      imageSource,
      imageWidth,
      imageHeight,
      tiles,
      terrains,
      wangSets,
    };
  }

  /**
   * Parse Tiled JSON format
   */
  private parseTiledJson(
    content: string,
    basePath: string,
    options: TilesetLoadOptions
  ): TilesetLoadResult {
    const warnings: string[] = [];

    let json: TiledJsonTileset;
    try {
      json = JSON.parse(content);
    } catch {
      throw new Error('Invalid JSON format');
    }

    const tileset: TilesetDefinition = {
      id: options.id || this.sanitizeId(json.name),
      name: options.name || json.name,
      imageUrl: this.resolveImagePath(json.image, basePath),
      tileWidth: options.tileWidth || json.tilewidth,
      tileHeight: options.tileHeight || json.tileheight,
      columns: json.columns,
      rows: Math.ceil(json.tilecount / json.columns),
      margin: options.margin ?? (json.margin || 0),
      spacing: options.spacing ?? (json.spacing || 0),
      tileCount: json.tilecount,
    };

    // Extract tile properties
    const tileProperties = new Map<number, TileProperties>();
    const animations = new Map<number, TileAnimation[]>();

    if (json.tiles) {
      for (const tile of json.tiles) {
        if (tile.properties && tile.properties.length > 0) {
          const props: Record<string, unknown> = {};
          for (const prop of tile.properties) {
            props[prop.name] = prop.value;
          }
          tileProperties.set(tile.id, this.convertProperties(props));
        }
        if (tile.animation && tile.animation.length > 0) {
          animations.set(
            tile.id,
            tile.animation.map(a => ({ tileId: a.tileid, duration: a.duration }))
          );
        }
      }
    }

    // Parse terrains
    const terrains: TiledTerrain[] = json.terrains?.map(t => ({
      name: t.name,
      tile: t.tile,
      properties: t.properties?.reduce((acc, p) => ({ ...acc, [p.name]: p.value }), {}),
    })) || [];

    // Parse Wang sets
    const wangSets: TiledWangSet[] = json.wangsets?.map(ws => ({
      name: ws.name,
      type: ws.type as 'corner' | 'edge' | 'mixed',
      tile: ws.tile,
      colors: ws.colors,
      wangtiles: ws.wangtiles.map(wt => ({ tileId: wt.tileid, wangId: wt.wangid })),
    })) as TiledWangSet[] || [];

    return {
      tileset,
      warnings,
      tileProperties: tileProperties.size > 0 ? tileProperties : undefined,
      animations: animations.size > 0 ? animations : undefined,
      terrains: terrains.length > 0 ? terrains : undefined,
      wangSets: wangSets.length > 0 ? wangSets : undefined,
    };
  }

  /**
   * Parse LDtk tileset definition
   */
  private parseLdtk(
    content: string,
    basePath: string,
    options: TilesetLoadOptions
  ): TilesetLoadResult {
    const warnings: string[] = [];

    let json: { defs?: { tilesets?: LdtkTilesetDef[] } };
    try {
      json = JSON.parse(content);
    } catch {
      throw new Error('Invalid JSON format');
    }

    const tilesetDefs = json.defs?.tilesets;
    if (!tilesetDefs || tilesetDefs.length === 0) {
      throw new Error('No tileset definitions found in LDtk file');
    }

    // Use first tileset or find by ID
    let ldtkTileset: LdtkTilesetDef;
    if (options.id) {
      const found = tilesetDefs.find(t => t.identifier === options.id);
      if (!found) {
        throw new Error(`Tileset "${options.id}" not found in LDtk file`);
      }
      ldtkTileset = found;
    } else {
      ldtkTileset = tilesetDefs[0];
      if (tilesetDefs.length > 1) {
        warnings.push(`Multiple tilesets found, using "${ldtkTileset.identifier}". Specify id option to select a specific tileset.`);
      }
    }

    const columns = Math.floor((ldtkTileset.pxWid - ldtkTileset.padding * 2 + ldtkTileset.spacing) /
      (ldtkTileset.tileGridSize + ldtkTileset.spacing));
    const rows = Math.floor((ldtkTileset.pxHei - ldtkTileset.padding * 2 + ldtkTileset.spacing) /
      (ldtkTileset.tileGridSize + ldtkTileset.spacing));

    const tileset: TilesetDefinition = {
      id: options.id || this.sanitizeId(ldtkTileset.identifier),
      name: options.name || ldtkTileset.identifier,
      imageUrl: this.resolveImagePath(ldtkTileset.relPath, basePath),
      tileWidth: options.tileWidth || ldtkTileset.tileGridSize,
      tileHeight: options.tileHeight || ldtkTileset.tileGridSize,
      columns,
      rows,
      margin: options.margin ?? ldtkTileset.padding,
      spacing: options.spacing ?? ldtkTileset.spacing,
      tileCount: columns * rows,
    };

    // Convert enum tags to tile properties
    const tileProperties = new Map<number, TileProperties>();
    if (ldtkTileset.enumTags) {
      for (const enumTag of ldtkTileset.enumTags) {
        for (const tileId of enumTag.tileIds) {
          const existing = tileProperties.get(tileId) || {};
          const tags = (existing.tags as string[]) || [];
          tags.push(enumTag.enumValueId);
          tileProperties.set(tileId, { ...existing, tags });
        }
      }
    }

    return {
      tileset,
      warnings,
      tileProperties: tileProperties.size > 0 ? tileProperties : undefined,
    };
  }

  /**
   * Detect tileset format from content and filename
   */
  private detectFormat(content: string, fileName: string): TilesetFormat {
    const lowerName = fileName.toLowerCase();

    // Check file extension first
    if (lowerName.endsWith('.tsx')) return 'tiled-tsx';
    if (lowerName.endsWith('.ldtk') || lowerName.endsWith('.ldtkl')) return 'ldtk';
    if (lowerName.endsWith('.png') || lowerName.endsWith('.jpg') ||
        lowerName.endsWith('.jpeg') || lowerName.endsWith('.webp')) return 'image';

    // Check content
    const trimmed = content.trim();

    if (trimmed.startsWith('<?xml') || trimmed.startsWith('<tileset')) {
      return 'tiled-tsx';
    }

    if (trimmed.startsWith('{')) {
      try {
        const json = JSON.parse(trimmed);
        if (json.defs?.tilesets) return 'ldtk';
        if (json.tilewidth !== undefined) return 'tiled-json';
      } catch {
        // Not valid JSON
      }
    }

    throw new Error('Unable to detect tileset format. Please specify format option.');
  }

  /**
   * Resolve image path relative to base
   */
  private resolveImagePath(imagePath: string, basePath: string): string {
    if (!imagePath) return '';
    if (imagePath.startsWith('data:')) return imagePath;
    if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) return imagePath;
    if (imagePath.startsWith('/')) return imagePath;

    // Remove any leading ./
    const cleanPath = imagePath.replace(/^\.\//, '');

    return basePath + cleanPath;
  }

  /**
   * Auto-detect tile size from image dimension
   */
  private detectTileSize(dimension: number): number {
    // Common tile sizes to check
    const commonSizes = [64, 32, 48, 16, 24, 128, 96, 80, 256];

    for (const size of commonSizes) {
      if (dimension % size === 0) {
        return size;
      }
    }

    // Fall back to finding largest divisor <= 64
    for (let size = 64; size >= 8; size--) {
      if (dimension % size === 0) {
        return size;
      }
    }

    return 32; // Default fallback
  }

  /**
   * Parse property value based on type
   */
  private parsePropertyValue(value: string, type: string): unknown {
    switch (type) {
      case 'int':
        return parseInt(value, 10);
      case 'float':
        return parseFloat(value);
      case 'bool':
        return value === 'true';
      case 'color':
        return value; // Keep as hex string
      case 'file':
        return value;
      case 'object':
        return parseInt(value, 10); // Object reference ID
      default:
        return value;
    }
  }

  /**
   * Convert raw properties to TileProperties format
   */
  private convertProperties(props: Record<string, unknown>): TileProperties {
    const result: TileProperties = {};

    for (const [key, value] of Object.entries(props)) {
      // Map common property names
      switch (key.toLowerCase()) {
        case 'walkable':
        case 'passable':
          result.walkable = Boolean(value);
          break;
        case 'blockslight':
        case 'opaque':
          result.blocksLight = Boolean(value);
          break;
        case 'movementcost':
        case 'cost':
          result.movementCost = Number(value);
          break;
        case 'elevation':
        case 'height':
          result.elevation = Number(value);
          break;
        default:
          // Store in custom object
          if (!result.custom) result.custom = {};
          result.custom[key] = value;
      }
    }

    return result;
  }

  /**
   * Preload an image and cache it
   */
  private preloadImage(url: string): Promise<HTMLImageElement> {
    if (this.imageCache.has(url)) {
      return Promise.resolve(this.imageCache.get(url)!);
    }

    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        this.imageCache.set(url, img);
        resolve(img);
      };
      img.onerror = () => reject(new Error(`Failed to load image: ${url}`));
      img.src = url;
    });
  }

  /**
   * Generate a unique ID from source
   */
  private generateId(source: string | File): string {
    const name = typeof source === 'string'
      ? source.split('/').pop() || source
      : source.name;
    return this.sanitizeId(name.replace(/\.[^.]+$/, ''));
  }

  /**
   * Extract display name from source
   */
  private extractName(source: string | File): string {
    const name = typeof source === 'string'
      ? source.split('/').pop() || source
      : source.name;
    return name
      .replace(/\.[^.]+$/, '')
      .replace(/[-_]/g, ' ')
      .replace(/\b\w/g, c => c.toUpperCase());
  }

  /**
   * Sanitize string for use as ID
   */
  private sanitizeId(name: string): string {
    return name
      .toLowerCase()
      .replace(/[^a-z0-9]/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
  }

  /**
   * Clear all caches
   */
  clearCache(): void {
    this.cache.clear();
    // Revoke object URLs
    for (const [url] of this.imageCache) {
      if (url.startsWith('blob:')) {
        URL.revokeObjectURL(url);
      }
    }
    this.imageCache.clear();
  }
}

// ============================================================================
// Singleton instance
// ============================================================================

export const tilesetLoader = new TilesetLoader();

// ============================================================================
// Utility Functions
// ============================================================================

/**
 * Quick load a tileset from URL
 */
export async function loadTileset(
  source: string | File,
  options?: TilesetLoadOptions
): Promise<TilesetDefinition> {
  const result = await tilesetLoader.load(source, options);
  return result.tileset;
}

/**
 * Load tileset with full metadata
 */
export async function loadTilesetWithMetadata(
  source: string | File,
  options?: TilesetLoadOptions
): Promise<TilesetLoadResult> {
  return tilesetLoader.load(source, options);
}

/**
 * Create tileset definition from image URL with known dimensions
 */
export function createTilesetFromImage(
  imageUrl: string,
  options: {
    id: string;
    name: string;
    tileWidth: number;
    tileHeight: number;
    columns: number;
    rows: number;
    margin?: number;
    spacing?: number;
  }
): TilesetDefinition {
  return {
    id: options.id,
    name: options.name,
    imageUrl,
    tileWidth: options.tileWidth,
    tileHeight: options.tileHeight,
    columns: options.columns,
    rows: options.rows,
    margin: options.margin || 0,
    spacing: options.spacing || 0,
    tileCount: options.columns * options.rows,
  };
}

/**
 * Convert Wang set to AutoTileRuleset format
 */
export function wangSetToAutoTileRules(
  wangSet: TiledWangSet,
  terrainColorIndex: number = 0
): Map<number, number> {
  const rules = new Map<number, number>();

  for (const wangTile of wangSet.wangTiles) {
    // Convert Wang ID to bitmask based on type
    let bitmask = 0;

    if (wangSet.type === 'corner') {
      // Wang corner: [topRight, bottomRight, bottomLeft, topLeft] or similar
      // Convert to our 4-bit format: [top-left, top-right, bottom-left, bottom-right]
      const [tr, br, bl, tl] = wangTile.wangId;
      if (tl === terrainColorIndex) bitmask |= 1;
      if (tr === terrainColorIndex) bitmask |= 2;
      if (bl === terrainColorIndex) bitmask |= 4;
      if (br === terrainColorIndex) bitmask |= 8;
    } else if (wangSet.type === 'edge') {
      // Wang edge: [top, right, bottom, left]
      const [t, r, b, l] = wangTile.wangId;
      if (t === terrainColorIndex) bitmask |= 1;
      if (r === terrainColorIndex) bitmask |= 2;
      if (b === terrainColorIndex) bitmask |= 4;
      if (l === terrainColorIndex) bitmask |= 8;
    }

    rules.set(bitmask, wangTile.tileId);
  }

  return rules;
}

/**
 * Validate a tileset definition
 */
export function validateTileset(tileset: TilesetDefinition): { valid: boolean; errors: string[] } {
  const errors: string[] = [];

  if (!tileset.id) errors.push('Missing tileset ID');
  if (!tileset.name) errors.push('Missing tileset name');
  if (!tileset.imageUrl) errors.push('Missing image URL');
  if (tileset.tileWidth <= 0) errors.push('Invalid tile width');
  if (tileset.tileHeight <= 0) errors.push('Invalid tile height');
  if (tileset.columns <= 0) errors.push('Invalid column count');
  if (tileset.rows <= 0) errors.push('Invalid row count');

  return {
    valid: errors.length === 0,
    errors,
  };
}
