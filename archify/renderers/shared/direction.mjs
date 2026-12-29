// Right-to-left scenes for every native diagram type.
//
// The renderers lay out, route and repair in one canonical space whose x axis
// grows from the reading start. For a right-to-left document the finished
// scene is reflected once, just before publication: boxes, routes, ports and
// data-* geometry are mirrored while text, icons and brand marks stay upright.
// Layout engines therefore need no direction branches, and left-to-right
// documents never enter this module's transforms.
import fs from 'node:fs';
import { SVG_TAG_TOKEN, parseAttrs } from './svg-tags.mjs';

export const RTL_LANGUAGES = Object.freeze(['ar', 'arc', 'ckb', 'dv', 'fa', 'ha', 'he', 'iw', 'khw', 'ks', 'ku', 'ps', 'sd', 'ug', 'ur', 'yi']);
const RTL_LANGUAGE_SET = new Set(RTL_LANGUAGES);
const LTR_SCRIPT = /-(?:latn|cyrl)\b/i;

// Strong right-to-left letters: Hebrew, Arabic, Syriac, Thaana, NKo and their
// presentation forms, and the shekel sign, which Hebrew places after the sum.
// Digits and punctuation are deliberately absent.
export const RTL_LETTER = /[\u20AA\u0590-\u05FF\u0600-\u065F\u066A-\u06EF\u06FA-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/u;

// An explicit meta.direction wins. Otherwise the *requested* locale decides,
// never the resolved catalog: an RTL language without a bundled catalog still
// reads right to left.
export function resolveDirection(meta = {}) {
  if (meta?.direction === 'rtl' || meta?.direction === 'ltr') return meta.direction;
  const locale = String(meta?.locale ?? '');
  if (LTR_SCRIPT.test(locale)) return 'ltr';
  return RTL_LANGUAGE_SET.has(locale.toLowerCase().split('-')[0]) ? 'rtl' : 'ltr';
}

const round = (value) => {
  const rounded = Math.round(value * 1000) / 1000;
  return Object.is(rounded, -0) ? 0 : rounded;
};
const isNumber = (value) => value !== undefined && /^\s*[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?\s*$/i.test(value);

const ARITY = { M: 2, L: 2, H: 1, V: 1, C: 6, S: 4, Q: 4, T: 2, A: 7, Z: 0 };

// Reflects path data about x = axis / 2, preserving command letters so that
// checks which read orthogonal and rounded segments see the same grammar.
export function mirrorPath(d, axis) {
  const commands = [];
  const source = String(d);
  let index = 0;
  let command = null;
  const skip = () => { while (index < source.length && /[\s,]/.test(source[index])) index += 1; };
  const number = () => {
    skip();
    const match = /^[+-]?(?:\d+\.?\d*|\.\d+)(?:e[+-]?\d+)?/i.exec(source.slice(index));
    if (!match) throw new Error(`mirrorPath: expected a number in ${JSON.stringify(source.slice(0, 80))}`);
    index += match[0].length;
    return Number(match[0]);
  };
  // Arc flags may be written without separators ("a5 5 0 0110 0").
  const flag = () => { skip(); const value = source[index]; index += 1; return Number(value); };
  for (skip(); index < source.length; skip()) {
    if (/[MLHVCSQTAZ]/i.test(source[index])) { command = source[index]; index += 1; }
    else if (command === null) throw new Error(`mirrorPath: path data must start with a command: ${JSON.stringify(source.slice(0, 80))}`);
    const upper = command.toUpperCase();
    if (upper === 'Z') { commands.push(command); command = null; continue; }
    const relative = command !== upper && !(upper === 'M' && commands.length === 0);
    const flip = (x) => round(relative ? -x : axis - x);
    const values = [];
    if (upper === 'A') {
      const [rx, ry, rotation] = [number(), number(), number()];
      const [large, sweep] = [flag(), flag()];
      values.push(rx, ry, round(-rotation), large, sweep ? 0 : 1, flip(number()), round(number()));
    } else {
      for (let position = 0; position < ARITY[upper]; position += 1) {
        const value = number();
        const horizontal = upper === 'H' || (upper !== 'V' && position % 2 === 0);
        values.push(horizontal ? flip(value) : value);
      }
    }
    commands.push(`${command} ${values.join(' ')}`);
    if (upper === 'M') command = command === 'm' ? 'l' : 'L';
  }
  return commands.join(' ');
}

const mirrorPairs = (value, axis, pairSeparator, axisSeparator) => value.split(pairSeparator)
  .map((pair) => {
    const [x, ...rest] = pair.trim().split(axisSeparator);
    return isNumber(x) ? [round(axis - Number(x)), ...rest].join(axisSeparator) : pair;
  }).join(pairSeparator);

function mirrorPoints(value, axis) {
  const numbers = value.trim().split(/[\s,]+/).map(Number);
  const pairs = [];
  for (let index = 0; index + 1 < numbers.length; index += 2) pairs.push(`${round(axis - numbers[index])},${numbers[index + 1]}`);
  return pairs.join(' ');
}

const TRANSLATE = /^\s*translate\(\s*([+-]?[\d.]+)(?:[\s,]+([+-]?[\d.]+))?\s*\)\s*(?:scale\(\s*([\d.]+)\s*\))?\s*$/;
// Artwork that must not be reflected, with the unscaled width of its own box.
function uprightArtwork(attrs) {
  if (attrs['data-semantic-sigil'] !== undefined) return 16;
  if (/\bbrand-mark\b/.test(attrs.class ?? '')) return 20;
  if (/\barchify-drilldown-mark\b/.test(attrs.class ?? '')) return 0;
  return null;
}

function setAttribute(tag, name, value) {
  const pattern = new RegExp(`(\\s${name}\\s*=\\s*)(?:"[^"]*"|'[^']*')`);
  return pattern.test(tag)
    ? tag.replace(pattern, (_match, head) => `${head}"${value}"`)
    : tag.replace(/^<[A-Za-z][\w:-]*/, (head) => `${head} ${name}="${value}"`);
}

function mirrorTag(tag, name, attrs, axis, { rtlText }) {
  let next = tag;
  const set = (key, value) => { next = setAttribute(next, key, value); };
  const point = (key) => { if (isNumber(attrs[key])) set(key, round(axis - Number(attrs[key]))); };
  if (name === 'text' || name === 'tspan') {
    point('x');
    if (rtlText && isNumber(attrs.dx)) set('dx', round(-Number(attrs.dx)));
    if (name === 'text') {
      // An SVG text anchor resolves against its own direction: "start" of a
      // right-to-left run is already its right edge. Only runs without a
      // right-to-left letter (dates, sums, case numbers) swap the anchor.
      if (rtlText) set('direction', 'rtl');
      else if ((attrs['text-anchor'] ?? 'start') === 'start') set('text-anchor', 'end');
      else if (attrs['text-anchor'] === 'end') set('text-anchor', 'start');
    }
  } else if (['rect', 'image', 'use', 'foreignObject', 'svg'].includes(name)) {
    // A percentage-sized backdrop already covers both halves of the scene.
    if (isNumber(attrs.width)) set('x', round(axis - Number(attrs.x ?? 0) - Number(attrs.width)));
  } else if (name === 'line') { point('x1'); point('x2'); }
  else if (name === 'circle' || name === 'ellipse') point('cx');
  else if (name === 'path' && attrs.d) set('d', mirrorPath(attrs.d, axis));
  else if ((name === 'polygon' || name === 'polyline') && attrs.points) set('points', mirrorPoints(attrs.points, axis));

  if (attrs['data-composition-points']) set('data-composition-points', mirrorPairs(attrs['data-composition-points'], axis, ';', ','));
  if (attrs['data-junction-vertex']) set('data-junction-vertex', mirrorPairs(attrs['data-junction-vertex'], axis, ';', ' '));
  if (attrs['data-motion-path']) set('data-motion-path', mirrorPath(attrs['data-motion-path'], axis));
  if (isNumber(attrs['data-timeline-x'])) set('data-timeline-x', round(axis - Number(attrs['data-timeline-x'])));
  if (isNumber(attrs['data-legend-x'])) set('data-legend-x', round(axis - Number(attrs['data-legend-x']) - Number(attrs['data-legend-width'] ?? 0)));
  return next;
}

const decode = (value) => value.replace(/<[^>]*>/g, '')
  .replace(/&#x([\da-f]+);/gi, (_match, hex) => String.fromCodePoint(Number.parseInt(hex, 16)))
  .replace(/&#(\d+);/g, (_match, decimal) => String.fromCodePoint(Number(decimal)));

// Reflects one renderer-produced SVG. Fails loudly on a transform it does not
// understand rather than publishing a half-mirrored scene.
export function mirrorScene(svg) {
  const root = /<svg\b[^>]*\bviewBox="([^"]+)"/.exec(svg);
  if (!root) throw new Error('mirrorScene: the scene has no viewBox');
  const [originX, , width] = root[1].trim().split(/[\s,]+/).map(Number);
  const sceneAxis = 2 * originX + width;
  const stack = [{ name: '#root', axis: sceneAxis, frozen: false }];
  let output = '';
  let cursor = 0;
  let rtlText = false;
  let rootSeen = false;
  for (const match of svg.matchAll(SVG_TAG_TOKEN)) {
    const [token, closing, name] = match;
    output += svg.slice(cursor, match.index);
    cursor = match.index + token.length;
    if (!name) { output += token; continue; }
    if (closing) {
      while (stack.length > 1 && stack.pop().name !== name);
      output += token;
      continue;
    }
    const selfClosing = /\/\s*>$/.test(token);
    const parent = stack.at(-1);
    const attrs = parseAttrs(token);
    const frame = { name, axis: parent.axis, frozen: parent.frozen };
    let next = token;
    if (!rootSeen && name === 'svg') {
      rootSeen = true;
      next = setAttribute(token, 'data-scene-direction', 'rtl');
    } else if (!parent.frozen) {
      if (['defs', 'style', 'title', 'desc', 'script', 'marker', 'pattern', 'clipPath', 'mask'].includes(name)) frame.frozen = true;
      else {
        if (name === 'text') {
          const end = svg.indexOf('</text>', cursor);
          rtlText = RTL_LETTER.test(decode(svg.slice(cursor, end === -1 ? cursor : end)));
        }
        if (attrs.transform) {
          const transform = TRANSLATE.exec(attrs.transform);
          if (!transform) throw new Error(`mirrorScene: unsupported transform ${JSON.stringify(attrs.transform)}`);
          const [, tx, ty = '0', scale = '1'] = transform;
          const artwork = uprightArtwork(attrs);
          const x = round(parent.axis - Number(tx) - (artwork ?? 0) * Number(scale));
          next = setAttribute(next, 'transform', `translate(${x} ${ty})${transform[3] ? ` scale(${scale})` : ''}`);
          if (artwork !== null) frame.frozen = true;
          else frame.axis = 0;
          if (name !== 'g') next = mirrorTag(next, name, attrs, 0, { rtlText });
        } else next = mirrorTag(next, name, attrs, parent.axis, { rtlText });
      }
    }
    output += next;
    if (!selfClosing) stack.push(frame);
  }
  return output + svg.slice(cursor);
}

const assetText = (name) => fs.readFileSync(new URL(`../../assets/rtl/${name}`, import.meta.url), 'utf8');
const fontCache = new Map();
const HEBREW_RANGE = 'U+0591-05F4, U+200C-200F, U+20AA, U+FB1D-FB4F';
// The vertical metrics are overridden to JetBrains Mono's, so wrapped labels keep
// the line boxes that every renderer's spacing was measured against.
function hebrewFontCss() {
  if (!fontCache.has('he')) {
    const face = (file, range, family = 'Heebo') => `@font-face { font-family: '${family}'; font-style: normal; font-weight: 100 900; font-display: swap;
      ascent-override: 102%; descent-override: 30%; line-gap-override: 0%;
      src: url(data:font/woff2;base64,${fs.readFileSync(new URL(`../../assets/rtl/${file}`, import.meta.url)).toString('base64')}) format('woff2');
      unicode-range: ${range}; }`;
    fontCache.set('alias', face('heebo-hebrew.woff2', HEBREW_RANGE, 'JetBrains Mono'));
    fontCache.set('he', `/*
Heebo variable WOFF2 subsets (Hebrew, Latin) from @fontsource-variable/heebo 6.0.0.
Copyright 2014 The Heebo Project Authors (https://github.com/OdedEzer/heebo)
Licensed under the SIL Open Font License, Version 1.1: https://openfontlicense.org
*/
${face('heebo-latin.woff2', 'U+0020-007E, U+00A0-00FF, U+0131, U+0152-0153, U+02C6, U+02DA, U+02DC, U+2013-2014, U+2018-201A, U+201C-201E, U+2022, U+2026, U+2039-203A, U+2044, U+20AC, U+2122, U+2212, U+2215')}
${face('heebo-hebrew.woff2', HEBREW_RANGE)}
`);
  }
  return fontCache.get('he');
}

const HAS_HEBREW = /[\u05d0-\u05ea]/;

// Pages with an English frame, such as comparisons and stories, still hold
// Hebrew text. The face covers Hebrew letters only, inside the font the drawing
// already names, so everything else on the page stays as it was.
export function hebrewDrawingCss(text) {
  if (!HAS_HEBREW.test(text)) return '';
  hebrewFontCss();
  return fontCache.get('alias');
}
export function withHebrewFont(html) {
  if (!HAS_HEBREW.test(html)) return html;
  const css = `${hebrewFontCss()}${hebrewDrawingCss(html)}
body :not(svg, svg *, code, pre) { font-family: 'Heebo', system-ui, 'Segoe UI', sans-serif !important; }
body :is(h1, h2, h3) { letter-spacing: -0.02em; line-height: 1.15; }`;
  return html.replace('</head>', () => `<style>${css}</style>\n</head>`);
}

const MONO_STACK = /(['"])JetBrains Mono\1(?=\s*,)/g;
const usesHebrew = (locale) => /^(?:he|iw|yi)\b/i.test(String(locale ?? ''));
const scriptFamily = (locale) => (usesHebrew(locale) ? "'Heebo'" : "system-ui, 'Segoe UI', Tahoma, 'Noto Sans Arabic'");

// A standalone SVG has no page around it, so it carries the script's font and
// text rule itself. Left-to-right scenes get nothing.
export function standaloneSceneCss(svg) {
  const root = /<svg\b[^>]*>/.exec(svg)?.[0] ?? '';
  if (!/\bdata-scene-direction="rtl"/.test(root)) return readingFont() ? { fontCss: hebrewFontCss(), rootRule: `svg { font-family: ${READING_STACK}; }`, textRule: 'svg text { letter-spacing: 0; }' } : null;
  const locale = /\blang="([^"]+)"/.exec(root)?.[1];
  return {
    fontCss: usesHebrew(locale) ? hebrewFontCss() : '',
    rootRule: `svg { font-family: ${scriptFamily(locale)}, 'JetBrains Mono', ui-monospace, monospace; }`,
    textRule: `svg[data-scene-direction="rtl"] text[direction="rtl"] { font-family: ${scriptFamily(locale)}, sans-serif; letter-spacing: 0; }`,
  };
}

// Viewer runtime statements that measure from a physical side. A document is
// self-contained, so its own copy is adjusted instead of teaching every
// left-to-right page about direction. A missing statement stops the build:
// silently skipping one would ship a page that sweeps time backwards.
const RUNTIME_PATCHES = [
  ['title clearance', 'headerRect.right-tools.left+gap', 'tools.right-headerRect.left+gap'],
  ['timeline sweep', 'var at=lead+(x1>x0?(xs[index]-x0)/(x1-x0):0)*sweep;', 'var at=lead+(x1>x0?(x1-xs[index])/(x1-x0):0)*sweep;'],
  ['timeline playhead', 'if(box&&x1>x0)addPlayhead(box,x0,x1,lead,sweep,extras);', 'if(box&&x1>x0)addPlayhead(box,x1,x0,lead,sweep,extras);'],
  ['waterfall origin', 'var x0=ruler.x-(ruler.start-t0)*pxPerUnit;', 'var x0=ruler.x+ruler.width+(ruler.start-t0)*pxPerUnit;'],
  ['waterfall playhead', 'addPlayhead(box,x0,x0+(t1-t0)*pxPerUnit,lead,replay,extras);', 'addPlayhead(box,x0,x0-(t1-t0)*pxPerUnit,lead,replay,extras);'],
];
// A diagram wider than a phone opens at its reading start, the right edge.
const START_SCROLL = `<script>(function(){var c=document.querySelector('.diagram-container');if(!c)return;var move=function(){if(c.scrollWidth>c.clientWidth+1&&c.scrollLeft===0)c.scrollLeft=c.scrollWidth;};move();window.addEventListener('load',move,{once:true});})();</script>`;

function patchRuntime(text) {
  return RUNTIME_PATCHES.reduce((source, [label, from, to]) => {
    if (source.split(from).length !== 2) throw new Error(`rtlTemplate: expected exactly one "${label}" statement in the viewer runtime`);
    return source.replace(from, () => to);
  }, text);
}

// Adds the right-to-left stylesheet and script-appropriate fonts to the shared
// template. Exports read the same <style id="archify-fonts"> block, so images
// and standalone SVG keep the embedded Hebrew face.
export function rtlTemplate(template, locale) {
  const family = scriptFamily(locale);
  const [head, fonts, rest] = splitFontBlock(template);
  const patched = patchRuntime(rest).replace(MONO_STACK, (name) => `${family}, ${name}`)
    .replace('</head>', () => `<style id="archify-rtl">\n${assetText('rtl.css')}</style>\n</head>`)
    .replace(/<\/body>(?![\s\S]*<\/body>)/, () => `${START_SCROLL}\n</body>`);
  const css = usesHebrew(locale) ? `${fonts}\n${hebrewFontCss()}  ` : fonts;
  return `${head}${css}${patched}`;
}

// Legal maps in a left-to-right language use the same typeface as the case page
// instead of the code font. The legal builder asks for it; a diagram drawn with
// the ordinary commands never does.
const READING_STACK = "'Heebo', 'JetBrains Mono', ui-monospace, monospace";
const readingFont = () => process.env.ARCHIFY_LEGAL_FONT === '1';
export function readingTemplate(template) {
  if (!readingFont()) return template;
  const [head, fonts, rest] = splitFontBlock(template);
  const page = rest.replace(MONO_STACK, (name) => `'Heebo', ${name}`)
    .replace('</head>', () => `<style id="archify-reading">html body { font-family: 'Heebo', system-ui, 'Segoe UI', sans-serif; }</style>\n</head>`);
  return `${head}${fonts}\n${hebrewFontCss()}  ${page}`;
}

function splitFontBlock(template) {
  const open = '<style id="archify-fonts">';
  const start = template.indexOf(open);
  const end = start === -1 ? -1 : template.indexOf('</style>', start);
  if (end === -1) throw new Error('rtlTemplate: template has no <style id="archify-fonts"> block');
  const from = start + open.length;
  return [template.slice(0, from), template.slice(from, end), template.slice(end)];
}

export function markDocumentDirection(html, direction) {
  return direction === 'rtl' ? html.replace(/<html lang="[^"]*"/, (tag) => `${tag} dir="rtl"`) : html;
}
