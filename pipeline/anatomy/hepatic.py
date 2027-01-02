"""HVM female portal vein, Center 1 case 001. See CREDITS.md.

The CT supplies a single venous tree. Segment assignments and junction cuts
are estimates from branch order and course. The study supplied no segment labels.
"""

import gzip
import json

import numpy as np
import trimesh
from distal import BASE, simplify
from scipy import ndimage
from scipy.spatial.transform import Rotation
from skimage.measure import marching_cubes
from skimage.morphology import skeletonize
from skimage.segmentation import watershed
from upper_limb import member

# Cropped CT voxel coordinates, right to left, anterior to posterior, inferior to superior.
# Cut the right anterior/posterior fork, their two subdivisions, the two VII twigs,
# and the lateral branch at the bend of the left portal vein (segment II).
FORKS = [(81, 109, 54), (60, 103, 60), (65, 143, 52), (54, 162, 58), (119, 73, 75)]
# One point per connected centreline after the cuts. Keep the shared anterior stem
# with VIII and the shared posterior stem with VI to join the HRA right portal branch.
BRANCHES = {
    "G_FJ3073": ("VIII", [(41, 73, 63), (72, 109, 61)], 4800),
    "G_FJ3074": ("V", [(37, 76, 35)], 1800),
    "G_FJ3111": ("VI", [(32, 156, 34), (74, 125, 49)], 2400),
    "G_FJ3112": ("VII a", [(33, 168, 64)], 1150),
    "G_FJ3113": ("VII b", [(31, 166, 51), (62, 150, 56)], 1800),
    "G_FJ3126": ("II", [(174, 82, 97)], 2400),
}


def portal():
    folder = BASE / "hvm"
    folder.mkdir(exist_ok=True)
    src = member(
        "19885789/files/HVM%20Dataset.zip",
        "001.nii.gz",
        6140201,
        72762,
        "1ced1ed43068ed29a980bf5aa6bb4f36b0b45e20e6e3d95e27ff9d17c995094c",
        folder=folder,
    )
    volume = np.frombuffer(gzip.decompress(src.read_bytes()), "<u2", offset=352)
    mask = volume.reshape((512, 512, 538), order="F")[91:294, 92:276, 379:481] > 0
    line = skeletonize(mask)
    points = np.argwhere(line)
    for fork in FORKS:
        line[tuple(points[np.linalg.norm(points - fork, axis=1) < 1.8].T)] = False
    labels, count = ndimage.label(line, np.ones((3, 3, 3)))
    # Grow the centreline labels through the lumen only, including all excluded branches.
    tags = np.full(count + 1, -1, dtype=np.int32)
    tags[0] = 0
    for index, (_, seeds, _) in enumerate(BRANCHES.values(), 1):
        for seed in seeds:
            if tags[labels[seed]] != -1:
                raise ValueError("HVM portal centreline changed")
            tags[labels[seed]] = index
    return watershed(np.zeros_like(mask, dtype=np.uint8), tags[labels], mask=mask)


def main():
    branches = portal()
    boxes = ndimage.find_objects(branches, max_label=len(BRANCHES))
    padded = np.pad(branches, 4)
    records = []
    for tag, (key, (segment, _, budget)) in enumerate(BRANCHES.items(), 1):
        # Pad the volume so connected pieces acquire closed end caps. Negative
        # weights on the adjacent labels leave clearance only at their cut faces.
        box = boxes[tag - 1]
        origin = np.array([axis.start for axis in box]) - 4
        region = padded[tuple(slice(a.start, a.stop + 8) for a in box)]
        local = np.where(region == tag, 1, np.where(region > 0, -0.3, 0)).astype(np.float32)
        field = ndimage.gaussian_filter(local, 1.0)
        v, f, _, _ = marching_cubes(field, 0.45, allow_degenerate=False)
        # NIfTI qform to stage axes. Anchor each subtree to its HRA portal endpoint.
        left = segment == "II"
        fork = FORKS[-1] if left else FORKS[0]
        pose = [-8, 1137, -46] if left else [-60, 1124, -76]
        v = (v + origin - fork) * [0.701171875, 0.701171875, 0.79998779296875]
        v = Rotation.from_euler("xyz", [6, 0, -5], degrees=True).apply(v[:, [0, 2, 1]] * [1, 1, -1])
        mesh = trimesh.Trimesh(v + pose, f[:, ::-1])
        trimesh.smoothing.filter_taubin(mesh, iterations=4)
        small = simplify(mesh, budget)
        # Confirm a single closed, loop-free vessel and the expected liver territory.
        x, y, z = small.center_mass
        if not (
            small.is_volume
            and small.body_count == 1
            and small.euler_number == 2
            and small.unique_faces().all()
            and small.nondegenerate_faces().all()
            and len(small.faces) == budget
            and abs(small.volume / mesh.volume - 1) < 0.02
            and (x > 0) == left
            and (y > 1127) == (segment not in ("V", "VI"))
            and (z < -91) == (segment in ("VI", "VII a", "VII b"))
        ):
            raise ValueError(f"Unexpected portal geometry for {key}")
        records.append(
            {
                "ids": [key],
                "label": f"HVM Center 1 001 · estimated {'left' if left else 'right'} portal segment {segment}",
                "origin": "hvm",
                "vertices": (small.vertices / 1000).tolist(),
                "faces": small.faces.tolist(),
            }
        )
    print(len(records), "HVM portal branches,", sum(len(r["faces"]) for r in records), "triangles")
    (BASE / "hepatic.json").write_text(json.dumps(records, separators=(",", ":"), allow_nan=False))


if __name__ == "__main__":
    main()
