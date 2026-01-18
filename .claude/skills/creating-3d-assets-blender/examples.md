# Blender 3D Creation Examples

Extended examples for procedural 3D asset creation in StickerNest.

## Procedural Widget Containers

### Rounded Box Container

```python
import bpy
import bmesh

def create_rounded_box(width=2, height=1.5, depth=0.3, radius=0.15, segments=8):
    """Create a box with rounded edges suitable for widget containers"""

    # Create cube base
    bpy.ops.mesh.primitive_cube_add(size=1)
    obj = bpy.context.active_object
    obj.name = "RoundedBox"

    # Scale to dimensions
    obj.scale = (width, height, depth)
    bpy.ops.object.transform_apply(scale=True)

    # Add bevel for rounded edges
    bevel = obj.modifiers.new("Bevel", 'BEVEL')
    bevel.width = radius
    bevel.segments = segments
    bevel.limit_method = 'ANGLE'

    # Apply modifier
    bpy.ops.object.modifier_apply(modifier="Bevel")

    # Add material
    mat = bpy.data.materials.new(name="SN_Container")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (26/255, 26/255, 46/255, 1)  # bg_secondary
    bsdf.inputs["Roughness"].default_value = 0.6
    obj.data.materials.append(mat)

    return obj

# Create various sizes
small = create_rounded_box(1, 1, 0.2)
small.location = (-2, 0, 0)

medium = create_rounded_box(2, 1.5, 0.3)
medium.location = (0, 0, 0)

large = create_rounded_box(3, 2, 0.4)
large.location = (3, 0, 0)
```

### Glass Panel

```python
import bpy

def create_glass_panel(width=2, height=1.5, thickness=0.05):
    """Create a translucent glass panel for UI overlays"""

    bpy.ops.mesh.primitive_plane_add(size=1)
    panel = bpy.context.active_object
    panel.name = "GlassPanel"

    panel.scale = (width, height, 1)
    bpy.ops.object.transform_apply(scale=True)

    # Add thickness
    solidify = panel.modifiers.new("Solidify", 'SOLIDIFY')
    solidify.thickness = thickness
    bpy.ops.object.modifier_apply(modifier="Solidify")

    # Create glass material
    mat = bpy.data.materials.new(name="SN_Glass")
    mat.use_nodes = True
    mat.blend_method = 'BLEND'  # Enable transparency

    nodes = mat.node_tree.nodes
    links = mat.node_tree.links

    # Get or create Principled BSDF
    bsdf = nodes.get("Principled BSDF")
    bsdf.inputs["Base Color"].default_value = (0.1, 0.1, 0.15, 1)
    bsdf.inputs["Metallic"].default_value = 0.0
    bsdf.inputs["Roughness"].default_value = 0.1
    bsdf.inputs["Transmission"].default_value = 0.9  # Glass-like
    bsdf.inputs["Alpha"].default_value = 0.3

    panel.data.materials.append(mat)

    return panel

panel = create_glass_panel()
```

## Decorative Elements

### Star Shape

```python
import bpy
import bmesh
import math

def create_star(points=5, outer_radius=1, inner_radius=0.4, depth=0.2):
    """Create a 3D star shape"""

    mesh = bpy.data.meshes.new("StarMesh")
    obj = bpy.data.objects.new("Star", mesh)
    bpy.context.collection.objects.link(obj)
    bpy.context.view_layer.objects.active = obj

    bm = bmesh.new()

    # Create star vertices
    verts_bottom = []
    verts_top = []

    for i in range(points * 2):
        angle = math.radians(i * (360 / (points * 2)) - 90)
        radius = outer_radius if i % 2 == 0 else inner_radius
        x = math.cos(angle) * radius
        y = math.sin(angle) * radius

        verts_bottom.append(bm.verts.new((x, y, 0)))
        verts_top.append(bm.verts.new((x, y, depth)))

    bm.verts.ensure_lookup_table()

    # Create faces
    # Bottom face
    bm.faces.new(verts_bottom)

    # Top face
    bm.faces.new(reversed(verts_top))

    # Side faces
    n = len(verts_bottom)
    for i in range(n):
        next_i = (i + 1) % n
        bm.faces.new([
            verts_bottom[i],
            verts_bottom[next_i],
            verts_top[next_i],
            verts_top[i]
        ])

    bm.to_mesh(mesh)
    bm.free()

    # Recalculate normals
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.normals_make_consistent(inside=False)
    bpy.ops.object.mode_set(mode='OBJECT')

    # Add accent material
    mat = bpy.data.materials.new(name="SN_StarAccent")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (139/255, 92/255, 246/255, 1)  # accent
    bsdf.inputs["Emission"].default_value = (139/255, 92/255, 246/255, 1)
    bsdf.inputs["Emission Strength"].default_value = 0.3
    obj.data.materials.append(mat)

    return obj

star = create_star(points=5, outer_radius=0.5, inner_radius=0.2, depth=0.1)
```

### Hexagon Grid

```python
import bpy
import math

def create_hexagon_grid(rows=3, cols=3, radius=0.5, spacing=0.05, height=0.1):
    """Create a grid of hexagon tiles"""

    hexagons = []
    hex_width = radius * 2
    hex_height = radius * math.sqrt(3)

    for row in range(rows):
        for col in range(cols):
            # Calculate position with offset for honeycomb pattern
            x = col * (hex_width * 0.75 + spacing)
            y = row * (hex_height + spacing)
            if col % 2 == 1:
                y += hex_height / 2

            # Create hexagon
            bpy.ops.mesh.primitive_cylinder_add(
                vertices=6,
                radius=radius,
                depth=height,
                location=(x, y, height/2)
            )
            hex_obj = bpy.context.active_object
            hex_obj.name = f"Hex_{row}_{col}"

            # Rotate to flat side down
            hex_obj.rotation_euler.z = math.radians(30)

            hexagons.append(hex_obj)

    # Apply gradient materials based on position
    for i, hex_obj in enumerate(hexagons):
        mat = bpy.data.materials.new(name=f"SN_HexMat_{i}")
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes["Principled BSDF"]

        # Gradient from purple to pink
        t = i / len(hexagons)
        r = 139/255 + t * (236/255 - 139/255)
        g = 92/255 + t * (72/255 - 92/255)
        b = 246/255 + t * (153/255 - 246/255)
        bsdf.inputs["Base Color"].default_value = (r, g, b, 1)

        hex_obj.data.materials.append(mat)

    return hexagons

hexagons = create_hexagon_grid(rows=4, cols=5)
```

## Animated Elements (for Previews)

### Rotating Badge

```python
import bpy
import math

def create_animated_badge(text="NEW", duration=120):
    """Create a rotating badge with text (good for achievement displays)"""

    # Create circle base
    bpy.ops.mesh.primitive_cylinder_add(
        radius=0.5,
        depth=0.1,
        vertices=32
    )
    badge = bpy.context.active_object
    badge.name = "Badge"

    # Add bevel
    bevel = badge.modifiers.new("Bevel", 'BEVEL')
    bevel.width = 0.03
    bevel.segments = 3
    bpy.ops.object.modifier_apply(modifier="Bevel")

    # Create material
    mat = bpy.data.materials.new(name="SN_BadgeMat")
    mat.use_nodes = True
    bsdf = mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (34/255, 197/255, 94/255, 1)  # success green
    bsdf.inputs["Metallic"].default_value = 0.8
    bsdf.inputs["Roughness"].default_value = 0.2
    badge.data.materials.append(mat)

    # Add rotation animation
    badge.rotation_euler = (0, 0, 0)
    badge.keyframe_insert(data_path="rotation_euler", frame=1)

    badge.rotation_euler = (0, 0, math.radians(360))
    badge.keyframe_insert(data_path="rotation_euler", frame=duration)

    # Make animation loop
    for fcurve in badge.animation_data.action.fcurves:
        for kf in fcurve.keyframe_points:
            kf.interpolation = 'LINEAR'

    return badge

badge = create_animated_badge()
```

## Environment Assets

### Floating Platform

```python
import bpy
import math

def create_floating_platform(radius=2, height=0.3, segments=64):
    """Create a floating platform for VR environments"""

    # Main platform
    bpy.ops.mesh.primitive_cylinder_add(
        radius=radius,
        depth=height,
        vertices=segments
    )
    platform = bpy.context.active_object
    platform.name = "FloatingPlatform"

    # Add bevel
    bevel = platform.modifiers.new("Bevel", 'BEVEL')
    bevel.width = 0.05
    bevel.segments = 3
    bpy.ops.object.modifier_apply(modifier="Bevel")

    # Create glow ring
    bpy.ops.mesh.primitive_torus_add(
        major_radius=radius * 1.05,
        minor_radius=0.02,
        location=(0, 0, -height/2)
    )
    ring = bpy.context.active_object
    ring.name = "GlowRing"
    ring.parent = platform

    # Platform material
    platform_mat = bpy.data.materials.new(name="SN_PlatformMat")
    platform_mat.use_nodes = True
    bsdf = platform_mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (26/255, 26/255, 46/255, 1)
    bsdf.inputs["Roughness"].default_value = 0.3
    platform.data.materials.append(platform_mat)

    # Glow material
    glow_mat = bpy.data.materials.new(name="SN_GlowMat")
    glow_mat.use_nodes = True
    bsdf = glow_mat.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (139/255, 92/255, 246/255, 1)
    bsdf.inputs["Emission"].default_value = (139/255, 92/255, 246/255, 1)
    bsdf.inputs["Emission Strength"].default_value = 2.0
    ring.data.materials.append(glow_mat)

    return platform

platform = create_floating_platform()
```

## Export Utilities

### Batch Export Selected

```python
import bpy
import os

def batch_export_selected(output_dir, prefix="sn"):
    """Export each selected object as separate GLB file"""

    selected = bpy.context.selected_objects

    for obj in selected:
        # Deselect all
        bpy.ops.object.select_all(action='DESELECT')

        # Select only this object
        obj.select_set(True)
        bpy.context.view_layer.objects.active = obj

        # Generate filename
        safe_name = obj.name.replace(" ", "_").lower()
        filepath = os.path.join(output_dir, f"{prefix}-{safe_name}.glb")

        # Export
        bpy.ops.export_scene.gltf(
            filepath=filepath,
            use_selection=True,
            export_format='GLB',
            export_apply=True,
            export_yup=True
        )

        print(f"Exported: {filepath}")

    # Restore selection
    for obj in selected:
        obj.select_set(True)

# Usage
# batch_export_selected("C:/Users/Kimber/StickerNestV3-4/public/assets/3d")
```

### Optimize for Web

```python
import bpy

def optimize_for_web(obj, target_tris=5000):
    """Reduce polygon count for web performance"""

    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj

    # Get current triangle count
    bpy.ops.object.mode_set(mode='EDIT')
    bpy.ops.mesh.select_all(action='SELECT')
    bpy.ops.object.mode_set(mode='OBJECT')

    current_tris = len(obj.data.polygons) * 2  # Approximate

    if current_tris > target_tris:
        ratio = target_tris / current_tris

        # Add decimate modifier
        decimate = obj.modifiers.new("Decimate", 'DECIMATE')
        decimate.ratio = ratio
        bpy.ops.object.modifier_apply(modifier="Decimate")

        print(f"Reduced from ~{current_tris} to ~{target_tris} triangles")
    else:
        print(f"Already optimized ({current_tris} triangles)")

# Usage
# optimize_for_web(bpy.context.active_object, target_tris=3000)
```
