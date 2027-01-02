"""Prepare 34 female CT bones from the pinned sources in CREDITS.md.

Pose is approximate. Only rotation, translation and one uniform scale per
bone are fitted to the previous pose. No vertices come from the male atlas.
"""

import gzip
import json
import struct
import subprocess
import zlib
from hashlib import sha256

import numpy as np
import trimesh
from distal import (
    BASE,
    CACHE,
    PREFIX,
    align,
    center,
    download,
    endpoints,
    simplify,
    target,
)
from scipy import ndimage
from scipy.optimize import linprog
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation
from skimage.measure import marching_cubes

ARM = BASE / "arms"
UTAH = "18705106/files/database_v1.1.zip"
VIENNA = "16588733/files/QUADRA_HC.zip"


def member(archive, name, offset, size, digest, folder=ARM, max_bytes=16 * 1024 * 1024):
    """Read a pinned member by ZIP local header, without retrieving other scans."""
    dest = folder / name
    if not dest.exists():
        url = f"https://zenodo.org/records/{archive}?download=1"
        raw = subprocess.check_output(
            [
                "curl",
                "-fsSL",
                "--retry",
                "3",
                "--retry-delay",
                "65",
                "--range",
                f"{offset}-{offset + size + 512}",
                "--max-filesize",
                str(size + 513),
                url,
            ]
        )
        length, extra = struct.unpack_from("<HH", raw, 26)
        start = 30 + length + extra
        if raw[:4] != b"PK\x03\x04" or raw[30 : 30 + length].split(b"/")[-1].decode() != name:
            raise ValueError("Wrong archive member")
        stream = zlib.decompressobj(-15)
        data = stream.decompress(raw[start : start + size], max_bytes)
        if not stream.eof:
            raise ValueError(f"Invalid ZIP payload for {name}")
    else:
        data = dest.read_bytes()
    if sha256(data).hexdigest() != digest:
        raise ValueError(f"Unexpected source for {name}")
    if not dest.exists():
        dest.write_bytes(data)
    return dest


def long_bones():
    for side, offset, size, digest in [
        ("left", 588037330, 1431534, "e61902784c7a132b8f62abc382961790ec061916d07dc8ce992c3b5381053f35"),
        ("right", 589468990, 2231506, "3a278f38c5690d063f23224aa7f3adfad73a408494df268eb694f3657403013b"),
    ]:
        source = member(UTAH, f"paired_humerus_020_F_28_{side[0].upper()}.stl", offset, size, digest)
        yield side + " humerus", "utah", source.name, trimesh.load_mesh(source)

    # QUADRA_HC 024, female in Demographics.xlsx. Original MOOSE peripheral bone IDs.
    source = member(
        VIENNA,
        "QUADRA_HC_024_Test_Peripheral-Bones.nii.gz",
        3116041861,
        113026,
        "b0db88e93afd331166f511a8b05d2636bfed4107d3a7ee3fa07464c2c90b2df9",
    )
    data = gzip.decompress(source.read_bytes())
    mask = np.frombuffer(data, "u1", offset=352).reshape((512, 512, 531), order="F")
    boxes = ndimage.find_objects(mask, max_label=31)
    for code, name in [(19, "left radius"), (20, "right radius"), (30, "left ulna"), (31, "right ulna")]:
        box = boxes[code - 1]
        main = mask[box] == code
        if ndimage.label(main)[1] != 1 or any(b.start == 0 or b.stop == n for b, n in zip(box, mask.shape)):
            raise ValueError(f"Incomplete forearm mask for {name}")
        field = ndimage.gaussian_filter(np.pad(main, 3).astype(np.float32), 0.68)
        # Negative x direction in the source's NIfTI sform changes winding.
        v, f, _normals, _values = marching_cubes(field, 0.44, allow_degenerate=False)
        v *= [-1.5234375, 1.5234375, 2]
        mesh = trimesh.Trimesh(v, f)
        trimesh.smoothing.filter_taubin(mesh, iterations=6)
        yield name, "vienna", f"QUADRA_HC_024 Test · MOOSE {code}", mesh


def register_arm(v, w):
    """Try proper principal frames, then fit the pose by closest points."""

    def axes(p):
        return np.linalg.eigh(np.cov(p.T))[1][:, ::-1]

    a, b = axes(v), axes(w)
    scale = np.ptp(w @ b[:, 0]) / np.ptp(v @ a[:, 0])
    tree = cKDTree(w)
    fits = []
    for x in [-1, 1]:
        for y in [-1, 1]:
            R = a @ np.diag([x, y, x * y * np.linalg.det(a @ b.T)]) @ b.T
            u = v @ R * scale
            u += center(w) - center(u)
            for _ in range(25):
                points = u[:: max(1, len(u) // 2400)]
                near = w[tree.query(points)[1]]
                other = u[cKDTree(u).query(w)[1]]
                moving = np.vstack((points, other))
                fixed = np.vstack((near, w))
                rot, _ = align(moving, fixed)
                rot /= np.cbrt(np.linalg.det(rot))
                u = (u - moving.mean(0)) @ rot + fixed.mean(0)
            d = np.r_[tree.query(u)[0], cKDTree(u).query(w)[0]]
            fits.append((np.mean(d**2), u))
    return min(fits, key=lambda pair: pair[0])[1]


# Distances in mm from the proximal extreme on each digit's principal axis.
# Marked in two orthogonal curved sections of VHP-F CT 1004 (see README).
# The CT cannot resolve cartilage. These splits and the closed ends are estimates.
JOINTS = {
    "left": [(30.5,), (40, 62.5), (44, 72), (42, 69), (33, 52)],
    "right": [(30,), (37.5, 59), (40, 65), (36, 60), (30.5, 47)],
}


def section(mesh, point, normal):
    """Keep one side of a joint with a small clearance and close its single rim."""
    v, f, _ = trimesh.intersections.slice_faces_plane(mesh.vertices, mesh.faces, normal, point + 0.35 * normal)
    part = trimesh.Trimesh(v, f)
    edges = part.edges[np.bincount(part.edges_unique_inverse)[part.edges_unique_inverse] == 1]
    assert len(edges) > 10 and len(np.unique(edges)) == len(edges)
    vertices = part.vertices
    hub = vertices[edges[:, 0]].mean(0)
    # Round the outer edge of the cap without changing the shaft or fingertip.
    rim = edges[:, 0]
    inside = np.zeros(len(vertices), dtype=int)
    inside[rim] = len(vertices) + np.arange(len(rim))
    ring = hub + 0.78 * (vertices[rim] - hub) - 0.48 * normal
    a, b = edges.T
    faces = np.vstack(
        [
            part.faces,
            np.c_[b, a, inside[a]],
            np.c_[b, inside[a], inside[b]],
            np.c_[inside[b], inside[a], np.full(len(a), len(vertices) + len(ring))],
        ]
    )
    closed = trimesh.Trimesh(np.vstack([vertices, ring, hub - 0.62 * normal]), faces)
    if not closed.is_volume or closed.euler_number != 2:
        raise ValueError("Unexpected joint boundary")
    return closed


def phalanges(parts):
    paths = [f"{PREFIX}/HAND_{s}/PHALANGE_HAND_{i}_{s}.stl" for s in ("LEFT", "RIGHT") for i in range(1, 6)]
    if (
        sha256(b"".join(map(download, paths))).hexdigest()
        != "eb8d581af3189d71e7ce353e9cbe193b706ff73d7d0b41fb5c87338ad72eff74"
    ):
        raise ValueError("Unexpected BoneHub digit surfaces")
    for side, cuts in JOINTS.items():
        # Use all five metacarpals to carry the palm orientation to the open-hand pose.
        sources, posed = [], []
        for i, number in enumerate(("first", "second", "third", "fourth", "fifth"), 1):
            sources.append(trimesh.load_mesh(CACHE / f"METACARPAL_{i}_{side.upper()}.stl").vertices)
            posed.append(target(parts[f"{side} {number} metacarpal bone"]))
        rotation, _ = align(np.array(list(map(center, sources))), np.array(list(map(center, posed))))
        rotation /= np.cbrt(np.linalg.det(rotation))
        for i, finger in enumerate(("thumb", "index finger", "middle finger", "ring finger", "little finger")):
            file = CACHE / f"PHALANGE_HAND_{i + 1}_{side.upper()}.stl"
            digit = trimesh.load_mesh(file)
            v = digit.vertices
            axis = np.linalg.eigh(np.cov(v.T))[1][:, -1]
            if (digit.centroid - center(sources[i])) @ axis < 0:
                axis *= -1
            d = v @ axis
            d -= d.min()

            def station(h, v=v, d=d):
                return center(v[abs(d - h) < 1.6])

            bones = []
            for h in cuts[i]:
                tangent = station(h + 5) - station(h - 5)
                tangent /= np.linalg.norm(tangent)
                point = station(h)
                bones.append(section(digit, point, -tangent))
                digit = section(digit, point, tangent)
            bones.append(digit)

            previous = center(posed[i])
            for bone, region in zip(
                bones, ("proximal", "distal") if i == 0 else ("proximal", "middle", "distal")
            ):
                name = f"{region} phalanx of {side} {finger}"
                w = target(parts[name])
                u = bone.vertices @ rotation
                a, b = endpoints(u, axis @ rotation)
                c, e = endpoints(w, center(w) - previous)
                rot, _ = Rotation.align_vectors(e - c, b - a)
                scale = np.linalg.norm(e - c) / np.linalg.norm(b - a)
                assert 0.8 < scale < 1.16
                bone.vertices = rot.apply(u - a) * scale + c
                previous = center(w)
                yield name, f"{file.name} · {region}", bone


# Calibration to the adjacent scapula, elbow and wrist surfaces after reduction.
# Each row is a shift in mm, rotation vector in radians and uniform scale.
POSE = {
    "left humerus": ([0.1942, -0.959, 1.3666], [-0.019826, -0.00844, -0.01328], 0.987116),
    "left radius": ([-3.2779, 2.4424, -1.8537], [0.022428, 0.003137, -0.038477], 0.998255),
    "left ulna": ([-0.4008, -3.5181, 1.4473], [-0.032928, -0.027298, -0.023812], 1.012685),
    "right humerus": ([-1.2273, -0.4266, 1.3603], [-0.014816, 0.005904, 0.010152], 0.998489),
    "right radius": ([3.3737, 1.8159, -2.1351], [0.025549, -0.002021, 0.036092], 1.002644),
    "right ulna": ([2.6808, -2.2753, -0.3361], [-0.004652, 0.018684, 0.038377], 0.985957),
}


def separate(a, b):
    """Find the smallest axial adjustment giving adjacent digit pieces clearance."""
    axis = center(b) - center(a)
    axis /= np.linalg.norm(axis)
    # Plane normal has unit projection along axis. A positive margin separates the
    # convex hulls, even where the two joint surfaces tilt toward one another.
    result = linprog(
        [0, 0, 0, 1, -1],
        A_ub=np.vstack(
            [
                np.c_[a, -np.ones(len(a)), np.zeros(len(a))],
                np.c_[-b, np.zeros(len(b)), np.ones(len(b))],
            ]
        ),
        b_ub=np.zeros(len(a) + len(b)),
        A_eq=[[*axis, 0, 0]],
        b_eq=[1],
        bounds=[(None, None)] * 5,
    )
    if not result.success:
        raise ValueError("Cannot place adjacent phalanges")
    return axis * (result.fun + 0.32)


def main():
    ARM.mkdir(exist_ok=True)
    parts = {
        p["name"].lower(): p
        for p in json.loads((BASE / "baseline.json").read_bytes())["parts"]
        if p.get("graft") == "bp3d-male" and p["system"] == "skeletal"
    }
    result = []

    neighbor = {
        r["label"]: np.array(r["vertices"]) * 1000 for r in json.loads((BASE / "distal.json").read_bytes())
    }

    def save(name, origin, label, mesh, budget):
        part = parts[name]
        w = target(part)
        small = simplify(mesh, budget)
        if not (
            small.is_volume
            and small.body_count == 1
            and small.unique_faces().all()
            and small.nondegenerate_faces().all()
            and len(small.faces) * 3 >= part["indexCount"]
            and abs(small.volume / mesh.volume - 1) < 0.05
        ):
            raise ValueError(f"Invalid reduction for {name}")
        v = small.vertices
        if name in POSE:
            offset, rot, scale = POSE[name]
            origin_mm = center(v)
            v = Rotation.from_rotvec(rot).apply(v - origin_mm) * scale + origin_mm + offset
        else:
            key = label.split(".stl")[0].replace("PHALANGE_HAND", "METACARPAL") + ".stl"
            delta = separate(neighbor[key], v)
            v = v + delta
            neighbor[key] = v
        if not np.all((v[:, 0] > 0) == ("left" in name)):
            raise ValueError(f"Unexpected side for {name}")
        if np.linalg.norm(center(v) - center(w)) > 7:
            raise ValueError(f"Placement moved too far for {name}")
        result.append(
            {
                "ids": [part["id"]],
                "label": label,
                "origin": origin,
                "vertices": (v / 1000).tolist(),
                "faces": small.faces.tolist(),
            }
        )

    for name, origin, label, mesh in long_bones():
        mesh.vertices = register_arm(mesh.vertices, target(parts[name]))
        save(name, origin, label, mesh, 5000 if origin == "utah" else 3200)

    for name, label, mesh in phalanges(parts):
        save(name, "bonehub", label, mesh, 1100)

    assert len(result) == 34
    print(len(result), "female arm and finger bones,", sum(len(r["faces"]) for r in result), "triangles")
    (BASE / "upper_limb.json").write_text(json.dumps(result, separators=(",", ":"), allow_nan=False))


if __name__ == "__main__":
    main()
