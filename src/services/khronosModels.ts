/**
 * Khronos glTF Sample Models
 *
 * These models are guaranteed to have embedded textures and work properly.
 * Source: https://github.com/KhronosGroup/glTF-Sample-Models
 */

export interface KhronosModel {
  id: string;
  name: string;
  category: string;
  thumbnailUrl: string;
  modelUrl: string;
}

const KHRONOS_BASE = 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Models/main/2.0';

// Models with embedded textures that render correctly
export const KHRONOS_MODELS: KhronosModel[] = [
  {
    id: 'DamagedHelmet',
    name: 'Damaged Helmet',
    category: 'props',
    thumbnailUrl: `${KHRONOS_BASE}/DamagedHelmet/screenshot/screenshot.png`,
    modelUrl: `${KHRONOS_BASE}/DamagedHelmet/glTF-Binary/DamagedHelmet.glb`,
  },
  {
    id: 'Avocado',
    name: 'Avocado',
    category: 'nature',
    thumbnailUrl: `${KHRONOS_BASE}/Avocado/screenshot/screenshot.png`,
    modelUrl: `${KHRONOS_BASE}/Avocado/glTF-Binary/Avocado.glb`,
  },
  {
    id: 'BoomBox',
    name: 'Boom Box',
    category: 'electronics',
    thumbnailUrl: `${KHRONOS_BASE}/BoomBox/screenshot/screenshot.png`,
    modelUrl: `${KHRONOS_BASE}/BoomBox/glTF-Binary/BoomBox.glb`,
  },
  {
    id: 'Corset',
    name: 'Corset',
    category: 'props',
    thumbnailUrl: `${KHRONOS_BASE}/Corset/screenshot/screenshot.png`,
    modelUrl: `${KHRONOS_BASE}/Corset/glTF-Binary/Corset.glb`,
  },
  {
    id: 'Lantern',
    name: 'Lantern',
    category: 'decorations',
    thumbnailUrl: `${KHRONOS_BASE}/Lantern/screenshot/screenshot.png`,
    modelUrl: `${KHRONOS_BASE}/Lantern/glTF-Binary/Lantern.glb`,
  },
  {
    id: 'WaterBottle',
    name: 'Water Bottle',
    category: 'props',
    thumbnailUrl: `${KHRONOS_BASE}/WaterBottle/screenshot/screenshot.png`,
    modelUrl: `${KHRONOS_BASE}/WaterBottle/glTF-Binary/WaterBottle.glb`,
  },
  {
    id: 'FlightHelmet',
    name: 'Flight Helmet',
    category: 'props',
    thumbnailUrl: `${KHRONOS_BASE}/FlightHelmet/screenshot/screenshot.jpg`,
    modelUrl: `${KHRONOS_BASE}/FlightHelmet/glTF/FlightHelmet.gltf`,
  },
  {
    id: 'SheenChair',
    name: 'Sheen Chair',
    category: 'furniture',
    thumbnailUrl: `${KHRONOS_BASE}/SheenChair/screenshot/screenshot.jpg`,
    modelUrl: `${KHRONOS_BASE}/SheenChair/glTF-Binary/SheenChair.glb`,
  },
  {
    id: 'ToyCar',
    name: 'Toy Car',
    category: 'vehicles',
    thumbnailUrl: `${KHRONOS_BASE}/ToyCar/screenshot/screenshot.jpg`,
    modelUrl: `${KHRONOS_BASE}/ToyCar/glTF-Binary/ToyCar.glb`,
  },
  {
    id: 'DragonAttenuation',
    name: 'Dragon',
    category: 'decorations',
    thumbnailUrl: `${KHRONOS_BASE}/DragonAttenuation/screenshot/screenshot.jpg`,
    modelUrl: `${KHRONOS_BASE}/DragonAttenuation/glTF-Binary/DragonAttenuation.glb`,
  },
  {
    id: 'IridescentDishWithOlives',
    name: 'Dish With Olives',
    category: 'props',
    thumbnailUrl: `${KHRONOS_BASE}/IridescentDishWithOlives/screenshot/screenshot.jpg`,
    modelUrl: `${KHRONOS_BASE}/IridescentDishWithOlives/glTF-Binary/IridescentDishWithOlives.glb`,
  },
  {
    id: 'MaterialsVariantsShoe',
    name: 'Sneaker Shoe',
    category: 'props',
    thumbnailUrl: `${KHRONOS_BASE}/MaterialsVariantsShoe/screenshot/screenshot.jpg`,
    modelUrl: `${KHRONOS_BASE}/MaterialsVariantsShoe/glTF-Binary/MaterialsVariantsShoe.glb`,
  },
];

export function getKhronosModels(category?: string): KhronosModel[] {
  if (!category || category === 'all') {
    return KHRONOS_MODELS;
  }
  return KHRONOS_MODELS.filter(m => m.category === category);
}

export function getKhronosModelUrl(modelId: string): string | null {
  const model = KHRONOS_MODELS.find(m => m.id === modelId);
  return model?.modelUrl || null;
}
