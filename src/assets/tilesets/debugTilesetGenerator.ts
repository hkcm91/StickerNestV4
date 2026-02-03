/**
 * StickerNest - Debug Tileset Generator
 *
 * Generates SVG-based placeholder tilesets for testing the map system
 * before actual pixel art is available.
 *
 * Features:
 * - Isometric diamond shapes with proper perspective
 * - Color-coded terrain types
 * - Elevation shading
 * - Grid coordinates for debugging
 * - Cliff face indicators
 */

// ============================================================================
// SVG Generation Utilities
// ============================================================================

/**
 * Generate an isometric diamond path for a tile
 */
function isoDiamondPath(width: number, height: number, offsetX = 0, offsetY = 0): string {
  const cx = width / 2 + offsetX;
  const cy = height / 2 + offsetY;
  const hw = width / 2;
  const hh = height / 2;

  return `M ${cx} ${offsetY} L ${cx + hw} ${cy} L ${cx} ${cy + hh} L ${cx - hw} ${cy} Z`;
}

/**
 * Generate a cliff face path (trapezoid)
 */
function cliffFacePath(
  width: number,
  height: number,
  faceHeight: number,
  direction: 'front' | 'left' | 'right'
): string {
  const hw = width / 2;
  const hh = height / 2;
  const cx = hw;
  const cy = hh;

  if (direction === 'front') {
    // Bottom edge of diamond + vertical drop
    return `M ${cx - hw} ${cy} L ${cx} ${cy + hh} L ${cx} ${cy + hh + faceHeight} L ${cx - hw} ${cy + faceHeight} Z`;
  } else if (direction === 'right') {
    // Right edge of diamond + vertical drop
    return `M ${cx} ${cy + hh} L ${cx + hw} ${cy} L ${cx + hw} ${cy + faceHeight} L ${cx} ${cy + hh + faceHeight} Z`;
  } else {
    // Left edge (rarely visible in isometric)
    return `M ${cx - hw} ${cy} L ${cx} ${cy + hh} L ${cx} ${cy + hh + faceHeight} L ${cx - hw} ${cy + faceHeight} Z`;
  }
}

// ============================================================================
// Color Palettes
// ============================================================================

const TERRAIN_COLORS = {
  grass: {
    base: '#4a7c23',
    light: '#5d9a2d',
    dark: '#3a6319',
    outline: '#2d4d13',
  },
  dirt: {
    base: '#8b6914',
    light: '#a67c1a',
    dark: '#6b5010',
    outline: '#4a380b',
  },
  water: {
    base: '#2980b9',
    light: '#3498db',
    dark: '#1a5276',
    outline: '#154360',
  },
  sand: {
    base: '#d4ac6e',
    light: '#e6c88a',
    dark: '#b8955c',
    outline: '#8b7355',
  },
  stone: {
    base: '#7f8c8d',
    light: '#95a5a6',
    dark: '#616a6b',
    outline: '#4d5656',
  },
  cliff: {
    front: '#6b5b4f',
    left: '#4a3f37',
    right: '#8b7b6f',
    outline: '#3d342d',
  },
};

const DECORATION_COLORS = {
  tree: {
    trunk: '#5d4037',
    leaves: '#2e7d32',
    leavesLight: '#43a047',
  },
  bush: {
    green: '#388e3c',
    red: '#c62828',
  },
  flower: {
    red: '#e53935',
    yellow: '#fdd835',
    white: '#fafafa',
    blue: '#1e88e5',
    purple: '#8e24aa',
  },
  rock: {
    base: '#78909c',
    dark: '#546e7a',
  },
};

// ============================================================================
// Terrain Tile Generators
// ============================================================================

/**
 * Generate a basic terrain tile SVG
 */
export function generateTerrainTile(
  terrain: keyof typeof TERRAIN_COLORS,
  width: number = 64,
  height: number = 32,
  options?: {
    elevation?: number;
    showGrid?: boolean;
    index?: number;
    variant?: 'full' | 'top' | 'left' | 'right' | 'bottom' | 'corner';
  }
): string {
  const colors = TERRAIN_COLORS[terrain];
  const elevation = options?.elevation ?? 0;
  const showGrid = options?.showGrid ?? false;
  const index = options?.index;

  // Calculate shading based on "elevation" for visual depth
  const shadingOffset = elevation * 0.1;

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="terrainGrad_${terrain}" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:${colors.light};stop-opacity:1" />
      <stop offset="50%" style="stop-color:${colors.base};stop-opacity:1" />
      <stop offset="100%" style="stop-color:${colors.dark};stop-opacity:1" />
    </linearGradient>
  </defs>

  <!-- Main tile shape -->
  <path d="${isoDiamondPath(width, height)}"
        fill="url(#terrainGrad_${terrain})"
        stroke="${colors.outline}"
        stroke-width="1"/>

  <!-- Texture pattern (simple noise) -->
  <path d="${isoDiamondPath(width, height)}"
        fill="url(#terrainGrad_${terrain})"
        opacity="0.3">
    <animate attributeName="opacity" values="0.2;0.4;0.2" dur="3s" repeatCount="indefinite"/>
  </path>

  ${showGrid ? `
  <!-- Grid indicator -->
  <text x="${width / 2}" y="${height / 2 + 4}"
        font-family="monospace" font-size="8"
        fill="white" text-anchor="middle" opacity="0.7">
    ${index ?? '?'}
  </text>
  ` : ''}
</svg>`.trim();

  return svg;
}

/**
 * Generate a cliff face tile
 */
export function generateCliffTile(
  direction: 'front' | 'left' | 'right',
  width: number = 64,
  height: number = 32,
  faceHeight: number = 16
): string {
  const colors = TERRAIN_COLORS.cliff;
  const faceColor = colors[direction];

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height + faceHeight}" viewBox="0 0 ${width} ${height + faceHeight}">
  <defs>
    <linearGradient id="cliffGrad_${direction}" x1="0%" y1="0%" x2="0%" y2="100%">
      <stop offset="0%" style="stop-color:${faceColor};stop-opacity:1" />
      <stop offset="100%" style="stop-color:${colors.outline};stop-opacity:1" />
    </linearGradient>
  </defs>

  <!-- Top surface (grass) -->
  <path d="${isoDiamondPath(width, height)}"
        fill="${TERRAIN_COLORS.grass.base}"
        stroke="${TERRAIN_COLORS.grass.outline}"
        stroke-width="1"/>

  <!-- Cliff face -->
  <path d="${cliffFacePath(width, height, faceHeight, direction)}"
        fill="url(#cliffGrad_${direction})"
        stroke="${colors.outline}"
        stroke-width="1"/>

  <!-- Cliff texture lines -->
  ${direction === 'front' ? `
  <line x1="${width * 0.3}" y1="${height / 2 + 4}" x2="${width * 0.3}" y2="${height / 2 + faceHeight - 2}"
        stroke="${colors.outline}" stroke-width="1" opacity="0.3"/>
  <line x1="${width * 0.5}" y1="${height / 2 + height / 4 + 2}" x2="${width * 0.5}" y2="${height / 2 + faceHeight}"
        stroke="${colors.outline}" stroke-width="1" opacity="0.3"/>
  ` : ''}
</svg>`.trim();

  return svg;
}

/**
 * Generate water tile with animation
 */
export function generateWaterTile(
  width: number = 64,
  height: number = 32,
  frame: number = 0
): string {
  const colors = TERRAIN_COLORS.water;
  const waveOffset = (frame % 4) * 2;

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <defs>
    <linearGradient id="waterGrad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" style="stop-color:${colors.light};stop-opacity:1" />
      <stop offset="50%" style="stop-color:${colors.base};stop-opacity:1" />
      <stop offset="100%" style="stop-color:${colors.dark};stop-opacity:1" />
    </linearGradient>
    <pattern id="wavePattern" x="${waveOffset}" y="0" width="8" height="4" patternUnits="userSpaceOnUse">
      <path d="M0 2 Q2 0 4 2 Q6 4 8 2" fill="none" stroke="${colors.light}" stroke-width="0.5" opacity="0.5"/>
    </pattern>
  </defs>

  <!-- Water base -->
  <path d="${isoDiamondPath(width, height)}"
        fill="url(#waterGrad)"
        stroke="${colors.outline}"
        stroke-width="1"/>

  <!-- Wave pattern overlay -->
  <path d="${isoDiamondPath(width, height)}"
        fill="url(#wavePattern)"
        opacity="0.6"/>

  <!-- Sparkle -->
  <circle cx="${width / 2 + 5}" cy="${height / 2 - 3}" r="1.5" fill="white" opacity="0.7">
    <animate attributeName="opacity" values="0.3;0.9;0.3" dur="1.5s" repeatCount="indefinite"/>
  </circle>
</svg>`.trim();

  return svg;
}

// ============================================================================
// Decoration Generators
// ============================================================================

/**
 * Generate a tree decoration
 */
export function generateTreeTile(
  type: 'oak' | 'pine' | 'palm' = 'oak',
  width: number = 64,
  height: number = 96
): string {
  const colors = DECORATION_COLORS.tree;

  let treePath = '';
  let leavesFill = colors.leaves;

  if (type === 'oak') {
    // Rounded oak tree
    treePath = `
      <!-- Trunk -->
      <rect x="${width / 2 - 4}" y="${height - 30}" width="8" height="25" fill="${colors.trunk}" rx="2"/>
      <!-- Leaves (round) -->
      <ellipse cx="${width / 2}" cy="${height - 50}" rx="20" ry="25" fill="${colors.leaves}"/>
      <ellipse cx="${width / 2 - 8}" cy="${height - 45}" rx="12" ry="15" fill="${colors.leavesLight}"/>
    `;
  } else if (type === 'pine') {
    // Triangular pine tree
    treePath = `
      <!-- Trunk -->
      <rect x="${width / 2 - 3}" y="${height - 25}" width="6" height="20" fill="${colors.trunk}"/>
      <!-- Leaves (triangles) -->
      <polygon points="${width / 2},${height - 90} ${width / 2 - 18},${height - 40} ${width / 2 + 18},${height - 40}" fill="${colors.leaves}"/>
      <polygon points="${width / 2},${height - 70} ${width / 2 - 15},${height - 30} ${width / 2 + 15},${height - 30}" fill="${colors.leavesLight}"/>
    `;
  } else {
    // Palm tree
    treePath = `
      <!-- Curved trunk -->
      <path d="M${width / 2} ${height - 10} Q${width / 2 + 10} ${height - 50} ${width / 2 - 5} ${height - 70}"
            fill="none" stroke="${colors.trunk}" stroke-width="6" stroke-linecap="round"/>
      <!-- Palm fronds -->
      <ellipse cx="${width / 2 - 5}" cy="${height - 75}" rx="25" ry="8" fill="${colors.leaves}" transform="rotate(-30 ${width / 2 - 5} ${height - 75})"/>
      <ellipse cx="${width / 2 - 5}" cy="${height - 75}" rx="25" ry="8" fill="${colors.leavesLight}" transform="rotate(30 ${width / 2 - 5} ${height - 75})"/>
      <ellipse cx="${width / 2 - 5}" cy="${height - 75}" rx="20" ry="6" fill="${colors.leaves}" transform="rotate(-60 ${width / 2 - 5} ${height - 75})"/>
    `;
  }

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <!-- Shadow on ground -->
  <ellipse cx="${width / 2 + 8}" cy="${height - 8}" rx="15" ry="6" fill="rgba(0,0,0,0.2)"/>

  ${treePath}
</svg>`.trim();

  return svg;
}

/**
 * Generate a bush decoration
 */
export function generateBushTile(
  color: 'green' | 'red' = 'green',
  width: number = 32,
  height: number = 32
): string {
  const bushColor = color === 'green' ? DECORATION_COLORS.bush.green : DECORATION_COLORS.bush.red;
  const berryColor = color === 'red' ? '#e53935' : bushColor;

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <!-- Shadow -->
  <ellipse cx="${width / 2 + 2}" cy="${height - 4}" rx="10" ry="4" fill="rgba(0,0,0,0.15)"/>

  <!-- Bush body -->
  <ellipse cx="${width / 2}" cy="${height - 12}" rx="12" ry="10" fill="${bushColor}"/>
  <ellipse cx="${width / 2 - 4}" cy="${height - 14}" rx="8" ry="7" fill="${color === 'green' ? '#43a047' : '#d32f2f'}"/>

  ${color === 'red' ? `
  <!-- Berries -->
  <circle cx="${width / 2 + 5}" cy="${height - 10}" r="2" fill="${berryColor}"/>
  <circle cx="${width / 2 - 3}" cy="${height - 15}" r="2" fill="${berryColor}"/>
  <circle cx="${width / 2 + 2}" cy="${height - 18}" r="2" fill="${berryColor}"/>
  ` : ''}
</svg>`.trim();

  return svg;
}

/**
 * Generate a flower decoration
 */
export function generateFlowerTile(
  color: keyof typeof DECORATION_COLORS.flower = 'red',
  width: number = 16,
  height: number = 24
): string {
  const flowerColor = DECORATION_COLORS.flower[color];

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <!-- Stem -->
  <line x1="${width / 2}" y1="${height}" x2="${width / 2}" y2="${height / 2}"
        stroke="#2e7d32" stroke-width="2"/>

  <!-- Leaf -->
  <ellipse cx="${width / 2 + 4}" cy="${height - 6}" rx="3" ry="2" fill="#43a047" transform="rotate(30 ${width / 2 + 4} ${height - 6})"/>

  <!-- Flower petals -->
  <circle cx="${width / 2}" cy="${height / 2 - 2}" r="4" fill="${flowerColor}"/>
  <circle cx="${width / 2 - 3}" cy="${height / 2}" r="3" fill="${flowerColor}"/>
  <circle cx="${width / 2 + 3}" cy="${height / 2}" r="3" fill="${flowerColor}"/>
  <circle cx="${width / 2}" cy="${height / 2 + 3}" r="3" fill="${flowerColor}"/>

  <!-- Center -->
  <circle cx="${width / 2}" cy="${height / 2}" r="2" fill="#fdd835"/>
</svg>`.trim();

  return svg;
}

/**
 * Generate a rock decoration
 */
export function generateRockTile(
  size: 'large' | 'medium' | 'small' = 'medium',
  width: number = 32,
  height: number = 32
): string {
  const colors = DECORATION_COLORS.rock;
  const scale = size === 'large' ? 1.5 : size === 'small' ? 0.6 : 1;

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <!-- Shadow -->
  <ellipse cx="${width / 2 + 3}" cy="${height - 4}" rx="${8 * scale}" ry="${3 * scale}" fill="rgba(0,0,0,0.2)"/>

  <!-- Rock body -->
  <polygon points="${width / 2 - 10 * scale},${height - 8} ${width / 2 - 5 * scale},${height - 18 * scale} ${width / 2 + 8 * scale},${height - 15 * scale} ${width / 2 + 12 * scale},${height - 6}"
           fill="${colors.base}"/>
  <polygon points="${width / 2 - 8 * scale},${height - 10} ${width / 2 - 3 * scale},${height - 16 * scale} ${width / 2 + 5 * scale},${height - 14 * scale}"
           fill="${colors.dark}"/>
</svg>`.trim();

  return svg;
}

/**
 * Generate a grass tuft decoration
 */
export function generateGrassTuftTile(
  variant: number = 1,
  width: number = 16,
  height: number = 16
): string {
  const grassColor = '#4a7c23';
  const lightGrass = '#5d9a2d';

  const blades = [];
  const count = 3 + (variant % 3);
  for (let i = 0; i < count; i++) {
    const x = width / 2 + (i - count / 2) * 3;
    const h = 8 + (i % 2) * 4;
    const curve = (i % 2 === 0 ? -1 : 1) * 3;
    blades.push(`
      <path d="M${x} ${height} Q${x + curve} ${height - h / 2} ${x + curve * 0.5} ${height - h}"
            fill="none" stroke="${i % 2 === 0 ? grassColor : lightGrass}" stroke-width="2" stroke-linecap="round"/>
    `);
  }

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  ${blades.join('')}
</svg>`.trim();

  return svg;
}

// ============================================================================
// Character Placeholder Generator
// ============================================================================

/**
 * Generate a simple character placeholder
 */
export function generateCharacterTile(
  direction: 'south' | 'north' | 'east' | 'west' = 'south',
  frame: number = 0,
  width: number = 32,
  height: number = 48
): string {
  const bodyColor = '#5c6bc0';
  const skinColor = '#ffccbc';
  const hairColor = '#5d4037';

  // Slight animation offset based on frame
  const bounce = Math.sin(frame * 0.5) * 2;
  const armSwing = Math.sin(frame * 0.7) * 5;

  const svg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <!-- Shadow -->
  <ellipse cx="${width / 2}" cy="${height - 2}" rx="8" ry="3" fill="rgba(0,0,0,0.2)"/>

  <!-- Body -->
  <rect x="${width / 2 - 6}" y="${height - 25 + bounce}" width="12" height="15" fill="${bodyColor}" rx="2"/>

  <!-- Head -->
  <circle cx="${width / 2}" cy="${height - 35 + bounce}" r="8" fill="${skinColor}"/>

  <!-- Hair -->
  <ellipse cx="${width / 2}" cy="${height - 40 + bounce}" rx="7" ry="5" fill="${hairColor}"/>

  <!-- Eyes (direction indicator) -->
  ${direction === 'south' ? `
    <circle cx="${width / 2 - 2}" cy="${height - 35 + bounce}" r="1.5" fill="#333"/>
    <circle cx="${width / 2 + 2}" cy="${height - 35 + bounce}" r="1.5" fill="#333"/>
  ` : direction === 'north' ? `
    <!-- Back of head, no eyes -->
  ` : `
    <circle cx="${width / 2 + (direction === 'east' ? 2 : -2)}" cy="${height - 35 + bounce}" r="1.5" fill="#333"/>
  `}

  <!-- Legs -->
  <rect x="${width / 2 - 5}" y="${height - 10}" width="4" height="8" fill="#37474f" rx="1"/>
  <rect x="${width / 2 + 1}" y="${height - 10}" width="4" height="8" fill="#37474f" rx="1"/>
</svg>`.trim();

  return svg;
}

// ============================================================================
// Full Tileset Generation
// ============================================================================

/**
 * Generate a complete debug tileset as a data URL
 */
export function generateDebugTilesetDataURL(
  type: 'terrain' | 'decorations' | 'characters',
  tileWidth: number = 64,
  tileHeight: number = 32
): string {
  let fullSvg = '';
  let totalWidth = 0;
  let totalHeight = 0;
  const tiles: string[] = [];

  if (type === 'terrain') {
    // 16 columns x 4 rows of terrain tiles
    totalWidth = tileWidth * 16;
    totalHeight = tileHeight * 4;

    const terrainTypes: (keyof typeof TERRAIN_COLORS)[] = ['grass', 'dirt', 'water', 'sand'];

    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 16; col++) {
        const terrain = terrainTypes[col % 4];
        const x = col * tileWidth;
        const y = row * tileHeight;

        if (row < 2) {
          // Regular terrain tiles
          tiles.push(`
            <g transform="translate(${x}, ${y})">
              ${generateTerrainTile(terrain, tileWidth, tileHeight, { index: row * 16 + col, showGrid: true })}
            </g>
          `);
        } else if (row === 2) {
          // Cliff tiles
          const cliffDir = col % 3 === 0 ? 'front' : col % 3 === 1 ? 'left' : 'right';
          tiles.push(`
            <g transform="translate(${x}, ${y})">
              ${generateCliffTile(cliffDir as 'front' | 'left' | 'right', tileWidth, tileHeight, 16)}
            </g>
          `);
        } else {
          // Water animation frames
          tiles.push(`
            <g transform="translate(${x}, ${y})">
              ${generateWaterTile(tileWidth, tileHeight, col)}
            </g>
          `);
        }
      }
    }
  } else if (type === 'decorations') {
    // 8 columns x 8 rows
    totalWidth = tileWidth * 8;
    totalHeight = 96 * 8; // Taller tiles for trees

    // Row 0: Trees
    const treeTypes: ('oak' | 'pine' | 'palm')[] = ['oak', 'pine', 'palm', 'oak', 'pine', 'palm', 'oak', 'pine'];
    for (let col = 0; col < 8; col++) {
      tiles.push(`
        <g transform="translate(${col * tileWidth}, 0)">
          ${generateTreeTile(treeTypes[col], tileWidth, 96)}
        </g>
      `);
    }

    // Row 1-2: Bushes and flowers
    for (let col = 0; col < 8; col++) {
      if (col < 4) {
        tiles.push(`
          <g transform="translate(${col * tileWidth}, 96)">
            ${generateBushTile(col % 2 === 0 ? 'green' : 'red', 32, 32)}
          </g>
        `);
      } else {
        const flowerColors: (keyof typeof DECORATION_COLORS.flower)[] = ['red', 'yellow', 'white', 'blue'];
        tiles.push(`
          <g transform="translate(${col * tileWidth}, 96)">
            ${generateFlowerTile(flowerColors[col - 4], 16, 24)}
          </g>
        `);
      }
    }

    // Row 3: Rocks and grass
    for (let col = 0; col < 8; col++) {
      if (col < 4) {
        const sizes: ('large' | 'medium' | 'small')[] = ['large', 'medium', 'small', 'medium'];
        tiles.push(`
          <g transform="translate(${col * tileWidth}, 192)">
            ${generateRockTile(sizes[col], 32, 32)}
          </g>
        `);
      } else {
        tiles.push(`
          <g transform="translate(${col * tileWidth}, 192)">
            ${generateGrassTuftTile(col, 16, 16)}
          </g>
        `);
      }
    }
  } else {
    // Characters: 12 columns x 8 rows
    totalWidth = 32 * 12;
    totalHeight = 48 * 8;

    const directions: ('south' | 'north' | 'east' | 'west')[] = ['south', 'north', 'east', 'west'];

    for (let row = 0; row < 8; row++) {
      for (let col = 0; col < 12; col++) {
        const dir = directions[Math.floor(row / 2) % 4];
        tiles.push(`
          <g transform="translate(${col * 32}, ${row * 48})">
            ${generateCharacterTile(dir, col, 32, 48)}
          </g>
        `);
      }
    }
  }

  fullSvg = `
<svg xmlns="http://www.w3.org/2000/svg" width="${totalWidth}" height="${totalHeight}" viewBox="0 0 ${totalWidth} ${totalHeight}">
  <rect width="100%" height="100%" fill="#1a1a2e"/>
  ${tiles.join('\n')}
</svg>`.trim();

  // Convert to data URL
  return `data:image/svg+xml;base64,${btoa(fullSvg)}`;
}

/**
 * Generate all debug tilesets and return as object
 */
export function generateAllDebugTilesets(): {
  terrain: string;
  decorations: string;
  characters: string;
} {
  return {
    terrain: generateDebugTilesetDataURL('terrain', 64, 32),
    decorations: generateDebugTilesetDataURL('decorations', 64, 96),
    characters: generateDebugTilesetDataURL('characters', 32, 48),
  };
}

export default {
  generateTerrainTile,
  generateCliffTile,
  generateWaterTile,
  generateTreeTile,
  generateBushTile,
  generateFlowerTile,
  generateRockTile,
  generateGrassTuftTile,
  generateCharacterTile,
  generateDebugTilesetDataURL,
  generateAllDebugTilesets,
};
