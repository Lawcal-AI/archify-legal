// Words the legal layer adds around the author's own text.
const EN = {
  caseFile: 'Case file', project: 'Legal project', fictional: 'Fictional example', fictionalNote: 'Sample data. Every party, document and number here is invented.',
  confidential: 'Privileged and confidential', asOf: 'As of {date}', back: 'Back to the case',
  court: 'Court', number: 'File no.', judge: 'Judge', stage: 'Stage', client: 'Client',
  proof: 'What is proven', proofLead: 'Status is computed from the cited documents. An element stays a gap until a document in hand supports it, and a party\'s own word is not proof.',
  matrix: 'Proof matrix', element: 'Element', status: 'Status', maps: 'Maps', chronology: 'Chronology', deadlines: 'Deadlines', plan: 'Work plan', exhibits: 'Documents', findings: 'Open points', procedure: 'Procedure', parties: 'Parties',
  findingsLead: '{count} in all, most serious first', noFindings: 'No open points.', moreFindings: 'Show {count} more',
  openMap: 'Open the interactive map', print: 'Print', theme: 'Light / dark', all: 'All', date: 'Date', event: 'Event', source: 'Source', document: 'Document', usedIn: 'Cited in', times: '{count}×', notCited: 'Not cited',
  exhibit: 'Exhibit', from: 'From', owner: 'Owner', basis: 'Basis', amount: 'Amount', by: 'By {name}', burden: 'Burden: {name}', against: '{by} against {against}', defence: 'Defence by {by}',
  confirmed: 'Checked by {name}', unconfirmed: 'Not yet checked by a lawyer', daysLeft: '{count} days left', oneDayLeft: '1 day left', today: 'Today', overdue: 'Passed {count} days ago', overdueOne: 'Passed yesterday', done: 'Done', addCalendar: 'Add to calendar',
  sumProven: 'our elements supported', sumGaps: 'gaps on our side', sumOpenings: 'gaps on theirs', outOf: 'of {count}', sumDocs: 'documents', sumNext: 'to next deadline', sumPassed: 'earliest open deadline', sumTasks: 'tasks done', none: 'None',
  partiesTitle: 'Who is who', partiesSub: 'Parties and how they relate', chronologyTitle: 'What happened', chronologySub: 'See at a glance where the sides agree', procedureTitle: 'Where the case stands', procedureSub: 'Steps taken, the current step and what follows', planTitle: 'Who does what, and in what order', planSub: 'Workstreams and what each task waits for', claimSub: 'Each element and the documents for and against it',
  stageClaim: 'Claim', nounParty: 'Party', nounStep: 'Step', nounTask: 'Task', nounProof: 'Proof',
  legalNotice: 'A working aid, not legal advice. Check every entry against its source.', builtWith: 'Built with Archify Legal',
  supports: 'supports', contradicts: 'contradicts', asserts: 'asserts', admittedAt: 'admitted', noEvidence: 'No evidence yet',
  lanes: { ours: 'Our side', theirs: 'Other side', court: 'Court', joint: 'Both sides' },
  sides: { ours: 'Our side', theirs: 'Other side', neutral: 'Neutral', third: 'Third party' },
  proofStatus: { admitted: 'Admitted', supported: 'Supported', contested: 'Contested', asserted: 'Asserted only', contradicted: 'Contradicted', gap: 'Gap' },
  eventStatus: { agreed: 'Agreed', alleged: 'Alleged', disputed: 'Disputed', determined: 'Determined' },
  docStatus: { held: 'In hand', requested: 'Requested', missing: 'Missing' },
  stepStatus: { done: 'Done', current: 'Now', upcoming: 'Ahead', optional: 'Optional' },
  taskStatus: { done: 'Done', active: 'In progress', upcoming: 'Ahead', blocked: 'Blocked' },
  severity: { opening: 'Opening', high: 'High', medium: 'Medium', low: 'Low' },
  finding: {
    'claim-without-elements': 'The claim lists no elements to prove',
    'claim-without-basis': 'The claim names no legal basis',
    'element-gap': 'No document in hand supports this element',
    'element-asserted': 'Only the party itself says so',
    'element-contradicted': 'The documents in hand point only the other way',
    'opponent-asserted': 'Only the other side itself says so',
    'opponent-contradicted': 'The documents in hand contradict this part of their claim',
    'opponent-proven': 'The documents in hand support this part of their claim',
    'opponent-gap': 'No document we hold supports this part of their claim',
    'element-contested': 'Documents point both ways',
    'event-without-source': 'The event cites no source',
    'event-after-update': 'Dated after the file was last updated',
    'allegation-without-author': 'Alleged, but not by whom',
    'deadline-overdue': 'The date has passed and nothing shows what happened',
    'step-date-passed': 'The step is dated in the past, and nothing shows what happened',
    'deadline-unconfirmed': 'No lawyer has checked this date',
    'deadline-without-basis': 'No order, rule or clause is given for the date',
    'cited-document-not-held': 'Relies on a document that is not in hand: {doc}',
    'evidence-without-pinpoint': 'No page or paragraph given for {doc}',
    'document-missing': 'The document is missing',
    'document-requested': 'Requested and not yet received',
    'document-unused': 'Nothing in the file cites this document',
    'document-undated': 'The document has no date',
    'task-overdue': 'The task is past its end date',
    'task-without-owner': 'The task has no owner',
  },
};

const HE = {
  caseFile: 'תיק', project: 'פרויקט משפטי', fictional: 'דוגמה בדויה', fictionalNote: 'נתוני הדגמה. כל הצדדים, המסמכים והסכומים כאן בדויים.',
  confidential: 'חסוי: חיסיון עורך דין ולקוח', asOf: 'נכון ליום {date}', back: 'חזרה לתיק',
  court: 'ערכאה', number: 'מס׳ תיק', judge: 'שופט/ת', stage: 'שלב', client: 'הלקוח',
  proof: 'מה כבר מוכח', proofLead: 'המצב מחושב מהמסמכים. יסוד נחשב פער עד שמסמך שבידינו תומך בו, וטענת צד אינה הוכחה.',
  matrix: 'מטריצת הוכחה', element: 'יסוד', status: 'מצב', maps: 'מפות', chronology: 'ציר הזמן', deadlines: 'מועדים', plan: 'תוכנית עבודה', exhibits: 'מסמכים', findings: 'נקודות פתוחות', procedure: 'ההליך', parties: 'הצדדים',
  findingsLead: '{count} בסך הכול, מהחמורה לקלה', noFindings: 'אין נקודות פתוחות.', moreFindings: 'הצגת {count} נוספות',
  openMap: 'לפתיחת המפה האינטראקטיבית', print: 'הדפסה', theme: 'בהיר / כהה', all: 'הכול', date: 'תאריך', event: 'אירוע', source: 'מקור', document: 'מסמך', usedIn: 'מצוטט', times: '{count} פעמים', notCited: 'לא מצוטט',
  exhibit: 'נספח', from: 'מטעם', owner: 'אחראי', basis: 'מקור המועד', amount: 'סכום', by: 'לטענת {name}', burden: 'נטל ההוכחה: {name}', against: '{by} נגד {against}', defence: 'טענות הגנה של {by}',
  confirmed: 'נבדק על ידי {name}', unconfirmed: 'טרם נבדק על ידי עורך דין', daysLeft: 'עוד {count} ימים', oneDayLeft: 'מחר', today: 'היום', overdue: 'חלף לפני {count} ימים', overdueOne: 'חלף אתמול', done: 'בוצע', addCalendar: 'הוספה ליומן',
  sumProven: 'יסודות שלנו נתמכים', sumGaps: 'פערים אצלנו', sumOpenings: 'פערים אצל הצד שכנגד', outOf: 'מתוך {count}', sumDocs: 'מסמכים', sumNext: 'עד המועד הבא', sumPassed: 'המועד הפתוח המוקדם ביותר', sumTasks: 'משימות הושלמו', none: 'אין',
  partiesTitle: 'מי נגד מי', partiesSub: 'הצדדים והקשרים ביניהם', chronologyTitle: 'מה קרה ומתי', chronologySub: 'הצבע מראה אם הצדדים מסכימים על העובדה', procedureTitle: 'איפה התיק עומד', procedureSub: 'מה כבר נעשה, מה קורה עכשיו ומה בהמשך', planTitle: 'מי עושה מה, ובאיזה סדר', planSub: 'ערוצי העבודה ומה כל משימה ממתינה לו', claimSub: 'כל יסוד והמסמכים שתומכים בו או סותרים אותו',
  stageClaim: 'העילה', nounParty: 'צד', nounStep: 'שלב בהליך', nounTask: 'משימה', nounProof: 'הוכחה',
  legalNotice: 'כלי עזר לעבודה, לא ייעוץ משפטי. יש לבדוק כל פרט מול המקור.', builtWith: 'נבנה עם Archify Legal',
  supports: 'תומך', contradicts: 'סותר', asserts: 'טענת הצד', admittedAt: 'הודאה', noEvidence: 'אין ראיה עדיין',
  lanes: { ours: 'הצד שלנו', theirs: 'הצד שכנגד', court: 'בית המשפט', joint: 'שני הצדדים' },
  sides: { ours: 'הצד שלנו', theirs: 'הצד שכנגד', neutral: 'גורם ניטרלי', third: 'צד שלישי' },
  proofStatus: { admitted: 'הודאה', supported: 'נתמך', contested: 'במחלוקת', asserted: 'נטען בלבד', contradicted: 'נסתר', gap: 'פער' },
  eventStatus: { agreed: 'מוסכם', alleged: 'נטען', disputed: 'במחלוקת', determined: 'נקבע' },
  docStatus: { held: 'בידינו', requested: 'התבקש', missing: 'חסר' },
  stepStatus: { done: 'הושלם', current: 'עכשיו', upcoming: 'בהמשך', optional: 'אפשרי' },
  taskStatus: { done: 'הושלם', active: 'בעבודה', upcoming: 'בהמשך', blocked: 'חסום' },
  severity: { opening: 'הזדמנות', high: 'גבוה', medium: 'בינוני', low: 'נמוך' },
  finding: {
    'claim-without-elements': 'לעילה לא פורטו יסודות להוכחה',
    'claim-without-basis': 'לעילה לא צוין מקור נורמטיבי',
    'element-gap': 'אין בידינו מסמך שתומך ביסוד הזה',
    'element-asserted': 'רק הצד הטוען אומר זאת, ואין מסמך נוסף שתומך',
    'element-contradicted': 'המסמכים שבידינו רק סותרים את היסוד הזה',
    'opponent-asserted': 'רק הצד שכנגד אומר זאת, ואין מסמך נוסף שתומך',
    'opponent-contradicted': 'המסמכים שבידינו סותרים את היסוד הזה של הצד שכנגד',
    'opponent-proven': 'המסמכים שבידינו תומכים ביסוד הזה של הצד שכנגד',
    'opponent-gap': 'אין בידינו מסמך שתומך ביסוד הזה של הצד שכנגד',
    'element-contested': 'המסמכים מצביעים לשני הכיוונים',
    'event-without-source': 'לאירוע אין מקור',
    'event-after-update': 'התאריך מאוחר ממועד עדכון התיק',
    'allegation-without-author': 'נטען, אך לא צוין על ידי מי',
    'deadline-overdue': 'המועד חלף, ואין תיעוד של מה שקרה',
    'step-date-passed': 'תאריך השלב עבר, ואין תיעוד של מה שקרה',
    'deadline-unconfirmed': 'אף עורך דין לא בדק את המועד',
    'deadline-without-basis': 'לא צוינו החלטה, תקנה או סעיף שקובעים את המועד',
    'cited-document-not-held': 'נשען על מסמך שאינו בידינו: {doc}',
    'evidence-without-pinpoint': 'לא צוינו עמוד או סעיף עבור {doc}',
    'document-missing': 'המסמך חסר',
    'document-requested': 'התבקש וטרם התקבל',
    'document-unused': 'שום דבר בתיק לא מצטט את המסמך',
    'document-undated': 'למסמך אין תאריך',
    'task-overdue': 'מועד הסיום של המשימה חלף',
    'task-without-owner': 'למשימה אין אחראי',
  },
};

const CATALOGS = { en: EN, he: HE };
export const LEGAL_LOCALES = Object.keys(CATALOGS);

const fill = (template, values) => template.replace(/\{(\w+)\}/g, (_match, key) => String(values[key] ?? ''));

export function legalText(locale) {
  const language = String(locale).toLowerCase().split('-')[0].replace(/^iw$/, 'he');
  const catalog = CATALOGS[language] ?? EN;
  const t = (key, values) => {
    const found = key.split('.').reduce((node, part) => node?.[part], catalog);
    if (typeof found !== 'string') throw new Error(`legal string "${key}" is missing`);
    return values ? fill(found, values) : found;
  };
  t.translated = language in CATALOGS;
  t.date = (iso) => {
    const [year, month, day] = iso.split('-').map(Number);
    // The numeric day.month.year form is the one Israeli filings use.
    if (language === 'he') return `${day}.${month}.${year}`;
    return new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }).format(new Date(`${iso}T00:00:00Z`));
  };
  t.money = (amount, currency) => new Intl.NumberFormat(locale, { style: 'currency', currency, maximumFractionDigits: 0 }).format(amount);
  return t;
}
export const legalCatalogs = CATALOGS;
