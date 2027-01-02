# Human Atlas adaptation

Viewer helpers originate from [ashemag/human-atlas](https://github.com/ashemag/human-atlas),
commit `1c38bf35c254a891200d3cedecfd57abebe83d8d`, MIT, copyright 2026 ashemag.
The full MIT notice is preserved in [LICENSE](LICENSE).

Adapted files: `scene.tsx`, `anatomy.ts` (types and display labels only),
`explosion-layout.ts`, `model-download.ts`, `pointer-tap.ts`, `agent-tools.ts`.
Pregnancy/reference type vocabulary additionally follows upstream
`d72b4f6db42e41a8db84b1c19ff6d86ee7b65284`.

PalDawn changes: base-path-safe model URLs, dedicated study/website layouts,
reference switching, explicit organ-to-existing-lesson navigation, local session
lists, recall cards, source reading directories, physical materials, selection rim
lighting, GPU-aware shadow depth material, high/standard rendering, damped camera
framing, reduced motion, pausing hidden tabs, clipping and opacity inspection,
and guided system tours. The view animation does not simulate physiology.
No geometry deformation or invented biological motion is added.

The 3D data and upstream explanatory text are **not vendored into this directory**.
`npm run anatomy:prepare` retrieves immutable upstream model snapshots into the
ignored `output/anatomy/` directory. The public educational preview in
`app/dist-anatomy/` serves both references. The lightweight `app/dist/`
build excludes the reference data and full viewer.

Male: BodyParts3D 4.0 via `1c38bf35...`, 2,234 meshes / 3,432 concepts,
CC BY 4.0, Database Center for Life Science.
Female: HRA united-female v1.5 via `d72b4f6...`, 888 meshes / 1,073 source
nodes, CC BY 4.0, Kristen Browne and Heidi Schlehlein, HRA / HuBMAP.
This HRA assembly has partial skeletal and muscular coverage and eight
optional pregnancy meshes.
The HRA assembly derives from the National Library of Medicine’s Visible Human
Female. See the [HRA source metadata](https://cdn.humanatlas.io/digital-objects/ref-organ/united-female/v1.5/metadata.json).
In the viewer, two v1.5 vein labels follow the source node IDs and
the corresponding [v1.10 reference](https://lod.humanatlas.io/ref-organ/united-female/v1.10)
surfaces. `VH_F_superior_rectal_vein` and `VH_F_inferior_mesenteric_vein`
carry artery names and codes in the unmodified upstream data. PalDawn
uses the HRA node IDs for study links and shows the corrected vein names.
The Pages build includes `anatomy/ATTRIBUTION.md` and `anatomy/NOTICES.txt`.
Web adaptations by ashemag. Qualified anatomy and clinical review remain pending.

## Fitted layers in the female view

[ImliStack/Body-Atlas-3D](https://github.com/ImliStack/Body-Atlas-3D/blob/e7c3f24d31997425c3a59bfab6fd5ce43bd4ac51/public/ATTRIBUTION.md),
commit `e7c3f24d31997425c3a59bfab6fd5ce43bd4ac51`, supplies six additional
geometry chunks derived from BodyParts3D 4.0, © The Database Center for Life
Science. PalDawn uses only the [CC BY 4.0 data](https://creativecommons.org/licenses/by/4.0/).
ImliStack fitted bones to HRA landmarks, then used nearby bone transforms
to position soft tissues. These placements are approximations derived from
a male reference. They provide no additional female scan evidence.

PalDawn filters 41 overlapping or uncertain pieces and replaces 245 of the
1,605 remaining meshes with [female-source geometry](../../../pipeline/anatomy/CREDITS.md).
Reusing the keys preserves saved selections. The viewer removes the extraneous
ring finger bone FJ3317 from the left little finger group FMA60328 on both models.
The viewer also removes unrelated foot arteries from the two iliac groups
FMA14764 and FMA18805. The female pack assigns four additional pairs of muscles
to the muscle system, adds four regional studies and gives the main left
external iliac vein its own card. The original group FMA18886 still includes
three fitted pieces and remains exclusive to Full. The upstream files and the
ring finger group are unchanged. The prefix
`G_FJ` identifies a display key. Read `graft` and `sourcePart` for the actual
geometry source. Mixed groups show a breakdown in the study panel.

The default `atlas-female-fitted.json` includes 2,493 meshes and 3,496 concepts.
The 1,360 remaining male fits are packed into separate buffers. The
`atlas-female-only.json` inventory uses the first 14 buffers, including 888
original HRA meshes and 245 female additions. It retains only the 1,501
complete groups. Original HRA uses the same ten source buffers as before.
The [conversion guide](../../../pipeline/anatomy/README.md) describes regeneration.

## Reading and integrity

MedlinePlus titles and links are refreshed by `prepare-anatomy-reading.mjs`.
No linked article text, images, treatment advice, A.D.A.M. material or ASHP
monographs are copied. Each directory retains its source URL and retrieval date.
The complete prepared pack has a SHA-256 file manifest. Source conditions are
system-level further reading, not mesh-specific disease assertions.
