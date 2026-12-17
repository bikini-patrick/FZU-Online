# SPDX-FileCopyrightText: 2026 bikini-Patrick
# SPDX-License-Identifier: GPL-3.0-or-later
"""Blender 3.6 background bake for the v2.9 world-space triangle atlas.

blender -b --factory-startup --disable-autoexec --python-exit-code 1 \
  --python tools/bake29/cycles.py -- --input scene.npz --out ao.npy \
  --size 2048 --samples 16 --device CPU --pass ao --threads 8

Raw float32 output is linear RGBA in Blender's native bottom-up row order.
No image transform, dilation, denoising, or texture encoding takes place here.
"""
import argparse
import os
from pathlib import Path
import sys
import tempfile
import time

import bpy
import numpy as np


def options():
    if not bpy.app.background or "--" not in sys.argv:
        raise RuntimeError("Start a fresh background Blender with --factory-startup and parameters after --")
    parser = argparse.ArgumentParser()
    parser.add_argument("--input", required=True, type=Path)
    parser.add_argument("--out", required=True, type=Path)
    parser.add_argument("--size", type=int, default=2048)
    parser.add_argument("--samples", type=int, default=16)
    parser.add_argument("--device", type=str.upper, choices=("CPU", "CUDA", "OPTIX"), default="CPU")
    parser.add_argument("--pass", dest="kind", choices=("ao", "indirect"), default="ao")
    parser.add_argument("--threads", type=int, default=8)
    parser.add_argument("--distance", type=float, default=5.0)
    parser.add_argument("--save", type=Path, help="Optional editable bake scene (.blend)")
    opts = parser.parse_args(sys.argv[sys.argv.index("--") + 1:])
    if not (8 <= opts.size <= 16384 and 1 <= opts.samples <= 65536 and
            1 <= opts.threads <= 1024 and 0 < opts.distance < 1e5):
        parser.error("Invalid size, sample count, thread count or AO range")
    if opts.out.suffix.lower() != ".npy" or (opts.save and opts.save.suffix.lower() != ".blend"):
        parser.error("Use .npy for --out and .blend for --save")
    if not opts.input.is_file() or opts.input.suffix.lower() != ".npz":
        parser.error("A scene .npz is required")
    return opts


def configure(opts):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.render.threads_mode = "FIXED"
    scene.render.threads = opts.threads
    scene.cycles.device = "CPU"
    if opts.device != "CPU":
        prefs = bpy.context.preferences.addons["cycles"].preferences
        prefs.compute_device_type = opts.device
        prefs.refresh_devices()
        for dev in prefs.devices:
            dev.use = dev.type == opts.device
        names = [dev.name for dev in prefs.devices if dev.use and dev.type == opts.device]
        if not names or not prefs.has_active_device():
            raise RuntimeError(f"No enabled {opts.device} device available; refusing CPU fallback")
        scene.cycles.device = "GPU"
        print("Cycles GPU:", names, flush=True)
    scene.cycles.samples = opts.samples
    scene.cycles.use_adaptive_sampling = False
    scene.cycles.use_denoising = False
    scene.cycles.max_bounces = 3
    scene.cycles.diffuse_bounces = 2
    scene.cycles.glossy_bounces = 0
    scene.cycles.transmission_bounces = 0
    scene.cycles.seed = 29
    scene.render.bake.margin = 0
    scene.render.bake.use_clear = False
    scene.render.bake.use_selected_to_active = False
    scene.cycles.bake_type = "AO" if opts.kind == "ao" else "DIFFUSE"
    scene.render.bake.use_pass_direct = False
    scene.render.bake.use_pass_indirect = True
    scene.render.bake.use_pass_color = False
    world = bpy.data.worlds.new("Neutral sky")
    scene.world = world
    world.use_nodes = True
    world.light_settings.distance = opts.distance
    bg = next(n for n in world.node_tree.nodes if n.type == "BACKGROUND")
    bg.inputs["Color"].default_value = (1, 1, 1, 1)
    bg.inputs["Strength"].default_value = 1.0
    image = bpy.data.images.new("Campus " + opts.kind, width=opts.size, height=opts.size,
                                alpha=True, float_buffer=True)
    image.colorspace_settings.name = "Non-Color"
    image.generated_color = (0, 0, 0, 0)
    return image


def surface(name, xyz, colors, uv=None, image=None):
    count = len(xyz)
    if xyz.shape != (count, 3, 3) or colors.shape != (count, 3):
        raise ValueError("Invalid triangles or RGB count for " + name)
    if not np.isfinite(xyz).all() or not np.isfinite(colors).all():
        raise ValueError("Nonfinite position or color in " + name)
    if uv is not None and (uv.shape != (count, 3, 2) or not np.isfinite(uv).all()
                           or (uv < 0).any() or (uv > 1).any() or not count):
        raise ValueError("Expected nonempty atlas UVs inside [0, 1]")
    if not count:
        return None
    mesh = bpy.data.meshes.new(name)
    total = count * 3
    mesh.vertices.add(total)
    mesh.loops.add(total)
    mesh.polygons.add(count)
    mesh.vertices.foreach_set("co", np.ascontiguousarray(xyz, dtype=np.float32).ravel())
    mesh.loops.foreach_set("vertex_index", np.arange(total, dtype=np.int32))
    mesh.polygons.foreach_set("loop_start", np.arange(0, total, 3, dtype=np.int32))
    # Each face is independent: preserve the source ordering, hard edges and UV seams.
    mesh.update(calc_edges=True)
    if uv is not None:
        layer = mesh.uv_layers.new(name="BakeUV", do_init=False)
        layer.data.foreach_set("uv", np.ascontiguousarray(uv, dtype=np.float32).ravel())
    rgb = mesh.color_attributes.new(name="LinearBase", type="FLOAT_COLOR", domain="CORNER")
    rgba = np.ones((count, 3, 4), dtype=np.float32)
    rgba[:, :, :3] = np.clip(colors, 0, 1)[:, None, :]
    rgb.data.foreach_set("color", rgba.ravel())
    mat = bpy.data.materials.new(name + " diffuse")
    mat.use_nodes = True
    nodes, links = mat.node_tree.nodes, mat.node_tree.links
    nodes.clear()
    color = nodes.new("ShaderNodeVertexColor")
    color.layer_name = "LinearBase"
    diffuse = nodes.new("ShaderNodeBsdfDiffuse")
    output = nodes.new("ShaderNodeOutputMaterial")
    color.location, diffuse.location, output.location = (-500, 0), (-250, 0), (0, 0)
    links.new(color.outputs["Color"], diffuse.inputs["Color"])
    links.new(diffuse.outputs[0], output.inputs["Surface"])
    if image is not None:
        target = nodes.new("ShaderNodeTexImage")
        target.location = (-250, -225)
        target.image = image
        nodes.active = target
    mesh.materials.append(mat)
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.select_set(False)
    print(name, count, "triangles", flush=True)
    return obj


def main(opts):
    started = time.perf_counter()
    print("Cycles", opts.kind, opts.device, opts.size, opts.samples, "samples", flush=True)
    image = configure(opts)
    with np.load(opts.input, allow_pickle=False) as data:
        receiver = surface("Landmarks", data["verts"], data["colors"], data["uv"], image)
        surface("Surroundings", data["blockers"], data["blockColors"])
    receiver.select_set(True)
    bpy.context.view_layer.objects.active = receiver
    bpy.context.view_layer.update()
    if opts.save:
        opts.save.parent.mkdir(parents=True, exist_ok=True)
        bpy.context.preferences.filepaths.save_version = 0
        bpy.ops.wm.save_as_mainfile(filepath=str(opts.save.resolve()), check_existing=False)
    args = dict(type="AO") if opts.kind == "ao" else dict(type="DIFFUSE", pass_filter={"INDIRECT"})
    status = bpy.ops.object.bake(**args, target="IMAGE_TEXTURES", margin=0, use_clear=False,
                                use_selected_to_active=False, save_mode="INTERNAL")
    if "FINISHED" not in status:
        raise RuntimeError("Cycles bake failed: " + str(status))
    pixels = np.empty((opts.size, opts.size, 4), dtype=np.float32)
    image.pixels.foreach_get(pixels.ravel())
    covered = pixels[:, :, 3] > .5
    if not np.isfinite(pixels).all() or not covered.any():
        raise ValueError("No valid coverage or nonfinite bake")
    opts.out.parent.mkdir(parents=True, exist_ok=True)
    with tempfile.NamedTemporaryFile(dir=opts.out.parent, delete=False) as tmp:
        path = Path(tmp.name)
    try:
        with path.open("wb") as sink:
            np.save(sink, pixels, allow_pickle=False)
        os.replace(path, opts.out)
    finally:
        path.unlink(missing_ok=True)
    print(f"Finished {opts.kind}: {int(covered.sum())} pixels, "
          f"RGB mean {pixels[covered, :3].mean(axis=0)}, "
          f"{time.perf_counter()-started:.2f}s", flush=True)


if __name__ == "__main__":
    main(options())
