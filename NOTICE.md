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

**Public educational preview.** The Pages build includes two CC BY 4.0
reference datasets with web adaptations by ashemag. See the [dataset credits
and modifications](https://udhawan97.github.io/PalDawn/anatomy/ATTRIBUTION.md)
and [software notices](https://udhawan97.github.io/PalDawn/anatomy/NOTICES.txt).

- [Additional female geometry](pipeline/anatomy/CREDITS.md) from BoneHub,
  University of Denver, HRA v1.10, TotalSegmentator, University of Utah and
  Medical University of Vienna, plus Tingting Xie et al. (Hepatic Vessel Map),
  with joint estimates from NCI Imaging Data Commons, under CC BY 4.0.
  PalDawn registered, simplified and repacked the surfaces for educational use.
- BodyParts3D, © The Database Center for Life Science licensed under CC Attribution 4.0 International.
- Kristen Browne and Heidi Schlehlein, *3D Reference Organ Set for Female v1.5*
  (2023), Human Reference Atlas / HuBMAP, [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
  [Dataset DOI](https://doi.org/10.48539/HBM352.BTSQ.586).
- [ImliStack, Body Atlas 3D](https://github.com/ImliStack/Body-Atlas-3D/blob/e7c3f24d31997425c3a59bfab6fd5ce43bd4ac51/public/ATTRIBUTION.md)
  adapted male BodyParts3D geometry for the female reference. PalDawn filters
  and regroups this [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/)
  data for a separate, approximate overlay. No ImliStack code is included.

[Human Atlas](app/src/anatomy/UPSTREAM.md) viewer code is MIT licensed.
Qualified anatomy and clinical review remain pending. The lightweight build
excludes both datasets.

The separate, unpublished heart graphics workbench contains original,
unreviewed geometric artwork in `content/graphics/heart-study/`, including its
editable source and generated GLB, licensed CC BY-SA 4.0. Its renderer and
generator remain MIT. It is excluded from the public app build and does not
clear any anatomical/clinical adoption gate. See that pack's README for
attribution, reproduction, review status, and limitations.

First Light's synthetic shell, route,
corridor, portal preview, flow markers, SPD mark, and icon are generated from
project-authored code and vector markup; they are not imported asset files.

## Separate planned Z-Anatomy lineage

This older chain concerns possible Z-Anatomy derivatives only. The preview
uses the [current BodyParts3D license](https://dbarchive.biosciencedbc.jp/en/bodyparts3d/lic.html)
and includes no Z-Anatomy assets.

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
Medical guardrails). For the reading directories,
`Source: MedlinePlus, National Library of Medicine.`

## Code

Application and pipeline code is MIT — see `LICENSE`.
