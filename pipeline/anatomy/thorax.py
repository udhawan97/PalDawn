"""Register BoneHub female thorax to HRA T1–T12, adapting the remaining costal cartilage."""

import gzip
import json
from concurrent.futures import ThreadPoolExecutor
from hashlib import sha256

import numpy as np
import trimesh
from distal import BASE, CACHE, PREFIX, center, download, target
from leg_muscle import HASHES, source
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation

HASHES.update(
    {
        "female-5.bin.gz": "5cd33bd9cfed62f1ab970fb5e37cfcff01e0ee1ac3ca44c3bd1af6c2c10bee7a",
        "female-6.bin.gz": "e5642de9c1546fff0042545091827482f1e3cb3359a5c19713e6fea87fa0051e",
        "female-7.bin.gz": "9f278f981dc87cc9869d90837148195a3aaa71ddc9aeaba0e749cc147bd15736",
        "female-10.bin.gz": "2d2c7523270f889f68e6951adb0f784b0157eaabfd8730cd22f0d76eaa28d31a",
    }
)


def inputs():
    CACHE.mkdir(parents=True, exist_ok=True)
    paths = [f"{PREFIX}/SPINAL_COLUMN/VERTEBRA_T{i}.stl" for i in range(1, 13)]
    paths.append(f"{PREFIX}/THORAX/STERNUM.stl")
    for side in ("LEFT", "RIGHT"):
        paths.extend(f"{PREFIX}/THORAX/RIB_{i}_{side}.stl" for i in range(1, 13))
        paths.extend(
            f"{PREFIX}/UPPER_EXTREMITY_{side}/{k}_{side}.stl" for k in ("SCAPULA", "HUMERUS", "CLAVICLE")
        )
    with ThreadPoolExecutor(4) as pool:
        digest = sha256(b"".join(pool.map(download, paths))).hexdigest()
    if digest != "8a16640cf227727ca64f0c8dc7c519ee469492d0f743435f277cfc560c999887":
        raise ValueError("Unexpected BoneHub thorax sources")


def bone(name):
    mesh = trimesh.load_mesh(CACHE / (name + ".stl"))
    mesh.vertices = mesh.vertices[:, [0, 2, 1]] * [1, 1, -1]  # left, superior, anterior
    return mesh


def joint(a, b):
    # Use the facing patch at an articulation rather than a single noisy vertex.
    distance = cKDTree(b).query(a)[0]
    return a[distance < distance.min() + 2.0].mean(0)


def export():
    old = {p["id"]: p for p in json.loads((BASE / "baseline.json").read_bytes())["parts"]}
    placed = {}
    result = []

    def save(key, label, mesh, kind):
        v = np.asarray(mesh.vertices)
        placed[key] = v
        result.append(
            {
                "ids": ["G_FJ" + str(key)],
                "label": label,
                "vertices": (v / 1000).tolist(),
                "faces": mesh.faces.tolist(),
                "origin": kind,
            }
        )

    def ct(key, name, transform):
        mesh = bone(name)
        mesh.vertices = transform(mesh.vertices)
        budget = max(3000, old["G_FJ" + str(key)]["indexCount"] // 2)
        mesh = mesh.simplify_quadric_decimation(face_count=budget)
        assert (mesh.centroid[0] > 0) == name.endswith("LEFT")
        save(key, name + ".stl", mesh, "bonehub")

    def adjust(key, offsets):
        # Only connective pieces still taken from BodyParts3D use these deformations.
        part = old["G_FJ" + str(key)]
        v = target(part)
        tris = np.fromfile(
            f"output/native/before/models/female-{part['chunk']}.bin",
            "<u4",
            part["indexCount"],
            offset=part["indices"],
        ).reshape(-1, 3)
        save(
            key,
            part["name"],
            trimesh.Trimesh(v + offsets, tris, process=False),
            "bp3d-male",
        )

    new = {p["id"]: p for p in json.loads(source("atlas-female.json"))["parts"]}
    blocks = {i: gzip.decompress(source(f"female-{i}.bin.gz")) for i in (5, 6, 7, 10)}
    origin = (
        np.array(old["VH_F_femur_R"]["bounds"][0])
        - next(p for p in new.values() if p["conceptId"] == "HRA:femur_R")["bounds"][0]
    )
    mappings = {
        3178: [823],
        3290: [824],
        2766: [446],
        2768: [447],
        2767: [450],
        2765: [451],
        1252: [456],
        1253: [457],
        2761: [458, 459, 460, 461, 462],
    }
    for key, refs in sorted(mappings.items()):
        pieces = []
        for ref in refs:
            p = new[f"HRAF{ref:04d}"]
            buf = blocks[p["chunk"]]
            v = np.frombuffer(buf, "<f4", 3 * p["vertexCount"], p["positions"]).reshape(-1, 3)
            f = np.frombuffer(buf, "<u4", p["indexCount"], p["indices"]).reshape(-1, 3)
            mesh = trimesh.Trimesh((v + origin) * 1000, f, process=False)
            if len(f) > 10000:
                mesh = mesh.simplify_quadric_decimation(face_count=10000)
            pieces.append(mesh)
        mesh = trimesh.util.concatenate(pieces)
        if key in (1252, 1253, 2761, 2766, 2768, 2767, 2765):
            # Keep the oral set together. Register at the upper gum in the posed jaw.
            if key == 1252:
                gum_offset = center(target(old["G_FJ1252"])) - center(mesh.vertices)
            mesh.vertices += gum_offset
        save(key, ", ".join(f"HRAF{i:04d}" for i in refs), mesh, "hra-1.10")

    # This CT and HRA share vertebral geometry to within a few mm after translation.
    spine = [target(old[f"VH_F_thoracic_vertebra_{i}"]) for i in range(1, 13)]
    offsets = np.array(
        [center(v) - center(bone("VERTEBRA_T" + str(i)).vertices) for i, v in enumerate(spine, 1)]
    )
    shift = np.median(offsets, axis=0)
    assert np.max(abs(offsets - shift)) < 4
    sternum = np.vstack([placed[3178], placed[3290]])
    original = lambda key: target(old["G_FJ" + str(key)])
    old_sternum = np.vstack([original(3178), original(3290)])
    end = lambda v: v[v[:, 1] < v[:, 1].min() + 4].mean(0)
    adjust(3153, end(sternum) - end(old_sternum))
    for side, ribs, cartilage, shoulder, collar, arm in [
        (
            "LEFT",
            [*range(3228, 3237), 3225, 3226, 3227],
            [3239, 3242, 3245, 3248, 3251, 3254, 3255],
            3279,
            3237,
            3262,
        ),
        (
            "RIGHT",
            [3334, 3336, 3338, 3340, 3342, 3344, 3346, 3347, 3348, 3330, 3331, 3332],
            [3333, 3335, 3337, 3339, 3341, 3343, 3345],
            3384,
            3362,
            3368,
        ),
    ]:
        for i, key in enumerate(ribs):
            ct(key, f"RIB_{i + 1}_{side}", lambda v: v + shift)
            gap = cKDTree(placed[key]).query(spine[i])[0].min()
            if gap > 6:
                raise ValueError("Unexpected rib head displacement")
            if i < len(cartilage):
                # Interpolate shifts from sternal and rib attachments.
                c = cartilage[i]
                v = original(c)
                a, b = joint(v, old_sternum), joint(v, original(key))
                delta_a = joint(sternum, a[None, :]) - a
                delta_b = joint(placed[key], b[None, :]) - b
                w = np.clip((v - a) @ (b - a) / np.sum((b - a) ** 2), 0, 1)[:, None]
                adjust(c, (1 - w) * delta_a + w * delta_b)
                if any(cKDTree(placed[c]).query(z)[0].min() > 2 for z in (sternum, placed[key])):
                    raise ValueError("Detached costal cartilage")

        # Repose shoulder girdle as one rigid assembly about its sternal end.
        # Use the intact upper humerus for locating the shoulder only.
        sc = bone("SCAPULA_" + side).vertices + shift
        cl = bone("CLAVICLE_" + side).vertices + shift
        a = joint(cl, bone("STERNUM").vertices + shift)
        b = joint(sc, bone("HUMERUS_" + side).vertices + shift)
        c = joint(sternum, a[None, :])
        d = joint(original(shoulder), original(arm))
        rotation, _ = Rotation.align_vectors(d - c, b - a)
        scale = np.linalg.norm(d - c) / np.linalg.norm(b - a)
        assert 0.85 < scale < 1.16
        for key, region in [(shoulder, "SCAPULA"), (collar, "CLAVICLE")]:
            ct(
                key,
                region + "_" + side,
                lambda v, rotation=rotation, a=a, scale=scale, c=c: rotation.apply(v + shift - a) * scale + c,
            )
    # A hard switch of the upstream pelvis/leg transforms bends the great
    # saphenous veins at right angles. Blend the two offsets in the thigh
    # against the original vertices. They remain male-derived in the UI.
    male = {p["id"]: p for p in json.loads((BASE / "before/models/atlas.json").read_bytes())["parts"]}
    for key in (2103, 2145):
        raw = male["FJ" + str(key)]
        source_v = (
            np.fromfile(
                BASE / "before/models" / f"body-{raw['chunk']}.bin",
                "<f4",
                raw["vertexCount"] * 3,
                offset=raw["positions"],
            ).reshape(-1, 3)
            * 1000
        )
        current = original(key)
        height = source_v[:, 1]
        offset = current - source_v
        lower, upper = (offset[abs(height - y) < 12].mean(0) for y in (620, 837))
        t = np.clip((height - 620) / 217, 0, 1)[:, None]
        blend = lower + (upper - lower) * t * t * (3 - 2 * t)
        weight = np.clip(np.minimum(height - 620, 837 - height) / 45, 0, 1)[:, None]
        adjust(key, (blend - offset) * weight)
    assert len(result) == 54
    (BASE / "thorax.json").write_text(json.dumps(result, separators=(",", ":"), allow_nan=False))


if __name__ == "__main__":
    inputs()
    export()
