# Female surface conversion

[Source credits and adaptations](CREDITS.md) cover the four additional
female datasets. These are approximate educational models from several
sources. Neither surface alignment nor a passing build establishes clinical
accuracy. Some surfaces are open, and gaps and overlaps are possible.

## Distribution

The Pages build verifies the committed surface inventory and its gzip file.
It assembles the original HRA, female-only and full manifests using the same
study IDs. The 183 updated surfaces comprise 166 female replacements and
17 adjusted male fits. The second group is omitted from the female-only
manifest and its buffers. The replacement gzip is an offline input only.
It includes no voxel data. The public site serves separate reference chunks.

## Regenerate the conversion

From the repository root with Node dependencies installed in app, run the
commands below. Use Python 3.12 with the conversion packages listed below in
a separate environment. Conversion runs outside the web application.
The scripts use pinned downloads, cache them under output/native, and rebuild
the committed binary and metadata. These instructions were checked on macOS
arm64 with Python 3.12.10. Numerical libraries and gzip versions can change
the binary across platforms.

```sh
(cd app && npm run anatomy:prepare -- --alignment)
uv venv --python 3.12 output/native/py
uv pip install --python output/native/py/bin/python numpy==2.6.0 scipy==1.18.1 trimesh==5.2.6 fast-simplification==0.2.0 scikit-image==0.26.0 networkx==3.7
for step in leg_muscle distal thorax viscera pack; do
  output/native/py/bin/python pipeline/anatomy/$step.py || exit 1
done
git diff --stat -- pipeline/anatomy/surfaces.json pipeline/anatomy/surfaces.bin.gz
```

- **leg_muscle.py** matches the original Denver leg surfaces from
  enruben/human-atlas to the HRA pelvis, femora, tibiae and fibulae. The
  rotations and translations blend at each joint. Separate femoral condyles
  are included for alignment. Denver muscle bellies can end before a tendon.
- **distal.py** aligns individual BoneHub hand and foot bones and the
  mandible to the assembled pose. Alignment can use existing fitted landmarks.
  BoneHub groups the phalanges of each digit and has incomplete elbow scans.
  Those inputs cannot preserve PalDawn's individual bones and were omitted.
- **thorax.py** positions BoneHub ribs with the thoracic vertebrae and
  reposes the shoulder girdle. It also places the HRA v1.10 surfaces from
  slorksmo/Human-Atlas. The adjustment of the remaining male geometry covers
  the xiphoid, 14 costal cartilages and both great saphenous veins.
- **viscera.py** reads four pinned TotalSegmentator masks from the PyVista
  dataset and places smoothed surfaces using HRA landmarks.
- **pack.py** converts coordinates, normals and indices to the viewer's format.
  Source IDs remain in the inventory. The full manifest and female-only
  manifest are checked separately by package-anatomy.mjs.

For a new version, inspect the conversion and source licenses, review the
anatomy and check saved selections. Update the surface digest in
app/scripts/female-surfaces.mjs and prepare again. Verify the new manifest and
file digests, update the corresponding provenance records and pins, and run
the anatomy, provenance, browser and deployment checks.
