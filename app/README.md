# PalDawn app — anatomy-first educational preview

The app is a static WebGL2 learning experience built with the locked
Vite + React + TypeScript + Three.js + React Three Fiber + drei + Zustand +
postprocessing stack.

The [web preview](https://udhawan97.github.io/PalDawn/) combines interactive
male and female reference models with five
zoomable organ drawings, a 3D air sac cutaway, ten guides across 47 steps,
and search across 162 readings in 30 areas. Qualified review is pending.

## Start here

Use Node.js 22.12+ with npm. For the local [Anatomy Lab](../docs/ANATOMY-LAB.md),
run `npm run lab` from this directory with Git and curl installed. The launcher
prepares the male and female references and opens a browser. The lightweight
`dist/` build excludes the reference files and full Anatomy Lab viewer.

For web development, run `npm ci` first. The [getting-started guide](../docs/GETTING-STARTED.md)
covers study, installation, updates and troubleshooting.

## Living-instrument visual system

The atlas uses a light drawing surface, dark navigation and teal selection
controls. The animated PalDawn logo and First Light retain the original
instrument styling. See [the brand guide](../docs/BRAND-SYSTEM.md) for
icon-generation and reduced-motion guidance.

Editable vector masters live in `public/icon.svg`, `public/icon-static.svg`,
`public/icon-app.svg`, `public/icon-maskable.svg`, and
`public/paldawn-social.svg`. PNG icons and the social card are generated
derivatives; do not hand-edit them.

## Commands

| Command | Purpose |
|---|---|
| `npm run lab` | Check or prepare both local references and open the lab in a browser |
| `npm run dev` | Start the Vite development server |
| `npm run typecheck` | Check app and Vite configuration types |
| `npm run build` | Build the lightweight version in `dist/` |
| `npm test` | Type-check, build, validate journey/release invariants, and enforce the gzip budget |
| `npm run preview` | Serve the lightweight build locally |
| `npm run anatomy:prepare` | Download and verify separate local reference packs; requires Git and curl |
| `npm run anatomy:dev` | Start the full viewer after preparation |
| `npm run anatomy:test` | Validate reference mappings, research content contracts, and exclusion from the lightweight build |
| `npm run anatomy:build` | Build the Pages educational preview in `dist-anatomy/` |
| `npm run anatomy:preview` | Serve the Pages build locally |
| `npm run anatomy:test:browser` | Run the anatomy browser suite against `dist-anatomy/` |
| `npm run licenses` | Rebuild the transitive dependency license inventory |
| `npm run graphics:dev` | Open the separate local heart, flow, connected-junction and scene-pack studies |
| `npm run graphics:verify` | Check generated geometry, deterministic frames, playback and public-build exclusion |
| `npm run graphics:build` | Build the four development workbenches in `dist-graphics/` |
| `npm run graphics:test` | Run the Chromium/WebKit workbench suite |

Use `npm ci`, not `npm install`, for a clean verification run.

The [connected-scene guide](../docs/JUNCTION-SCENE-WORKBENCH.md) covers the
synthetic Y fixture, shared teaching clock, inspection return and delayed-scene
recovery. The [scene-pack guide](../docs/SCENE-PACK-WORKBENCH.md) covers P3
integrity, bounded loading and the pending asset-review dossier. These workbenches use no learner storage and remain excluded from
the public build.

## Release architecture

- `src/data/diseases.ts` defines the WHO-ranked condition library, claim-level
  source routing, affected systems, and the eleven-stage diabetes journey.
- `src/ui/AnatomyFigure.tsx` connects the organ selector to the drawings and
  view controls. `src/anatomy/ReferenceViewer.tsx` loads the selected 3D model.
- `src/data/conditionGuides.ts` links organ function, disease changes and
  observation prompts to a source for each guide.
- `src/scene/SceneCanvas.tsx` keeps the WebGL dependency graph lazy so the
  interface and recovery path load independently from the detailed scene.
- `src/ui/DiseaseExplorer.tsx` provides the condition rail, explanation-depth
  control, organ labels, evidence links, timeline, keyboard navigation, and
  in-app how-to guide.
- `src/ui/AtlasStudyDesk.tsx` provides local study filtering, note search,
  system-first navigation, complete export, and cross-condition evidence lookup.
- `src/state/atlas.ts` keeps disease navigation separate from First Light's
  persisted learner state.
- `src/data/p0-journey.json` defines the bounded five-stage voyage and its
  reduced-motion route.
- `src/journey/route.ts` produces the immutable normalized route lookup.
- `src/scene/VoyageScene.tsx` consumes that route for camera ownership,
  guide geometry, corridor sweep, portal, lighting, and runtime telemetry.
- `src/scene/FlowField.tsx` samples the route in the vertex shader using
  static per-instance attributes plus uniform time; it performs no per-frame
  CPU matrix updates.
- `src/ui/FlightDeck.tsx` owns the accessible HTML controls, living-mark
  introduction, SPD narration, transcript, settings, disclosure, and
  emergency-services safety line.
- Zustand stores keep journey state, comfort settings, and sampled telemetry
  separate.
- The Foundation continuity waves persist only allowlisted display preferences,
  one bounded First Light resume position, known stage IDs, bounded private
  notes, and personal checkpoints under versioned local keys. They add no
  account or backend.
- `public/sw.js` is a first-party same-origin offline shell. Its generated asset
  manifest includes the lazy 3D chunks. Learners control update activation.
- The accessible HTML layer also provides stage deep links, transcript and local
  diagnostics exports, a text-only voyage, keyboard help, local-data controls,
  fullscreen support, background pausing, a completion summary, and a private
  learner workspace with validated backup replacement.

Quality tiers use 750 / 2,000 / 4,000 analytic markers and DPR 1 / 1.25 /
1.75. `auto` is a small device heuristic, not a validated performance claim.
Formal measurements belong in `../docs/performance/`.

## GitHub Pages

The Pages workflow targets `dist-anatomy/` at `/PalDawn/`. Run the
[developer checks](../docs/ANATOMY-LAB.md#developer-checks) to verify the
lightweight build first, then prepare and test the browser preview. Model
data streams separately from the app shell. The 3D references need a network connection.

## Licensing

See [reference attribution](src/anatomy/UPSTREAM.md) for the CC BY 4.0 datasets.
Application code is MIT licensed. Direct dependency notices are in
`THIRD_PARTY_LICENSES.md`; the transitive inventory is
`third-party-license-inventory.json`; dependency provenance records live in
`../pipeline/provenance/records/`.
