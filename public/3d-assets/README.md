# 3D Assets

This folder contains 3D models and assets for use in StickerNest's spatial/XR features.

## Supported Formats

- **GLB/GLTF** - Recommended format for web 3D (binary or JSON-based)
- **FBX** - Requires conversion to GLB for use
- **OBJ** - Legacy format, GLB preferred

## Usage

Assets in this folder are served from `/3d-assets/` in the app. For example:

```typescript
const modelUrl = '/3d-assets/my-model.glb';
```

## Organization

Suggested folder structure:

```
3d-assets/
├── models/          # 3D model files (.glb, .gltf)
├── textures/        # Texture files if not embedded in GLB
├── environments/    # HDRI and environment maps
└── animations/      # Standalone animation files
```

## Best Practices

- Use GLB format when possible (single file, compressed)
- Keep polygon counts reasonable for web performance
- Embed textures in GLB files when practical
- Use Draco compression for large models
- Target < 5MB per model for optimal loading
