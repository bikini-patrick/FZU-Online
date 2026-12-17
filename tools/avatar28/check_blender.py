# SPDX-FileCopyrightText: 2026 bikini-Patrick
# SPDX-License-Identifier: GPL-3.0-or-later
"""Run in a fresh background Blender process. Imports stay in memory."""
from pathlib import Path
import math
import bpy

if not bpy.app.background:
    raise RuntimeError("Use blender --background --factory-startup --disable-autoexec --python-exit-code 1 --python tools/avatar28/check_blender.py")

packs = Path(__file__).resolve().parents[2] / 'public' / 'packs28'


def coordinates(obj):
    bpy.context.view_layer.update()
    evaluated = obj.evaluated_get(bpy.context.evaluated_depsgraph_get())
    return [v.co.copy() for v in evaluated.data.vertices]


def validate(tier):
    # Do not clear, save or modify any existing scene objects.
    original = set(bpy.context.scene.objects)
    result = bpy.ops.import_scene.gltf(filepath=str(packs / tier / "students.glb"))
    assert 'FINISHED' in result
    actors = [o for o in bpy.context.scene.objects if o not in original and o.type == 'MESH']
    assert len(actors) == 2
    for obj in actors:
        rig = obj.find_armature()
        assert rig is not None and rig not in original
        names = {g.name for g in obj.vertex_groups}
        assert len(names) == 57 and all(name in rig.pose.bones for name in names)
        chest, = [rig.pose.bones[name] for name in names if name.split('.')[0] == 'Chest']
        used = set()
        for v in obj.data.vertices:
            assert all(math.isfinite(x) for x in v.co)
            assert abs(sum(w.weight for w in v.groups) - 1) < 1e-4
            used.update(w.group for w in v.groups if w.weight > 0)
        assert len(used) >= 52
        assert all(p.area > 0 for p in obj.data.polygons)
        initial = coordinates(obj)
        saved = chest.matrix_basis.copy()
        try:
            chest.rotation_mode = 'XYZ'
            chest.rotation_euler.x += .12
            posed = coordinates(obj)
            moved = sum((v - p).length > .001 for v, p in zip(initial, posed))
            assert 0 < moved < len(initial)
        finally:
            chest.matrix_basis = saved
        assert max((v - p).length for v, p in zip(initial, coordinates(obj))) < 1e-4
        print('PASS', tier, obj.name, 'groups', len(names), 'weighted', len(used),
              'triangles', len(obj.data.polygons), 'moved vertices', moved)


for package in ['standard', 'hd', 'ultra']:
    validate(package)
print("PASS Blender", bpy.app.version_string, "all six student rigs")
