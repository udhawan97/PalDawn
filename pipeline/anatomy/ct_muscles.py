"""Vienna QUADRA_HC female test scan 024, MuscleMap v1.4, neck and shoulder bellies.

An educational composite. Masks can stop short of tendons. The three deltoid
regions on each side are estimated within a single CT-derived muscle mask.
"""

import argparse
import gzip
import json
import subprocess
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory

import numpy as np

WORK = Path("output/vessels/muscles")
MASK = WORK / "pred/mask.nii.gz"
OUT = Path("output/native")

LABELS = {1100: 1532, 1120: 1538, 2100: 1506, 2120: 1500, 2140: 1467}
# Left and right closest-point fits in mm. MOOSE scapulae 21/22 to BoneHub
# 3279/3384, preserving chirality and fitting only a uniform scale per side.
SCAPULA = np.array(
    [
        [
            [1.00897, -0.23735, -0.35788],
            [0.26360, 1.06374, 0.03767],
            [0.33902, -0.12069, 1.03583],
            [-95.9586, 1073.1105, -132.0408],
        ],
        [
            [1.03463, 0.24406, 0.38831],
            [-0.25367, 1.1028, -0.01725],
            [-0.3821, -0.07127, 1.06289],
            [83.1682, 1052.4885, -124.228],
        ],
    ]
)


def segment():
    import nibabel as nib
    from musclemap_mlx import run
    from upper_limb import VIENNA, member

    WORK.mkdir(parents=True, exist_ok=True)
    weights = WORK / "model.safetensors"
    if not weights.exists():
        url = "https://huggingface.co/MedMLX/musclemap-mlx/resolve/d4008bf6f1268490d216a165601bc6795c787b39/model.safetensors"
        subprocess.run(["curl", "-fsSL", "--retry", "3", url, "-o", weights], check=True)
    if (
        sha256(weights.read_bytes()).hexdigest()
        != "a8f8e3062285904e96e8cf754709a3086f48e426608eff31a8df45b4010c6eff"
    ):
        raise ValueError("Unexpected MuscleMap weights")
    with TemporaryDirectory(dir=WORK) as scratch:
        source = member(
            VIENNA,
            "QUADRA_HC_024_Test_CT-AC.nii.gz",
            2914639846,
            121053998,
            "e68dac60feb8c81b4508fdf4a9b34a5e64c4fed8fbd2d1f54c1238c3026a5e94",
            folder=Path(scratch),
            max_bytes=130 * 1024 * 1024,
        )
        crop = Path(scratch) / "crop.nii.gz"
        nib.save(nib.load(source).slicer[80:432, 140:355, 220:480], crop)
        run(
            image_path=crop,
            weights_path=WORK,
            output_dir=MASK.parent,
            chunk_size=18,
            overlap_percent=55,
            overwrite=True,
        )


def split(box, side):
    # Fan around the humeral head, converging at the deltoid tuberosity.
    # CT voxel landmarks lie under the lateral clavicle, acromion and spine.
    i, j, k = np.ogrid[box]
    i, j, k = i + 80, j + 140, k + 220
    if side == 0:
        t = np.clip((374 - k) / 73, 0, 1)
        lateral = i - (357 + 39 * t)
        anterior = j - (257 - t)
    else:
        t = np.clip((379 - k) / 65, 0, 1)
        lateral = (156 - 29 * t) - i
        anterior = j - (262 + 2 * t)
    width = np.maximum(0, lateral) * 0.55
    return np.where(anterior > width, 1468, np.where(anterior < -width, 1513, 1467))


def place(v, code, side):
    if code < 2000:
        x, y, z = ((v[:, [0, 2, 1]] - [176, 150, 80]) * [1.5234375, 2, 1.5234375]).T
        if code in (1101, 1102):
            # Span the superior angle of the scapula and C1-C4.
            t = np.clip(y / 96, 0, 1)
            return np.c_[1.12 * x - 7, 1354 + 1.45 * y, z + 54 * t - 155]
        return np.c_[1.12 * x - 7, y + 1395, z + 0.18 * y - 124]
    p = v[:, [0, 2, 1]] * [1.5234375, 2, 1.5234375] + [-268, 0, -100]
    r = SCAPULA[side]
    q = p @ r[:3] + r[3]
    if code in (2141, 2142):
        # Position the deltoid around the posed Utah humerus. Offsets in mm
        # map the Vienna humeral shaft to the Utah shaft at sampled levels.
        levels = [1180, 1220, 1260, 1300, 1320, 1340, 1375]
        lateral = [[66, 53, 40, 25, 10, 6, 0], [-81, -60, -41, -21, -8, -2, 0]]
        depth = [[26, 16, 5, -4, -3, -4, 0], [12, 8, 3, -1, 1, 0, 0]]
        q[:, 0] += np.interp(q[:, 1], levels, lateral[side])
        q[:, 2] += np.interp(q[:, 1], levels, depth[side])
        # Taper around the humeral shaft to stay within the HRA skin.
        x0 = np.interp(
            q[:, 1],
            levels,
            [[245, 228, 209, 190, 174, 169, 169], [-264, -246, -227, -206, -191, -185, -185]][side],
        )
        z0 = np.interp(q[:, 1], levels, [-111, -105, -101, -97, -96, -96, -96])
        d = q[:, [0, 2]] - np.c_[x0, z0]
        r = np.linalg.norm(d, axis=1)
        taper = np.interp(q[:, 1], [1180, 1235, 1275, 1305, 1325], [0.42, 0.6, 0.59, 0.36, 0])
        q[:, [0, 2]] -= d * (taper * np.maximum(0, 1 - 12 / np.maximum(1, r)))[:, None]
    if code in (2101, 2102):
        q += [0, 2, 0]
    if code in (2121, 2122):
        # Clearance between the scapular body and posterior deltoid.
        q += [-2, -3, -12] if side == 0 else [2, -8, -7]
    return q


def main():
    import trimesh
    from distal import simplify
    from scipy import ndimage
    from skimage.measure import marching_cubes

    mask = np.frombuffer(gzip.decompress(MASK.read_bytes()), "<i2", offset=352).reshape(
        (352, 215, 260), order="F"
    )
    if (
        sha256(mask.tobytes()).hexdigest()
        != "c6568d2965939c5363daa472c9ac235fe397dc1f2749af0e34994a98aa03c9f8"
    ):
        raise ValueError("Unexpected MuscleMap output. Recheck geometry before updating the pin.")
    boxes = ndimage.find_objects(mask)
    result = []
    for side in [0, 1]:
        for base, ref in LABELS.items():
            code = base + side + 1
            box = boxes[code - 1]
            body = mask[box] == code
            regions = split(box, side) if base == 2140 else None
            for target in [1467, 1468, 1513] if regions is not None else [ref]:
                part = body & (regions == target) if regions is not None else body
                labels, _ = ndimage.label(part)
                keep = labels == np.argmax(np.bincount(labels.ravel())[1:]) + 1
                if part.sum() - keep.sum() > 10:
                    raise ValueError("Check muscle mask")
                field = ndimage.gaussian_filter(np.pad(keep, 4).astype("f4"), (1.2, 1.2, 0.97))
                v, f, *_ = marching_cubes(field, 0.48, allow_degenerate=False)
                points = place(v + [b.start - 4 for b in box], code, side)
                mesh = trimesh.Trimesh(points, f)
                if mesh.body_count > 1:
                    largest = max(mesh.split(only_watertight=False), key=lambda m: m.area)
                    if largest.area < 0.96 * mesh.area:
                        raise ValueError("Disconnected muscle")
                    mesh = largest
                mesh.fix_normals()
                trimesh.smoothing.filter_taubin(mesh, iterations=10)
                if len(mesh.faces) > 4400:
                    mesh = simplify(mesh, 4400)
                key = "G_FJ" + str(target) + ("M" if side == 0 else "")
                if (
                    not mesh.is_volume
                    or mesh.euler_number != 2
                    or mesh.body_count != 1
                    or len(mesh.faces) < 3000
                    or (mesh.centroid[0] > 0) != (side == 0)
                ):
                    raise ValueError(f"Check muscle placement and topology {key}")
                print(key, code, len(mesh.faces), mesh.bounds.round(1).tolist())
                label = f"MuscleMap v1.4 · QUADRA_HC_024 Test · {code}"
                if regions is not None:
                    label += (
                        " · estimated "
                        + {1467: "acromial", 1468: "clavicular", 1513: "spinal"}[target]
                    )
                result.append(
                    {
                        "ids": [key],
                        "origin": "vienna",
                        "label": label,
                        "vertices": (mesh.vertices / 1000).round(8).tolist(),
                        "faces": mesh.faces.tolist(),
                    }
                )
    (OUT / "ct_muscles.json").write_text(json.dumps(result, separators=(",", ":"), allow_nan=False))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--segment", action="store_true")
    if parser.parse_args().segment:
        segment()
    else:
        main()
