"""
Blender VR Export MCP Addon
===========================
Exports Blender assets optimized for Quest VR with:
- GLB/glTF export with Quest-optimized settings
- Auto-LOD generation
- Collision mesh generation
- Quest texture compression (ASTC/ETC2)
- Interaction metadata embedding
- Widget tags and anchor points
- MCP server for Claude integration
"""

bl_info = {
    "name": "StickerNest VR Export",
    "author": "StickerNest",
    "version": (1, 0, 0),
    "blender": (4, 0, 0),
    "location": "View3D > Sidebar > VR Export",
    "description": "Export Quest-ready VR assets with LOD, collision, and interaction metadata",
    "category": "Import-Export",
}

import bpy
import bmesh
import json
import math
import os
import socket
import threading
import struct
from bpy.props import (
    StringProperty,
    BoolProperty,
    EnumProperty,
    FloatProperty,
    IntProperty,
    CollectionProperty,
    PointerProperty
)
from bpy.types import (
    Panel,
    Operator,
    PropertyGroup,
    AddonPreferences
)


# =============================================================================
# CONSTANTS
# =============================================================================

QUEST_TEXTURE_SIZES = {
    'high': 2048,
    'medium': 1024,
    'low': 512,
    'mobile': 256
}

LOD_RATIOS = {
    'LOD0': 1.0,      # Full detail
    'LOD1': 0.5,      # 50% triangles
    'LOD2': 0.25,     # 25% triangles
    'LOD3': 0.1       # 10% triangles (billboard distance)
}

INTERACTION_TYPES = [
    ('NONE', 'None', 'No interaction'),
    ('GRABBABLE', 'Grabbable', 'Can be picked up'),
    ('POKEABLE', 'Pokeable', 'Responds to poke/touch'),
    ('SNAPZONE', 'Snap Zone', 'Objects snap to this'),
    ('BUTTON', 'Button', 'Pressable button'),
    ('SLIDER', 'Slider', 'Slideable control'),
    ('DIAL', 'Dial', 'Rotatable dial'),
    ('LEVER', 'Lever', 'Lever/switch'),
    ('WIDGET_ANCHOR', 'Widget Anchor', 'Widget attachment point'),
    ('SURFACE', 'Surface', 'Placeable surface for widgets'),
]

WIDGET_TYPES = [
    ('NONE', 'None', 'Not a widget'),
    ('DISPLAY', 'Display', 'Information display widget'),
    ('INTERACTIVE', 'Interactive', 'User input widget'),
    ('CONTAINER', 'Container', 'Contains other widgets'),
    ('MEDIA', 'Media', 'Audio/video player'),
    ('SPATIAL', 'Spatial', '3D spatial widget'),
]


# =============================================================================
# PROPERTY GROUPS
# =============================================================================

class VRExportAnchorPoint(PropertyGroup):
    """Anchor point for widget attachment"""
    name: StringProperty(name="Name", default="anchor")
    offset_x: FloatProperty(name="X", default=0.0)
    offset_y: FloatProperty(name="Y", default=0.0)
    offset_z: FloatProperty(name="Z", default=0.0)


class VRExportObjectSettings(PropertyGroup):
    """Per-object VR export settings"""

    # Interaction
    interaction_type: EnumProperty(
        name="Interaction",
        items=INTERACTION_TYPES,
        default='NONE'
    )

    # Widget settings
    widget_type: EnumProperty(
        name="Widget Type",
        items=WIDGET_TYPES,
        default='NONE'
    )
    widget_id: StringProperty(
        name="Widget ID",
        default="",
        description="StickerNest widget identifier"
    )

    # Physics
    is_static: BoolProperty(
        name="Static",
        default=True,
        description="Object doesn't move (better performance)"
    )
    generate_collision: BoolProperty(
        name="Generate Collision",
        default=True,
        description="Generate collision mesh"
    )
    collision_type: EnumProperty(
        name="Collision Type",
        items=[
            ('CONVEX', 'Convex Hull', 'Fast, approximate'),
            ('MESH', 'Mesh', 'Exact, slower'),
            ('BOX', 'Box', 'Bounding box'),
            ('SPHERE', 'Sphere', 'Bounding sphere'),
        ],
        default='CONVEX'
    )

    # LOD
    generate_lods: BoolProperty(
        name="Generate LODs",
        default=True,
        description="Auto-generate level of detail meshes"
    )
    lod_count: IntProperty(
        name="LOD Count",
        default=3,
        min=1,
        max=4
    )

    # Grab settings (when interaction_type == GRABBABLE)
    grab_distance: FloatProperty(
        name="Grab Distance",
        default=0.3,
        min=0.1,
        max=2.0,
        description="How close hand must be to grab"
    )
    two_handed: BoolProperty(
        name="Two Handed",
        default=False,
        description="Requires two hands to grab"
    )

    # Snap settings (when interaction_type == SNAPZONE)
    snap_radius: FloatProperty(
        name="Snap Radius",
        default=0.1,
        min=0.01,
        max=1.0
    )
    snap_tags: StringProperty(
        name="Snap Tags",
        default="",
        description="Comma-separated tags for snap filtering"
    )


class VRExportSceneSettings(PropertyGroup):
    """Scene-wide VR export settings"""

    output_path: StringProperty(
        name="Output Path",
        default="//exports/",
        subtype='DIR_PATH'
    )

    texture_quality: EnumProperty(
        name="Texture Quality",
        items=[
            ('high', 'High (2048)', '2048px textures'),
            ('medium', 'Medium (1024)', '1024px textures'),
            ('low', 'Low (512)', '512px textures'),
            ('mobile', 'Mobile (256)', '256px textures'),
        ],
        default='medium'
    )

    compress_textures: BoolProperty(
        name="Compress Textures",
        default=True,
        description="Use Quest-optimized texture compression"
    )

    export_format: EnumProperty(
        name="Format",
        items=[
            ('GLB', 'GLB (Binary)', 'Single binary file'),
            ('GLTF', 'glTF (Separate)', 'Separate files'),
        ],
        default='GLB'
    )

    include_metadata: BoolProperty(
        name="Include Metadata",
        default=True,
        description="Embed interaction and widget metadata"
    )

    triangle_budget: IntProperty(
        name="Triangle Budget",
        default=100000,
        min=1000,
        max=1000000,
        description="Max triangles for Quest performance"
    )


# =============================================================================
# OPERATORS
# =============================================================================

class VR_OT_generate_lods(Operator):
    """Generate LOD meshes for selected objects"""
    bl_idname = "vr_export.generate_lods"
    bl_label = "Generate LODs"
    bl_options = {'REGISTER', 'UNDO'}

    def execute(self, context):
        selected = context.selected_objects
        mesh_objects = [obj for obj in selected if obj.type == 'MESH']

        if not mesh_objects:
            self.report({'WARNING'}, "No mesh objects selected")
            return {'CANCELLED'}

        for obj in mesh_objects:
            settings = obj.vr_export
            if not settings.generate_lods:
                continue

            self.create_lods(context, obj, settings.lod_count)

        self.report({'INFO'}, f"Generated LODs for {len(mesh_objects)} objects")
        return {'FINISHED'}

    def create_lods(self, context, obj, lod_count):
        """Create LOD meshes using decimation"""
        lod_names = ['LOD0', 'LOD1', 'LOD2', 'LOD3'][:lod_count]

        # Create LOD collection if needed
        lod_collection_name = f"{obj.name}_LODs"
        if lod_collection_name not in bpy.data.collections:
            lod_collection = bpy.data.collections.new(lod_collection_name)
            context.scene.collection.children.link(lod_collection)
        else:
            lod_collection = bpy.data.collections[lod_collection_name]

        for i, lod_name in enumerate(lod_names):
            if i == 0:
                # LOD0 is the original
                continue

            ratio = LOD_RATIOS[lod_name]

            # Duplicate object
            lod_obj = obj.copy()
            lod_obj.data = obj.data.copy()
            lod_obj.name = f"{obj.name}_{lod_name}"
            lod_collection.objects.link(lod_obj)

            # Add decimate modifier
            decimate = lod_obj.modifiers.new(name="LOD_Decimate", type='DECIMATE')
            decimate.ratio = ratio

            # Apply modifier
            context.view_layer.objects.active = lod_obj
            bpy.ops.object.modifier_apply(modifier="LOD_Decimate")


class VR_OT_generate_collision(Operator):
    """Generate collision meshes for selected objects"""
    bl_idname = "vr_export.generate_collision"
    bl_label = "Generate Collision"
    bl_options = {'REGISTER', 'UNDO'}

    def execute(self, context):
        selected = context.selected_objects
        mesh_objects = [obj for obj in selected if obj.type == 'MESH']

        if not mesh_objects:
            self.report({'WARNING'}, "No mesh objects selected")
            return {'CANCELLED'}

        for obj in mesh_objects:
            settings = obj.vr_export
            if not settings.generate_collision:
                continue

            self.create_collision(context, obj, settings.collision_type)

        self.report({'INFO'}, f"Generated collision for {len(mesh_objects)} objects")
        return {'FINISHED'}

    def create_collision(self, context, obj, collision_type):
        """Create collision mesh"""
        collision_name = f"{obj.name}_collision"

        if collision_type == 'BOX':
            # Create bounding box
            bpy.ops.mesh.primitive_cube_add()
            collision = context.active_object
            collision.name = collision_name
            collision.dimensions = obj.dimensions
            collision.location = obj.location

        elif collision_type == 'SPHERE':
            # Create bounding sphere
            max_dim = max(obj.dimensions)
            bpy.ops.mesh.primitive_uv_sphere_add(radius=max_dim/2, segments=8, ring_count=6)
            collision = context.active_object
            collision.name = collision_name
            collision.location = obj.location

        elif collision_type == 'CONVEX':
            # Create convex hull
            collision = obj.copy()
            collision.data = obj.data.copy()
            collision.name = collision_name
            context.collection.objects.link(collision)

            # Apply convex hull
            context.view_layer.objects.active = collision
            bpy.ops.object.mode_set(mode='EDIT')
            bpy.ops.mesh.select_all(action='SELECT')
            bpy.ops.mesh.convex_hull()
            bpy.ops.object.mode_set(mode='OBJECT')

            # Simplify
            decimate = collision.modifiers.new(name="Simplify", type='DECIMATE')
            decimate.ratio = 0.1
            bpy.ops.object.modifier_apply(modifier="Simplify")

        else:  # MESH
            # Use simplified copy
            collision = obj.copy()
            collision.data = obj.data.copy()
            collision.name = collision_name
            context.collection.objects.link(collision)

            decimate = collision.modifiers.new(name="Simplify", type='DECIMATE')
            decimate.ratio = 0.2
            context.view_layer.objects.active = collision
            bpy.ops.object.modifier_apply(modifier="Simplify")

        # Mark as collision mesh
        collision.display_type = 'WIRE'
        collision["is_collision"] = True
        collision.hide_render = True


class VR_OT_export_quest(Operator):
    """Export scene as Quest-ready GLB with metadata"""
    bl_idname = "vr_export.export_quest"
    bl_label = "Export for Quest"
    bl_options = {'REGISTER'}

    def execute(self, context):
        scene_settings = context.scene.vr_export_settings

        # Build metadata
        metadata = self.build_metadata(context)

        # Determine output path
        output_dir = bpy.path.abspath(scene_settings.output_path)
        if not os.path.exists(output_dir):
            os.makedirs(output_dir)

        filename = f"{context.scene.name}_quest"
        ext = '.glb' if scene_settings.export_format == 'GLB' else '.gltf'
        filepath = os.path.join(output_dir, filename + ext)

        # Export with Quest-optimized settings
        bpy.ops.export_scene.gltf(
            filepath=filepath,
            export_format=scene_settings.export_format,
            export_apply=True,
            export_texcoords=True,
            export_normals=True,
            export_materials='EXPORT',
            export_colors=True,
            export_cameras=False,
            export_lights=False,
            export_yup=True,
            export_extras=scene_settings.include_metadata,
        )

        # Write metadata sidecar
        if scene_settings.include_metadata:
            metadata_path = os.path.join(output_dir, filename + '_metadata.json')
            with open(metadata_path, 'w') as f:
                json.dump(metadata, f, indent=2)

        self.report({'INFO'}, f"Exported to {filepath}")
        return {'FINISHED'}

    def build_metadata(self, context):
        """Build VR metadata for all objects"""
        metadata = {
            "version": "1.0",
            "generator": "StickerNest VR Export",
            "scene": context.scene.name,
            "objects": {},
            "interactions": [],
            "widgets": [],
            "anchors": [],
            "snap_zones": [],
        }

        for obj in context.scene.objects:
            if obj.type != 'MESH':
                continue

            settings = obj.vr_export
            obj_meta = {
                "name": obj.name,
                "interaction_type": settings.interaction_type,
                "is_static": settings.is_static,
            }

            # Add interaction-specific data
            if settings.interaction_type == 'GRABBABLE':
                obj_meta["grab_distance"] = settings.grab_distance
                obj_meta["two_handed"] = settings.two_handed
                metadata["interactions"].append({
                    "object": obj.name,
                    "type": "grabbable",
                    "distance": settings.grab_distance,
                    "two_handed": settings.two_handed
                })

            elif settings.interaction_type == 'SNAPZONE':
                obj_meta["snap_radius"] = settings.snap_radius
                obj_meta["snap_tags"] = settings.snap_tags.split(',')
                metadata["snap_zones"].append({
                    "object": obj.name,
                    "radius": settings.snap_radius,
                    "tags": settings.snap_tags.split(',')
                })

            elif settings.interaction_type == 'WIDGET_ANCHOR':
                metadata["anchors"].append({
                    "object": obj.name,
                    "position": list(obj.location),
                    "rotation": list(obj.rotation_euler),
                })

            # Widget data
            if settings.widget_type != 'NONE':
                obj_meta["widget_type"] = settings.widget_type
                obj_meta["widget_id"] = settings.widget_id
                metadata["widgets"].append({
                    "object": obj.name,
                    "type": settings.widget_type,
                    "id": settings.widget_id,
                    "position": list(obj.location),
                    "rotation": list(obj.rotation_euler),
                    "scale": list(obj.scale),
                })

            metadata["objects"][obj.name] = obj_meta

        return metadata


class VR_OT_optimize_textures(Operator):
    """Optimize textures for Quest"""
    bl_idname = "vr_export.optimize_textures"
    bl_label = "Optimize Textures"
    bl_options = {'REGISTER', 'UNDO'}

    def execute(self, context):
        scene_settings = context.scene.vr_export_settings
        target_size = QUEST_TEXTURE_SIZES[scene_settings.texture_quality]

        optimized = 0
        for image in bpy.data.images:
            if image.size[0] > target_size or image.size[1] > target_size:
                # Scale down
                image.scale(target_size, target_size)
                optimized += 1

        self.report({'INFO'}, f"Optimized {optimized} textures to {target_size}px")
        return {'FINISHED'}


class VR_OT_count_triangles(Operator):
    """Count total triangles in scene"""
    bl_idname = "vr_export.count_triangles"
    bl_label = "Count Triangles"

    def execute(self, context):
        total = 0
        for obj in context.scene.objects:
            if obj.type == 'MESH':
                # Apply modifiers virtually for accurate count
                depsgraph = context.evaluated_depsgraph_get()
                obj_eval = obj.evaluated_get(depsgraph)
                mesh = obj_eval.to_mesh()
                total += len(mesh.polygons)
                obj_eval.to_mesh_clear()

        budget = context.scene.vr_export_settings.triangle_budget
        status = "OK" if total <= budget else "OVER BUDGET"

        self.report({'INFO'}, f"Total triangles: {total:,} / {budget:,} ({status})")
        return {'FINISHED'}


# =============================================================================
# MCP SERVER
# =============================================================================

class VRExportMCPServer:
    """MCP Server for VR Export tools"""

    def __init__(self, host='localhost', port=9877):
        self.host = host
        self.port = port
        self.server_socket = None
        self.running = False
        self.thread = None

    def start(self):
        self.running = True
        self.thread = threading.Thread(target=self._run_server, daemon=True)
        self.thread.start()

    def stop(self):
        self.running = False
        if self.server_socket:
            self.server_socket.close()

    def _run_server(self):
        self.server_socket = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
        self.server_socket.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
        self.server_socket.bind((self.host, self.port))
        self.server_socket.listen(1)
        self.server_socket.settimeout(1.0)

        print(f"VR Export MCP Server listening on {self.host}:{self.port}")

        while self.running:
            try:
                client, addr = self.server_socket.accept()
                self._handle_client(client)
            except socket.timeout:
                continue
            except Exception as e:
                if self.running:
                    print(f"Server error: {e}")

    def _handle_client(self, client):
        try:
            data = client.recv(4096).decode('utf-8')
            request = json.loads(data)

            response = self._process_request(request)

            client.send(json.dumps(response).encode('utf-8'))
        except Exception as e:
            error_response = {"error": str(e)}
            client.send(json.dumps(error_response).encode('utf-8'))
        finally:
            client.close()

    def _process_request(self, request):
        tool = request.get('tool')
        params = request.get('params', {})

        if tool == 'export_quest':
            return self._tool_export_quest(params)
        elif tool == 'generate_lods':
            return self._tool_generate_lods(params)
        elif tool == 'generate_collision':
            return self._tool_generate_collision(params)
        elif tool == 'set_interaction':
            return self._tool_set_interaction(params)
        elif tool == 'get_scene_info':
            return self._tool_get_scene_info(params)
        elif tool == 'count_triangles':
            return self._tool_count_triangles(params)
        else:
            return {"error": f"Unknown tool: {tool}"}

    def _tool_export_quest(self, params):
        bpy.ops.vr_export.export_quest()
        return {"status": "exported"}

    def _tool_generate_lods(self, params):
        bpy.ops.vr_export.generate_lods()
        return {"status": "lods_generated"}

    def _tool_generate_collision(self, params):
        bpy.ops.vr_export.generate_collision()
        return {"status": "collision_generated"}

    def _tool_set_interaction(self, params):
        obj_name = params.get('object')
        interaction = params.get('interaction', 'NONE')

        if obj_name in bpy.data.objects:
            obj = bpy.data.objects[obj_name]
            obj.vr_export.interaction_type = interaction
            return {"status": "set", "object": obj_name, "interaction": interaction}
        return {"error": f"Object not found: {obj_name}"}

    def _tool_get_scene_info(self, params):
        info = {
            "objects": [],
            "triangle_count": 0,
        }
        for obj in bpy.context.scene.objects:
            if obj.type == 'MESH':
                info["objects"].append({
                    "name": obj.name,
                    "interaction": obj.vr_export.interaction_type,
                    "widget_type": obj.vr_export.widget_type,
                })
        return info

    def _tool_count_triangles(self, params):
        total = 0
        for obj in bpy.context.scene.objects:
            if obj.type == 'MESH':
                depsgraph = bpy.context.evaluated_depsgraph_get()
                obj_eval = obj.evaluated_get(depsgraph)
                mesh = obj_eval.to_mesh()
                total += len(mesh.polygons)
                obj_eval.to_mesh_clear()
        return {"triangles": total}


# Global server instance
mcp_server = None


class VR_OT_start_mcp_server(Operator):
    """Start the VR Export MCP server"""
    bl_idname = "vr_export.start_mcp_server"
    bl_label = "Start MCP Server"

    def execute(self, context):
        global mcp_server
        if mcp_server is None or not mcp_server.running:
            mcp_server = VRExportMCPServer()
            mcp_server.start()
            self.report({'INFO'}, "VR Export MCP Server started on port 9877")
        else:
            self.report({'WARNING'}, "Server already running")
        return {'FINISHED'}


class VR_OT_stop_mcp_server(Operator):
    """Stop the VR Export MCP server"""
    bl_idname = "vr_export.stop_mcp_server"
    bl_label = "Stop MCP Server"

    def execute(self, context):
        global mcp_server
        if mcp_server and mcp_server.running:
            mcp_server.stop()
            mcp_server = None
            self.report({'INFO'}, "VR Export MCP Server stopped")
        return {'FINISHED'}


# =============================================================================
# UI PANELS
# =============================================================================

class VR_PT_export_panel(Panel):
    """VR Export main panel"""
    bl_label = "VR Export"
    bl_idname = "VR_PT_export_panel"
    bl_space_type = 'VIEW_3D'
    bl_region_type = 'UI'
    bl_category = 'VR Export'

    def draw(self, context):
        layout = self.layout
        settings = context.scene.vr_export_settings

        # MCP Server
        box = layout.box()
        box.label(text="MCP Server", icon='WORLD')
        row = box.row()
        row.operator("vr_export.start_mcp_server", text="Start", icon='PLAY')
        row.operator("vr_export.stop_mcp_server", text="Stop", icon='PAUSE')

        # Export Settings
        box = layout.box()
        box.label(text="Export Settings", icon='EXPORT')
        box.prop(settings, "output_path")
        box.prop(settings, "export_format")
        box.prop(settings, "texture_quality")
        box.prop(settings, "compress_textures")
        box.prop(settings, "include_metadata")

        # Performance
        box = layout.box()
        box.label(text="Performance", icon='MODIFIER')
        box.prop(settings, "triangle_budget")
        box.operator("vr_export.count_triangles", icon='MESH_DATA')

        # Actions
        box = layout.box()
        box.label(text="Actions", icon='TOOL_SETTINGS')
        box.operator("vr_export.generate_lods", icon='MOD_DECIM')
        box.operator("vr_export.generate_collision", icon='MESH_ICOSPHERE')
        box.operator("vr_export.optimize_textures", icon='TEXTURE')

        layout.separator()
        layout.operator("vr_export.export_quest", text="Export for Quest", icon='EXPORT')


class VR_PT_object_panel(Panel):
    """Per-object VR settings"""
    bl_label = "VR Object Settings"
    bl_idname = "VR_PT_object_panel"
    bl_space_type = 'VIEW_3D'
    bl_region_type = 'UI'
    bl_category = 'VR Export'

    @classmethod
    def poll(cls, context):
        return context.active_object and context.active_object.type == 'MESH'

    def draw(self, context):
        layout = self.layout
        obj = context.active_object
        settings = obj.vr_export

        # Interaction
        box = layout.box()
        box.label(text="Interaction", icon='HAND')
        box.prop(settings, "interaction_type")

        if settings.interaction_type == 'GRABBABLE':
            box.prop(settings, "grab_distance")
            box.prop(settings, "two_handed")
        elif settings.interaction_type == 'SNAPZONE':
            box.prop(settings, "snap_radius")
            box.prop(settings, "snap_tags")

        # Widget
        box = layout.box()
        box.label(text="Widget", icon='OBJECT_DATA')
        box.prop(settings, "widget_type")
        if settings.widget_type != 'NONE':
            box.prop(settings, "widget_id")

        # Physics
        box = layout.box()
        box.label(text="Physics", icon='PHYSICS')
        box.prop(settings, "is_static")
        box.prop(settings, "generate_collision")
        if settings.generate_collision:
            box.prop(settings, "collision_type")

        # LOD
        box = layout.box()
        box.label(text="Level of Detail", icon='MOD_DECIM')
        box.prop(settings, "generate_lods")
        if settings.generate_lods:
            box.prop(settings, "lod_count")


# =============================================================================
# REGISTRATION
# =============================================================================

classes = [
    VRExportAnchorPoint,
    VRExportObjectSettings,
    VRExportSceneSettings,
    VR_OT_generate_lods,
    VR_OT_generate_collision,
    VR_OT_export_quest,
    VR_OT_optimize_textures,
    VR_OT_count_triangles,
    VR_OT_start_mcp_server,
    VR_OT_stop_mcp_server,
    VR_PT_export_panel,
    VR_PT_object_panel,
]


def register():
    for cls in classes:
        bpy.utils.register_class(cls)

    bpy.types.Object.vr_export = PointerProperty(type=VRExportObjectSettings)
    bpy.types.Scene.vr_export_settings = PointerProperty(type=VRExportSceneSettings)


def unregister():
    global mcp_server
    if mcp_server:
        mcp_server.stop()

    for cls in reversed(classes):
        bpy.utils.unregister_class(cls)

    del bpy.types.Object.vr_export
    del bpy.types.Scene.vr_export_settings


if __name__ == "__main__":
    register()
