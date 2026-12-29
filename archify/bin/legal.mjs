#!/usr/bin/env node
// archify legal: check a case file and build its folder of linked pages.
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { compileDiagrams } from '../legal/diagrams.mjs';
import { renderCalendar, renderHub } from '../legal/hub.mjs';
import { CaseFileError, readCaseFile } from '../legal/model.mjs';
import { LEGAL_LOCALES, legalText } from '../legal/strings.mjs';

const cli = fileURLToPath(new URL('./archify.mjs', import.meta.url));
const examples = fileURLToPath(new URL('../legal/examples/', import.meta.url));
const MARKER = 'case-report.json';
const USAGE = `Usage:
  legal.mjs check <case.json> [--json] [--strict]
  legal.mjs build <case.json> --out <folder> [--browser-check] [--json] [--strict]
  legal.mjs init <case.json> [--locale he|en]
  legal.mjs schema

check   validates the file and lists open points
build   writes index.html, one interactive page per map, images and a calendar
init    copies a small starter file
--strict exits 1 while any serious point is open`;

class UsageError extends Error {}

function parse(argv) {
  const [command, ...rest] = argv;
  const options = { command, flags: new Set() };
  for (let index = 0; index < rest.length; index += 1) {
    const value = rest[index];
    if (value === '--out' || value === '--locale') {
      index += 1;
      if (!rest[index] || rest[index].startsWith('--')) throw new UsageError(`${value} needs a value`);
      options[value.slice(2)] = rest[index];
    } else if (['--json', '--strict', '--browser-check'].includes(value)) options.flags.add(value.slice(2));
    else if (value.startsWith('--')) throw new UsageError(`unknown option ${value}`);
    else if (options.source) throw new UsageError(`unexpected argument ${value}`);
    else options.source = value;
  }
  return options;
}

const report = (file) => ({
  schemaVersion: 1,
  title: file.meta.title,
  asOf: file.meta.as_of,
  claims: file.claims.map((claim) => ({ id: claim.id, title: claim.title, elements: claim.elements.map(({ id, title, status }) => ({ id, title, status })) })),
  findings: file.findings,
});

function printFindings(file, t) {
  if (!file.findings.length) return console.log(t('noFindings'));
  for (const finding of file.findings) {
    const doc = finding.doc ? file.byId.documents.get(finding.doc).title : '';
    console.log(`[${finding.severity}] ${finding.code}: ${finding.title}. ${t(`finding.${finding.code}`, { doc })}`);
  }
}

const run = (args, cwd) => new Promise((resolve) => {
  execFile(process.execPath, [cli, ...args, '--json'], { cwd, maxBuffer: 64 * 1024 * 1024, env: { ...process.env, ARCHIFY_UPDATE_CHECK_DISABLED: '1', ARCHIFY_LEGAL_FONT: '1' } }, (error, stdout, stderr) => {
    let result = null;
    try { result = JSON.parse(stdout); } catch { /* reported below */ }
    resolve({ ok: !error, result, stderr });
  });
});

async function pool(items, size, work) {
  const results = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: Math.min(size, items.length) }, async () => {
    while (next < items.length) { const index = next; next += 1; results[index] = await work(items[index]); }
  }));
  return results;
}

// Delivery locks its folder, so pages drawn side by side each get their own.
async function renderPage(page, work, browserCheck) {
  const folder = path.join(work, page.name);
  fs.mkdirSync(folder);
  const source = `${page.name}.json`;
  fs.writeFileSync(path.join(folder, source), `${JSON.stringify(page.diagram, null, 2)}\n`);
  for (const args of [
    [browserCheck ? 'finalize' : 'deliver', page.type, source, `${page.name}.html`],
    ['export-svg', page.type, source, page.name, '--theme', 'both'],
  ]) {
    let { ok, result, stderr } = await run(args, folder);
    // A real plan can be too tangled for the strict drawing standard. It is
    // still checked in the browser, at the ordinary standard.
    if (!ok && args[0] === 'finalize') ({ ok, result, stderr } = await run([...args, '--quality', 'standard'], folder));
    if (ok) continue;
    const reasons = (result?.diagnostics ?? []).filter((item) => item.severity === 'error').map((item) => `${item.code}: ${item.message}`);
    return { page, error: reasons.length ? reasons.join('\n  ') : result?.error ?? stderr };
  }
  return { page };
}

// The output folder is replaced only when an earlier build made it.
function claimFolder(target) {
  if (!fs.existsSync(target)) return;
  if (!fs.statSync(target).isDirectory()) throw new UsageError(`${target} is a file, not a folder`);
  if (fs.readdirSync(target).length && !fs.existsSync(path.join(target, MARKER))) {
    throw new UsageError(`${target} already holds other files. Choose an empty folder or a new one.`);
  }
}

async function build(options) {
  if (!options.out) throw new UsageError('build needs --out <folder>');
  const file = readCaseFile(options.source);
  const t = legalText(file.meta.locale);
  const target = path.resolve(options.out);
  claimFolder(target);
  if (!t.translated) console.error(`No legal wording for "${file.meta.locale}" yet, so headings appear in English. Available: ${LEGAL_LOCALES.join(', ')}.`);
  const pages = compileDiagrams(file, t);
  const work = fs.mkdtempSync(path.join(os.tmpdir(), 'archify-legal-'));
  try {
    const results = await pool(pages, Math.min(4, os.cpus().length), (page) => renderPage(page, work, options.flags.has('browser-check')));
    const failed = results.filter((result) => result.error);
    if (failed.length) throw new CaseFileError(failed.map(({ page, error }) => `The "${page.name}" map could not be drawn:\n  ${error}`));
    // Everything that can fail has run before the folder is touched.
    const hub = renderHub(file, t, pages);
    fs.mkdirSync(path.join(target, 'images'), { recursive: true });
    fs.mkdirSync(path.join(target, 'data'), { recursive: true });
    const previous = fs.existsSync(path.join(target, MARKER)) ? JSON.parse(fs.readFileSync(path.join(target, MARKER), 'utf8')).pages ?? [] : [];
    for (const name of previous.filter((name) => /^[a-zA-Z0-9_-]+$/.test(name) && !pages.some((page) => page.name === name))) {
      for (const stale of [`${name}.html`, `data/${name}.json`, `images/${name}-light.svg`, `images/${name}-dark.svg`]) fs.rmSync(path.join(target, stale), { force: true });
    }
    for (const { name } of pages) {
      fs.copyFileSync(path.join(work, name, `${name}.html`), path.join(target, `${name}.html`));
      fs.copyFileSync(path.join(work, name, `${name}.json`), path.join(target, 'data', `${name}.json`));
      for (const theme of ['light', 'dark']) fs.copyFileSync(path.join(work, name, `${name}-${theme}.svg`), path.join(target, 'images', `${name}-${theme}.svg`));
    }
    if (file.deadlines.some((deadline) => deadline.status === 'open')) fs.writeFileSync(path.join(target, 'deadlines.ics'), renderCalendar(file, t));
    else fs.rmSync(path.join(target, 'deadlines.ics'), { force: true });
    fs.writeFileSync(path.join(target, 'index.html'), hub);
    fs.writeFileSync(path.join(target, MARKER), `${JSON.stringify({ ...report(file), pages: pages.map((page) => page.name) }, null, 2)}\n`);
  } finally {
    fs.rmSync(work, { recursive: true, force: true });
  }
  if (options.flags.has('json')) console.log(JSON.stringify({ ok: true, browserChecked: options.flags.has('browser-check'), output: path.join(target, 'index.html'), pages: pages.map((page) => `${page.name}.html`), findings: file.findings }, null, 2));
  else {
    printFindings(file, t);
    console.log(`\n${path.join(target, 'index.html')}\n${pages.length} maps: ${pages.map((page) => page.name).join(', ')}${options.flags.has('browser-check') ? '\nEvery map passed the check in a real browser.' : ''}`);
  }
  return file;
}

async function main() {
  const options = parse(process.argv.slice(2));
  if (!options.command || ['help', '--help', '-h'].includes(options.command)) return console.log(USAGE);
  if (options.command === 'schema') return console.log(fs.readFileSync(new URL('../legal/case.schema.json', import.meta.url), 'utf8').trimEnd());
  if (!['check', 'build', 'init'].includes(options.command)) throw new UsageError(`unknown command ${options.command}`);
  if (!options.source) throw new UsageError(`${options.command} needs a case file`);
  if (options.command === 'init') {
    const locale = options.locale ?? 'en';
    if (!LEGAL_LOCALES.includes(locale)) throw new UsageError(`--locale must be one of: ${LEGAL_LOCALES.join(', ')}`);
    fs.copyFileSync(path.join(examples, `starter.${locale}.case.json`), options.source, fs.constants.COPYFILE_EXCL);
    return console.log(path.resolve(options.source));
  }
  let file;
  if (options.command === 'build') file = await build(options);
  else {
    file = readCaseFile(options.source);
    if (options.flags.has('json')) console.log(JSON.stringify({ ok: true, ...report(file) }, null, 2));
    else printFindings(file, legalText(file.meta.locale));
  }
  if (options.flags.has('strict') && file.findings.some((finding) => finding.severity === 'high')) process.exitCode = 1;
  return undefined;
}

main().catch((error) => {
  const known = error instanceof CaseFileError || error instanceof UsageError;
  if (process.argv.includes('--json')) console.log(JSON.stringify({ ok: false, errors: error.errors ?? [error.message] }, null, 2));
  else console.error(known ? error.message : error.code === 'EEXIST' ? 'That file already exists.' : error.stack);
  if (error instanceof UsageError && !process.argv.includes('--json')) console.error(`\n${USAGE}`);
  process.exitCode = error instanceof UsageError ? 2 : 1;
});
