"""Female CT vessel surfaces. Registration and segment boundaries are approximate."""

import json
from gzip import decompress
from hashlib import sha256
from zipfile import ZipFile

import numpy as np
import trimesh
from neck import place
from scipy import ndimage
from scipy.interpolate import PchipInterpolator
from scipy.spatial import cKDTree
from skimage.measure import marching_cubes
from viscera import OUT, archive_path

# CT slice, CT column and row, then corresponding atlas left/up/front mm.
# Register the descending aorta to the HRA arch, hiatus and iliac outlets.
# Split at T12 and the pelvic branches, ending near the inguinal ligament.
AORTA = [
    (163, 150, 180, 4, 965, -58),
    (180, 150, 182, 10, 1006, -58),
    (215, 153, 173, 17, 1093, -84.4),
    (243, 164, 161, 33, 1176, -109),
    (275, 177, 147, 31, 1237, -119),
    (307, 172, 141, 21, 1296, -112),
    (326, 167, 142, 20, 1323, -106),
]
PELVIS = {
    "iliac_artery_left": [
        (75, 112, 186, 49, 828, -25),
        (102, 125, 165, 66, 860, -47),
        (133, 134, 168, 53, 903, -57),
        (149, 141, 171, 30, 936, -61),
        (165, 146, 178, 11, 966, -59),
    ],
    "iliac_artery_right": [
        (74, 201, 194, -62, 827, -27),
        (102, 190, 173, -74, 860, -43),
        (133, 172, 169, -60, 904, -54),
        (149, 160, 179, -31, 937, -53),
        (163, 154, 180, -4, 966, -56),
    ],
    "iliac_vena_left": [
        (68, 116, 184, 28, 803, 0),
        (90, 124, 173, 41, 835, -37),
        (112, 128, 155, 51, 864, -70),
        (130, 136, 156, 48, 888, -73),
    ],
    "iliac_vena_right": [
        (68, 196, 191, -47, 803, -4),
        (90, 191, 177, -54, 835, -35),
        (112, 188, 159, -60, 864, -69),
        (130, 180, 161, -56, 888, -67),
    ],
}


def register(vertices, anchors):
    k, i, j, x, y, z = np.array(anchors, dtype=float).T
    # Correct pose with smooth translations per plane. Use the 1.5 mm pitch
    # and a uniform in-plane adjustment for aortic clearance at the spine.
    offset = np.stack([x + 1.5 * i, y, z - 1.5 * j], axis=1)
    out = PchipInterpolator(k, offset)(vertices[:, 2])
    out[:, 0] -= 1.5 * vertices[:, 0]
    out[:, 2] += 1.5 * vertices[:, 1]
    if anchors is AORTA:
        centre = PchipInterpolator(k, np.column_stack((x, z)))(vertices[:, 2])
        out[:, [0, 2]] = centre + 0.88 * (out[:, [0, 2]] - centre)
    return out


def upper(vertices, name):
    i, j, k = vertices.T
    # Open ends of the two HRA caval branches and the subclavian outlets.
    if name == "brachiocephalic_vein_left":
        return np.column_stack(
            (
                16 - (i - 149) * 1.35,
                1366 + 1.85 * (k - 352),
                -62 + 1.20 * (j - 188) - 0.26 * (i - 149),
            )
        )
    if name == "brachiocephalic_vein_right":
        return np.column_stack(
            (-38 - 1.32 * (i - 182), 1337 + 1.95 * (k - 340), -62 + 1.35 * (j - 190))
        )
    if name == "subclavian_artery_right":
        return np.column_stack(
            (
                -26 - 1.65 * (i - 178),
                1356 + 1.38 * (k - 353),
                -70 + 1.5 * (j - 186) - 0.10 * (i - 178),
            )
        )
    # Ease into the same cervical frame as the neck muscles above the clavicle.
    points = place(vertices)
    if name.startswith("common"):
        points[:, 0] -= np.interp(k, [354, 365, 375, 389], [14, 14, 13, 0])
        points[:, 1] -= 3
        points[:, 2] -= np.interp(k, [354, 365, 373, 389], [31, 13, -1, 0])
        return points
    delta = [-9, 7, -23]
    return points + np.clip((389 - k) / 31, 0, 1)[:, None] * delta


def surfaces(archive):
    def mask(name):
        data = decompress(archive.read(f"s1380/segmentations/{name}.nii.gz"))
        return np.frombuffer(data, np.uint8, offset=352).reshape((320, 320, 543), order="F")

    # The mask also includes the arch and ascending limb. Keep the
    # posterior descending component up to the last separate axial slice.
    aorta = mask("aorta")
    yield 1932, "aorta", aorta[:, :, 163:243], 163, AORTA
    yield 1931, "aorta", aorta[:, :168, 243:327], 243, AORTA
    for name, common, external, low in [
        ("iliac_artery_left", 3464, 3466, 75),
        ("iliac_artery_right", 3565, 3567, 74),
    ]:
        artery = mask(name)
        yield common, name, artery[:, :, 133:], 133, PELVIS[name]
        yield external, name, artery[:, :, low:133], low, PELVIS[name]
    for name, key in [("iliac_vena_left", 3484), ("iliac_vena_right", 3568)]:
        yield key, name, mask(name)[:, :, 68:131], 68, PELVIS[name]
    for name, key in [
        ("brachiocephalic_vein_left", 3482),
        ("brachiocephalic_vein_right", 3583),
        ("subclavian_artery_right", 3579),
    ]:
        yield key, name, mask(name), 0, None
    yield (
        3564,
        "common_carotid_artery_right",
        mask("common_carotid_artery_right")[:, :, 356:],
        356,
        None,
    )
    # Only the left internal jugular mask is continuous in this inference.
    labels = decompress((OUT / "neck/headneck_bones_vessels.nii.gz").read_bytes())[352:]
    if (
        sha256(labels).hexdigest()
        != "edee160cd2d0c83d17c88c85e83190b05f1b4e5bf9b69be616a62b16e735de45"
    ):
        raise ValueError("Check the s1380 neck predictions before exporting")
    data = np.frombuffer(labels, np.uint8).reshape((320, 320, 543), order="F")
    yield 3485, "internal_jugular_vein_left", data == 12, 0, None


def main():
    result = []
    meshes = {}
    with ZipFile(archive_path()) as archive:
        for key, name, mask, first, anchors in surfaces(archive):
            crop = ndimage.find_objects(mask, max_label=1)[0]
            binary = mask[crop]
            if key == 1931:
                # The anterior edge of this crop also clips the ascending limb.
                labels, _ = ndimage.label(binary)
                binary = labels == np.bincount(labels.ravel())[1:].argmax() + 1
                if binary.sum() != 19690:
                    raise ValueError("Unexpected descending aorta")
            if ndimage.label(binary)[1] != 1:
                raise ValueError(f"Disconnected {name}")
            field = ndimage.gaussian_filter(np.pad(binary.astype(np.float32), 3), 0.68)
            v, f, _, _ = marching_cubes(field, 0.43, allow_degenerate=False)
            voxels = v + [s.start - 3 for s in crop] + np.array([0, 0, first])
            points = register(voxels, anchors) if anchors else upper(voxels, name)
            mesh = trimesh.Trimesh(points, f)
            trimesh.smoothing.filter_taubin(mesh, iterations=8)
            mesh.fix_normals()
            if not mesh.is_volume or mesh.body_count != 1 or mesh.euler_number != 2:
                raise ValueError(f"Open, inverted or disconnected vessel {key}")
            meshes[key] = mesh
            result.append(
                {
                    "ids": [f"G_FJ{key}"],
                    "label": name,
                    "origin": "ct-neck" if key == 3485 else "ct",
                    "vertices": (mesh.vertices / 1000).round(8).tolist(),
                    "faces": mesh.faces.tolist(),
                }
            )
    for a, b in [
        (1931, 1932),
        (1932, 3464),
        (1932, 3565),
        (3464, 3466),
        (3565, 3567),
        (3482, 3485),
        (3579, 3564),
    ]:
        gap = cKDTree(meshes[a].vertices).query(meshes[b].vertices)[0].min()
        if gap > 3:
            raise ValueError(f"Vessel junction {a}/{b} exceeds two voxels ({gap:.2f} mm)")
    (OUT / "vessels.json").write_text(json.dumps(result, separators=(",", ":"), allow_nan=False))
    print(len(result), "vessels,", sum(len(m.faces) for m in meshes.values()), "triangles")


if __name__ == "__main__":
    main()
