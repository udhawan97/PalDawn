# Female surface conversion

[Source credits and adaptations](CREDITS.md) cover the additional
female datasets. These are approximate educational models from several
sources. Neither surface alignment nor a passing build establishes clinical
accuracy. Some surfaces are open, and gaps and overlaps are possible.

## Distribution

The Pages build verifies the committed surface inventory and its gzip file.
It assembles the original HRA, female-only and full manifests using the same
study IDs. The 262 updated surfaces comprise 245 female replacements and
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
uv venv --python 3.12 output/native/ts
uv pip install --python output/native/ts/bin/python TotalSegmentator==2.18.0 torch==2.16.0 nnunetv2==2.9.2 nibabel==5.5.0 SimpleITK==2.6.0 trimesh==5.2.6 scikit-image==0.26.0
uv venv --python 3.13 output/native/mm
uv pip install --python output/native/mm/bin/python musclemap-mlx==0.5.3 nibabel==5.5.0 mlx==0.33.0 medmlx-core==0.3.15 trimesh==5.2.6 scikit-image==0.26.0
output/native/ts/bin/python pipeline/anatomy/neck.py --segment mps
output/native/mm/bin/python pipeline/anatomy/ct_muscles.py --segment
for step in leg_muscle distal thorax viscera upper_limb neck vessels ct_muscles hepatic pack; do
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
  The original BoneHub CT has incomplete elbows and grouped phalanges.
  Toe phalanges remain male-derived in Full.
- **upper_limb.py** uses the female pair 020 from Utah and QUADRA_HC test
  scan 024 (F in Demographics.xlsx) for complete arm bones. ZIP range requests
  fetch only the verified members. If a mirror lacks range support, extract
  the named files from the linked versions to output/native/arms. Proper
  rotations and uniform scales preserve handedness. Closest-point fitting
  uses the old pose as a guide. The POSE constants refine shoulder, elbow
  and wrist clearances after simplification. They are specific to this build.
  The assembled model combines different people and is unsuitable for measurements.
  For the 28 finger and thumb segments, JOINTS records estimated landmarks
  along each BoneHub digit. These were read from two orthogonal sections
  along the finger centreline in [IDC VHP-F series 1004](https://github.com/ImagingDataCommons/visible-human-derived)
  using frames 850–1039 (zero-based), with a grid pitch of 0.48828125 mm
  in plane and 1 mm axially. Approximate offset from BoneHub coordinates
  to CT grid origin in mm is (0.10, 0.15, 3.95). Each rounded cut end
  is a reconstruction. The final pose keeps adjacent segments separate.
  No raw images or demographic spreadsheets are distributed.
- **thorax.py** positions BoneHub ribs with the thoracic vertebrae and
  reposes the shoulder girdle. It also places the HRA v1.10 surfaces from
  slorksmo/Human-Atlas. The adjustment of the remaining male geometry covers
  the xiphoid, 14 costal cartilages and both great saphenous veins.
- **viscera.py** reads four pinned TotalSegmentator masks from the PyVista
  dataset and places smoothed surfaces using HRA landmarks.
- **neck.py** uses TotalSegmentator 2.18.0 with the head/neck tasks on the
  female PyVista s1380 CT. **vessels.py** uses the left internal jugular
  prediction and existing vascular labels from the same scan. The right
  jugular and internal carotid predictions were fragmented and excluded.
  The descending aorta is split at slice 243 near T12 and the common and
  external iliac arteries at slice 133. Endpoints and segment assignments
  are estimates. The HRA cardiac layer already has the descending aorta.
  When both layers are assembled, the viewer shows HRA unless the CT
  segment is selected. Separation reveals both source representations.
- **ct_muscles.py** registers shoulder and neck muscle bellies from MuscleMap
  1.4 on the Vienna CT. Six deltoid pieces come from two masks. Borders follow
  estimated directions around each humeral head. Segmentation was tested
  on Apple silicon with MPS for the neck and MLX for Vienna. The latter
  caches the pinned weights and derived mask under output/vessels/muscles.
  These offline steps download large scans and weights. Both converters
  check the resulting label digests before export. Neither is a runtime
  dependency of the website.
- **hepatic.py** uses the HVM Center 1 case 001 female portal mask. It
  separates and caps six pieces, retaining the original HRA trunks. The
  study labels are estimates based on branch course. See the source credits.
- **pack.py** converts coordinates, normals and indices to the viewer's format.
  Source IDs remain in the inventory. The full manifest and female-only
  manifest are checked separately by package-anatomy.mjs.

For a new version, inspect the conversion and source licenses, review the
anatomy and check saved selections. Update the surface digest in
app/scripts/female-surfaces.mjs and prepare again. Verify the new manifest and
file digests, update the corresponding provenance records and pins, and run
the anatomy, provenance, browser and deployment checks.
