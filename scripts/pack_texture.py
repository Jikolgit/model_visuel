"""
Réemballe un GLB sans matériau en y injectant une texture palette.

Usage:
  blender --background --factory-startup --python pack_texture.py -- \
      <source.glb> <texture.jpg> <sortie.glb>

La texture est appliquée sur tous les meshes, en filtrage "Closest"
(NearestFilter côté glTF) pour éviter le mélange entre les cases de couleur.
"""
import bpy
import os
import sys
import json

argv = sys.argv[sys.argv.index("--") + 1:]
src, tex, out = argv

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)

img = bpy.data.images.load(tex, check_existing=False)
img.colorspace_settings.name = "sRGB"

mat = bpy.data.materials.new("moto_3_palette")
mat.use_nodes = True
nt = mat.node_tree
bsdf = nt.nodes.get("Principled BSDF")
texnode = nt.nodes.new("ShaderNodeTexImage")
texnode.image = img
texnode.interpolation = "Closest"
texnode.extension = "CLIP"
texnode.location = (-420, 0)
nt.links.new(texnode.outputs["Color"], bsdf.inputs["Base Color"])
bsdf.inputs["Roughness"].default_value = 0.55
bsdf.inputs["Metallic"].default_value = 0.0

meshes = [ob for ob in bpy.data.objects if ob.type == "MESH"]
for ob in meshes:
    ob.data.materials.clear()
    ob.data.materials.append(mat)

os.makedirs(os.path.dirname(out), exist_ok=True)
bpy.ops.export_scene.gltf(
    filepath=out,
    export_format="GLB",
    export_apply=True,
    export_image_format="AUTO",
    export_materials="EXPORT",
    export_texcoords=True,
    export_normals=True,
    use_selection=False,
)

print(json.dumps({
    "meshes": [ob.name for ob in meshes],
    "objects": len(bpy.data.objects),
    "out": out,
    "bytes": os.path.getsize(out),
    "texture": {"file": os.path.basename(tex), "size": list(img.size)},
}))
