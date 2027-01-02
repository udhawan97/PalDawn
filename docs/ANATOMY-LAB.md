# Anatomy Lab — public educational preview

[Open PalDawn](https://udhawan97.github.io/PalDawn/) in a WebGL2 browser.
The selected reference streams from the site. Keep a network connection.
[Explore the body](#explore-the-body) directly without starting a local server.
Qualified anatomy and clinical reviews are pending.

## Explore the body

1. Choose **Male** or **Female** on Home. Drag to orbit, or choose **Rotate**.
   **Expand** separates the structures. **Reassemble** returns them to position.
   Reduced motion turns off automatic rotation.
2. Select an organ, pick a visible piece and choose **Isolate**. Use **Restore
   view** to see it in context or **Explore the body** for the full lab.
3. Choose **Open lung infection**. Switch between the reference, **Drawing**
   and **Air sacs · 3D** to compare scales. Select **Pneumonia** to add fluid
   to the cutaway and **Air space** to clear it. Use **Capillaries** to
   toggle the surrounding vessels. The colors, textures and fluid amount are
   illustrative.

The guided male lung view shows airways and vessels. The source lacks outer
lung surfaces. Two arterial fragments (`FJ2041` and `FJ2044`) sit below the
chest in the source coordinates. Only this guided view omits them. Both
remain accessible in the full lab. The female HRA reference includes lung segments.

### Compare female anatomy sources

Choose **Female** and open the source menu above the model.

- Open a study directly, for example the [left hand](https://udhawan97.github.io/PalDawn/?reference=female&layers=female&study=anatomy&structure=FMA9714) or [right upper arm bone](https://udhawan97.github.io/PalDawn/?reference=female&layers=female&study=anatomy&structure=FMA23130). Selecting another structure removes the original link target.
- [Full](https://udhawan97.github.io/PalDawn/?reference=female) preserves all 2,493 study meshes. It includes 1,360 pieces fitted from male anatomy.
- [Female sources only](https://udhawan97.github.io/PalDawn/?reference=female&layers=female) shows the 888 original HRA meshes plus 245 replacements from female sources. The new arm and finger bones use female CT data. Finger joint boundaries are estimated. Head, muscle, vessel and nerve coverage remains partial. Only groups with all their members are shown.
- [Original HRA](https://udhawan97.github.io/PalDawn/?reference=female&layers=hra) shows the original v1.5 inventory.

Open **Structures** on desktop or **Search** on mobile, then choose
**Study a region** to isolate a group. Rotate
the view or use **Separate the anatomy** to pull the pieces apart.
Open the [neck](https://udhawan97.github.io/PalDawn/?reference=female&layers=female&study=anatomy&structure=Region:neck),
[left shoulder](https://udhawan97.github.io/PalDawn/?reference=female&layers=female&study=anatomy&structure=Region:shoulder),
[iliac vessels](https://udhawan97.github.io/PalDawn/?reference=female&layers=female&study=anatomy&structure=Region:iliac)
or [portal vein](https://udhawan97.github.io/PalDawn/?reference=female&layers=female&study=anatomy&structure=Region:portal).
These are partial studies. PalDawn estimates deltoid divisions and vessel
boundaries. The portal branches are selected examples from a different scan
than the HRA trunks. Muscle surfaces may stop short of tendons.

In Anatomy Lab, try **Left first rib** or **Right fibularis longus**. The study
card names the source. In Full, **Rib cage** includes female bones and
male-derived costal cartilage. Open **Included source pieces** for the breakdown.
Use **Expand** to separate the pieces and **Isolate** to inspect one closely.

The fitted abdominal wall can intersect the underlying reference organs.
In the assembled view it covers digestive, urinary and lymphatic layers.
Separate the anatomy, select an organ, hide **Muscles**, use the **Organs**
preset or open the cutaway to reveal them. Use **Body surface opacity** in
the dissection controls to compare the original skin outline with the fit.

Female sources only describes the reference datasets. For example, the
[HRA brain](https://3d.nih.gov/entries/3DPX-020959?version=1) uses the Allen
reference brain resized to each body. This view excludes all of PalDawn’s
BodyParts3D fits.

The [source notes](../pipeline/anatomy/CREDITS.md) explain how the meshes
were selected and positioned. The model combines references from several
sources. Gaps and overlaps remain possible. Neither the individual assemblies
nor comparisons between them establish measurements or differences between sexes.

See the [implementation plan](plans/2027-01-01-anatomy-first.md) for remaining
coverage and review work.

## Start the local lab

Local setup is optional. On macOS, double-click **Open PalDawn.command** in the repository. On any
platform, open a terminal in `app/` and run the same launcher with one command.

```sh
npm run lab
```

Use Node.js 22.12 or newer with npm. The first launch needs Git, curl, and an
internet connection. The launcher installs missing dependencies with `npm ci`,
prepares both reference models and reading links, and checks the cached files
on subsequent launches. It opens the lab in your default browser. Keep the
terminal open and press Control+C to stop the server.

The default address is [http://127.0.0.1:4318/PalDawn/](http://127.0.0.1:4318/PalDawn/).
If the browser stays closed, open the address printed in the terminal. A busy
port makes Vite pick another local port. Saved study records stay with the
original browser and port. Stop the other server and restart to return to 4318.

## Developer checks

From `app/`, install dependencies and check both builds.

```sh
npm ci
VITE_BASE_PATH=/PalDawn/ npm test
npm run anatomy:prepare
npm run anatomy:test
VITE_BASE_PATH=/PalDawn/ npm run anatomy:build
VITE_BASE_PATH=/PalDawn/ npm run anatomy:test:browser
VITE_BASE_PATH=/PalDawn/ npm run anatomy:preview -- --host 127.0.0.1 --port 4319
```

`npm run anatomy:build` writes the full Pages preview to `app/dist-anatomy/`.
It includes both references, the [model credits](https://udhawan97.github.io/PalDawn/anatomy/ATTRIBUTION.md)
and [software notices](https://udhawan97.github.io/PalDawn/anatomy/NOTICES.txt).
The lightweight `npm run build` option writes `app/dist/` without the full viewer
or reference packs.

## Coverage and upstream parity

| Capability | Preview behavior |
|---|---|
| Male reference | All 2,234 upstream meshes; 3,432 named concepts; 15 display systems |
| Female HRA reference | 888 original meshes and 1,073 source concepts across 14 display systems including the optional pregnancy reference |
| Female sources only | 1,133 meshes and 1,501 complete study groups |
| Female with fitted layers (default) | 2,493 meshes and 3,496 concepts across 16 display systems, including the optional pregnancy reference |
| Search | Names, source concept IDs and mesh IDs; system filter; all results reachable through pagination |
| Selection | Pointer picking, keyboard-accessible search, compound concepts and every included mesh |
| Views | Orbit/zoom, front/back/side/three-quarter, isolated fit, reset, automatic rotation |
| Layers | Individual toggles, skeleton/organ/all presets; pregnancy excluded from default and All presets |
| Exploded anatomy | Assembled-to-inventory slider and nonoverlapping packing of visible pieces |
| Source context | Original IDs and source explanations; general system context labeled separately |
| Mobile | Stacked model and library/inspector, persistent panel navigation |
| Optional WebMCP | Upstream search and inspect tools with registration lifecycle cleanup |
| PalDawn learning | Explicit organ-level links into existing disease steps with their source links |
| Condition return | A condition step can open its explicitly mapped male/female source concept and return to the exact pathway; no label-based ID substitution |
| Further reading | Full MedlinePlus system directories plus 30 body-area research tracks and 162 reading topics |
| Research desk | Source-linked function explanations, comparative research questions, PubMed searches and source-ID organ locators |
| Personal reading | Persistent cross-reference queue, read/unread filters and counts, next-unread continuation, personal read marks, ordering, condition search, compact cards, Markdown export, JSON backup and scoped clear controls |
| Recall | Identify a visible mesh, reveal its name, next card; unscored self-study |
| Study list | Local ID lists per reference, validated after that inventory loads; unavailable IDs remain recoverable and are never matched by name |
| Structure resume | The last source concept ID for each reference is restored only after it validates against the loaded inventory; camera and full viewer state are not restored |
| Graphics | Physical tissue materials, soft shadows, rim selection, high/standard detail, smooth camera framing |
| Animation | Pauseable guided system tour, optional rotation, scrubbed explosion; reduced motion snaps framing and advances tour manually |
| Dissection | Visual clipping and body-surface opacity; exposed cuts are uncapped, not histology |
| Home | Interactive references, organ selector, five labeled drawings, reading search and ten condition guides with 47 steps |

A mesh may represent just part of an organ. A named concept can group many
meshes. The two references come from different sources and vary in coverage.
Neither represents every body part, variation, developmental stage or ailment.

The organ-to-lesson bridge is navigation into existing unreviewed PalDawn
content, not proof that a disease affects every constituent mesh. It uses
explicit upstream concept membership, never FMA/TA2 equivalence by label.
Structures without authored lesson links have a clear empty state and source
reading. Further-reading topics include conditions and other health topics;
they are **not hundreds of newly authored lessons or disease animations**.

From a condition, choose **Explore [structure]
in Anatomy Lab**. PalDawn selects only a recorded source anchor for the current
reference, opens that structure, and keeps the disease-step hash as the return
destination. Switching references resolves that reference's own source ID.

## Provenance and publication boundary

- Human Atlas code: ashemag, MIT; full notice at `app/src/anatomy/LICENSE`.
- BodyParts3D: Database Center for Life Science, CC BY 4.0. Current official
  license checked at <https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html>.
- Female assembly: Kristen Browne and Heidi Schlehlein, HRA / HuBMAP,
  *3D Reference Organ Set for Female v1.5*, CC BY 4.0. Source:
  <https://lod.humanatlas.io/ref-organ/united-female/v1.5/>.
- [ImliStack, Body Atlas 3D](https://github.com/ImliStack/Body-Atlas-3D/blob/e7c3f24d31997425c3a59bfab6fd5ce43bd4ac51/public/ATTRIBUTION.md)
  supplies the fitted BodyParts3D data under CC BY 4.0. PalDawn displays
  1,360 fitted pieces. It replaces 245 with female-source surfaces and
  excludes 41 from the catalog because of overlap,
  pelvic floor anatomy or uncertainty about labeling or placement.
  See [adaptation details](../app/src/anatomy/UPSTREAM.md).
- MedlinePlus: National Library of Medicine; only source titles and links,
  with source URL and retrieval date. No protected article/image copying. The research desk adds short, attributed educational summaries and authored study questions; both remain unreviewed.
- Preparation writes `output/anatomy/manifest.json` with the immutable
  upstream pins and SHA-256 hashes for every prepared file.

The public educational preview carries unreviewed materials. Qualified anatomy
and clinical review remain pending under [the project plan](PLAN.md). Neither
model is cleared for clinical use.

Runtime searches stay in memory. The reading queue, personal read marks, per-reference saved structure IDs, and last validated source concept use the preview-scoped `paldawn:anatomy-study:v1` browser record and survive reloads. The queue is shared across references; structure IDs and resume targets remain reference-specific. JSON backup schema v2 restores those scopes and continues to accept v1 backups. Scoped clear controls are separate from the Markdown reading-plan export. Removed topic, structure, or resume IDs remain recoverable or fail closed instead of being remapped by name. A failed write keeps the current in-memory study with an honest unsaved warning, and the preview joins the existing PWA update save gate.

Model data loads from the same site as the viewer. Opening a source link
contacts that external site. Build preparation downloads public GitHub snapshots
and MedlinePlus pages. The viewer adds no telemetry or accounts.

## Acceptance evidence

See the [research-desk verification notes](ANATOMY-RESEARCH-DESK.md#verification)
and [public-surface evidence](PUBLIC-SURFACE-EVIDENCE.md) for recorded checks
and known limits. Local `output/` logs are working artifacts, not distributed docs. Deterministic tests cover mesh buffers, all concept memberships,
source-ID lookup, per-system coverage, compound selections, packing, pointer
classification, optional tools, gzip decoding and default-build exclusion.
Browser rendering is separately inspected; automated tests do not constitute
medical review or physical-device performance evidence.
