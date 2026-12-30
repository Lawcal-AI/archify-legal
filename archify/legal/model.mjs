// Reads a case file, validates its shape and derives everything that must not
// be typed by hand: proof status, findings and remaining days.
import fs from 'node:fs';

const schema = JSON.parse(fs.readFileSync(new URL('./case.schema.json', import.meta.url), 'utf8'));

const typeOf = (value) => (Array.isArray(value) ? 'array' : value === null ? 'null' : typeof value);

// The case schema uses a small, closed part of JSON Schema, so it is applied
// directly and the runtime stays free of dependencies. A test holds this
// against ajv.
export function schemaErrors(value, node = schema, at = '') {
  if (node.$ref) return schemaErrors(value, schema.$defs[node.$ref.split('/').pop()], at);
  const where = at || '/';
  if ('const' in node) return value === node.const ? [] : [`${where} must be ${JSON.stringify(node.const)}`];
  if (node.enum) return node.enum.includes(value) ? [] : [`${where} must be one of: ${node.enum.join(', ')}`];
  if (node.type && typeOf(value) !== node.type) return [`${where} must be ${node.type === 'array' || node.type === 'object' ? 'an' : 'a'} ${node.type}`];
  const errors = [];
  if (node.type === 'string') {
    const length = [...value].length;
    if (length < (node.minLength ?? 0)) errors.push(`${where} must not be empty`);
    if (length > (node.maxLength ?? Infinity)) errors.push(`${where} must be at most ${node.maxLength} characters`);
    if (node.pattern && !new RegExp(node.pattern, 'u').test(value)) errors.push(`${where} must match ${node.pattern}`);
  }
  if (node.type === 'number' && value < (node.minimum ?? -Infinity)) errors.push(`${where} must be at least ${node.minimum}`);
  if (node.type === 'array') value.forEach((item, index) => errors.push(...schemaErrors(item, node.items, `${at}/${index}`)));
  if (node.type === 'object') {
    for (const key of node.required ?? []) if (!(key in value)) errors.push(`${where} is missing "${key}"`);
    for (const [key, item] of Object.entries(value)) {
      if (node.properties?.[key]) errors.push(...schemaErrors(item, node.properties[key], `${at}/${key}`));
      else if (node.additionalProperties === false) errors.push(`${where} has an unknown field "${key}"`);
    }
  }
  return errors;
}

const SECTIONS = ['parties', 'relations', 'documents', 'events', 'claims', 'procedure', 'deadlines', 'tasks'];

export const toDay = (date) => Date.parse(`${date}T00:00:00Z`) / 86_400_000;
const isRealDate = (date) => {
  const parsed = new Date(`${date}T00:00:00Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === date;
};

// Broken references would draw a case that does not exist, so they stop the build.
function referenceErrors(file) {
  const errors = [];
  const known = {};
  const collect = (section, items, at) => {
    known[section] ??= new Set();
    items.forEach((item, index) => {
      if (known[section].has(item.id)) errors.push(`${at}/${index}/id repeats "${item.id}"`);
      known[section].add(item.id);
    });
  };
  for (const section of SECTIONS) if (section !== 'relations') collect(section, file[section], `/${section}`);
  file.claims.forEach((claim, index) => collect('elements', claim.elements, `/claims/${index}/elements`));
  const check = (section, id, at) => {
    if (id !== undefined && !known[section].has(id)) errors.push(`${at} points to "${id}", which is not in ${section}`);
  };
  const citations = (sources, at) => (sources ?? []).forEach((source, index) => check('documents', source.doc, `${at}/${index}/doc`));
  const dates = (value, at) => {
    if (Array.isArray(value)) value.forEach((item, index) => dates(item, `${at}/${index}`));
    else if (value && typeof value === 'object') {
      for (const [key, item] of Object.entries(value)) {
        if (['date', 'start', 'end', 'as_of'].includes(key) && !isRealDate(item)) errors.push(`${at}/${key} is not a real date: ${item}`);
        else dates(item, `${at}/${key}`);
      }
    }
  };
  dates(file, '');
  check('parties', file.meta.client, '/meta/client');
  file.relations.forEach((relation, index) => {
    check('parties', relation.from, `/relations/${index}/from`);
    check('parties', relation.to, `/relations/${index}/to`);
    citations(relation.sources, `/relations/${index}/sources`);
  });
  file.documents.forEach((doc, index) => check('parties', doc.from, `/documents/${index}/from`));
  file.events.forEach((event, index) => {
    check('parties', event.by, `/events/${index}/by`);
    citations(event.sources, `/events/${index}/sources`);
  });
  file.claims.forEach((claim, index) => {
    check('parties', claim.by, `/claims/${index}/by`);
    check('parties', claim.against, `/claims/${index}/against`);
    claim.elements.forEach((element, position) => {
      const at = `/claims/${index}/elements/${position}`;
      check('parties', element.burden, `${at}/burden`);
      if (element.admitted) citations([element.admitted], `${at}/admitted`);
      citations(element.evidence, `${at}/evidence`);
    });
  });
  for (const section of ['procedure', 'deadlines']) {
    file[section].forEach((item, index) => citations(item.sources, `/${section}/${index}/sources`));
  }
  for (const section of ['procedure', 'tasks']) {
    file[section].forEach((item, index) => (item.after ?? []).forEach((id, position) => check(section, id, `/${section}/${index}/after/${position}`)));
    const cycle = findCycle(file[section]);
    if (cycle) errors.push(`/${section} has a loop: ${cycle.join(' → ')}`);
  }
  file.tasks.forEach((task, index) => {
    if (task.start && task.end && task.end < task.start) errors.push(`/tasks/${index} ends before it starts`);
  });
  return errors;
}

function findCycle(items) {
  const after = new Map(items.map((item) => [item.id, item.after ?? []]));
  const state = new Map();
  const visit = (id, trail) => {
    if (state.get(id) === 'done') return null;
    if (state.get(id) === 'open') return [...trail.slice(trail.indexOf(id)), id];
    state.set(id, 'open');
    for (const next of after.get(id) ?? []) {
      const found = visit(next, [...trail, id]);
      if (found) return found;
    }
    state.set(id, 'done');
    return null;
  };
  for (const id of after.keys()) {
    const found = visit(id, []);
    if (found) return found;
  }
  return null;
}

// Proof status is computed from the cited evidence and never read from the
// file, so a drawing cannot claim more than the documents carry.
export function elementStatus(element, documents) {
  const held = (id) => (documents.get(id)?.status ?? 'held') === 'held';
  const usable = (element.evidence ?? []).filter((item) => held(item.doc));
  const supports = usable.some((item) => (item.effect ?? 'supports') === 'supports');
  const contradicts = usable.some((item) => item.effect === 'contradicts');
  if (element.admitted && held(element.admitted.doc)) return 'admitted';
  if (supports && contradicts) return 'contested';
  if (supports) return 'supported';
  // A party saying so is a position, not proof of it.
  if (usable.some((item) => item.effect === 'asserts')) return 'asserted';
  return contradicts ? 'contradicted' : 'gap';
}
export const unproven = (element) => ['gap', 'asserted', 'contradicted'].includes(element.status);
// A date that has gone by belongs in the open points, not in a calendar.
export const upcoming = (file) => file.deadlines.filter((deadline) => deadline.status === 'open' && deadline.date >= file.meta.as_of);

const SEVERITY = {
  'claim-without-elements': 'high',
  'element-gap': 'high',
  'element-asserted': 'high',
  'element-contradicted': 'high',
  'event-without-source': 'high',
  'deadline-overdue': 'high',
  'deadline-unconfirmed': 'high',
  'cited-document-not-held': 'high',
  'opponent-gap': 'opening',
  'opponent-asserted': 'opening',
  'opponent-contradicted': 'opening',
  'opponent-proven': 'medium',
  'step-date-passed': 'medium',
  'element-contested': 'medium',
  'evidence-without-pinpoint': 'medium',
  'deadline-without-basis': 'medium',
  'claim-without-basis': 'medium',
  'event-after-update': 'medium',
  'allegation-without-author': 'medium',
  'task-overdue': 'medium',
  'document-missing': 'medium',
  'document-requested': 'low',
  'document-unused': 'low',
  'document-undated': 'low',
  'task-without-owner': 'low',
};

function collectFindings(file, documents) {
  const findings = [];
  const add = (code, subject, title, extra = {}) => findings.push({ code, severity: SEVERITY[code], subject, title, ...extra });
  const today = toDay(file.meta.as_of);
  const cited = new Set();
  const cite = (source, title, subject) => {
    cited.add(source.doc);
    const doc = documents.get(source.doc);
    if ((doc.status ?? 'held') !== 'held') add('cited-document-not-held', subject, title, { doc: doc.id });
    else if (!source.at) add('evidence-without-pinpoint', subject, title, { doc: doc.id });
  };
  for (const claim of file.claims) {
    if (claim.elements.length === 0) add('claim-without-elements', claim.id, claim.title);
    if (!claim.basis && !claim.opposing) add('claim-without-basis', claim.id, claim.title);
    for (const element of claim.elements) {
      // A hole in the other side's claim is their problem and our opening.
      if (unproven(element)) {
        add(`${claim.opposing ? 'opponent' : 'element'}-${element.status}`, element.id, element.title, { claim: claim.id });
      } else if (claim.opposing && element.status !== 'contested') add('opponent-proven', element.id, element.title, { claim: claim.id });
      if (claim.opposing && unproven(element)) { (element.evidence ?? []).forEach((source) => cited.add(source.doc)); continue; }
      if (element.status === 'contested') add('element-contested', element.id, element.title, { claim: claim.id });
      if (element.admitted) cite(element.admitted, element.title, element.id);
      for (const source of element.evidence ?? []) cite(source, element.title, element.id);
    }
  }
  for (const event of file.events) {
    if (!event.sources?.length) add('event-without-source', event.id, event.title);
    if (event.status === 'alleged' && !event.by) add('allegation-without-author', event.id, event.title);
    if (toDay(event.date) > today) add('event-after-update', event.id, event.title);
    for (const source of event.sources ?? []) cite(source, event.title, event.id);
  }
  for (const step of file.procedure) {
    // The same date listed as an open deadline is reported there.
    const listed = file.deadlines.some((deadline) => deadline.status === 'open' && deadline.date === step.date);
    if (step.date && !listed && step.status !== 'done' && step.status !== 'optional' && toDay(step.date) < today) add('step-date-passed', step.id, step.title);
    for (const source of step.sources ?? []) cite(source, step.title, step.id);
  }
  for (const relation of file.relations) for (const source of relation.sources ?? []) cite(source, relation.label, relation.from);
  for (const deadline of file.deadlines) {
    if (deadline.status === 'done') continue;
    if (toDay(deadline.date) < today) add('deadline-overdue', deadline.id, deadline.title);
    if (!deadline.confirmed_by) add('deadline-unconfirmed', deadline.id, deadline.title);
    for (const source of deadline.sources ?? []) cite(source, deadline.title, deadline.id);
    if (!deadline.basis && !deadline.sources?.length) add('deadline-without-basis', deadline.id, deadline.title);
  }
  for (const task of file.tasks) {
    if (task.status !== 'done' && task.end && toDay(task.end) < today) add('task-overdue', task.id, task.title);
    if (task.status !== 'done' && !task.owner) add('task-without-owner', task.id, task.title);
  }
  for (const doc of file.documents) {
    // A missing paper matters even when nothing cites it yet, as in due diligence.
    if (doc.status === 'missing' || doc.status === 'requested') add(`document-${doc.status}`, doc.id, doc.title);
    else if (!cited.has(doc.id) && (file.claims.length || file.events.length)) add('document-unused', doc.id, doc.title);
    if (!doc.date && (doc.status ?? 'held') === 'held') add('document-undated', doc.id, doc.title);
  }
  const rank = { high: 0, opening: 1, medium: 2, low: 3 };
  // Nothing outranks a date that has already gone by.
  const place = (finding) => (finding.code === 'deadline-overdue' ? -1 : rank[finding.severity]);
  // One document may fail the same check in several places; say it once each.
  const seen = new Set();
  return findings
    .filter((finding) => {
      const key = [finding.code, finding.subject, finding.doc].join('|');
      return !seen.has(key) && seen.add(key);
    })
    .sort((a, b) => place(a) - place(b));
}

export class CaseFileError extends Error {
  constructor(errors) {
    super(errors.join('\n'));
    this.name = 'CaseFileError';
    this.errors = errors;
  }
}

export function loadCase(raw) {
  const shape = schemaErrors(raw);
  if (shape.length) throw new CaseFileError(shape);
  const file = structuredClone(raw);
  for (const section of SECTIONS) file[section] ??= [];
  const references = referenceErrors(file);
  if (references.length) throw new CaseFileError(references);
  file.meta.locale ??= 'en';
  file.meta.currency ??= /^he\b/.test(file.meta.locale) ? 'ILS' : 'USD';
  const documents = new Map(file.documents.map((doc) => [doc.id, { status: 'held', type: 'other', ...doc }]));
  file.documents = [...documents.values()];
  const side = new Map(file.parties.map((party) => [party.id, party.side]));
  for (const claim of file.claims) {
    claim.opposing = side.get(claim.by) === 'theirs';
    claim.elements = claim.elements.map((element) => {
      // An admission is drawn as evidence already; the same passage counts once.
      const evidence = (element.evidence ?? []).filter((item) => !(element.admitted && item.doc === element.admitted.doc && item.at === element.admitted.at));
      return { ...element, evidence, status: elementStatus(element, documents) };
    });
  }
  file.events.sort((a, b) => a.date.localeCompare(b.date));
  file.deadlines.sort((a, b) => a.date.localeCompare(b.date));
  return {
    ...file,
    byId: {
      documents,
      parties: new Map(file.parties.map((party) => [party.id, party])),
      claims: new Map(file.claims.map((claim) => [claim.id, claim])),
    },
    findings: collectFindings(file, documents),
  };
}

export function readCaseFile(source) {
  let raw;
  try { raw = JSON.parse(fs.readFileSync(source, 'utf8').replace(/^\uFEFF/, '')); }
  catch (error) { throw new CaseFileError([`${source}: ${error.message}`]); }
  return loadCase(raw);
}
