import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import Ajv from 'ajv/dist/2020.js';
import { compileDiagrams, fit } from '../archify/legal/diagrams.mjs';
import { renderCalendar, renderHub } from '../archify/legal/hub.mjs';
import { CaseFileError, loadCase, readCaseFile, schemaErrors } from '../archify/legal/model.mjs';
import { legalCatalogs, legalText } from '../archify/legal/strings.mjs';

const root = fileURLToPath(new URL('..', import.meta.url));
const cli = path.join(root, 'archify/bin/legal.mjs');
const examples = path.join(root, 'archify/legal/examples');
const names = fs.readdirSync(examples).filter((name) => name.endsWith('.case.json'));
const read = (name) => JSON.parse(fs.readFileSync(path.join(examples, name), 'utf8'));

const minimal = (changes = {}) => ({
  schema_version: 1, kind: 'dispute',
  meta: { title: 'T', as_of: '2026-01-10', client: 'us' },
  parties: [{ id: 'us', name: 'Us', side: 'ours' }, { id: 'them', name: 'Them', side: 'theirs' }],
  documents: [{ id: 'held', title: 'Held' }, { id: 'gone', title: 'Gone', status: 'missing' }],
  ...changes,
});
const claim = (evidence, extra = {}) => ({ id: 'c', title: 'C', by: 'us', against: 'them', basis: 'B', elements: [{ id: 'e', title: 'E', evidence, ...extra.element }], ...extra.claim });
const statusOf = (evidence, extra) => loadCase(minimal({ claims: [claim(evidence, extra)] })).claims[0].elements[0].status;
const codes = (file) => file.findings.map((finding) => finding.code);

test('proof status comes from documents in hand and nothing else', () => {
  assert.equal(statusOf([]), 'gap');
  assert.equal(statusOf([{ doc: 'held', at: 'p. 1' }]), 'supported');
  assert.equal(statusOf([{ doc: 'gone', at: 'p. 1' }]), 'gap');
  assert.equal(statusOf([{ doc: 'held', effect: 'contradicts' }]), 'contradicted');
  assert.equal(statusOf([{ doc: 'held' }, { doc: 'held', effect: 'contradicts' }]), 'contested');
  assert.equal(statusOf([], { element: { admitted: { doc: 'held', at: 'para. 2' } } }), 'admitted');
  assert.equal(statusOf([], { element: { admitted: { doc: 'gone' } } }), 'gap');
  assert.throws(() => statusOf([], { element: { status: 'supported' } }), /unknown field "status"/);
});

test("a party's own word is shown but is not proof", () => {
  const own = { doc: 'held', at: 'para. 1', effect: 'asserts' };
  assert.equal(statusOf([own]), 'asserted');
  assert.equal(statusOf([own, { doc: 'held', at: 'p. 2' }]), 'supported');
  assert.ok(codes(loadCase(minimal({ claims: [claim([own])] }))).includes('element-asserted'));
  assert.ok(codes(loadCase(minimal({ claims: [claim([own], { claim: { by: 'them', against: 'us' } })] }))).includes('opponent-asserted'));
  assert.ok(codes(loadCase(minimal({ claims: [claim([{ doc: 'held', at: 'p. 1', effect: 'contradicts' }])] }))).includes('element-contradicted'));
});

test('an admission cited twice is drawn once', () => {
  const same = { doc: 'held', at: 'para. 2' };
  const [element] = loadCase(minimal({ claims: [claim([same, { doc: 'held', at: 'para. 3' }], { element: { admitted: same } })] })).claims[0].elements;
  assert.deepEqual(element.evidence.map((item) => item.at), ['para. 3']);
});

test("a hole in the other side's claim is an opening, not a task", () => {
  const ours = loadCase(minimal({ claims: [claim([])] }));
  const theirs = loadCase(minimal({ claims: [claim([], { claim: { by: 'them', against: 'us' } })] }));
  assert.ok(codes(ours).includes('element-gap'));
  assert.ok(codes(theirs).includes('opponent-gap'));
  assert.ok(!codes(theirs).includes('element-gap'));
});

test('what the other side can prove is reported, and what documents contradict is an opening', () => {
  const theirs = (evidence) => codes(loadCase(minimal({ claims: [claim(evidence, { claim: { by: 'them', against: 'us' } })] })));
  assert.ok(theirs([{ doc: 'held', at: 'p. 1' }]).includes('opponent-proven'));
  assert.ok(theirs([{ doc: 'held', at: 'p. 1', effect: 'contradicts' }]).includes('opponent-contradicted'));
  assert.ok(!codes(loadCase(minimal({ claims: [claim([{ doc: 'held', at: 'p. 1' }])] }))).includes('opponent-proven'));
});

test('a date that has passed comes first, reads plainly and stays out of the calendar', () => {
  const file = loadCase(minimal({
    claims: [claim([])],
    procedure: [{ id: 'h', title: 'Hearing', actor: 'court', status: 'upcoming', date: '2026-01-05' }, { id: 'o', title: 'Old', actor: 'court', status: 'done', date: '2026-01-02' }],
    deadlines: [{ id: 'd', title: 'D', date: '2026-01-09', status: 'open', basis: 'Order', confirmed_by: 'X' }],
  }));
  assert.equal(file.findings[0].code, 'deadline-overdue');
  assert.deepEqual(file.findings.filter((finding) => finding.code === 'step-date-passed').map((finding) => finding.subject), ['h']);
  const html = renderHub(file, legalText('en'), []);
  assert.match(html, /earliest open deadline/);
  assert.match(html, /Passed yesterday/);
  assert.doesNotMatch(html, /to next deadline|deadlines\.ics/);
  assert.doesNotMatch(renderCalendar(file, legalText('en')), /VEVENT/);
});

test('findings catch missing sources, unread documents and unchecked dates', () => {
  const file = loadCase(minimal({
    claims: [claim([{ doc: 'gone' }, { doc: 'held' }])],
    events: [{ id: 'a', date: '2026-02-01', title: 'Later', status: 'alleged' }],
    deadlines: [{ id: 'd', title: 'D', date: '2026-01-01', status: 'open' }],
    tasks: [{ id: 't', title: 'T', stream: 'S', status: 'active', end: '2026-01-02' }],
  }));
  for (const code of ['cited-document-not-held', 'evidence-without-pinpoint', 'event-without-source', 'allegation-without-author', 'event-after-update', 'deadline-overdue', 'deadline-unconfirmed', 'deadline-without-basis', 'task-overdue', 'task-without-owner', 'document-undated']) {
    assert.ok(codes(file).includes(code), code);
  }
  const order = file.findings.map((finding) => ['high', 'opening', 'medium', 'low'].indexOf(finding.severity));
  assert.deepEqual(order, [...order].sort((a, b) => a - b));
});

test('a missing document is reported even when nothing cites it', () => {
  const found = loadCase(minimal({ kind: 'project' })).findings.find((finding) => finding.code === 'document-missing');
  assert.equal(found?.severity, 'medium');
});

test('broken references, impossible dates and loops stop the build', () => {
  const fails = (changes, pattern) => assert.throws(() => loadCase(minimal(changes)), (error) => error instanceof CaseFileError && pattern.test(error.message));
  fails({ claims: [claim([{ doc: 'nope' }])] }, /points to "nope"/);
  fails({ events: [{ id: 'a', date: '2026-02-30', title: 'X', status: 'agreed' }] }, /not a real date/);
  fails({ parties: [{ id: 'us', name: 'A', side: 'ours' }, { id: 'us', name: 'B', side: 'ours' }] }, /repeats "us"/);
  fails({ tasks: [{ id: 'a', title: 'A', stream: 'S', status: 'done', after: ['b'] }, { id: 'b', title: 'B', stream: 'S', status: 'done', after: ['a'] }] }, /has a loop/);
  fails({ tasks: [{ id: 'a', title: 'A', stream: 'S', status: 'done', start: '2026-02-02', end: '2026-01-01' }] }, /ends before it starts/);
  fails({ surprise: true }, /unknown field "surprise"/);
});

test('the built-in schema reader agrees with ajv', () => {
  const schema = JSON.parse(fs.readFileSync(path.join(root, 'archify/legal/case.schema.json'), 'utf8'));
  const validate = new Ajv({ strict: false }).compile(schema);
  const samples = [...names.map(read), minimal(), minimal({ kind: 'x' }), minimal({ meta: {} }), minimal({ parties: {} }), minimal({ parties: [{ id: '1', name: '', side: 'ours' }] }), minimal({ claims: [claim([], { claim: { amount: -1 } })] }), minimal({ meta: { title: 'א'.repeat(161), as_of: '2026-01-01' } }), {}, []];
  for (const sample of samples) assert.equal(schemaErrors(sample).length === 0, validate(sample), JSON.stringify(sample).slice(0, 120));
});

test('both languages carry the same strings and placeholders', () => {
  const flat = (node, prefix = '') => Object.entries(node).flatMap(([key, value]) => (typeof value === 'string' ? [[prefix + key, (value.match(/\{\w+\}/g) ?? []).sort().join()]] : flat(value, `${prefix}${key}.`)));
  const he = new Map(flat(legalCatalogs.he));
  const en = new Map(flat(legalCatalogs.en));
  assert.deepEqual([...he.keys()].sort(), [...en.keys()].sort());
  // Hebrew states "tomorrow" without a number; every other slot must match.
  for (const [key, slots] of en) assert.equal(he.get(key), slots, key);
});

test('dates read the way each reader writes them', () => {
  assert.equal(legalText('he').date('2025-03-14'), '14.3.2025');
  assert.equal(legalText('en-GB').date('2025-03-14'), '14 Mar 2025');
});

test('long titles are cut at a word and kept in full for the reader', () => {
  assert.equal(fit('short', 20), 'short');
  assert.equal(fit('one two three four five six', 12), 'one two…');
  assert.ok(fit('x'.repeat(200), 12).length <= 12);
  const long = 'A very long element title that no card on the map could ever show in full';
  const [page] = compileDiagrams(loadCase(minimal({ claims: [claim([{ doc: 'held', at: 'p. 1' }], { element: { title: long } })] })), legalText('en'));
  const node = page.diagram.components.find((component) => component.id === 'element-e');
  assert.match(node.label, /…$/);
  assert.ok(node.explanation.startsWith(long));
});

test('the hub escapes every authored value and loads nothing from the network', () => {
  const evil = '<img src=x onerror=alert(1)>"\'';
  const file = loadCase(minimal({
    meta: { title: evil, subtitle: evil, court: evil, as_of: '2026-01-10', client: 'us' },
    documents: [{ id: 'held', title: evil, exhibit: '"><u>', note: evil, file: evil }],
    claims: [claim([{ doc: 'held', at: evil, note: evil }], { element: { title: evil, note: evil } })],
    events: [{ id: 'a', date: '2026-01-01', title: evil, status: 'agreed', sources: [{ doc: 'held', at: evil }] }],
    deadlines: [{ id: 'd', title: evil, date: '2026-01-20', status: 'open', owner: evil }],
    tasks: [{ id: 't', title: evil, stream: evil.slice(0, 40), status: 'active', start: '2026-01-01', end: '2026-01-05' }, { id: 'u', title: evil, stream: 'S', status: 'done', start: '2026-01-01', end: '2026-01-05' }],
  }));
  const t = legalText('en');
  const html = renderHub(file, t, compileDiagrams(file, t));
  assert.doesNotMatch(html, /<img src=x|"><u>/);
  assert.doesNotMatch(html.replace(/<style>[\s\S]*?<\/style>/g, ''), /https?:\/\//);
  assert.doesNotMatch(html, /url\((?!data:)/);
});

test('the calendar marks unchecked dates and folds long lines', () => {
  const file = loadCase(minimal({ meta: { title: 'תיק', locale: 'he', as_of: '2026-01-10' }, deadlines: [
    { id: 'a', title: 'הגשה, חלק א; דחוף', date: '2026-01-31', status: 'open', basis: 'החלטה' },
    { id: 'b', title: 'נבדק', date: '2026-02-01', status: 'open', confirmed_by: 'עו״ד' },
    { id: 'c', title: 'בוצע', date: '2026-01-02', status: 'done' },
  ] }));
  const ics = renderCalendar(file, legalText('he'));
  assert.ok(ics.split('\r\n').every((line) => Buffer.byteLength(line) <= 75));
  const unfolded = ics.replace(/\r\n /g, '');
  assert.equal(unfolded.match(/BEGIN:VEVENT/g).length, 2);
  assert.match(unfolded, /SUMMARY:הגשה\\, חלק א\\; דחוף \(טרם נבדק על ידי עורך דין\)/);
  assert.match(unfolded, /DTSTART;VALUE=DATE:20260131\r\nDTEND;VALUE=DATE:20260201/);
});

for (const name of names) {
  test(`${name} builds a complete folder`, (context) => {
    const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'archify-legal-test-'));
    context.after(() => fs.rmSync(folder, { recursive: true, force: true }));
    const out = path.join(folder, 'case');
    const build = () => spawnSync(process.execPath, [cli, 'build', path.join(examples, name), '--out', out, '--json'], { encoding: 'utf8' });
    const run = build();
    assert.equal(run.status, 0, run.stdout + run.stderr);
    const result = JSON.parse(run.stdout);
    const hub = fs.readFileSync(path.join(out, 'index.html'), 'utf8');
    for (const [, target] of hub.matchAll(/(?:href|src)="([^"#:]+)"/g)) assert.ok(fs.existsSync(path.join(out, target)), target);
    for (const page of result.pages) assert.match(fs.readFileSync(path.join(out, page), 'utf8'), /index\.html/);
    const hebrew = read(name).meta.locale === 'he';
    assert.match(hub, hebrew ? /<html lang="he" dir="rtl"/ : /<html lang="en(?:-[A-Z]{2})?" dir="ltr"/);
    // A second build may replace the first.
    assert.equal(build().status, 0);
  });
}

test('an English legal map is set in the typeface of the case page, inside the page and in its images', (context) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'archify-legal-test-'));
  context.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  const out = path.join(folder, 'case');
  assert.equal(spawnSync(process.execPath, [cli, 'build', path.join(examples, 'data-breach.en.case.json'), '--out', out], { encoding: 'utf8' }).status, 0);
  assert.match(fs.readFileSync(path.join(out, 'plan.html'), 'utf8'), /'Heebo', 'JetBrains Mono'/);
  assert.match(fs.readFileSync(path.join(out, 'images/plan-light.svg'), 'utf8'), /svg \{ font-family: 'Heebo'/);
  const plain = path.join(folder, 'plain.html');
  const cliPath = path.join(root, 'archify/bin/archify.mjs');
  assert.equal(spawnSync(process.execPath, [cliPath, 'render', 'workflow', path.join(out, 'data/plan.json'), plain], { encoding: 'utf8' }).status, 0);
  assert.doesNotMatch(fs.readFileSync(plain, 'utf8'), /Heebo/);
});

test('build leaves a folder it did not make alone', (context) => {
  const folder = fs.mkdtempSync(path.join(os.tmpdir(), 'archify-legal-test-'));
  context.after(() => fs.rmSync(folder, { recursive: true, force: true }));
  fs.writeFileSync(path.join(folder, 'evidence.pdf'), 'x');
  const run = spawnSync(process.execPath, [cli, 'build', path.join(examples, 'starter.en.case.json'), '--out', folder], { encoding: 'utf8' });
  assert.equal(run.status, 2);
  assert.match(run.stderr, /already holds other files/);
  assert.deepEqual(fs.readdirSync(folder), ['evidence.pdf']);
});

test('strict mode fails while a serious point is open, and samples say they are samples', () => {
  const run = (name) => spawnSync(process.execPath, [cli, 'check', path.join(examples, name), '--strict'], { encoding: 'utf8' }).status;
  assert.equal(run('software-dispute.he.case.json'), 1);
  for (const name of names.filter((item) => !item.startsWith('starter.'))) assert.equal(readCaseFile(path.join(examples, name)).meta.fictional, true, name);
});
