// The case hub: one self-contained page that answers "where do we stand?"
// before anyone opens a map. Tables carry the full record; maps are linked.
import fs from 'node:fs';
import { esc } from '../renderers/shared/utils.mjs';
import { resolveDirection } from '../renderers/shared/direction.mjs';
import { cite, claimPage, standing } from './diagrams.mjs';
import { toDay, unproven } from './model.mjs';

const PROOF_TONE = { admitted: 'known', supported: 'good', contested: 'open', asserted: '', gap: 'bad' };
const EVENT_TONE = { agreed: 'good', alleged: 'open', disputed: 'bad', determined: 'known' };
const DOC_TONE = { held: '', requested: 'open', missing: 'bad' };
const TASK_TONE = { done: 'good', active: 'open', upcoming: '', blocked: 'bad' };
const SEVERITY_TONE = { high: 'bad', opening: 'known', medium: 'open', low: '' };
const VISIBLE_FINDINGS = 7;

const tag = (label, tone = '') => `<span class="tag ${tone}">${esc(label)}</span>`;
const asset = (name) => fs.readFileSync(new URL(`../assets/rtl/${name}`, import.meta.url)).toString('base64');
const face = (family, file, range) => `@font-face{font-family:'${family}';font-weight:300 900;font-display:swap;src:url(data:font/woff2;base64,${asset(file)}) format('woff2');unicode-range:${range}}`;
const LATIN = 'U+0020-007E,U+00A0-00FF,U+2013-2014,U+2018-201E,U+2022,U+2026,U+20AC';
const HEBREW = 'U+0591-05F4,U+200C-200F,U+20AA,U+FB1D-FB4F';
// Font notices travel with the embedded font files.
const fontCss = () => `/* Heebo, Copyright 2014 The Heebo Project Authors (https://github.com/OdedEzer/heebo). Frank Ruhl Libre, Copyright 2015 The Frank Ruhl Libre Project Authors (https://github.com/fontef/frankruhllibre). Both under the SIL Open Font License 1.1, https://openfontlicense.org */
${face('Heebo', 'heebo-latin.woff2', LATIN)}${face('Heebo', 'heebo-hebrew.woff2', HEBREW)}${face('Frank Ruhl Libre', 'frank-ruhl-libre-latin.woff2', LATIN)}${face('Frank Ruhl Libre', 'frank-ruhl-libre-hebrew.woff2', HEBREW)}`;

const section = (id, title, lead, body) => `<section id="${id}" aria-labelledby="${id}-title"><div class="head"><h2 id="${id}-title">${esc(title)}</h2>${lead ? `<p>${esc(lead)}</p>` : ''}</div>${body}</section>`;

function remaining(deadline, file, t) {
  if (deadline.status === 'done') return [t('done'), 'good'];
  const days = toDay(deadline.date) - toDay(file.meta.as_of);
  if (days < 0) return [t('overdue', { count: -days }), 'bad'];
  if (days === 0) return [t('today'), 'bad'];
  return [days === 1 ? t('oneDayLeft') : t('daysLeft', { count: days }), days <= 14 ? 'open' : ''];
}

function summary(file, t) {
  const figure = (value, label, of, bad) => `<div${bad ? ' class="bad"' : ''}><dt>${esc(label)}</dt><dd>${esc(value)}${of === undefined ? '' : ` <small>${esc(of)}</small>`}</dd></div>`;
  const elements = file.claims.filter((claim) => !claim.opposing).flatMap((claim) => claim.elements);
  const openings = file.claims.filter((claim) => claim.opposing).flatMap((claim) => claim.elements);
  const count = (status) => elements.filter((element) => element.status === status).length;
  const next = file.deadlines.find((deadline) => deadline.status === 'open');
  const days = next && toDay(next.date) - toDay(file.meta.as_of);
  const figures = [];
  if (elements.length) figures.push(figure(count('supported') + count('admitted'), t('sumProven'), t('outOf', { count: elements.length })), figure(elements.filter(unproven).length, t('sumGaps'), undefined, elements.some(unproven)));
  if (openings.length) figures.push(figure(openings.filter(unproven).length, t('sumOpenings')));
  if (file.tasks.length) figures.push(figure(file.tasks.filter((task) => task.status === 'done').length, t('sumTasks'), t('outOf', { count: file.tasks.length })));
  if (file.documents.length) figures.push(figure(file.documents.filter((doc) => doc.status === 'held').length, t('sumDocs'), t('outOf', { count: file.documents.length })));
  if (next) figures.push(figure(days < 0 ? t('overdue', { count: -days }) : days === 0 ? t('today') : days === 1 ? t('oneDayLeft') : t('daysLeft', { count: days }), t('sumNext'), undefined, days <= 0));
  return figures.length ? `<dl class="sum">${figures.join('')}</dl>` : '';
}

function matrix(file, t, pages) {
  const claims = file.claims.filter((claim) => claim.elements.length);
  if (!claims.length) return '';
  const uses = (element) => [...(element.admitted ? [{ ...element.admitted, admitted: true }] : []), ...element.evidence];
  const used = new Set(claims.flatMap((claim) => claim.elements.flatMap((element) => uses(element).map((use) => use.doc))));
  const documents = file.documents.filter((doc) => used.has(doc.id));
  const head = documents.map((doc) => `<th scope="col">${doc.exhibit && doc.exhibit !== doc.title ? `<b>${esc(doc.exhibit)}</b>` : ''}${esc(doc.title)}</th>`).join('');
  const cell = (element, doc) => {
    const found = uses(element).filter((use) => use.doc === doc.id);
    if (!found.length) return '<td class="cell"></td>';
    return `<td class="cell">${found.map((use) => {
      if (doc.status !== 'held') return `<span class="hole">${esc(t(`docStatus.${doc.status}`))}</span>`;
      const word = use.admitted ? t('admittedAt') : t(use.effect ?? 'supports');
      return `<span class="${use.admitted ? 'known' : { contradicts: 'open', asserts: 'said' }[use.effect] ?? 'good'}" title="${esc([word, use.note].filter(Boolean).join(': '))}" aria-label="${esc([word, use.at].filter(Boolean).join(', '))}">${esc(use.at ?? word)}</span>`;
    }).join('')}</td>`;
  };
  const rows = claims.map((claim) => {
    const title = pages.some((page) => page.name === claimPage(claim)) ? `<a href="${claimPage(claim)}.html">${esc(claim.title)}</a>` : esc(claim.title);
    const detail = [standing(file, claim, t), claim.amount && t.money(claim.amount, file.meta.currency), claim.basis].filter(Boolean).join(' · ');
    return `<tr class="claim"><th scope="rowgroup" colspan="${documents.length + 2}">${title}<span class="sub">${esc(detail)}</span></th></tr>${claim.elements.map((element) => `<tr><th scope="row">${esc(element.title)}${element.note ? `<span class="sub">${esc(element.note)}</span>` : ''}</th><td>${tag(t(`proofStatus.${element.status}`), PROOF_TONE[element.status])}</td>${documents.map((doc) => cell(element, doc)).join('')}</tr>`).join('')}`;
  }).join('');
  const key = [['good', 'supports'], ['known', 'admittedAt'], ['open', 'contradicts'], ['said', 'asserts']].map(([tone, word]) => `<span><i class="${tone}"></i>${esc(t(word))}</span>`).join('')
    + `<span><i class="hole"></i>${esc(`${t('docStatus.requested')} / ${t('docStatus.missing')}`)}</span>`;
  return section('proof', t('proof'), t('proofLead'), `<div class="panel scroll" tabindex="0" role="region" aria-label="${esc(t('matrix'))}"><table class="matrix"><thead><tr><th scope="col">${esc(t('element'))}</th><th scope="col">${esc(t('status'))}</th>${head}</tr></thead><tbody>${rows}</tbody></table></div><div class="key">${key}</div>`);
}

function findings(file, t) {
  const item = (finding) => {
    const doc = finding.doc && file.byId.documents.get(finding.doc);
    return `<li><h3>${esc(finding.title)}</h3>${tag(t(`severity.${finding.severity}`), SEVERITY_TONE[finding.severity])}<span class="sub">${esc(t(`finding.${finding.code}`, { doc: doc ? doc.title : '' }))}</span></li>`;
  };
  const all = file.findings;
  if (!all.length) return section('findings', t('findings'), '', `<div class="panel"><p class="quiet">${esc(t('noFindings'))}</p></div>`);
  const rest = all.slice(VISIBLE_FINDINGS);
  return section('findings', t('findings'), t('findingsLead', { count: all.length }), `<div class="panel"><ul class="list">${all.slice(0, VISIBLE_FINDINGS).map(item).join('')}</ul>${rest.length ? `<details><summary>${esc(t('moreFindings', { count: rest.length }))}</summary><ul class="list">${rest.map(item).join('')}</ul></details>` : ''}</div>`);
}

function deadlines(file, t) {
  if (!file.deadlines.length) return '';
  const items = [...file.deadlines].sort((a, b) => (a.status === 'done') - (b.status === 'done') || a.date.localeCompare(b.date)).map((deadline) => {
    const [label, tone] = remaining(deadline, file, t);
    const checked = deadline.confirmed_by ? t('confirmed', { name: deadline.confirmed_by }) : t('unconfirmed');
    return `<li${deadline.status === 'done' ? ' class="past"' : ''}><h3>${esc(deadline.title)}</h3>${tag(label, tone)}<span class="sub">${esc([t.date(deadline.date), deadline.owner, deadline.basis, ...(deadline.sources ?? []).map((source) => cite(file, source))].filter(Boolean).join(' · '))}<br><span${deadline.confirmed_by || deadline.status === 'done' ? '' : ' class="late"'}>${esc(checked)}</span></span></li>`;
  }).join('');
  const calendar = file.deadlines.some((deadline) => deadline.status === 'open') ? `<a class="file" href="deadlines.ics" download>${esc(t('addCalendar'))}</a>` : '';
  return section('deadlines', t('deadlines'), t('asOf', { date: t.date(file.meta.as_of) }), `<div class="panel"><ul class="list">${items}</ul></div>${calendar}`);
}

function maps(file, t, pages) {
  if (!pages.length) return '';
  const isWide = (page) => page.role === 'chronology' || page.role === 'plan';
  const others = pages.filter((page) => !isWide(page));
  // Pairs first, then threes, so no row is left with a hole.
  const halves = others.length === 1 ? 0 : [0, 4, 2][others.length % 3];
  const card = (page) => {
    const size = isWide(page) || others.length === 1 ? 'wide' : others.indexOf(page) < halves ? 'half' : '';
    const picture = ['light', 'dark'].map((theme) => `<img class="${theme}" src="images/${page.name}-${theme}.svg" alt="">`).join('');
    return `<a class="map ${size}" href="${page.name}.html" title="${esc(t('openMap'))}"><span class="art">${picture}</span><span class="cap"><h3>${esc(page.title)}</h3><span class="sub">${esc(page.subtitle ?? '')}</span></span></a>`;
  };
  return section('maps', t('maps'), t('openMap'), `<div class="maps">${[...pages.filter(isWide), ...others].map(card).join('')}</div>`);
}

function chronology(file, t) {
  if (!file.events.length) return '';
  const statuses = Object.keys(EVENT_TONE).filter((status) => file.events.some((event) => event.status === status));
  const chips = statuses.length > 1 ? `<div class="chips" role="group" aria-label="${esc(t('status'))}"><button type="button" aria-pressed="true" data-filter="">${esc(t('all'))}</button>${statuses.map((status) => `<button type="button" aria-pressed="false" data-filter="${status}">${esc(t(`eventStatus.${status}`))}</button>`).join('')}</div>` : '';
  const rows = file.events.map((event) => {
    const by = event.status === 'alleged' && event.by ? t('by', { name: file.byId.parties.get(event.by).name }) : '';
    return `<tr data-status="${event.status}"><td class="when">${esc(t.date(event.date))}</td><td>${esc(event.title)}${event.detail || by ? `<span class="sub">${esc([by, event.detail].filter(Boolean).join(' · '))}</span>` : ''}</td><td>${tag(t(`eventStatus.${event.status}`), EVENT_TONE[event.status])}</td><td>${(event.sources ?? []).length ? event.sources.map((source) => `<span class="sub">${esc(cite(file, source))}</span>`).join('') : tag(t('none'), 'bad')}</td></tr>`;
  }).join('');
  return section('chronology', t('chronology'), '', `${chips}<div class="panel scroll"><table id="events"><thead><tr><th scope="col">${esc(t('date'))}</th><th scope="col">${esc(t('event'))}</th><th scope="col">${esc(t('status'))}</th><th scope="col">${esc(t('source'))}</th></tr></thead><tbody>${rows}</tbody></table></div>`);
}

function citationCounts(file) {
  const counts = new Map();
  const add = (source) => source && counts.set(source.doc, (counts.get(source.doc) ?? 0) + 1);
  file.events.forEach((event) => event.sources?.forEach(add));
  [...file.relations, ...file.procedure, ...file.deadlines].forEach((item) => item.sources?.forEach(add));
  file.claims.forEach((claim) => claim.elements.forEach((element) => { add(element.admitted); element.evidence.forEach(add); }));
  return counts;
}

function documents(file, t) {
  if (!file.documents.length) return '';
  const counts = citationCounts(file);
  const cites = file.claims.length + file.events.length > 0;
  const marked = file.documents.some((doc) => doc.exhibit);
  const rows = file.documents.map((doc) => `<tr>${marked ? `<td class="when">${esc(doc.exhibit ?? '')}</td>` : ''}<td>${esc(doc.title)}${doc.note || doc.file ? `<span class="sub">${esc([doc.note, doc.file].filter(Boolean).join(' · '))}</span>` : ''}</td><td class="when">${doc.date ? esc(t.date(doc.date)) : ''}</td><td>${doc.from ? esc(file.byId.parties.get(doc.from).name) : ''}</td><td>${tag(t(`docStatus.${doc.status}`), DOC_TONE[doc.status])}</td>${cites ? `<td>${counts.has(doc.id) ? esc(t('times', { count: counts.get(doc.id) })) : `<span class="sub">${esc(t('notCited'))}</span>`}</td>` : ''}</tr>`).join('');
  const heads = [...(marked ? ['exhibit'] : []), 'document', 'date', 'from', 'status', ...(cites ? ['usedIn'] : [])].map((key) => `<th scope="col">${esc(t(key))}</th>`).join('');
  return section('documents', t('exhibits'), '', `<div class="panel scroll"><table><thead><tr>${heads}</tr></thead><tbody>${rows}</tbody></table></div>`);
}

function gantt(file, t) {
  const dated = file.tasks.filter((task) => task.start && task.end);
  if (dated.length < 2) return '';
  const first = Math.min(...dated.map((task) => toDay(task.start)));
  const last = Math.max(...dated.map((task) => toDay(task.end))) + 1;
  const at = (day) => `${(((day - first) / (last - first)) * 100).toFixed(2)}%`;
  const step = Math.max(7, Math.ceil((last - first) / 6 / 7) * 7);
  const ticks = [];
  for (let day = first; day < last - step / 3; day += step) ticks.push(`<span class="tick" style="inset-inline-start:${at(day)}">${esc(t.date(new Date(day * 86_400_000).toISOString().slice(0, 10)))}</span>`);
  const today = toDay(file.meta.as_of);
  const now = today >= first && today <= last ? `<span class="now" style="inset-inline-start:${at(today)}"></span>` : '';
  const streams = [...new Set(dated.map((task) => task.stream))];
  const rows = streams.map((stream) => `<div class="stream">${esc(stream)}</div>${dated.filter((task) => task.stream === stream).map((task) => `<div class="row"><div class="name">${esc(task.title)}<span class="sub">${esc([task.owner, t(`taskStatus.${task.status}`)].filter(Boolean).join(' · '))}</span></div><div class="track">${now}<span class="bar-fill tag ${TASK_TONE[task.status]}" title="${esc(`${t.date(task.start)} – ${t.date(task.end)}`)}" style="inset-inline-start:${at(toDay(task.start))};width:${(((toDay(task.end) + 1 - toDay(task.start)) / (last - first)) * 100).toFixed(2)}%"></span></div></div>`).join('')}`).join('');
  const key = Object.entries(TASK_TONE).filter(([status]) => dated.some((task) => task.status === status)).map(([status, tone]) => `<span><i class="tag ${tone}"></i>${esc(t(`taskStatus.${status}`))}</span>`).join('');
  return section('plan', t('plan'), t('asOf', { date: t.date(file.meta.as_of) }), `<div class="panel scroll"><div class="gantt"><div class="axis"><span></span><div class="track">${ticks.join('')}</div></div>${rows}</div></div><div class="key">${key}</div>`);
}

const SCRIPT = `(function(){var root=document.documentElement,key='archify-theme';try{var saved=localStorage.getItem(key);if(saved==='dark'||saved==='light')root.dataset.theme=saved;else if(matchMedia('(prefers-color-scheme: dark)').matches)root.dataset.theme='dark';}catch(e){}
document.getElementById('theme').addEventListener('click',function(){root.dataset.theme=root.dataset.theme==='dark'?'light':'dark';try{localStorage.setItem(key,root.dataset.theme);}catch(e){}});
document.getElementById('print').addEventListener('click',function(){document.querySelectorAll('details').forEach(function(d){d.open=true;});print();});
var chips=document.querySelectorAll('[data-filter]');chips.forEach(function(chip){chip.addEventListener('click',function(){chips.forEach(function(c){c.setAttribute('aria-pressed',String(c===chip));});document.querySelectorAll('#events tbody tr').forEach(function(row){row.hidden=Boolean(chip.dataset.filter)&&row.dataset.status!==chip.dataset.filter;});});});})();`;

export function renderHub(file, t, pages) {
  const { meta } = file;
  const direction = resolveDirection(meta);
  const facts = [['number', meta.number], ['court', meta.court], ['judge', meta.judge], ['stage', meta.stage], ['client', meta.client && file.byId.parties.get(meta.client).name]]
    .filter(([, value]) => value).map(([key, value]) => `<div><dt>${esc(t(key))}</dt><dd>${esc(value)}</dd></div>`).join('');
  const pair = [findings(file, t), deadlines(file, t)].filter(Boolean).join('');
  const body = [matrix(file, t, pages), `<div class="pair">${pair}</div>`, maps(file, t, pages), chronology(file, t), documents(file, t)];
  const plan = gantt(file, t);
  // A project opens on its plan; a dispute opens on its proof.
  body.splice(file.kind === 'project' ? 0 : 2, 0, plan);
  return `<!DOCTYPE html>
<html lang="${esc(meta.locale)}" dir="${direction}" data-theme="light">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="robots" content="noindex">
<title>${esc(meta.title)}</title>
<style>${fontCss()}</style>
<style>${fs.readFileSync(new URL('./hub.css', import.meta.url), 'utf8')}</style>
</head>
<body>
<header class="top">
<div class="bar"><div>${meta.fictional ? tag(t('fictional'), 'open') : ''}<span>${esc(t(file.kind === 'project' ? 'project' : 'caseFile'))}</span><span>${esc(t('asOf', { date: t.date(meta.as_of) }))}</span>${meta.confidential ? `<strong>${esc(t('confidential'))}</strong>` : ''}</div><div><button type="button" id="theme">${esc(t('theme'))}</button><button type="button" id="print">${esc(t('print'))}</button></div></div>
<h1>${esc(meta.title)}</h1>
${meta.subtitle ? `<p class="lead">${esc(meta.subtitle)}</p>` : ''}
${facts ? `<dl class="facts">${facts}</dl>` : ''}
</header>
<main>
${summary(file, t)}
${body.filter(Boolean).join('\n')}
</main>
<footer><span>${esc(t('legalNotice'))}${meta.fictional ? ` ${esc(t('fictionalNote'))}` : ''}</span><span>${esc(t('builtWith'))}</span></footer>
<script>${SCRIPT}</script>
</body>
</html>
`;
}

// RFC 5545 all-day entries. An unchecked date says so in its title, because a
// calendar strips every other warning away.
export function renderCalendar(file, t) {
  const text = (value) => String(value).replace(/\\/g, '\\\\').replace(/([;,])/g, '\\$1').replace(/\r?\n/g, '\\n');
  const fold = (line) => {
    const parts = [];
    let current = '';
    for (const char of line) {
      if (Buffer.byteLength(current + char) > 73) { parts.push(current); current = ''; }
      current += char;
    }
    return [...parts, current].join('\r\n ');
  };
  const stamp = `${file.meta.as_of.replace(/-/g, '')}T000000Z`;
  const events = file.deadlines.filter((deadline) => deadline.status === 'open').flatMap((deadline) => {
    const next = new Date((toDay(deadline.date) + 1) * 86_400_000).toISOString().slice(0, 10).replace(/-/g, '');
    const checked = deadline.confirmed_by ? t('confirmed', { name: deadline.confirmed_by }) : t('unconfirmed');
    return ['BEGIN:VEVENT', `UID:${deadline.id}-${deadline.date}@archify-legal`, `DTSTAMP:${stamp}`,
      `DTSTART;VALUE=DATE:${deadline.date.replace(/-/g, '')}`, `DTEND;VALUE=DATE:${next}`,
      `SUMMARY:${text(`${deadline.title}${deadline.confirmed_by ? '' : ` (${t('unconfirmed')})`}`)}`,
      `DESCRIPTION:${text([file.meta.title, deadline.basis, deadline.owner, checked].filter(Boolean).join('\n'))}`,
      'TRANSP:TRANSPARENT', 'END:VEVENT'];
  });
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Archify Legal//Case file//EN', 'CALSCALE:GREGORIAN', ...events, 'END:VCALENDAR', ''].map(fold).join('\r\n');
}
