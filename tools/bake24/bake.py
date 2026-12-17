"""Rebuild or verify the fixed V8.1 facade sidecar without changing the base game model."""
import argparse
import gzip
from pathlib import Path
import shutil
import struct
import subprocess
import sys
import tempfile
import time

HERE = Path(__file__).resolve().parent
sys.path.insert(0, str(HERE.parent))
from bake23.bake import N, OUTPUT, model, verify as verify_layout

def verify(blob, mesh, parts):
    verify_layout(blob, mesh, parts)
    bins = set(gzip.decompress(blob))
    if bins != {255-round(i*255/63) for i in range(64)}:
        raise ValueError(f"Unexpected quantization ({len(bins)} levels)")


def self_test(work,exe):
    # Same test triangle in the open, below canopies at increasing distances, with a reversed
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
    probe(45000)
    probe(15000, reverse=True)
    probe(15000, material=10)
    canopy(15000, 220)
    canopy(25000, 760)
    canopy(35000, 1700)
    canopy(45000, 4350)
    with (work / "mesh.bin").open("wb") as f:
        f.write(struct.pack("<iii6f", 3*len(tris), 1, len(tris), 0,0,0,65.535,65.535,65.535))
        for material, face in tris:
            for pt in face:
                f.write(struct.pack("<3H4B", *pt, 255,255,255,material))
    subprocess.run([str(exe), "64", "1"], cwd=work, check=True)
    raw = (work / "visibility.raw").read_bytes()
    light, near, mid, far, outside, reverse, lamp = raw[:21:3]
    if (len(raw)!=3*len(tris) or light!=255 or not near<mid<far<light
            or near>145 or outside!=255 or reverse!=255 or lamp!=255):
        raise ValueError(f"Unexpected fixture result {list(raw)}")
    print("PASS geometry, hemispheres, falloff, emission, open space", list(raw[:21:3]))


def main():
    cli = argparse.ArgumentParser()
    cli.add_argument("--self-test", action="store_true")
    cli.add_argument("--compare", type=Path, help="reference facade.bin, read only")
    cli.add_argument("--verify", action="store_true")
    cli.add_argument("--threads", type=int, choices=range(1, 7), default=6)
    cli.add_argument("--samples", type=int, choices=(8, 16, 24, 32, 48, 64), default=64)
    args = cli.parse_args()
    start = time.monotonic()
    mesh, parts = model()
    if args.verify or args.compare:
        current = OUTPUT.read_bytes()
        verify(current, mesh, parts)
        if args.compare:
            ref = args.compare.read_bytes()
            a, b = gzip.decompress(ref), gzip.decompress(current)
            if len(a) != N:
                raise ValueError("Mismatched reference vertex count")
            print("comparison: reference -> installed")
            print(f"download {len(ref):,} -> {len(current):,} bytes")
            print(f"shaded {N-a.count(255):,} -> {N-b.count(255):,} vertices")
            print(f"mean visibility {sum(a)/N:.2f} -> {sum(b)/N:.2f} / 255")
            print(f"changed {sum(u!=v for u,v in zip(a,b)):,} of {N:,}")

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
