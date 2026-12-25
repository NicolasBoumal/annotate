# Annotate

A scrolling, pencil-first Quarto lecture. [The main page](index.qmd) covers the opening of MATH-100 chapter 6, from subdivisions to the second fundamental theorem of calculus. The original [Darboux sums demo](test.qmd) remains at `test.html` with its interactive figure and separate handwriting.

For design decisions, open questions, deferred features and iPad feedback, see [Development notes](DEVELOPMENT.md). [AGENTS.md](AGENTS.md) explains how to keep that record current.

## Publish with GitHub Pages

In [Settings → Pages](https://github.com/NicolasBoumal/annotate/settings/pages), set **Build and deployment → Source** to **GitHub Actions** once. The [workflow](.github/workflows/pages.yml) runs on pushes to `main`. It installs dependencies from the lockfile, runs Quarto and publishes only `_site/`. Keep the generated files out of Git.

Check the [deployment run](https://github.com/NicolasBoumal/annotate/actions/workflows/pages.yml) for the published URL. To rebuild without another commit, select **Run workflow** on `main`. The expected address is [nicolasboumal.github.io/annotate/](https://nicolasboumal.github.io/annotate/).

**Anyone who can open the site can read the instructor notes.** Handwriting stays in each browser. To move annotations from a local preview to the published site, export a backup locally and import it on the new site.

## Run locally

Use Quarto, Node.js 22 or newer and Python 3. From this directory, run the following in PowerShell.

```powershell
npm.cmd ci
quarto render
python -m http.server 8000 --bind 127.0.0.1 --directory _site
```

On the computer, open the [chapter](http://127.0.0.1:8000/?mouse=1) or [test page](http://127.0.0.1:8000/test.html?mouse=1) with mouse input enabled. Omit `?mouse=1` for the normal Pencil-only page. Serve the generated `_site` directory over HTTP or HTTPS. Opening the HTML file directly can block JavaScript modules.

For a quick iPad test on a **trusted private network**, use `ipconfig` to find the computer's Wi-Fi IPv4 address. Replace the example address below with it.

```powershell
python -m http.server 8000 --bind 192.168.1.23 --directory _site
```

Open `http://192.168.1.23:8000/` on the iPad with the same substitution. This exposes the example and its notes to devices that can reach that address. Stop the server with Ctrl+C. For full Pencil sampling and offline reload on iPad, serve the contents of `_site` over **HTTPS**. A plain LAN address lacks the secure context needed for service workers and some input APIs.

## Teach

- The toolbar starts vertically on the left. Choose **••• → Placer la barre en haut** for a horizontal layout or **••• → Placer la barre à gauche** to switch back. The browser remembers the choice across lectures. The toolbar stays in view while you pinch and pan. Short windows use two columns on the left.
- The four corners next to ••• toggle **Plein écran** in browsers that support it. Use the same button to exit.
  - In Safari and Chrome on iPad, pinching to zoom can unexpectedly exit fullscreen. The toolbar also works in ordinary browser mode.
- Write on a grid with the pen or highlighter. Fingers should pan and pinch. The eraser removes whole strokes. The two arrows undo and redo changes across the chapter.
- Choose **Lasso** between the eraser and laser. Trace a freehand loop with the Pencil. Any ink inside selects that entire stroke, including dots and highlights. Drag inside the loop or on any selected stroke to move the group within the grid. Tap the selection for **Supprimer** and color choices. Mixed selections have separate pen and highlighter palettes. Each move, color change or deletion takes one undo. Tap elsewhere with the Pencil or switch tools to deselect.
- Outside the grid, the pen becomes a temporary laser. Controls such as the slider remain usable. Select the laser explicitly to point over the grid or figure controls. The toolbar remains interactive.
- Tap the insertion tool (plus between two lines), then a plus at a block boundary. The insertion buttons disappear after one use. The small − and + below each grid change its height by four rows. Occupied rows are protected.
- The ••• menu contains the annotation backup, instructor notes and Pencil diagnostics. **Notes are part of the HTML.** Everyone watching a mirrored screen sees them when you reveal them. Do not publish sensitive notes.
- On the actual iPad, compare Safari and Chrome with the same small subscripts, dots, fraction bars, fast curves and long continuous strokes. Try a resting palm, finger scrolling from inside a grid, pinching, and writing immediately after zooming. Check *Diagnostic du stylet* after a stroke. Desktop automation cannot establish Pencil latency or palm rejection.

## Keep the handwriting

The page saves one current annotated version per lecture ID in IndexedDB for each browser and origin. It saves strokes, inserted spaces and row counts. Undo history, laser trails and instructor-note visibility are temporary. If a second tab writes to the same lecture, a warning asks you to export before reloading.

At the end of class, use **Exporter une sauvegarde** and save the JSON somewhere independent of the iPad, such as iCloud Drive. Browser storage and the offline cache can both be cleared. Test **Importer une sauvegarde** in another browser. Import replaces the active annotations after confirmation and can be undone during that session. The backup needs the matching lecture source. Keep a copy of that revision as well.

For offline use, open the HTTPS lecture once, wait for **Cours disponible hors connexion** in the menu, then test a reload in airplane mode. After a rebuild, close all tabs running the old version and reopen to activate a waiting update. For rapid local editing, browser developer tools can bypass the service worker.

## Write a lesson

Put a stable `annotation-id` in the YAML header. The [Quarto filter](tools/lecture.lua) generates the outer chapter element. Keep that ID when revising a chapter so the browser can find its annotations.

```markdown
---
pagetitle: "Chapitre 6 · Intégration"
annotation-id: chapitre6
---

::: {#thm-fondamental}
## Premier théorème fondamental
Soit $f$ continue sur $[a,b]$. …
:::

::: {#preuve-fondamental .writing-space rows="12"}
:::

::: {.notes}
Commencer par un dessin.
:::

::::: {.toread}
::: {#exemple-primitive .onebox}
**Exemple.** Plusieurs primitives d'une même fonction.
:::
:::::

::::: {.toread-optional}
## Un autre exemple

…
:::::
```

### Write over a figure

Place a static image inside a prepared writing space. The four numbers in `data-grid-box` give the left offset, top offset, width and height in grid squares. This example leaves one square above and to the left of the figure and uses half the grid width.

```markdown
::: {#preuve-premier-tfa .writing-space rows="22"}
![](assets/figures/theoreme-fondamental.svg){.diagram data-grid-box="1 1 22 12" fig-alt="Accroissement de la fonction intégrale entre x₀ et x."}
:::
```

The image fits inside the box with its proportions preserved, aligned to the top left. Keep the box within the 44 columns and the initial row count. The pen and highlighter draw over the image. The eraser and lasso affect only ink. Keep the same figure and box when reusing saved strokes, as the chapter supplies the image and the backup stores the handwriting.

### Choosing stable IDs

**Keep each ID attached to the same material across revisions.** Choose a descriptive name such as `#question-raffinement`. Keep it even if you reword the question, move it or change its number. Avoid names based on paragraph text, slide numbers or position. Never reuse an old ID for unrelated material, since saved handwriting would follow it.

- Give every Quarto statement its usual label (`#def-`, `#lem-`, `#prp-`, `#thm-`, `#cor-`). Quarto generates the titles, numbers and references.
- Label `.onebox` elements by default. Labelled boxes and statements offer an insertion point automatically. An unlabelled box renders normally without an insertion point or a build warning.
- Give every prepared `.writing-space` its own ID. Each can also anchor more handwritten work.
- Leave ordinary paragraphs and section titles alone by default. Use a labelled `.block` for a paragraph or group if you want to insert a grid there during class. For planned writing under a heading, put a prepared grid directly below it.

```markdown
## Propriétés de l'intégrale

::: {#dessin-proprietes .writing-space rows="8"}
:::
```

Use `.notes` on a div or inline span for instructor material.

Required `.toread` material starts expanded with **À lire**. Optional `.toread-optional` material starts collapsed with **Lecture facultative**. Either fence may begin with a `##` heading. Omit it to show only the label. Statements and grids can go directly inside either fence. Folding preserves ink, and a link into a closed reading opens it.

[Shared math macros](assets/math-macros.html) are included before each page by [_quarto.yml](_quarto.yml). Add course commands there with KaTeX’s `\gdef` so existing formulas such as `$f \colon [a,b] \to \RR$` can be copied directly. Add new pages to the Quarto render list and the [offline manifest](tools/offline.mjs). Link to rendered `.html` paths in this default Quarto project.

New live spaces receive a random ID and store the ID of the preceding authored block or space, plus their order in that gap. Adding a prepared space later leaves existing IDs intact. A missing anchor triggers a warning instead of attaching handwriting elsewhere. A timestamp belongs to the exported backup.

Grid squares are the coordinate system. Each space is 44 squares wide, based on a 256 mm writing area and a 5.77 mm grid. CSS draws the grid independently. Each stroke stores its tool, color, width and a sequence of `[x, y, pressure, elapsedMilliseconds]` samples. [perfect-freehand](https://github.com/steveruizok/perfect-freehand) converts those samples into SVG outlines. This leaves the source strokes available for a future annotated document export.

Quarto renders formulas with KaTeX. The build bundles the drawing library, KaTeX, its fonts and both licenses locally, then generates a versioned offline cache. The lecture has no runtime CDN or server API dependency.

## Browser checks

The test suite uses installed Chrome, Playwright WebKit and a temporary loopback HTTP server. The following PowerShell commands keep the test browser in this repository's ignored build directory.

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path (Get-Location) '.quarto/browsers'
.\node_modules\.bin\playwright.cmd install webkit
npm.cmd test
```
