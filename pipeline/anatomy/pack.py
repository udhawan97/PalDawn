"""Rebuild data for the pinned female additions. CI and the viewer use only the packed result."""

import gzip
import json
from collections import Counter
from hashlib import sha256
from pathlib import Path

import numpy as np
import trimesh

BASE = Path("output/native")
OUT = Path("pipeline/anatomy")


def build():
    payload = bytearray()
    inventory = {}
    for stem, origin in [
        ("muscles", "denver"),
        ("distal", "bonehub"),
        ("viscera", "ct"),
        ("thorax", None),
        ("upper_limb", None),
        ("neck", None),
        ("vessels", None),
        ("ct_muscles", None),
        ("hepatic", None),
    ]:
        for row in json.loads((BASE / (stem + ".json")).read_bytes()):
            (key,) = row["ids"]
            assert key not in inventory and key.startswith("G_FJ")
            vertices = np.array(row["vertices"], dtype="<f4")
            faces = np.array(row["faces"], dtype="<u4")
            assert np.isfinite(vertices).all() and faces.max() < len(vertices)
            mesh = trimesh.Trimesh(vertices, faces, process=False)
            assert mesh.volume > 0 and mesh.bounds[1, 1] < 1.7
            normals = np.rint(mesh.vertex_normals.clip(-1, 1) * 32767).astype("<i2")
            start = len(payload)
            payload.extend(vertices.tobytes())
            payload.extend(normals.tobytes())
            payload.extend(bytes(-len(payload) % 4))
            indices = len(payload)
            payload.extend(faces.tobytes())
            inventory[key] = {
                "graft": row.get("origin", origin),
                "sourcePart": row["label"],
                "positions": start,
                "normals": start + vertices.nbytes,
                "indices": indices,
                "vertexCount": len(vertices),
                "indexCount": faces.size,
                "bounds": mesh.bounds.tolist(),
            }
    assert Counter(p["graft"] for p in inventory.values()) == {
        "denver": 74,
        "bonehub": 107,
        "utah": 2,
        "vienna": 18,
        "ct": 16,
        "ct-neck": 13,
        "hvm": 6,
        "hra-1.10": 9,
        "bp3d-male": 17,
    }
    data = gzip.compress(payload, compresslevel=6, mtime=0)
    (OUT / "surfaces.bin.gz").write_bytes(data)
    (OUT / "surfaces.json").write_text(
        json.dumps(
            {"sha256": sha256(data).hexdigest(), "parts": inventory},
            separators=(",", ":"),
            sort_keys=True,
        )
        + "\n"
    )
    print(len(inventory), "updates, compressed bytes", len(data))


if __name__ == "__main__":
    build()
