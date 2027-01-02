# Start studying with PalDawn

[Open PalDawn](https://udhawan97.github.io/PalDawn/) in a WebGL2 browser.
Choose **Male** or **Female** and wait for the selected reference to load.
Use **Expand** to separate its pieces and **Reassemble** to put them back.
Keep an internet connection for model data. No installation is required.

Choose **Female** and use the source menu above the model.
**Full** includes supplemental male-derived layers. [Female sources only](https://udhawan97.github.io/PalDawn/?reference=female&layers=female)
shows female reference anatomy without those layers. **Original HRA** restores
the initial 888-piece reference. Placements across datasets are approximate.

## Start with an organ

On Home, select the lungs, heart, pancreas, brain or kidneys. Choose **Drawing**,
then **Enlarge** and **Hide labels** to test yourself. Search the 162 readings
across 30 areas by entering a term such as *insulin*.

Choose **Open lung infection** and switch between **3D model**, **Drawing** and
**Air sacs · 3D**. Compare the air space with a pneumonia example, then
follow the steps in **Plain English** or **Clinical terms**. Open
**Research lens** to trace a step to its sources.

**Browse conditions** includes ten guides with 47 steps in total and forty
planned entries. **My study** opens saved condition and First Light work.
Start First Light with **Begin the voyage** or, with reduced motion,
**Enter step mode**.

Open **My condition study** from the starting-journeys rail or **My study** to search local condition work,
filter saved/open/studied steps, continue the next open saved step, browse exact
authored pathways by body structure, or search the bundled evidence library.
Complete-study export excludes private notes until you opt in.

The drawings and cutaway are illustrative. Qualified review is pending.
Use them for study only.

## Study with reference anatomy

Drag the model or choose **Rotate**. Select a visible piece to isolate it.
For keyboard access, choose **Explore the body** and search for a structure by
name or source ID. See the [Anatomy Lab guide](ANATOMY-LAB.md) for controls,
coverage limits and optional local development.

The research desk offers **How it works**, **Conditions**, and a reading queue.
Choose any area; use **Locate** only where the current reference has a mapped
source concept. Suggestions can describe a broader system instead of the exact
selected structure, and are labeled accordingly.

Save the questions or topics you want to investigate. Turn on search across all
areas to search all 162 reading topics. Use compact cards or **Focus on
research** for more reading space. The queue, read marks, saved source IDs, and
last validated selection persist locally across reloads and reference switches.
Use the separate JSON backup for restoration; Markdown is a readable plan, not
an import file. Source links and PubMed searches open external websites.

## Install as a web app

There is no native macOS, Windows, Linux, iOS, or Android installer.
Open **Settings → Installation help** in the public app. Your browser decides
whether to offer **Install App** or **Add to Home Screen**. Installation is
optional; the browser version remains available. The app cannot guarantee
installation support on every browser or device.

The [v0.6.2 release notes](releases/v0.6.2.md) describe the release scope. After
the exact-commit gate publishes v0.6.2, its GitHub Release page provides source
ZIP/tar archives. Reference-model packs are prepared separately. There is no native signing,
notarization, or installer checksum to verify for this source-only release.

## Updates and local work

The public app stores preferences and First Light learner work in browser
storage, with no account or server backup. Use its study export or validated
local backup before switching browsers, removing site data, or uninstalling a
web app. Do not enter patient or personal health data.

When offered, **Update and reload open tabs** checks that every open PalDawn
tab can save. If saving fails, the update pauses. If the open tab set changes
after activation has committed, the app freezes and asks you to close every
PalDawn tab and reopen. Follow that instruction rather than repeatedly retrying.
An older tab's **Update now** request is vetoed because it cannot confirm that
memory-only work is saved: copy or save its work, then close and reopen.

A waiting update may also activate after all PalDawn tabs close. Browser storage
is not a backup. Removing the web app and clearing its site data are separate
browser actions; export first and consult your browser's controls.

## Troubleshooting

| What you see | Next step |
|---|---|
| 3D is preparing for more than ten seconds | Choose **Continue without 3D**. Your local study data is unchanged. |
| 3D unavailable or WebGL recovery | Choose **Use text voyage**. The disease guides also remain available without the scene. |
| Motion feels uncomfortable | Open Settings and enable reduced motion; choose text voyage or stage controls. |
| Reference unavailable | Check the connection and retry. Switch to **Drawing** where available, or use **Text study** in the lab when 3D is unavailable. |
| A structure has no lesson/locator | Coverage is incomplete. Browse an independent research area or source directory; the viewer does not invent a mapping. |
| Anatomy study work is missing | Restore a JSON Anatomy backup from **Saved Anatomy study & backup**. Markdown reading plans cannot be imported. If storage was blocked, export before reloading. |
| Local build fails | Use Node.js 22.12+, run `npm ci` in `app/`, then the documented test command. Keep the first error when reporting a problem. |

[Report a reproducible problem](https://github.com/udhawan97/PalDawn/issues).
Include the browser, the action, and the visible error; exclude patient data,
private notes, and credentials. See [app commands](../app/README.md) for development.
