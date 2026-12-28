# Contributing

**Never include real case material.** No names, file numbers, documents or screenshots from an actual matter, even with details removed. Build a small invented case that shows the problem.

Good first contributions:

- a wrong or awkward Hebrew term, with the term a practitioner would use
- a legal concept the case file cannot express, with a short invented example
- a drawing that is hard to read, with the case file that produced it

A defect in the general diagram engine that also appears in Archify itself belongs [upstream](https://github.com/tt-a1i/archify/issues).

## Working on the code

```bash
corepack enable
pnpm install
pnpm run test:legal
pnpm run test
```

- `archify/legal/` holds the case compiler. `case.schema.json` is the format, `model.mjs` the checks, `diagrams.mjs` the maps and `hub.mjs` the case page.
- Interface words live in `archify/legal/strings.mjs` in both languages. A test fails when one is missing.
- Layout code works left to right. `archify/renderers/shared/direction.mjs` mirrors the finished drawing. Do not add direction logic to a renderer.
- `node test/golden.mjs` must pass unchanged. It proves that left-to-right output did not move.
- After changing a file named in `archify/renderers/shared/artifact-stages.mjs`, update its hash there. After changing a schema, run `node archify/scripts/generate-validators.mjs`.

Proof status must stay computed, and the tool must never calculate a legal deadline. Changes to either will be declined.
