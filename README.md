<p align="center">
  <a href="https://udhawan97.github.io/PalDawn/">
    <img src="app/public/icon-static.svg" width="104" height="104" alt="PalDawn: a porcelain listening tube reaching a copper disc">
  </a>
</p>

<h1 align="center">PalDawn</h1>
<p align="center"><strong>Know the body. Follow the connections.</strong></p>

Explore the body, follow how disease changes its function, and check the sources
behind each step. The local Anatomy Lab opens with interactive male and female
references. The web build includes five original organ drawings and a 3D air sac
cutaway. **Qualified medical review is pending.** Use PalDawn for study only.

<p align="center">
  <a href="https://udhawan97.github.io/PalDawn/"><strong>Open the web app ↗</strong></a>
  · <a href="docs/GETTING-STARTED.md">Getting started</a>
  · <a href="docs/releases/v0.6.2.md">v0.6.2 release notes</a>
</p>

<p align="center">
  <a href="https://github.com/udhawan97/PalDawn/actions/workflows/ci.yml"><img alt="CI status" src="https://github.com/udhawan97/PalDawn/actions/workflows/ci.yml/badge.svg"></a>
  <a href="LICENSE"><img alt="Code license: MIT" src="https://img.shields.io/badge/code-MIT-cba573.svg"></a>
</p>

## Two ways into the body

This guide describes the [anatomy-first candidate](docs/plans/2027-01-01-anatomy-first.md).
The [published site](https://udhawan97.github.io/PalDawn/) may differ.

| Start here | What you can explore | What you need |
|---|---|---|
| [Local Anatomy Lab](docs/ANATOMY-LAB.md) | Condition guides, reference anatomy, structure search and a personal reading queue | Node.js 22.12+, npm, Git and curl. The launcher prepares both models. |
| [Web build](docs/GETTING-STARTED.md) | Zoomable organ drawings, 10 condition guides with 47 steps, 162 readings across 30 areas and a private workspace | JavaScript and WebGL2 for 3D. A text voyage is available. |

The GitHub Pages build excludes the reference models and full lab viewer.
Supported browsers may offer [web-app installation](docs/GETTING-STARTED.md#install-as-a-web-app).

## Follow a condition from organ to source

Choose **Open lung infection**. In **Drawing**, trace the airways from the
trachea. Switch to **Air sacs · 3D** and compare the open air space with a
pneumonia example. **Research lens** links each step to its sources.

- **Atlas Wayfinder** searches conditions, phases and structures.
- **Plain English** and **Clinical terms** explain the same disease step at
  different depths.
- **First Light** supports saved stages, private notes, checkpoints,
  transcript comparison and study exports.
- **My condition study** lets you search private notes, resume saved steps,
  compare both explanation tracks and export selected material with sources.
- **Settings** offers reduced motion, a text voyage, caption sizing and high
  contrast.

![PalDawn web home with an organ selector, a labeled lung drawing, reading search and ten starting journeys](docs/assets/paldawn-web-introduction.png)

*The [50-condition curriculum](docs/CURRICULUM-50.md) includes ten educational
previews and forty planned entries.*

![Atlas Study Desk with local progress counts, an open-study queue, private-note markers, and exact-step actions](docs/assets/paldawn-atlas-study-desk.png)

*Actual public Study Desk rendered with fictional local sample records. The
dashed unavailable record demonstrates recovery behavior; it is not a current
medical lesson. Private notes remain on the device and are optional in export.*

## Turn a body part into a research question

1. **Explore a reference.** Select **Male** or **Female** on local Home. Choose
   an organ, **Expand** the model, then select a structure to isolate or study.
2. **Ask how it works.** Choose **Explore the body** for the full lab. Search
   for a structure or choose one of the 30 reading areas independently.
3. **Broaden the reading.** Search 162 distinct condition topics, open MedlinePlus
   sources, and follow PubMed searches into the literature.
4. **Make your own plan.** Save questions or conditions, filter read and unread
   work, continue the next unread source, then export your selected reading as Markdown.

![Anatomy Lab local preview with the research desk beside a selected reference structure and a source-linked function question](docs/assets/paldawn-research-desk.png)

*PubMed links open searches. Check individual studies before drawing
conclusions. The queue, read marks and saved structures stay in the browser
and have separate backup and clear controls.*

The male reference contains 2,234 meshes. The female assembly contains 888,
with **partial skeleton and muscle coverage**. They are not a matched pair and
do not cover every body part, variation, or ailment. A related reading suggestion
does not establish disease in the selected mesh. Source attribution remains
visible in the viewer and [candidate guide](docs/ANATOMY-LAB.md).

[Run Anatomy Lab →](docs/ANATOMY-LAB.md) ·
[Research-desk details →](docs/ANATOMY-RESEARCH-DESK.md)

## Your work and your sources

| Area | What to expect |
|---|---|
| Local work | No account or backend. Public-app preferences, First Light work, and Atlas study records use browser storage. The separate Anatomy preview stores reading and source-structure IDs locally with its own backup and clear controls. Do not enter patient or personal health data. |
| Network | Static app files load from the site. Opening an evidence or PubMed link contacts that external site. Anatomy preparation downloads public source packs and directories. No analytics SDK or runtime AI provider is used. |
| Evidence | Citations help you inspect the source. Qualified medical review remains pending. |
| Updates and backups | Export important work. Public-app updates check that open tabs can save before reloading. See the [update and recovery guide](docs/GETTING-STARTED.md#updates-and-local-work). |
| Scope | Education only. No diagnosis, personal-risk calculation, treatment selection, validated physiology, or patient-specific simulation. |

## Run locally

For both 3D references, open this checkout and double-click
**Open PalDawn.command** on macOS or run the following from `app/` on any platform.

```bash
npm run lab
```

The [launcher](docs/ANATOMY-LAB.md#start-the-local-lab) opens the lab in your
browser. Keep the terminal open while studying.

For the standard web build, run these commands from `app/` and open the address
printed by Vite.

```bash
npm ci
npm test
npm run dev
```

To check the GitHub Pages base path, use `VITE_BASE_PATH=/PalDawn/ npm test`.

Run the provenance checks from the repository root.

```bash
node pipeline/provenance/run-checks.mjs
```

[App commands and architecture](app/README.md) ·
[Troubleshooting](docs/GETTING-STARTED.md#troubleshooting) ·
[Changelog](CHANGELOG.md)

## Contribute and explore the plan

Read [CONTRIBUTING.md](CONTRIBUTING.md) and the
[evidence gate](pipeline/provenance/README.md) before proposing content or assets.
Code checks and browser acceptance do not replace qualified medical review.

- [Vision and limits](docs/VISION.md) · [Project plan](docs/PLAN.md)
- [Study Continuity](docs/STUDY-CONTINUITY.md)
- [Atlas Study Desk](docs/ATLAS-STUDY-DESK.md)
- [Curriculum 50](docs/CURRICULUM-50.md) · [Evidence navigation](docs/ATLAS-RESEARCH-LENS.md)
- [Brand and editable assets](docs/BRAND-SYSTEM.md)
- [Heart graphics workbench](docs/HEART-GRAPHICS-WORKBENCH.md) ·
  [Synthetic flow study](docs/VESSEL-FLOW-WORKBENCH.md) ·
  [Connected scene](docs/JUNCTION-SCENE-WORKBENCH.md) ·
  [Scene-pack integrity](docs/SCENE-PACK-WORKBENCH.md)—separate unreviewed studies,
  excluded from the public build.

Code is [MIT licensed](LICENSE). Upstream anatomy retains its own license and
lineage; see [credits](CREDITS.md) and [NOTICE](NOTICE.md). Future authored content
and compatible derived packs are intended for CC BY-SA 4.0, subject to adoption
review. PalDawn was formerly named Antaryaan; historical research keeps that name
where it preserves the audit trail.
