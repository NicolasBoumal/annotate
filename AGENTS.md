# Working on Annotate

Read [DEVELOPMENT.md](DEVELOPMENT.md) before making design or implementation changes. Use [README.md](README.md) for the current teaching workflow, build and test commands. This standalone experiment uses MATH-100 as a reference. Keep work in this repository unless asked to change another one.

## Keep the design record current

- When a decision changes, update the relevant entry and its rationale in the same change. Move resolved questions and completed features out of the open or deferred lists. Update the review date when revising the record.
- Record new instructor feedback, unresolved questions and ideas explicitly left for later. Distinguish user decisions from proposals, observed iPad behavior from automated checks, and implemented fixes from confirmed results.
- Keep the record concise and current. Capture the outcome of a discussion without retaining its transcript. Use the README for instructions that users need to run or teach with the app.
- If the code and notes disagree, check the relevant source and tests. Flag any unresolved discrepancy rather than silently treating a prototype choice as a settled requirement.

## Verify changes

Keep the French interface and Pencil-first workflow in mind. For behavior changes, add or update appropriate tests and run `npm.cmd test` on Windows with the [local browser setup](README.md#browser-checks). Report which checks ran and any remaining iPad checks. For documentation-only edits, check the links and claims against the repository.

Edit the Quarto source, assets or build scripts directly. The build regenerates `_site/` and `assets/vendor/`. When adding runtime files, check Quarto resources and offline availability. When changing stored annotations, account for existing backups and test recovery.
