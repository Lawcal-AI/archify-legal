// Compiles a loaded case into ordinary Archify diagrams. Nothing here draws:
// each function returns typed JSON for the native renderers.

const SIDE_TYPE = { ours: 'backend', theirs: 'security', neutral: 'external', third: 'cloud' };
const PARTY_ICON = { company: 'building', person: 'person', public: 'court', court: 'court', expert: 'chart', witness: 'eye', lawyer: 'briefcase', insurer: 'security', bank: 'coins' };
const DOC_ICON = { contract: 'contract', letter: 'mail', email: 'mail', invoice: 'coins', minutes: 'people', report: 'chart', expert: 'chart', photo: 'eye', testimony: 'person', record: 'database', pleading: 'scales', decision: 'gavel', other: 'doc' };
const RELATION_VARIANT = { contract: 'default', claim: 'security', money: 'emphasis', representation: 'dashed', control: 'default', other: 'dashed' };
const STEP_TYPE = { done: 'backend', current: 'cloud', upcoming: 'external', optional: 'database' };
const TASK_TYPE = { done: 'backend', active: 'cloud', upcoming: 'external', blocked: 'security' };
const PROOF_TYPE = { admitted: 'frontend', supported: 'backend', contested: 'cloud', gap: 'security' };
const PROOF_ICON = { admitted: 'handshake', supported: 'success', contested: 'scales', gap: 'warning' };
const EVENT_KIND = { agreed: 'recovery', alleged: 'action', disputed: 'alert', determined: 'change' };
const ALL_TYPES = ['frontend', 'backend', 'database', 'cloud', 'security', 'messagebus', 'external'];

const compact = (object) => Object.fromEntries(Object.entries(object).filter(([, value]) => value !== undefined && value !== ''));
const lines = (...parts) => parts.filter(Boolean).join('\n\n') || undefined;

export function cite(file, source) {
  const doc = file.byId.documents.get(source.doc);
  return [doc.exhibit ?? doc.title, source.at].filter(Boolean).join(', ');
}
const citeAll = (file, sources) => (sources ?? []).map((source) => cite(file, source)).join(' · ');

function meta(file, t, name, title, subtitle, extra = {}) {
  return compact({
    title, subtitle, locale: file.meta.locale, output: `${name}.html`,
    visual_preset: file.meta.preset, feedback_links: false,
    return: { href: 'index.html', label: t('back') },
    ...extra,
  });
}

// The renderers name node kinds after software parts. Legal pages rename them
// in the legend and in the reader's detail panel alike.
const legalWords = (type, noun, labels) => ({
  legend: { mode: 'auto', entries: Object.fromEntries(ALL_TYPES.map((kind) => [kind, labels[kind] ? { label: labels[kind] } : { visible: false }])) },
  translations: { [`node.context.${type}`]: noun, ...Object.fromEntries(Object.entries(labels).map(([kind, label]) => [`viewer.kind.${kind}`, label])) },
});
const labelsBy = (types, t, group) => Object.fromEntries(Object.entries(types).map(([key, type]) => [type, t(`${group}.${key}`)]));

function partiesDiagram(file, t) {
  if (file.parties.length < 2 || file.relations.length === 0) return null;
  // The architecture layout draws linked parts; a party nobody relates to
  // stays in the tables, where it is still visible.
  const linked = new Set(file.relations.flatMap((relation) => [relation.from, relation.to]));
  return {
    schema_version: 1, diagram_type: 'architecture', layout: { mode: 'auto' },
    meta: meta(file, t, 'parties', t('partiesTitle'), t('partiesSub'), legalWords('architecture', t('nounParty'), labelsBy(SIDE_TYPE, t, 'sides'))),
    components: file.parties.filter((party) => linked.has(party.id)).map((party) => compact({
      id: party.id, type: SIDE_TYPE[party.side], label: party.name, sublabel: party.role,
      icon: PARTY_ICON[party.kind], explanation: party.detail, emphasis: party.id === file.meta.client || undefined,
    })),
    connections: file.relations.map((relation, index) => compact({
      id: `relation-${index + 1}`, from: relation.from, to: relation.to, label: relation.label,
      variant: RELATION_VARIANT[relation.kind ?? 'other'], detail: citeAll(file, relation.sources) || undefined,
    })),
  };
}

function chronologyDiagram(file, t) {
  if (file.events.length === 0) return null;
  const tracks = [...new Set(file.events.map((event) => event.track).filter(Boolean))];
  const lanes = tracks.map((label, index) => ({ id: `track-${index + 1}`, label }));
  return compact({
    schema_version: 1, diagram_type: 'timeline',
    meta: meta(file, t, 'chronology', t('chronologyTitle'), t('chronologySub'), {
      evidence: file.meta.fictional ? 'illustrative' : 'observed',
      translations: Object.fromEntries(Object.entries(EVENT_KIND).map(([status, kind]) => [`legend.timeline.${kind}`, t(`eventStatus.${status}`)])),
    }),
    lanes: lanes.length > 1 ? lanes : undefined,
    events: file.events.map((event) => compact({
      id: event.id, at: event.date, title: event.short ?? event.title, kind: EVENT_KIND[event.status],
      lane: lanes.length > 1 ? `track-${tracks.indexOf(event.track ?? tracks[0]) + 1}` : undefined,
      detail: [t(`eventStatus.${event.status}`), event.status === 'alleged' && event.by ? t('by', { name: file.byId.parties.get(event.by).name }) : null, citeAll(file, event.sources)].filter(Boolean).join(' · '),
    })),
  });
}

export const claimPage = (claim) => `claim-${claim.id}`;

// Proof map geometry, in reading-start coordinates: claim, elements, evidence.
const COLUMN = { claim: { x: 40, width: 230 }, element: { x: 350, width: 270 }, proof: { x: 700, width: 250 } };
const ROW = { proof: 58, element: 74, claim: 104, gap: 14, group: 34, top: 60 };

// One card per use of a document. Repeating a document under every element it
// serves keeps each line of proof readable on its own and free of crossings;
// the card carries the exact page.
function proofCards(file, element, t) {
  const uses = [
    ...(element.admitted ? [{ ...element.admitted, admitted: true }] : []),
    ...element.evidence,
  ];
  if (uses.length === 0) return [{ label: t('noEvidence'), type: 'security', icon: 'none', variant: 'dashed' }];
  return uses.map((use) => {
    const doc = file.byId.documents.get(use.doc);
    const held = doc.status === 'held';
    const against = use.effect === 'contradicts';
    return {
      label: doc.title,
      sublabel: [doc.exhibit, held ? use.at : t(`docStatus.${doc.status}`)].filter(Boolean).join(' · ') || undefined,
      type: held ? (use.admitted ? 'frontend' : against ? 'messagebus' : 'backend') : 'security',
      icon: DOC_ICON[doc.type],
      variant: held ? (against ? 'security' : 'emphasis') : 'dashed',
      explanation: lines(use.note, doc.note, doc.date && t.date(doc.date)),
      detail: use.admitted ? t('admittedAt') : against ? t('contradicts') : t('supports'),
    };
  });
}

function claimDiagram(file, claim, t) {
  if (claim.elements.length === 0) return null;
  const party = (id) => file.byId.parties.get(id)?.name;
  const components = [];
  const connections = [];
  const views = [];
  let y = ROW.top;
  claim.elements.forEach((element, index) => {
    const id = `element-${element.id}`;
    const cards = proofCards(file, element, t);
    const stack = cards.length * ROW.proof + (cards.length - 1) * ROW.gap;
    const height = Math.max(stack, ROW.element);
    components.push(compact({
      id, type: PROOF_TYPE[element.status], label: element.title, sublabel: t(`proofStatus.${element.status}`), icon: PROOF_ICON[element.status],
      pos: [COLUMN.element.x, y + (height - ROW.element) / 2], size: [COLUMN.element.width, ROW.element],
      explanation: lines(element.note, element.burden && t('burden', { name: party(element.burden) })),
    }));
    connections.push({ id: `needs-${index + 1}`, from: 'claim', to: id, fromSide: 'right', toSide: 'left' });
    cards.forEach((card, position) => {
      const { variant, detail, ...component } = card;
      const cardId = `proof-${index + 1}-${position + 1}`;
      components.push(compact({ id: cardId, ...component, pos: [COLUMN.proof.x, y + (height - stack) / 2 + position * (ROW.proof + ROW.gap)], size: [COLUMN.proof.width, ROW.proof] }));
      connections.push(compact({ id: `link-${index + 1}-${position + 1}`, from: id, to: cardId, variant, detail, fromSide: 'right', toSide: 'left' }));
    });
    views.push(compact({
      id: `view-${index + 1}`, label: [...element.title].slice(0, 48).join(''),
      focus: ['claim', id, ...cards.map((_card, position) => `proof-${index + 1}-${position + 1}`)],
      note: element.note && [...element.note].length <= 140 ? element.note : t(`proofStatus.${element.status}`),
    }));
    y += height + ROW.group;
  });
  const bottom = y - ROW.group;
  components.unshift(compact({
    id: 'claim', type: 'database', label: claim.title, icon: 'scales', emphasis: true,
    sublabel: claim.amount ? t.money(claim.amount, file.meta.currency) : undefined, explanation: claim.basis,
    pos: [COLUMN.claim.x, ROW.top + (bottom - ROW.top - ROW.claim) / 2], size: [COLUMN.claim.width, ROW.claim],
  }));
  return {
    schema_version: 1, diagram_type: 'architecture',
    meta: meta(file, t, claimPage(claim), claim.title, [t('against', { by: party(claim.by), against: party(claim.against) }), claim.basis].filter(Boolean).join(' · '), {
      ...legalWords('architecture', t('nounProof'), { database: t('stageClaim'), frontend: t('proofStatus.admitted'), backend: t('proofStatus.supported'), cloud: t('proofStatus.contested'), messagebus: t('contradicts'), security: t('proofStatus.gap') }),
      views: views.length > 1 ? views.slice(0, 5) : undefined,
    }),
    components, connections,
  };
}

function sequenceEdges(items) {
  return items.flatMap((item, index) => (item.after ?? (index > 0 ? [items[index - 1].id] : [])).map((from) => ({ from, to: item.id, item })));
}

function procedureDiagram(file, t) {
  if (file.procedure.length < 2) return null;
  const actors = ['ours', 'court', 'theirs', 'joint'].filter((actor) => file.procedure.some((step) => step.actor === actor));
  return {
    schema_version: 2, diagram_type: 'workflow', layout: { mode: 'auto' },
    meta: meta(file, t, 'procedure', t('procedureTitle'), t('procedureSub'), legalWords('workflow', t('nounStep'), labelsBy(STEP_TYPE, t, 'stepStatus'))),
    lanes: actors.map((actor) => ({ id: actor, label: t(`lanes.${actor}`) })),
    nodes: file.procedure.map((step) => compact({
      id: step.id, lane: step.actor, type: STEP_TYPE[step.status], label: step.title,
      sublabel: step.date ? t.date(step.date) : step.status === 'current' ? t('stepStatus.current') : undefined,
      icon: { done: 'success', current: 'clock', upcoming: 'waiting', optional: 'handshake' }[step.status],
      emphasis: step.status === 'current' || undefined, explanation: step.note,
    })),
    edges: sequenceEdges(file.procedure).map(({ from, to, item }, index) => ({ id: `then-${index + 1}`, from, to, variant: item.status === 'done' || item.status === 'current' ? 'emphasis' : item.status === 'optional' ? 'dashed' : 'default' })),
  };
}

function planDiagram(file, t) {
  if (file.tasks.length < 2) return null;
  const streams = [...new Set(file.tasks.map((task) => task.stream))];
  return {
    schema_version: 2, diagram_type: 'workflow', layout: { mode: 'auto' },
    meta: meta(file, t, 'plan', t('planTitle'), t('planSub'), legalWords('workflow', t('nounTask'), labelsBy(TASK_TYPE, t, 'taskStatus'))),
    lanes: streams.map((label, index) => ({ id: `stream-${index + 1}`, label })),
    nodes: file.tasks.map((task) => compact({
      id: task.id, lane: `stream-${streams.indexOf(task.stream) + 1}`, type: TASK_TYPE[task.status], label: task.title,
      sublabel: [task.owner, task.end && t.date(task.end)].filter(Boolean).join(' · '),
      icon: { done: 'success', active: 'active', upcoming: 'waiting', blocked: 'warning' }[task.status],
      emphasis: task.status === 'active' || undefined, explanation: task.note,
    })),
    edges: file.tasks.flatMap((task) => (task.after ?? []).map((from) => ({ from, to: task.id, task })))
      .map(({ from, to, task }, index) => ({ id: `waits-${index + 1}`, from, to, variant: task.status === 'blocked' ? 'security' : task.status === 'done' ? 'emphasis' : 'default' })),
  };
}

// Returns the pages to render, in reading order.
export function compileDiagrams(file, t) {
  const pages = [
    ['parties', 'parties', partiesDiagram(file, t)],
    ['chronology', 'chronology', chronologyDiagram(file, t)],
    ...file.claims.map((claim) => [claimPage(claim), 'claim', claimDiagram(file, claim, t)]),
    ['procedure', 'procedure', procedureDiagram(file, t)],
    ['plan', 'plan', planDiagram(file, t)],
  ];
  return pages.filter(([, , diagram]) => diagram).map(([name, role, diagram]) => ({ name, role, type: diagram.diagram_type, title: diagram.meta.title, subtitle: diagram.meta.subtitle, diagram }));
}
