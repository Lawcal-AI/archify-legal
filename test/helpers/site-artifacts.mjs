import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../../', import.meta.url));
let root;

export function fixtureRoot() {
  if (!root) {
    root = fs.mkdtempSync(path.join(os.tmpdir(), 'archify-fixtures-'));
    process.on('exit', () => fs.rmSync(root, { recursive: true, force: true }));
  }
  return root;
}

// Render a bundled example, or an Explainer fixture, once per suite.
export function siteArtifact(relative) {
  const output = path.join(fixtureRoot(), relative);
  if (fs.existsSync(output)) return output;
  fs.mkdirSync(path.dirname(output), { recursive: true });
  const name = path.basename(relative, '.html');
  const explainer = relative.startsWith('cases/explainer/');
  const source = explainer ? `test/fixtures/explainer-cases/${name}.archify.md` : `archify/examples/${name}.json`;
  const input = path.join(path.dirname(output), path.basename(source));
  fs.copyFileSync(path.join(repo, source), input);
  execFileSync(process.execPath, [path.join(repo, 'archify/bin/archify.mjs'), 'render', explainer ? 'explainer' : name.split('.').at(-1), input, output]);
  return output;
}
