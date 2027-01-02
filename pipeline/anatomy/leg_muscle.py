"""Export 74 Visible Human Female muscles in PalDawn's HRA coordinate frame.

Run from the repository root with numpy and output/native/baseline.json (the
original fitted inventory). Downloads are cached, verified and reusable offline.

Andreassen et al., Visible Human Female, Center for Orthopaedic Biomechanics,
University of Denver, 2022, https://digitalcommons.du.edu/visiblehuman/1/
DOI 10.56902/COB.vh.2022.1, CC BY 4.0 https://creativecommons.org/licenses/by/4.0/
Derived from NLM Visible Human Project imagery. enruben/human-atlas simplified
the female STL muscles. PalDawn matches the female bone surfaces and interpolates
their rotations and translations through the joints.
See pipeline/anatomy/CREDITS.md. Placement is approximate.
"""

import gzip
import hashlib
import json
from pathlib import Path
from urllib.request import urlopen

import numpy as np
import trimesh
from distal import center, target
from scipy.spatial import cKDTree
from scipy.spatial.transform import Rotation

OUT = Path("output/native")
REV = "831234cef6e6e75977f3cc9dc810ecd370e6a5c9"
BASE = f"https://raw.githubusercontent.com/slorksmo/Human-Atlas/{REV}/public/models/"
HASHES = {
    "atlas-female.json": "2ef9de67f0a0776a54225546c7f6accd0aec9902a6e402a270e76eafb92e867b",
}


def source(name):
    path = OUT / "hra" / name
    path.parent.mkdir(parents=True, exist_ok=True)
    if path.exists():
        data = path.read_bytes()
    else:
        with urlopen(URLS.get(name, BASE + name), timeout=45) as response:
            data = response.read()
    if hashlib.sha256(data).hexdigest() != HASHES[name]:
        raise ValueError(f"Unexpected source digest for {name}")
    if not path.exists():
        path.write_bytes(data)
    return data


def muscle_key(name):
    # Preserve side and individual heads, even when the source omits "head".
    words = name.lower().replace("peroneus", "fibularis").replace("(", "").replace(")", "")
    return tuple(sorted(w for w in words.split() if w not in ("of", "head")))


DENVER = (
    "https://raw.githubusercontent.com/enruben/human-atlas/4f8935a54aac1b9158cd6d9ba1da2d2f93301752/public/"
)
URLS = {
    "denver.json": DENVER + "atlases/denver-vhf.json",
    **{f"denver-{i}.gz": DENVER + f"models/denver-vhf-lod-{i}.bin.gz" for i in range(3)},
}
HASHES.update(
    {
        "denver.json": "a79158c88c49e4674075982d8a656bbc6199cf05fddf83c70c0086746da97a54",
        "denver-0.gz": "685f9cd88d59982ddde87e318d09ae579bc55cb06d5e91f3b9cf6897b58e1d33",
        "denver-1.gz": "448a87b8c8d40411402e0e83c20d9aa48fb4884e966ae1e59834968cc08afd07",
        "denver-2.gz": "ccf8b25658c76d204bf12a8af91cc38082915627bf884349350bfa116198bc0a",
    }
)


def register(x, y, transverse=None):
    # Align each long bone by its ends, then refine with rigid closest-point
    # iterations. The proximal and distal ends must never be interchanged.
    def axis(v):
        return v[v[:, 1] > v[:, 1].max() - 25].mean(0) - v[v[:, 1] < v[:, 1].min() + 25].mean(0)

    if transverse is None:
        r = Rotation.align_vectors(axis(y), axis(x))[0].as_matrix().T
    else:
        sx, sy = transverse
        r = Rotation.align_vectors([axis(y), sy], [axis(x), sx])[0].as_matrix().T
    t = center(y) - center(x) @ r
    tree = cKDTree(y)
    for _ in range(70):
        d, k = tree.query(x @ r + t)
        z = y[k]
        u, _, vt = np.linalg.svd((x - x.mean(0)).T @ (z - z.mean(0)))
        r = u @ vt
        t = z.mean(0) - x.mean(0) @ r
    err = np.percentile(d, [50, 95])
    print("bone surface distances (mm), median and p95", err.round(2))
    print(
        "rotation",
        Rotation.from_matrix(r.T).as_euler("xyz", degrees=True).round(1),
        "translation",
        t.round(1),
    )
    assert np.linalg.det(r) > 0.999 and err[1] < 10
    return lambda v: v @ r + t


def main():
    old = json.loads((OUT / "baseline.json").read_bytes())["parts"]
    hra = {p["id"]: p for p in old}
    new = json.loads(source("denver.json"))["parts"]
    blocks = [gzip.decompress(source(f"denver-{i}.gz")) for i in range(3)]

    def vertices(p):
        return (
            np.frombuffer(blocks[p["chunk"]], "<f4", 3 * p["vertexCount"], p["positions"])
            .reshape(-1, 3)
            .astype(float)
            * 1000
        )

    result = []
    for side in ("Left", "Right"):

        def bone(name, side=side):
            return vertices(next(p for p in new if p["name"] == side + " " + name))

        def original(name, side=side):
            part = hra[name] if name.startswith("VH_F_") else hra["VH_F_" + name + "_" + side[0]]
            faces = np.fromfile(
                OUT / "before" / "models" / f"female-{part['chunk']}.bin",
                "<u4",
                part["indexCount"],
                offset=part["indices"],
            ).reshape(-1, 3)
            # Sparse HRA long-bone shafts have few vertices. Subdivide their
            # existing faces for matching without changing their geometry.
            mesh = trimesh.Trimesh(target(part), faces, process=False)
            return mesh.subdivide_to_size(max_edge=5).vertices

        calf = register(
            np.vstack([bone("tibia"), bone("fibula")]),
            np.vstack([original("tibia"), original("fibula")]),
            (
                center(bone("tibia")) - center(bone("fibula")),
                center(original("tibia")) - center(original("fibula")),
            ),
        )
        # HRA models the condyles separately from the femoral shaft.
        condyles = [
            original(key)
            for key in hra
            if "condyle_of_" in key and (key.endswith("_" + side[0]) or side.lower() in key)
        ]
        assert len(condyles) == 5
        thigh = register(
            bone("femur"),
            np.vstack(
                [
                    original("femur"),
                    original("intercondylar_fossa"),
                    original("trochlear_groove"),
                    *condyles,
                ]
            ),
        )
        hip = register(
            bone("pelvis"),
            np.vstack([original(k + "_compact_bone") for k in ("ilium", "ischium", "pubis")]),
        )
        for part in new:
            if part["source_metadata"]["tissue_class"] != "Muscle" or not part["name"].startswith(side + " "):
                continue
            key = muscle_key(part["name"])
            (dest,) = [p for p in old if muscle_key(p["name"]) == key]
            if dest["id"] in ("VH_F_rectus_femoris_L", "VH_F_rectus_femoris_R"):
                continue
            assert dest.get("graft") == "bp3d-male" and part["source_metadata"]["source_sex"] == "female"
            v = vertices(part)
            # Blend through the knee and hip in the original millimetre frame.
            a = np.clip((v[:, 1:2] - 430) / 145, 0, 1)
            b = np.clip((v[:, 1:2] - 740) / 150, 0, 1)
            placed = calf(v) * (1 - a) + thigh(v) * (a - b) + hip(v) * b
            assert (placed[:, 0].mean() > 0) == (side == "Left")
            faces = np.frombuffer(blocks[part["chunk"]], "<u4", part["indexCount"], part["indices"]).reshape(
                -1, 3
            )
            result.append(
                {
                    "ids": [dest["id"]],
                    "label": part["id"],
                    "vertices": (placed / 1000).tolist(),
                    "faces": faces.tolist(),
                }
            )
    assert len(result) == len({r["ids"][0] for r in result}) == 74
    (OUT / "muscles.json").write_text(json.dumps(result, separators=(",", ":"), allow_nan=False))
    print(len(result), "muscles,", sum(len(r["faces"]) for r in result), "triangles")


if __name__ == "__main__":
    main()
