# Attribution & licensing chain

## Currently used

**Third-party code (npm dependencies).** The application in `app/` uses MIT- and
Apache-2.0-licensed npm packages (React, three.js, React Three Fiber, drei,
Zustand, @react-three/postprocessing, Vite, TypeScript, type packages), pinned
to exact versions in `app/package.json` / `app/package-lock.json`.

- Full license texts: `app/THIRD_PARTY_LICENSES.md`
- Transitive license inventory (checked against the project denylist):
  `app/third-party-license-inventory.json`
- Per-dependency provenance records: `pipeline/provenance/records/`
- Vite uses Lightning CSS 1.33.0 under MPL 2.0 during builds.
  See [build-only scope and upstream license](CREDITS.md#transitive-dependency-reviews).

**No third-party 3D anatomy assets or medical datasets are incorporated in the normal public build.**
The separate, unpublished heart graphics workbench contains original,
unreviewed geometric artwork in `content/graphics/heart-study/`, including its
editable source and generated GLB, licensed CC BY-SA 4.0. Its renderer and
generator remain MIT. It is excluded from the public app build and does not
clear any anatomical/clinical adoption gate. See that pack's README for
attribution, reproduction, review status, and limitations.

First Light's synthetic shell, route,
corridor, portal preview, flow markers, SPD mark, and icon are generated from
project-authored code and vector markup; they are not imported asset files.

## Planned / not yet incorporated

The project *intends* to derive anatomical meshes from the following chain.
**Nothing from this chain has been imported.** The statements below describe
obligations that will attach **only if and when specific, individually
approved objects land** (each with a passing provenance record):

1. **BodyParts3D** — © The Database Center for Life Science (DBCLS),
   CC BY-SA 2.1 Japan. https://lifesciencedb.jp/bp3d/
2. **Z-Anatomy** — "The libre 3D atlas of anatomy", CC BY-SA 4.0, which
   adapted and extended BodyParts3D. https://github.com/Z-Anatomy

If such objects are incorporated, the derived models and asset packs will be
distributed under **CC BY-SA 4.0** (share-alike), will retain this attribution
chain plus each object's exact source license and lineage record, and will be
listed here under "Currently used."

**Z-Anatomy is not approved wholesale.** Its repository-level CC BY-SA
declaration coexists with listed third-party models under CC BY-NC / NC-SA
terms (e.g., inner ear, kidney). Objects are approved individually; anything
whose lineage cannot be traced to a compatible license is excluded. If no
suitable object passes review, the fallback is a from-scratch, visibly
synthetic, non-anatomical engineering placeholder. v0.1.0 uses that fallback;
it does not alter the blocked status of any audited anatomy candidate.

## Content

v0.1.0 contains project-authored **engineering narration only**. It explains
the renderer and governance boundary and is explicitly not anatomical or
clinical content. Future PalDawn-authored medical-education content in
`content/` will be CC BY-SA 4.0, with
claim-level citations, and remains clearly marked as unpublished placeholder
material until reviewed by a named qualified human (see `docs/PLAN.md`,
Medical guardrails). MedlinePlus material, if used, follows MedlinePlus
content rules with the exact credit: `Source: MedlinePlus, National Library
of Medicine.`

## Code

Application and pipeline code is MIT — see `LICENSE`.


The unpublished Anatomy Lab candidate prepares separately attributed
BodyParts3D and HRA female reference packs in an ignored local directory for
review. These packs and the candidate website are excluded from `app/dist/`.
Human Atlas viewer code is MIT; its notice is preserved at
`app/src/anatomy/LICENSE`. See `docs/ANATOMY-LAB.md` and `CREDITS.md` for
source-specific attribution and pending qualified-review status.
