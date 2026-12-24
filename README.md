# Annotate

A scrolling, pencil-first Quarto lecture. The demo in [index.qmd](index.qmd) explores Darboux sums in French. It has two prepared writing spaces, an interactive figure and room to insert more spaces during class.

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

Open [the mouse-enabled demo](http://127.0.0.1:8000/?mouse=1) on the computer. Omit `?mouse=1` for the normal Pencil-only page. Serve the generated `_site` directory over HTTP or HTTPS. Opening the HTML file directly can block JavaScript modules.

For a quick iPad test on a **trusted private network**, use `ipconfig` to find the computer's Wi-Fi IPv4 address. Replace the example address below with it.

```powershell
python -m http.server 8000 --bind 192.168.1.23 --directory _site
```

Open `http://192.168.1.23:8000/` on the iPad with the same substitution. This exposes the example and its notes to devices that can reach that address. Stop the server with Ctrl+C. For full Pencil sampling and offline reload on iPad, serve the contents of `_site` over **HTTPS**. A plain LAN address lacks the secure context needed for service workers and some input APIs.

## Teach

- The toolbar stays at the top of the visible screen while you pinch and pan. The four corners next to ••• toggle **Plein écran** in browsers that support it. Use the same button to exit.
  - **Revisit after iPad testing.** In both Safari and Chrome, pinching to zoom in or out can unexpectedly exit fullscreen. Keep the button for now and consider removing it to free up toolbar space if it goes unused during lectures.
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

Keep a single outer `.lecture` div with a durable ID. Give each direct child `.block` and `.writing-space` its own explicit ID. Use the existing theorem or definition label for a statement.

```markdown
:::: {#chapitre-integration .lecture}

::: {#thm-fondamental .block}
Soit $f$ continue sur $[a,b]$. …
:::

::: {#preuve-fondamental .writing-space rows="12"}
:::

::: {.instructor}
Commencer par un dessin.
:::

::::
```

**For the next design discussion**, revisit how to identify prepared and live spaces when a lesson changes between lectures.

Keep these IDs when editing or reordering. New live spaces receive a random ID and store the ID of the preceding authored block or space, plus their order in that gap. Adding a prepared space later leaves existing IDs intact. A missing anchor triggers a warning instead of attaching handwriting elsewhere. A timestamp belongs to the exported backup.

Grid squares are the coordinate system. Each space is 44 squares wide, based on a 256 mm writing area and a 5.77 mm grid. CSS draws the grid independently. Each stroke stores its tool, color, width and a sequence of `[x, y, pressure, elapsedMilliseconds]` samples. [perfect-freehand](https://github.com/steveruizok/perfect-freehand) converts those samples into SVG outlines. This leaves the source strokes available for a future annotated document export.

Quarto renders formulas with KaTeX. The build bundles the drawing library, KaTeX, its fonts and both licenses locally, then generates a versioned offline cache. The lecture has no runtime CDN or server API dependency. Future polling can use Schoen Poll's results view. A private projector view would need a separate synchronized window and a presentation build that omits notes.

## Browser checks

The test suite uses installed Chrome, Playwright WebKit and a temporary loopback HTTP server. The following PowerShell commands keep the test browser in this repository's ignored build directory.

```powershell
$env:PLAYWRIGHT_BROWSERS_PATH = Join-Path (Get-Location) '.quarto/browsers'
.\node_modules\.bin\playwright.cmd install webkit
npm.cmd test
```
