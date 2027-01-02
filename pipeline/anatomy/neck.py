"""Prepare female CT neck surfaces from TotalSegmentator s1380. See CREDITS.md."""

import argparse
import gzip
import json
import os
import subprocess
from hashlib import sha256
from pathlib import Path
from tempfile import TemporaryDirectory
from zipfile import ZipFile

import numpy as np
import trimesh
from distal import BASE, simplify
from scipy import ndimage
from skimage.measure import marching_cubes
from viscera import archive_path

OUT = BASE / "neck"
WEIGHTS = {
    "Dataset776_headneck_bones_vessels_492subj": "51b759944ea33abc0c8aa83d9766a7dbc650ec76a923ace58bef0364002989da",
    "Dataset778_headneck_muscles_part1_492subj": "8c929ebf153e21de02700f6e8c02fa2c5823eb40596a37deb889335a96a1e928",
    "Dataset779_headneck_muscles_part2_492subj": "c03bf0c59817e246efd37d7ca34a4a41f06acf647237a8ab17310e8962d71071",
}


def archive(path, url, digest):
    path.parent.mkdir(parents=True, exist_ok=True)
    if not path.exists():
        subprocess.run(["curl", "-fsSL", "--retry", "3", url, "-o", path], check=True)
    if sha256(path.read_bytes()).hexdigest() != digest:
        raise ValueError(f"Unexpected source file {path}")
    return ZipFile(path)


def segment(device):
    """Optional offline conversion. Isolate model setup from the user's application settings."""
    import nibabel as nib

    with TemporaryDirectory(dir=OUT) as scratch:
        home = Path(scratch).resolve()
        os.environ["TOTALSEG_HOME_DIR"] = str(home)
        os.environ["TOTALSEG_WEIGHTS_PATH"] = str(home / "nnunet/results")
        os.environ["PYTORCH_ENABLE_MPS_FALLBACK"] = "1"
        from totalsegmentator.config import setup_nnunet

        setup_nnunet()
        from totalsegmentator.nnunet import nnUNet_predict_image

        with ZipFile(archive_path()) as z:
            scan = nib.load(z.extract("s1380/ct.nii.gz", home))
        root = "https://github.com/wasserth/TotalSegmentator/releases/download/v2.3.0-weights"
        for name, digest in WEIGHTS.items():
            with archive(OUT / f"{name}.zip", f"{root}/{name}.zip", digest) as z:
                z.extractall(home / "nnunet/results")

        # This scan includes the entire neck from above the skull base to below both clavicles.
        cut = np.s_[88:236, 114:265, 325:491]
        for task, ids in [("headneck_bones_vessels", 776), ("headneck_muscles", [778, 779])]:
            seg, _, _ = nnUNet_predict_image(
                scan.slicer[cut],
                None,
                ids,
                model="3d_fullres_high",
                folds=[0],
                trainer="nnUNetTrainer_DASegOrd0_NoMirroring",
                tta=False,
                multilabel_image=True,
                resample=[0.75, 0.75, 1.0],
                task_name=task,
                nr_threads_resampling=1,
                nr_threads_saving=1,
                device=device,
                skip_saving=True,
            )
            full = np.zeros(scan.shape, dtype=np.uint8)
            full[cut] = np.asanyarray(seg.dataobj)
            nib.save(nib.Nifti1Image(full, scan.affine), OUT / f"{task}.nii.gz")


def place(voxels):
    """s1380 RAS indices to left/up/anterior mm. Match cervical curvature and larynx."""
    i, j, k = voxels.T
    shaft = np.interp(
        k, [335, 350, 369, 380, 395, 413, 432, 450], [179, 176, 169, 165, 162, 161, 160, 159]
    )
    x = -10 - 1.48 * (i - shaft) - 0.08 * (j - 189)
    y = 1496 + 1.7 * (k - 433) + 0.48 * (j - 190) - 0.18 * (i - 160)
    z = -63 + 1.65 * (j - 190) - 0.43 * (k - 433) - 0.08 * (i - 160)
    z -= np.interp(k, [345, 380, 400, 432], [9, 12, 10, 0]) * np.clip((199 - j) / 15, 0, 1)
    return np.stack([x, y, z], axis=-1)


# TotalSegmentator IDs, atlas study IDs, source labels, and paired inferior/superior
# landmarks (mm). Attachments are approximate, referenced to the assembled skull,
# manubrium, ribs, cervical vertebrae, thyroid cartilage and hyoid.
MUSCLES = {
    1: (1595, "sternocleidomastoid_right", [-27, 1352, -19], [-66, 1511, -81]),
    2: (1573, "sternocleidomastoid_left", [15, 1353, -18], [54, 1511, -81]),
    12: (1592, "anterior_scalene_right", [-58, 1363, -56], [-42, 1442, -55]),
    13: (1570, "anterior_scalene_left", [43, 1363, -56], [19, 1442, -58]),
    14: (1593, "middle_scalene_right", [-68, 1379, -84], [-46, 1458, -61]),
    15: (1571, "middle_scalene_left", [49, 1382, -78], [22, 1458, -63]),
    16: (1594, "posterior_scalene_right", [-76, 1376, -108], [-53, 1429, -84]),
    17: (1572, "posterior_scalene_left", [64, 1381, -108], [34, 1429, -82]),
    18: (1597, "sterno_thyroid_right", [-12, 1355, -34], [-23, 1431, -8]),
    19: (1575, "sterno_thyroid_left", [-3, 1355, -34], [7, 1431, -12]),
    20: (1599, "thyrohyoid_right", [-24, 1436, -14], [-27, 1461, -9]),
    21: (1577, "thyrohyoid_left", [5, 1435, -10], [7, 1461, -6]),
}


def muscle_mesh(mask, crop, bottom, top, number):
    labels, _ = ndimage.label(mask)
    main = labels == (np.argmax(np.bincount(labels.ravel())[1:]) + 1)
    if main.sum() < 0.99 * mask.sum():
        raise ValueError("Fragmented muscle mask")
    # Resample the label field for smooth contours on the thinnest muscles.
    field = ndimage.zoom(
        np.pad(main, 2).astype(np.float32), 2, order=1, grid_mode=True, mode="nearest"
    )
    field = ndimage.gaussian_filter(field, 0.92)
    vertices, faces, _, _ = marching_cubes(field, 0.43, allow_degenerate=False)
    v = place(vertices * 0.5 + [s.start - 2.25 for s in crop])
    mesh = trimesh.Trimesh(v, faces)
    mesh = max(mesh.split(only_watertight=True), key=lambda m: m.area)
    trimesh.smoothing.filter_taubin(mesh, iterations=8)
    v = mesh.vertices
    lo, hi = np.quantile(v[:, 1], [0.02, 0.98])
    a = v[v[:, 1] <= lo].mean(axis=0)
    b = v[v[:, 1] >= hi].mean(axis=0)
    # Keep the segmented contours while registering the ends to the atlas pose.
    t = (v[:, 1:2] - a[1]) / (b[1] - a[1])
    mesh.vertices = v + (1 - t) * (bottom - a) + t * (top - b)
    # Rotate the left shoulder back into the arms-down reference. Keep the
    # superficial sternocleidomastoid outside the deeper scalene group.
    if number == 2:
        mesh.vertices += 4 * t * (1 - t) * [18, 0, 15]
    elif number in (18, 19):
        # Fit the two sternothyroid bellies into the narrower infrahyoid space.
        axis = (1 - t) * bottom + t * top
        mesh.vertices[:, 0] += 0.25 * (axis[:, 0] - mesh.vertices[:, 0])
        mesh.vertices[:, 2] -= 12 * t[:, 0] * (1 - t[:, 0])
    mesh.fix_normals()
    goal = 4800 if number <= 2 else 2400 if number <= 17 else 1650
    return simplify(mesh, goal)


def main():
    raw = gzip.decompress((OUT / "headneck_muscles.nii.gz").read_bytes())[352:]
    if (
        sha256(raw).hexdigest()
        != "ac26ed88ff943065de308951863010ae53624bfd83b2a454c4fbb1e2f8c6cc78"
    ):
        raise ValueError("Unexpected muscle masks. Review device and version drift before packing.")
    labels = np.frombuffer(raw, dtype=np.uint8).reshape((320, 320, 543), order="F")
    boxes = ndimage.find_objects(labels)
    result = []
    for number, (key, name, bottom, top) in MUSCLES.items():
        crop = boxes[number - 1]
        mesh = muscle_mesh(labels[crop] == number, crop, bottom, top, number)
        if not mesh.is_volume or mesh.euler_number != 2 or mesh.body_count != 1:
            raise ValueError(f"Unexpected muscle topology for {name}")
        if (mesh.centroid[0] > -10) != name.endswith("_left"):
            raise ValueError(f"Unexpected side for {name}")
        print(name, len(mesh.faces), mesh.bounds.round(1).tolist())
        result.append(
            {
                "ids": [f"G_FJ{key}"],
                "label": name,
                "origin": "ct-neck",
                "vertices": (mesh.vertices / 1000).round(8).tolist(),
                "faces": mesh.faces.tolist(),
            }
        )
    (BASE / "neck.json").write_text(json.dumps(result, separators=(",", ":"), allow_nan=False))


if __name__ == "__main__":
    parser = argparse.ArgumentParser()
    parser.add_argument("--segment", choices=["cpu", "mps"])
    args = parser.parse_args()
    if args.segment:
        OUT.mkdir(parents=True, exist_ok=True)
        segment(args.segment)
    main()
