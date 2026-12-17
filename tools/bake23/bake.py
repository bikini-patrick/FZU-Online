"""Rebuild or verify the fixed V8.1 facade sidecar without changing the base game model."""
import argparse
from collections import Counter
import gzip
import hashlib
import json
from pathlib import Path
import shutil
import struct
import subprocess
import tempfile
import time

HERE = Path(__file__).resolve().parent
ASSETS = HERE.parent.parent / "public" / "assets"
WORLD = ASSETS / "world.bin"
OUTPUT = ASSETS / "facade.bin"
WORLD_SHA = "3664a4d71f6c00d1708512ea420ce92d48b294c3cffd54dc8f96adc739f31736"
N = 4162095


def model():
    data = WORLD.read_bytes()
    if hashlib.sha256(data).hexdigest() != WORLD_SHA:
        raise ValueError("A different campus mesh requires a new bake layout")
    mesh = gzip.decompress(data[:8857997])
    parts = json.loads(gzip.decompress(data[8857997:9158290]))["parts"]
    if len(mesh) != N * 10 or sum(p[1] for p in parts) * 3 != N:
        raise ValueError("Invalid vertex count")
    return mesh, parts


def verify(blob, mesh, parts):
    ao = gzip.decompress(blob)
    if len(ao) != N:
        raise ValueError("Wrong visibility buffer size")
    groups = {}
    pos = 0
    for group, count, *_ in parts:
        end = pos + 3 * count
        groups.setdefault(group, Counter()).update(ao[pos:end])
        pos = end
    for group, values in groups.items():
        n = sum(values.values())
        print(f"group {group:2}    vertices {n:7,}   shaded {n-values[255]:7,}   "
              f"mean {sum(i*c for i,c in values.items())/n:6.2f}")
        if group in (1, 2, 3, 4, 19, 21) and n - values[255] < n * .04:
            raise ValueError(f"Insufficient landmark coverage in {group}")
        if group in (11, 13, 17) and values[255] != n:
            raise ValueError("Terrain overrides detected")
    ignored = {1, 2, 3, 7, 9, 10}
    if any(x != 255 and m in ignored for x, m in zip(ao, mesh[9::10])):
        raise ValueError("Unexpected receiver material")
    print(f"vertices={len(ao):,} shaded={len(ao)-ao.count(255):,} gzip={len(blob):,} bytes")
    print("sha256", hashlib.sha256(blob).hexdigest())


def self_test(work,exe):
    # Same test triangle in the open, below two canopies, with a reversed
    # winding, and above the radius limit. Units are whole millimetres.
    tris = []

    def probe(x, material=8, reverse=False):
        a, b, c = (x,5000,3000), (x+200,5000,3000), (x,5200,3000)
        tris.append((material, [a,c,b] if reverse else [a,b,c]))

    def canopy(x, h):
        a, b = (x-3000,2000,3000+h), (x+3000,2000,3000+h)
        c, d = (x+3000,8000,3000+h), (x-3000,8000,3000+h)
        tris.extend([(8,[a,b,c]),(8,[a,c,d])])

    probe(5000)
    probe(15000)
    probe(25000)
    probe(35000)
    probe(15000, reverse=True)
    probe(15000, material=10)
    canopy(15000, 220)
    canopy(25000, 760)
    canopy(35000, 1700)
    with (work / "mesh.bin").open("wb") as f:
        f.write(struct.pack("<iii6f", 3*len(tris), 1, len(tris), 0,0,0,65.535,65.535,65.535))
        for material, face in tris:
            for pt in face:
                f.write(struct.pack("<3H4B", *pt, 255,255,255,material))
    subprocess.run([str(exe), "24", "1"], cwd=work, check=True)
    raw = (work / "visibility.raw").read_bytes()
    light, near, mid, far, reverse, lamp = raw[:18:3]
    if (len(raw)!=3*len(tris) or light!=255 or not near<mid<light
            or near>145 or far!=255 or reverse!=255 or lamp!=255):
        raise ValueError(f"Unexpected fixture result {list(raw)}")
    print("PASS geometry, hemispheres, falloff, emission, open space", list(raw[:18:3]))


def main():
    cli = argparse.ArgumentParser()
    cli.add_argument("--self-test", action="store_true")
    cli.add_argument("--verify", action="store_true")
    cli.add_argument("--threads", type=int, choices=range(1, 17), default=6)
    cli.add_argument("--samples", type=int, choices=(8, 16, 24, 32, 48, 64), default=24)
    args = cli.parse_args()
    start = time.monotonic()
    mesh, parts = model()
    if args.verify:
        verify(OUTPUT.read_bytes(), mesh, parts)
        return
    if not shutil.which("g++"):
        raise RuntimeError("g++ with OpenMP is required to rebuild this file")
    with tempfile.TemporaryDirectory(dir=HERE) as staging:
        work = Path(staging)
        exe = work / "bake.exe"
        subprocess.run(["g++", "-O3", "-std=c++17", "-fopenmp", str(HERE / "bake.cpp"),
                        "-o", str(exe)], cwd=work, check=True)
        self_test(work,exe)
        if args.self_test:
            return
        with (work / "mesh.bin").open("wb") as f:
            f.write(struct.pack("<i", N))
            pos = 0
            for group, count, *rest in parts:
                f.write(struct.pack("<ii6f", group, count, *rest[:6]))
                end = pos + count * 30
                f.write(mesh[pos:end])
                pos = end
        subprocess.run([str(exe), str(args.samples), str(args.threads)], cwd=work, check=True)
        blob = gzip.compress((work / "visibility.raw").read_bytes(), compresslevel=6, mtime=0)
        verify(blob, mesh, parts)
        tmp = work / "facade.bin"
        tmp.write_bytes(blob)
        tmp.replace(OUTPUT)
        print(f"Completed in {time.monotonic()-start:.1f} s")


if __name__ == "__main__":
    main()
