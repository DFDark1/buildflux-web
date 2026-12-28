"""Export the product as GLB with plain material values. The master is not changed.

    blender -b --factory-startup master.blend -P scripts/assembly/export_glb.py -- out.glb [--draco]

This is the full-detail model (3.5 million triangles with repeats). A web version
needs simplified meshes, instancing and baked or shader-based surface grain.

Drivers do not exist in glTF. The values needed to rebuild the rig in code are written
to the node extras: travel_mm on every LAYER_ node, press_mm on every CAP_ node.
"""
import os
import sys
import bpy

ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..'))
sys.path.insert(0, os.path.join(ROOT, 'scripts'))
from materials import library


def export(path, draco=False):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    bpy.context.window.scene = bpy.data.scenes['00_Assembly']
    library.flatten()
    parts = bpy.data.collections['VANTA_K75'].all_objects
    for o in bpy.context.view_layer.objects:
        o.select_set(o.name in parts)
    bpy.ops.export_scene.gltf(filepath=path, use_selection=True, use_active_scene=True, export_apply=False, export_animations=False, export_extras=True, export_draco_mesh_compression_enable=draco)
    return path


if __name__ == '__main__':
    args = sys.argv[sys.argv.index('--') + 1:]
    f = export(os.path.abspath(args[0]), '--draco' in args)
    print('EXPORTED', f, round(os.path.getsize(f) / 1e6, 1), 'MB')
