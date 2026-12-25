# Annotate development notes

Last reviewed 2026-12-25. See the [README](README.md) for running, teaching with and publishing the demo. This file records the design choices behind it and what remains unsettled.

## Vision

Teach mathematics live from a single scrolling Quarto chapter on an iPad. Write a proof under its theorem, make space for a student's question, then return to an earlier calculation with the handwriting intact. Interactive figures and polls should fit into that same flow.

The benchmark is the feel of writing in Goodnotes with an Apple Pencil. Test small mathematical symbols, fast strokes and navigation during an explanation before adding more tools. [Chapter 6](index.qmd) currently runs through the second fundamental theorem of calculus. The original [Darboux demo](test.qmd) exercises the drawing tools and an interactive figure on a shorter page. The original course and its PDF workflow live separately in `../math100-private`.

## Decisions and rationale

| Decision | Why it matters in class |
| --- | --- |
| Use ordinary Quarto HTML with local KaTeX and a continuous page. Leave out slide boundaries, page breaks and separate PDF profiles. | The lecturer can scroll from a statement to a proof or a live illustration without changing modes. |
| Preserve dated pauses and lecture endings as ordinary instructor notes (`.notes`). Keep them out of headings and navigation. | The notes record how far the class got each year while the chapter remains continuous. |
| Preserve the chapter’s Quarto statement IDs, headings, references, formulas and instructor notes. Style the generated theorem elements with a blue rule, pale fill and square corners. | Quarto handles French statement titles and numbering. The same IDs anchor handwritten work. Shared KaTeX definitions keep the math portable. |
| Put the stable chapter ID in YAML as `annotation-id`. Recognize labelled Quarto statements and `.onebox` elements as insertion points automatically. | A short source file needs no outer fence or duplicate `.block` class. Grid positions survive changes to the text and statement numbering. |
| Use stable descriptive IDs for statements, prepared grids and most `.onebox` elements. Leave section titles plain. Put a prepared grid directly below a title when writing is planned. | Saved ink follows the ID through edits and reordering. Unlabelled boxes are valid and need no build warning. |
| Scope required and optional reading with `.toread` and `.toread-optional` fences. An initial level-two heading supplies an optional title. | The label stays visible even without a title. Required material starts open and optional material starts closed. A rule in the right margin marks each reading without shifting or narrowing statements. Folding preserves handwriting. Links open the relevant reading. |
| Reserve drawing, erasing and lasso gestures for the Pencil. Fingers pan and pinch. Keep the toolbar pinned to the visible viewport. | Zooming in to write a subscript should leave the tools within reach and the ink undisturbed. Mouse input is opt-in for desktop testing with `?mouse=1`. |
| Default to a vertical toolbar on the left. Offer the horizontal top layout under **•••** and remember the choice locally across lectures. | This leaves more vertical room for proofs. The left toolbar uses two columns on short screens. Switching placement preserves the reading position and active tool. |
| Allow both prepared grids in Markdown and spontaneous grids between blocks. Show insertion handles only in insertion mode. Preserve the reading position during layout changes. | The lecturer can make room for an unexpected explanation without permanent controls between paragraphs or a distracting jump. |
| Match the course grid and familiar pen and highlighter palettes. Draw the grid in CSS, independently of the ink. Only remove empty rows. | Writing stays aligned as the view changes. Shortening a grid cannot hide or discard handwriting. |
| Place static figures between the grid and the ink. The first fundamental theorem uses the left half of its proof grid. | The figure shares the 44-column coordinate system with strokes. It stays fixed when adding rows, erasing or moving ink. Short older grids expand to fit the figure on restore. |
| Erase whole strokes. A freehand lasso selects an entire stroke on even a small overlap. Keep moves within the original grid. | A fraction bar or letter moves as a unit. Dragging stops the group together at the edge. A tap offers deletion and separate pen and highlighter colors. Each edit takes one undo. |
| Use a temporary laser across the viewport. Pen and highlighter automatically point outside grids, except over interactive controls. Explicit laser mode can point over figures and grids. | A lecturer can point at a formula and still operate a slider. Laser trails never enter the saved work. |
| Work offline after the first successful cache and keep portable JSON export and import. | A network outage should not interrupt class. A backup saved off the device and the corresponding lecture source are needed to recover from device loss or cleared browser data. |

## Open questions

1. **Renamed or removed IDs.** How should we migrate deliberately retired anchors in general? Existing backups with grids under the three former chapter headings use an explicit mapping to the following statements. Avoid guessing from text or position.
2. **Fullscreen.** Keep the button for now. If the iPad gesture issue below makes it unused in class, consider reclaiming the toolbar space.
3. **Synchronization.** Is manual off-device backup sufficient over a semester? Firestore was one possibility. No provider has been chosen. Any future sync should preserve offline editing and a way to recover independently.
4. **Privacy during projection.** Is a separate synchronized audience view worth the complexity? Ordinary screen mirroring shows students anything the lecturer reveals on the iPad, even with separate public and staff builds.
5. **Reference previews.** Investigate `crossrefs-hover: true` with Quarto's minimal HTML. Test mouse hover, finger taps and Apple Pencil interaction in Safari and Chrome on iPad. Check that math renders, hidden notes stay hidden, links still open collapsed material and popup dependencies are available offline.
6. **Publishing handwriting.** Could the lecturer commit a selected JSON export per chapter and have Quarto publish it for students, including grids added in class? One proposal is to open the published snapshot read-only by default on the public site and keep editable work separate. Decide how returning students switch views and handle updates without overwriting local work. The staff site would still open the local working copy.

## Deferred work

- **Other content under ink.** Explore how to keep annotations aligned when text reflows or a figure is interactive. The current implementation supports a single static image per prepared grid.
- **Public and staff builds.** Today the public HTML includes instructor notes, hidden by default. Anyone can reveal them or read the page source. If the project moves to GitLab, plan for two builds from the same private source. The public build should strip both inline and block `.notes` entirely and exclude any source files or other published artifacts that contain them. The staff build should restrict access to staff and retain the current toggle, with notes hidden by default.

- **Print layout.** Browser printing already hides the toolbar and reclaims its space in either position. A dedicated print layout is deferred.
- **Annotated document export** is an eventual requirement. Preserve the lecture order, inserted grids and editable stroke samples so a readable document can be produced later. Today's JSON backup is for restoration.
- **Live polling** should use the existing `../schoen-poll` system. How to display its results in the lecture remains open.
- **Numbering in optional readings** is low priority. Investigate leaving optional statements unnumbered so moving or removing them cannot renumber the main text. Consider how to refer to them by name. Keep Quarto numbering everywhere for now.
- **Lasso rotation and resizing** are low priority. Moving within one grid is the agreed scope.
- **Further chapter conversion** is deferred. When the rest of the chapter is included, restore the three plain-text references to the Darboux criterion as `@lem-critere-integrabilite-darboux`. Keep that lemma at its original location. Additional course macros and any future TikZ automation can follow actual lecture needs.

## iPad feedback and checks

| Observation | Current response and next check |
| --- | --- |
| Handwriting initially looked jagged. The lecturer reported a marked improvement after smoothing. | Compare small loops, dots, corners and subscripts in Safari and Chrome. Check that the stroke looks the same during writing, after lift and after reload. |
| A fast continuous stroke sometimes looked pinched at intervals, although the eraser treated it as one stroke. | Speed-dependent pressure smoothing and curve interpolation are in place. Confirm the result on the iPad with fast sweeps and slow pressure changes. |
| Pinch gestures sometimes exit fullscreen in both Safari and Chrome on iPad. | The toolbar follows the visible viewport independently of fullscreen. Check whether ordinary browser mode suffices during a lecture. |
| Automated tests check figure alignment after resizing and reloading, with zoom emulation in Chrome. | On the iPad, mark the blue point in the first fundamental theorem figure, pinch to zoom, rotate and add rows. Check that the mark stays on the point. |
| Lasso behavior has automated coverage. Physical Pencil feel is still unverified. | Try grazing a highlight, moving a formula near a grid edge, tapping for colors and scrolling with a finger while selected. Check palm rejection and latency while zoomed. |

Before relying on a new build in class, test an offline reload and restore a recent backup in a separate browser. See the [teaching and recovery instructions](README.md#keep-the-handwriting).

## Architecture at a glance

- [Lecture filter](tools/lecture.lua) creates the chapter wrapper from YAML and turns reading fences into native HTML disclosure controls. The storage reader and renderer share the same list of anchors, including those inside folded readings.
- [Quarto configuration](_quarto.yml) renders [the chapter](index.qmd) and [the demo](test.qmd) to `_site/`. Both use [shared math macros](assets/math-macros.html). The [four SVG diagrams](assets/figures/) were compiled once from the original TikZ with LaTeX and dvisvgm using outlined fonts. The Pages build needs no TeX installation. [Vendor setup](tools/vendor.mjs) supplies local dependencies. [Offline setup](tools/offline.mjs) generates a versioned cache manifest for the [service worker](tools/sw.js). The [Pages workflow](.github/workflows/pages.yml) publishes only the rendered site on pushes to `main`.
- [Lecture controller](assets/lecture.js) manages authored and live spaces, rendering, undo/redo and saving. [Storage](assets/storage.js) validates format 1 snapshots and checks revisions so a stale tab cannot overwrite newer work. IndexedDB holds one current document per lecture ID, browser and origin. History, selections and visibility of notes are temporary.
- [Ink](assets/ink.js) processes pointer samples. A stroke stores tool, color, width and `[x, y, pressure, elapsedMilliseconds]` samples in a grid 44 squares wide. Smoothing and perfect-freehand produce SVG outlines from those samples. [Lasso](assets/lasso.js) tests painted outlines, previews translations and commits a group edit on release.
- [The demo](test.qmd) retains its original lecture and grid IDs. The storage reader maps the old `lemme-raffinement` anchor to Quarto’s `lem-raffinement` so live grids from older backups stay attached.
- [Toolbar](assets/toolbar.js) handles tool choice and viewport positioning. The placement preference lives in local storage under `annotate.toolbar`, separate from annotation backups. [Styles](assets/lecture.css) define the grid and layout. [Interactive figure](assets/figure.js) provides a working example of controls that coexist with Pencil input.
- [Browser tests](tests/) cover Chrome and Playwright WebKit. See [test setup](README.md#browser-checks). Desktop automation cannot establish physical Pencil latency or palm rejection.
