import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { mirrorPath, mirrorScene, resolveDirection, rtlTemplate, withHebrewFont } from '../archify/renderers/shared/direction.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const cli = path.join(root, 'archify/bin/archify.mjs');
const TYPES = ['architecture', 'workflow', 'sequence', 'dataflow', 'lifecycle', 'erd', 'class', 'tree', 'timeline', 'waterfall'];

test('direction follows the requested locale unless it is authored', () => {
  assert.equal(resolveDirection({ locale: 'he' }), 'rtl');
  assert.equal(resolveDirection({ locale: 'ar-EG' }), 'rtl');
  assert.equal(resolveDirection({ locale: 'fa' }), 'rtl');
  assert.equal(resolveDirection({ locale: 'ku-Latn' }), 'ltr');
  assert.equal(resolveDirection({ locale: 'en' }), 'ltr');
  assert.equal(resolveDirection({}), 'ltr');
  assert.equal(resolveDirection({ locale: 'he', direction: 'ltr' }), 'ltr');
  assert.equal(resolveDirection({ locale: 'en', direction: 'rtl' }), 'rtl');
});

test('paths reflect in absolute, relative and arc form', () => {
  assert.equal(mirrorPath('M 10 5 L 30 5 H 40 V 9 Z', 100), 'M 90 5 L 70 5 H 60 V 9 Z');
  assert.equal(mirrorPath('M10 5l4-2h3v1', 100), 'M 90 5 l -4 -2 h -3 v 1');
  assert.equal(mirrorPath('M 0 0 A 5 5 0 0 1 10 10', 100), 'M 100 0 A 5 5 0 0 0 90 10');
  assert.equal(mirrorPath('M0 0a5 5 0 0110 10', 100), 'M 100 0 a 5 5 0 0 0 -10 10');
  assert.throws(() => mirrorPath('10 10', 100), /start with a command/);
});

test('reflecting twice restores the geometry', () => {
  const source = 'M 10.5 5 C 1 2 3 4 5 6 Q 7 8 9 10 L 30 5';
  assert.equal(mirrorPath(mirrorPath(source, 317), 317), mirrorPath(mirrorPath(mirrorPath(mirrorPath(source, 317), 317), 317), 317));
  assert.equal(mirrorPath(mirrorPath('M 10 5 L 30 5', 317), 317), 'M 10 5 L 30 5');
});

test('text keeps its side of the box in either script', () => {
  const svg = '<svg viewBox="0 0 200 50"><text x="20" y="9">שלום</text><text x="20" y="9">12.3.2025</text><text x="20" y="9" text-anchor="end">Exhibit 4</text><text x="100" y="9" text-anchor="middle">5</text></svg>';
  const out = mirrorScene(svg);
  assert.match(out, /<text direction="rtl" x="180" y="9">שלום/);
  assert.match(out, /<text text-anchor="end" x="180" y="9">12\.3\.2025/);
  assert.match(out, /<text x="180" y="9" text-anchor="start">Exhibit 4/);
  assert.match(out, /<text x="100" y="9" text-anchor="middle">5/);
});

test('icons stay upright and definitions stay put', () => {
  const svg = '<svg viewBox="0 0 200 50"><defs><marker id="a"><path d="M 0 0 L 8 4"/></marker></defs><g data-semantic-sigil="x" transform="translate(10 4) scale(0.5)"><path d="M 1 1 L 2 2"/></g><rect x="10" y="0" width="30" height="5"/></svg>';
  const out = mirrorScene(svg);
  assert.match(out, /<marker id="a"><path d="M 0 0 L 8 4"\/>/);
  assert.match(out, /translate\(182 4\) scale\(0\.5\)"><path d="M 1 1 L 2 2"/);
  assert.match(out, /<rect x="160"/);
  assert.throws(() => mirrorScene('<svg viewBox="0 0 9 9"><g transform="rotate(9)"></g></svg>'), /unsupported transform/);
});

test('the viewer runtime still holds every statement the page layer adjusts', () => {
  const template = fs.readFileSync(path.join(root, 'archify/assets/template.html'), 'utf8');
  const page = rtlTemplate(template, 'he');
  assert.match(page, /<style id="archify-rtl">/);
  assert.match(page, /font-family: 'Heebo'/);
  assert.throws(() => rtlTemplate(template.replace('headerRect.right-tools.left+gap', ''), 'he'), /title clearance/);
  // Arabic has no bundled face, so it must not claim one.
  assert.doesNotMatch(rtlTemplate(template, 'ar'), /@font-face \{ font-family: 'Heebo'/);
});

const examples = fs.readdirSync(path.join(root, 'archify/examples')).filter((name) => name.endsWith('.json'));
for (const type of TYPES) {
  test(`${type} publishes right to left and passes the artifact checks`, (context) => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'archify-rtl-'));
    context.after(() => fs.rmSync(folder, { recursive: true, force: true }));
    const strip = (node) => {
      if (Array.isArray(node)) node.forEach(strip);
      else if (node && typeof node === 'object') { delete node.sources; Object.values(node).forEach(strip); }
    };
    const diagram = JSON.parse(fs.readFileSync(path.join(root, 'archify/examples', examples.find((name) => name.endsWith(`.${type}.json`))), 'utf8'));
    strip(diagram);
    delete diagram.meta.repository;
    Object.assign(diagram.meta, { locale: 'he', output: 'page.html', quality_profile: 'standard' });
    fs.writeFileSync(path.join(folder, 'page.json'), JSON.stringify(diagram));
    const run = spawnSync(process.execPath, [cli, 'deliver', type, 'page.json', 'page.html', '--quality', 'standard', '--json'], { cwd: folder, encoding: 'utf8' });
    assert.equal(run.status, 0, run.stdout + run.stderr);
    const html = fs.readFileSync(path.join(folder, 'page.html'), 'utf8');
    assert.match(html, /<html lang="he" dir="rtl"/);
    assert.match(html, /<svg data-scene-direction="rtl"/);

    // The same file in English must not carry anything from the RTL layer.
    diagram.meta.locale = 'en';
    fs.writeFileSync(path.join(folder, 'page.json'), JSON.stringify(diagram));
    const english = spawnSync(process.execPath, [cli, 'deliver', type, 'page.json', 'english.html', '--quality', 'standard', '--json'], { cwd: folder, encoding: 'utf8' });
    if (english.status === 0) assert.doesNotMatch(fs.readFileSync(path.join(folder, 'english.html'), 'utf8'), /archify-rtl|data-scene-direction|Heebo/);
  });
}

test('pages with an English frame get the Hebrew font only when they hold Hebrew', () => {
  const english = '<html><head></head><body>Lease</body></html>';
  assert.equal(withHebrewFont(english), english);
  assert.match(withHebrewFont(english.replace('Lease', 'חוזה')), /font-family: 'Heebo'/);
});
