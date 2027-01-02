"""Export BoneHub Visible Human Female CT bone surfaces to the PalDawn stage.

Run at repo root with output/native/baseline.json, output/native/before/models and
numpy, scipy, trimesh, fast-simplification. Alavi & Asseln (2026), CC BY 4.0,
doi:10.57967/hf/10464. Aligned CT from Andreassen et al. (2023),
doi:10.1038/s41597-022-01905-2. Source shapes are female. Orientation, scale
and placement follow the assembled model and are approximate.
"""

import json
import subprocess
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256
from pathlib import Path

import numpy as np
import trimesh
from scipy.spatial.transform import Rotation

BASE = Path("output/native")
PIN = "9cdfccfc74a42ea657c2adf055513e6371239f49"
REPO = "datasets/BoneHub/visible-human-3d-models"
PREFIX = "visible_human_3d_models/CT/Mesh/02_Female"
CACHE = BASE / "stl"


def source_groups():
    # Upper limb conversion splits the hand digits later. Toe phalanges remain separate fits.
    for side in ("LEFT", "RIGHT"):
        for region, stems, long_bone in [
            (
                "HAND",
                "CAPITATE HAMATE LUNATE PISIFORM SCAPHOID TRAPEZIUM TRAPEZOID TRIQUETRUM",
                "METACARPAL",
            ),
            (
                "FOOT",
                "CALCANEUS CUBOID INTERMEDIATE_CUNEIFORM LATERAL_CUNEIFORM MEDIAL_CUNEIFORM NAVICULAR TALUS",
                "METATARSAL",
            ),
        ]:
            bones = stems.split() + [f"{long_bone}_{i}" for i in range(1, 6)]
            yield sorted(f"{PREFIX}/{region}_{side}/{bone}_{side}.stl" for bone in bones)
    yield [f"{PREFIX}/SKULL/SKULL_MANDIBLE.stl"]


def download(path):
    dest = CACHE / Path(path).name
    if not dest.exists():
        url = f"https://huggingface.co/{REPO}/resolve/{PIN}/{path}"
        dest.write_bytes(subprocess.check_output(["curl", "-fsSL", "--retry", "3", url]))
    return path.encode() + b"\0" + sha256(dest.read_bytes()).digest()


def sources():
    CACHE.mkdir(parents=True, exist_ok=True)
    paths = sorted(p for group in source_groups() for p in group)
    with ThreadPoolExecutor(max_workers=6) as pool:
        digest = sha256(b"".join(pool.map(download, paths))).hexdigest()
    if digest != "eb705693db1687300a08095baf319f0120d72f2590d06454118e04d13fffe766":
        raise ValueError("Unexpected BoneHub hand, foot or jaw data")
    for group in source_groups():
        yield [CACHE / Path(path).name for path in group]


def structure(filename):
    stem, side = filename.stem.lower().rsplit("_", 1)
    if stem == "skull":
        return "mandible"
    if stem == "navicular":
        return f"navicular bone of {side} foot"
    if stem.startswith("meta"):
        kind, digit = stem.split("_")
        num = ["first", "second", "third", "fourth", "fifth"][int(digit) - 1]
        return f"{side} {num} {kind} bone"
    if stem == "triquetrum":
        stem = "triquetral"
    if stem == "cuboid" or "cuneiform" in stem:
        stem += " bone"
    return f"{side} {stem.replace('_', ' ')}"


def target(part):
    return (
        np.fromfile(
            f"output/native/before/models/female-{part['chunk']}.bin",
            dtype="<f4",
            offset=part["positions"],
            count=part["vertexCount"] * 3,
        )
        .reshape(-1, 3)
        .astype(float)
        * 1000
    )


def center(v):
    return (v.min(axis=0) + v.max(axis=0)) / 2


def align(x, y):
    # Paired homologous landmarks. Kabsch with an isotropic scale. Reject mirrors.
    dx, dy = x - x.mean(axis=0), y - y.mean(axis=0)
    u, _, vh = np.linalg.svd(dx.T @ dy)
    if np.linalg.det(u @ vh) < 0:
        u[:, -1] *= -1
    r = u @ vh
    scale = ((dx @ r) * dy).sum() / (dx**2).sum()
    return scale * r, y.mean(axis=0) - x.mean(axis=0) @ (scale * r)


def endpoints(v, direction):
    # Robust distal/proximal anchors on each metacarpal or metatarsal.
    axis = np.linalg.eigh(np.cov(v.T))[1][:, -1]
    if np.dot(axis, direction) < 0:
        axis = -axis
    proj = v @ axis
    margin = np.ptp(proj) * 0.08
    return np.array(
        [
            v[proj < proj.min() + margin].mean(axis=0),
            v[proj > proj.max() - margin].mean(axis=0),
        ]
    )


def articulate(v, w, direction):
    # Keep the proximal articulation from the CT group. Match the distal
    # joint to the existing individual finger/toe bones in their posed stance.
    a, b = endpoints(v, direction)
    _, c = endpoints(w, direction)
    rotation, _ = Rotation.align_vectors(c - a, b - a)
    scale = np.linalg.norm(c - a) / np.linalg.norm(b - a)
    if not 0.9 < scale < 1.2:
        raise ValueError("Unexpected scale at distal joint")
    return rotation.apply(v - a) * scale + a


def jaw(v):
    m = v - center(v)
    x, y, z = m.T
    # Two condyles, inferior chin and anterior alveolar ridge.
    return np.array(
        [center(v[(side * x > 30) & (z < -20) & (y > 25)]) for side in [-1, 1]]
        + [
            center(v[(abs(x) < 10) & (z > 18) & (y < y.min() + 6)]),
            center(v[(abs(x) < 10) & (z > 20) & (y > -15)]),
        ]
    )


def register(files, parts):
    targets = [target(parts[structure(f)]) for f in files]
    meshes = [trimesh.load_mesh(f) for f in files]
    if len(files) == 1:
        # Native CT axes are left/posterior/superior, atlas left/superior/anterior.
        vs = [meshes[0].vertices[:, [0, 2, 1]] * [1, 1, -1]]
        r, t = align(jaw(vs[0]), jaw(targets[0]))
    else:
        vs = [m.vertices for m in meshes]
        r, t = align(np.array(list(map(center, vs))), np.array(list(map(center, targets))))
    if not 0.8**3 < np.linalg.det(r) < 1.1**3:
        raise ValueError(f"Unexpected regional transform for {files[0]}")
    for f, mesh, v, w in zip(files, meshes, vs, targets):
        placed = v @ r + t
        if f.stem.startswith("META"):
            direction = [0, -1, 0] if "CARPAL" in f.stem else [0, 0, 1]
            placed = articulate(placed, w, direction)
        yield f, mesh, placed, w


def simplify(mesh, count):
    small = mesh.simplify_quadric_decimation(face_count=count, aggression=6)
    # Tiny canals in the jaw can pinch closed during reduction. Drop both
    # opposing faces and collapse only short, non-manifold edges.
    for _ in range(16):
        if small.is_volume:
            break
        small.update_faces(small.nondegenerate_faces())
        _, idx, counts = np.unique(
            np.sort(small.faces, axis=1),
            axis=0,
            return_inverse=True,
            return_counts=True,
        )
        small.update_faces(counts[idx] == 1)
        small.remove_unreferenced_vertices()
        edges = small.edges_unique[np.bincount(small.edges_unique_inverse) > 2]
        if not len(edges):
            break
        lengths = np.linalg.norm(small.vertices[edges[:, 0]] - small.vertices[edges[:, 1]], axis=1)
        if lengths.min() > 1.25:
            break
        a, b = edges[lengths.argmin()]
        small.vertices[a] = (small.vertices[a] + small.vertices[b]) / 2
        small.faces[small.faces == b] = a
    return small


def main():
    parts = {
        p["name"].lower(): p
        for p in json.loads((BASE / "baseline.json").read_bytes())["parts"]
        if p.get("graft") == "bp3d-male" and p["system"] == "skeletal"
    }
    result = []
    errors = []
    for group in sources():
        for source, mesh, v, w in register(group, parts):
            part = parts[structure(source)]
            if (
                not mesh.is_volume
                or mesh.body_count != 1
                or not np.allclose([w.min(0), w.max(0)], np.array(part["bounds"]) * 1000, atol=0.01)
            ):
                raise ValueError(f"Unexpected source or target for {source}")
            mesh.vertices = v
            small = simplify(mesh, 2 * (part["indexCount"] // 3))
            if (
                not small.is_volume
                or small.body_count != 1
                or not small.nondegenerate_faces().all()
                or not small.unique_faces().all()
                or abs(small.volume / mesh.volume - 1) > 0.05
            ):
                raise ValueError(f"Invalid decimation for {source}")
            vertices = (small.vertices / 1000).astype("<f4")
            error = np.linalg.norm(center(vertices * 1000) - center(w))
            if error > 7 or (
                "SKULL" not in source.name and not np.all((vertices[:, 0] > 0) == ("LEFT" in source.name))
            ):
                raise ValueError(f"Unexpected side or displacement for {source}")
            errors.append(error)
            result.append(
                {
                    "ids": [part["id"]],
                    "label": source.name,
                    "vertices": vertices.tolist(),
                    "faces": small.faces.tolist(),
                }
            )
    if len({r["ids"][0] for r in result}) != 51:
        raise ValueError("Expected 51 distinct study bones")
    (BASE / "distal.json").write_text(json.dumps(result, separators=(",", ":"), allow_nan=False))
    print(
        len(result),
        "female bones,",
        sum(len(r["faces"]) for r in result),
        "triangles, maximum bounds center shift (mm)",
        max(errors),
    )


if __name__ == "__main__":
    main()
