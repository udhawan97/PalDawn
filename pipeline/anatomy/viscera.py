"""Rebuild four female CT surfaces in PalDawn's HRA frame, from the repo root.

Wasserthal et al., TotalSegmentator v2.0.1, https://doi.org/10.5281/zenodo.10047292
via PyVista vtk-data/Data/whole_body_ct, https://creativecommons.org/licenses/by/4.0/.
PyVista documents s1380 as female. Only four segmentation masks are
extracted from the archive. Surfaces are smoothed and aligned to a different female
reference. The alignment is approximate and is not for clinical measurements.
"""

import json
from gzip import decompress
from hashlib import sha256
from pathlib import Path
from urllib.request import urlopen
from zipfile import ZipFile

import numpy as np
import trimesh
from scipy import ndimage
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes

OUT = Path("output/native")
REV = "5a3de12d34c24aa5dd5e5db1cbc2defebc0d4da3"
URL = f"https://raw.githubusercontent.com/pyvista/vtk-data/{REV}/Data/whole_body_ct/s1380.zip"
MASKS = {
    "esophagus": (
        "G_FJ2563",
        "0abb4561fc46f4aff93573a739342d5247efdcfe6d27f3f0b01a96ebce80bff9",
    ),
    "stomach": (
        "G_FJ2564",
        "9b7445b68a0ef346e90f416f66a3e0554090f065555703ac348426797c5bf100",
    ),
    "adrenal_gland_left": (
        "G_FJ3129",
        "ffad5812053d406829562b0185a79da0b418388d31c4d8bbcbe4b74c9f241db9",
    ),
    "adrenal_gland_right": (
        "G_FJ3130",
        "ae4a517499b52be68308d93cb6d05e90af55415c056995d0c6485b21dba3adf7",
    ),
}


def archive_path():
    path = OUT / "ct/s1380.zip"
    if not path.exists():
        path.parent.mkdir(parents=True, exist_ok=True)
        with urlopen(URL, timeout=90) as response:
            raw = response.read()
    else:
        raw = path.read_bytes()
    if sha256(raw).hexdigest() != "081e81cabe1c6ecf8aa466f81ebb0f791701649003ade1eaff0a0d8c384f4afe":
        raise ValueError("Unexpected PyVista archive")
    if not path.exists():
        path.write_bytes(raw)
    return path


def masks():
    archive = None
    for name, (_, digest) in MASKS.items():
        member = f"s1380/segmentations/{name}.nii.gz"
        path = OUT / "ct" / member
        if path.exists():
            data = path.read_bytes()
        else:
            if archive is None:
                archive = ZipFile(archive_path())
            data = archive.read(member)
        if sha256(data).hexdigest() != digest:
            raise ValueError(f"Unexpected segmentation {name}")
        if not path.exists():
            path.parent.mkdir(parents=True, exist_ok=True)
            path.write_bytes(data)
        # All four pinned NIfTI-1 files use 1.5 mm voxels in RAS order.
        mask = np.frombuffer(decompress(data), np.uint8, offset=352).reshape((320, 320, 543), order="F")
        crop = ndimage.find_objects(mask, max_label=1)[0]
        labels, _ = ndimage.label(mask[crop])
        main = labels == (np.argmax(np.bincount(labels.ravel())[1:]) + 1)
        # Five detached voxels in the right adrenal would form isolated specks.
        if mask[crop].sum() - main.sum() != (5 if name == "adrenal_gland_right" else 0):
            raise ValueError(f"Unexpected components in {name}")
        field = ndimage.gaussian_filter(np.pad(main, 3).astype(np.float32), 0.65)
        vertices, faces, _, _ = marching_cubes(field, 0.45, allow_degenerate=False)
        yield name, vertices + [s.start - 3 for s in crop], faces


def place(name, voxels):
    """RAS voxels to left/up/anterior mm. Landmarks measured on HRA 1.5."""
    i, j, k = voxels.T
    if name == "stomach":
        # Match the outlet (189,207,186) to the duodenal ampulla and the
        # cardia (155,182,242) to the esophageal impression of the liver.
        x = -13 - 1.31 * (i - 189)
        y = 1039 + 1.65 * (k - 186) + 0.33 * (189 - i) * np.clip((206 - k) / 30, 0, 1)
        z = -3 + 1.26 * (j - 207) - 0.845 * (k - 186)
    elif name == "esophagus":
        # The upper end follows the posterior tracheal wall. Keep the lower
        # end in contact with the stomach, allowing for the gap between masks.
        x = (
            32
            - 1.5 * (i - 157)
            + np.interp(
                k,
                [243, 267, 282, 307, 315, 320, 330, 354, 374],
                [0, 3, -2, 0, -2, -9, -10, -26, -33],
            )
        )
        y = 1131 + 2.2 * (k - 243)
        # The donor and HRA have different spinal curvature. Register the
        # AP centre line between the vertebral bodies and the airway.
        levels = [242, 250, 260, 275, 290, 305, 320, 328, 335, 345, 360, 374]
        centre = np.interp(k, levels, [178, 174, 163, 155, 152, 153, 156, 160, 164, 170, 175, 186])
        depth = np.interp(k, levels, [-79, -84, -87, -95, -105, -106.5, -96, -94, -88, -78, -60, -48])
        width = np.interp(
            k,
            levels,
            [0.7, 0.7, 1.05, 1.2, 1.1, 0.93, 0.67, 0.46, 0.51, 0.85, 1.15, 0.97],
        )
        z = depth + width * (j - centre) - 0.46 * (x - 2) * np.clip(1 - abs(k - 322) / 12, 0, 1)
    else:
        # Centre each gland just medial to the upper pole of its kidney.
        # HRA capsular superior extents are 1095.4 mm (L) and 1091.2 mm (R).
        if name == "adrenal_gland_left":
            centre, target = [143.34, 161.20, 232.14], [32, 1093, -98]
        else:
            centre, target = [180.21, 163.91, 221.98], [-38, 1097, -111]
        return (voxels - centre)[:, [0, 2, 1]] * [-1.5, 1.5, 1.5] + target
    return np.column_stack((x, y, z))


def main():
    surfaces = {}
    result = []
    for name, voxels, faces in masks():
        mesh = trimesh.Trimesh(place(name, voxels), faces)
        trimesh.smoothing.filter_taubin(mesh, iterations=8)
        mesh.fix_normals()
        if not mesh.is_volume or mesh.body_count != 1 or mesh.euler_number != 2:
            raise ValueError(f"Open, inverted or disconnected surface for {name}")
        surfaces[name] = mesh
        print(name, len(mesh.faces), mesh.bounds.round(2).tolist())
        result.append(
            {
                "ids": [MASKS[name][0]],
                "label": name,
                "vertices": (mesh.vertices / 1000).round(8).tolist(),
                "faces": mesh.faces.tolist(),
            }
        )

    gap = cKDTree(surfaces["stomach"].vertices).query(surfaces["esophagus"].vertices)[0].min()
    if gap > 1:
        raise ValueError("Gastroesophageal junction exceeds 1 mm separation")
    # Approximate HRA landmarks in mm. Require contact within two CT voxels.
    anchors = {
        "stomach": [-14, 1040, 0],  # duodenal ampulla
        "esophagus": [-10, 1418, -45],  # posterior to cricoid
        "adrenal_gland_left": [35, 1095, -100],
        "adrenal_gland_right": [-40, 1090, -110],
    }
    for name, point in anchors.items():
        if np.linalg.norm(surfaces[name].vertices - point, axis=1).min() > 3:
            raise ValueError(f"Check HRA alignment of {name}")
    (OUT / "viscera.json").write_text(json.dumps(result, separators=(",", ":"), allow_nan=False))


if __name__ == "__main__":
    main()
