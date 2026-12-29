# What this fork changes

Archify Legal is an unofficial fork of [Archify](https://github.com/tt-a1i/archify) 3.5.0 (commit `e34325a0`), licensed under the Apache License 2.0. It is not affiliated with or endorsed by the Archify project. "Archify" is used only to say where the code comes from.

This file is the notice of modified files that section 4(b) of the license asks for. The full history is in Git.

## Added

- `legal/` and `bin/legal.mjs`: the case file format, its checks, the diagram compiler and the case page
- `renderers/shared/direction.mjs` and `assets/rtl/`: right-to-left scenes, with the Heebo font under the SIL Open Font License 1.1
- `locales/he.json`: the Hebrew interface
- `references/legal-*.md`

## Modified

- `SKILL.md`: rewritten for legal work. The original guidance is in `references/archify-core.md`, without the explainer and update sections.
- `renderers/shared/cli.mjs`, `utils.mjs`, `svg-bake.mjs`, `artifact-stages.mjs` and `renderers/timeline/render-timeline.mjs`: right-to-left publication, eleven more icons, Hebrew text measurement and day-first dates
- `schemas/`: an optional `meta.direction` and the new icon names. `renderers/shared/generated-validators.mjs` is regenerated from them.
- `locales/manifest.json`: lists Hebrew
- `delta/architecture-delta.mjs`: a comparison reports a change of direction
- `story/messages.json`, `story/story-stage-html.mjs`: Hebrew wording for the story player
- `delta/architecture-delta.mjs`, `story/story-stage-html.mjs`, `story/story-svg.mjs`, `pr/story-svg.mjs`: Hebrew text gets the bundled font
- `bin/archify.mjs`: the check for new Archify releases is off unless `ARCHIFY_UPDATE_CHECK_DISABLED=0` is set
- `package.json`

English legal maps use the Heebo typeface, which `bin/legal.mjs` asks for. Any other left-to-right diagram stays byte for byte what Archify 3.5.0 produces. `test/golden.mjs` checks this.

## Removed from the repository

The Archify website, benchmarks, experiments, community directory, integrations, translated READMEs, release tooling and their tests. They describe or publish the original project.

## Taking a newer Archify release

```bash
git remote add upstream https://github.com/tt-a1i/archify.git
git fetch upstream
git merge upstream/main
```

Delete again any removed folder that the merge brings back. Then run `node archify/scripts/generate-validators.mjs` and `npm test`. The right-to-left layer stops with a clear error when a viewer statement it adjusts has changed.
