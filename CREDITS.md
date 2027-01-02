# Credits & prior art

PalDawn builds on the shoulders of open source. This file lists what is
**actually used** (present in the repository/build, with provenance records)
separately from **candidates and influences** (nothing incorporated). Adoption
rules: `docs/PLAN.md` §7 and `pipeline/provenance/README.md`. Do not move an
item to "Used" before it is present, recorded, and verified.

## Original illustrations and models

PalDawn's five annotated organ drawings in `OrganPlate.tsx` and `Viscera.tsx`
and its air sac cutaway in `airSacs.ts` are original procedural illustrations.
The cutaway depicts a simplified teaching example of [gas exchange](https://www.nhlbi.nih.gov/health/lungs/breathing-benefits)
and [pneumonia](https://www.nhlbi.nih.gov/health/pneumonia). See the [design sources](docs/plans/2027-01-01-anatomy-first.md)
and separate [reference model attribution](app/src/anatomy/UPSTREAM.md).

## Used — direct npm dependencies (code, MIT/Apache-2.0)

Pinned exact versions; integrity digests in `app/package-lock.json`; one
provenance record each under `pipeline/provenance/records/`; full license
texts in `app/THIRD_PARTY_LICENSES.md`.

- react 19.2.8, react-dom 19.2.8 — © Meta Platforms, Inc. and React contributors — MIT — https://github.com/facebook/react
- three 0.185.1 — © three.js authors — MIT — https://github.com/mrdoob/three.js
- @react-three/fiber 9.7.0 — © Poimandres contributors — MIT — https://github.com/pmndrs/react-three-fiber
- @react-three/drei 10.7.8 — © Poimandres contributors — MIT — https://github.com/pmndrs/drei
- @react-three/postprocessing 3.0.5 — © Poimandres contributors — MIT — https://github.com/pmndrs/react-postprocessing
- zustand 5.0.15 — © Poimandres contributors — MIT — https://github.com/pmndrs/zustand
- vite 8.2.6 — © VoidZero Inc. and Vite contributors — MIT — https://github.com/vitejs/vite
- @vitejs/plugin-react 6.0.5 — © VoidZero Inc. and Vite contributors — MIT — https://github.com/vitejs/vite-plugin-react
- typescript 7.0.2 — © Microsoft Corporation — Apache-2.0 — https://github.com/microsoft/TypeScript
- @types/react 19.2.18, @types/react-dom 19.2.4, @types/node 26.2.0 — DefinitelyTyped contributors — MIT — https://github.com/DefinitelyTyped/DefinitelyTyped
- @playwright/test 1.62.1 — © Microsoft Corporation and Playwright contributors — Apache-2.0 — test-only browser acceptance tooling — https://github.com/microsoft/playwright

## Transitive dependency reviews

`npm run licenses` in `app/` regenerates the [inventory](app/third-party-license-inventory.json).
Installed bindings vary by platform. The published `webgl-constants@1.1.1`
artifact (via drei → detect-gpu) supplies its missing license metadata through
an MIT LICENSE file. The [scanner](app/scripts/license-inventory.mjs) records the evidence.

Vite uses [Lightning CSS 1.33.0](https://github.com/parcel-bundler/lightningcss/tree/v1.33.0)
by Devon Govett and contributors to process styles during the build.
The review covers `lightningcss`, `lightningcss-darwin-arm64`,
`lightningcss-linux-x64-gnu` and `lightningcss-linux-x64-musl` at that version.
The four npm archives match the lockfile SHA-512 values. Their LICENSE files
match the [upstream MPL 2.0](https://github.com/parcel-bundler/lightningcss/blob/v1.33.0/LICENSE)
with SHA-256 `5eba353fe5076ac3432177f8ab1cf75e3afcd0584251e37c3bfead5f447d040e`.

This review covers build-only use under [Mozilla’s guidance, Q5](https://www.mozilla.org/en-US/MPL/2.0/FAQ/).
Pages targets `app/dist-anatomy/`. The stylesheet can contain generated CSS variable
names such as `--lightningcss-light`. The build rejects Lightning CSS modules
in browser chunks and the release checks reject native bindings in the public
files. Source releases omit `node_modules`. Recheck distribution obligations
before shipping any tool code. Different artifacts or runtime use require a
fresh review. MPL-2.0 remains a review license for other packages.

## Used techniques from recorded dependencies

First Light directly uses three.js curve, tube, instancing, material, fog, and
lighting APIs; drei `MeshPortalMaterial` and line helpers; and
@react-three/postprocessing Bloom on the high tier. These ship through the
pinned packages above—no upstream example source was copied or vendored.

## Project-owned brand reference

The living mark, Royal Void / porcelain / gold / cyan palette, and passage →
arrival → response motion grammar adapt the user-supplied PalDawn animated-logo
concept received 25 August 2026. The implementation is project-authored SVG,
CSS, and Three.js code. The reference archive contributed design direction,
not a runtime dependency, third-party asset, or instruction source.

## Candidates — pinned, **nothing incorporated yet**

Reverify README/license/source at the pinned ref, create a passing provenance
record, then adopt. See `docs/PLAN.md` §7 for pins: glTF Transform (MIT),
Blender glTF-IO (Apache-2.0, used only as Blender's bundled exporter),
meshoptimizer/gltfpack (MIT), three.js SSS example patterns (MIT), BodyParts3D via the Moerman repo (code MIT /
data CC BY-SA 2.1 JP), three-mesh-bvh (MIT), Z-Anatomy models (per-object
content approval only), cyanheads PubMed client patterns (Apache-2.0).

## Clean-room influences — ideas only, no code or assets copied

Recorded per `docs/research/github-recon-evidence.md`; these projects are
unlicensed, license-ambiguous, GPL/AGPL, or simply studied as prior art:

- Human Anatomy 3D Viewer by esma-dev-studio — UX/state-pattern reference only. https://github.com/esma-dev-studio/anatomy-3d-viewer
- Open Anatomy Browser by Michael Halle — hierarchy/atlas data-model reference only. https://github.com/mhalle/oabrowser
- Z-Anatomy Blender add-ons (GPL-3.0) — workflow ideas only; no GPL source copied. https://github.com/Z-Anatomy/Blender-addons
- Cinematic Zoom by David Ronai (@makio64, MIT) — camera-channel/log-distance interpolation principles; if code is ever adapted, attribution and MIT notice land at the adaptation site. https://github.com/Makio64/threejs-cinematic-world-zoom
- Theatre.js — editor/runtime-separation boundary idea only; AGPL Studio code is never copied. https://github.com/theatre-js/theatre
- vtk.js and Kitware Glance — web medical-visualization and staged viewer vocabulary only; no dependency, source, volume, or geometry was copied. https://github.com/Kitware/vtk-js · https://github.com/Kitware/glance
- Public Three.js anatomy-viewer experiments (Anatopedia, BodyExplorer, and Open Anatomy Atlas) — layered-selection and browser-fit reconnaissance only; no source or asset was copied, and their own asset/licensing statements are not PalDawn approval. https://github.com/doruksener/anatopedia · https://github.com/JohanBellander/BodyExplorer · https://github.com/desmond9986/open-anatomy-atlas

## 3D assets

First Light uses procedural project code. The separate reference viewer uses
the datasets credited below. See [NOTICE.md](NOTICE.md).

## Original heart graphics workbench

The unpublished [heart form study](content/graphics/heart-study/README.md) is
original PalDawn artwork authored with Codex on 2026-09-07. Its editable
profiles, generated mesh, and artwork renders are CC BY-SA 4.0; generator and
viewer code are MIT. No upstream anatomy mesh or patient data was used.
Anatomical review is pending, and the pack is excluded from the public app.

## Anatomy Lab — public educational preview

The viewer adapts [Human Atlas](https://github.com/ashemag/human-atlas),
© 2026 ashemag, MIT. Its full license and adaptation details are preserved in
[the viewer source](app/src/anatomy/UPSTREAM.md).

- [Additional female geometry](pipeline/anatomy/CREDITS.md) from BoneHub,
  University of Denver, HRA v1.10, TotalSegmentator, University of Utah and
  Medical University of Vienna, plus Tingting Xie et al. (Hepatic Vessel Map),
  with joint estimates from NCI Imaging Data Commons, under CC BY 4.0.
  PalDawn registered, simplified and repacked the surfaces for educational use.
- BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.
  [Database license](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html).
- Kristen Browne and Heidi Schlehlein, Human Reference Atlas / HuBMAP,
  [*3D Reference Organ Set for Female v1.5*](https://doi.org/10.48539/HBM352.BTSQ.586)
  (2023), [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
- [ImliStack, Body Atlas 3D](https://github.com/ImliStack/Body-Atlas-3D/blob/e7c3f24d31997425c3a59bfab6fd5ce43bd4ac51/public/ATTRIBUTION.md)
  fitted male BodyParts3D geometry to landmarks on the HRA female assembly.
  PalDawn uses only the [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
  data, filters the fitted pieces and rebuilds their concept groups separately
  from HRA. The fitted positions are approximate.

Web adaptations by ashemag. The Pages build includes the
[adaptation history](https://udhawan97.github.io/PalDawn/anatomy/ATTRIBUTION.md)
and [software notices](https://udhawan97.github.io/PalDawn/anatomy/NOTICES.txt).
Qualified anatomy and clinical review remain pending.

Source reading titles/links: MedlinePlus, National Library of Medicine.
No linked medical articles or images are copied. See [Anatomy Lab](docs/ANATOMY-LAB.md).
