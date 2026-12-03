// Per-page CSS. The build puts the whole stylesheet (~95 KB) inside every page (<style id="main-css">).
// At serve time each page keeps only the rules its own markup uses, and the full stylesheet loads
// without blocking the first paint (cached for later pages and for what the app adds after start-up).
// Pages get much lighter, and their text-to-HTML ratio goes up.
//
// A rule stays when every class in its selector is on the page (`.sm\:p-4`, `.hover\:x:hover`,
// `.group:hover .group-hover\:y`), ignoring classes inside :not(). Rules without classes (elements,
// :root, *), @font-face, @keyframes and @property always stay.
const fs = require("fs");
const path = require("path");

const BUILD_DIR = path.join(__dirname, "..", "..", "frontend", "build");
const CSS_DIR = path.join(BUILD_DIR, "static", "css");

// ── A small parser for the minified stylesheet: rules, and at-rules with or without a block ──
function block(css, i) { // css[i] === "{" → index just after the matching "}"
  let depth = 0, q = null;
  for (; i < css.length; i++) {
    const c = css[i];
    if (q) { if (c === "\\") i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'") q = c;
    else if (c === "{") depth++;
    else if (c === "}" && --depth === 0) return i + 1;
  }
  return css.length;
}
function until(css, i, chars) { // index of the first of `chars` outside quotes/parens
  let q = null, paren = 0;
  for (; i < css.length; i++) {
    const c = css[i];
    if (q) { if (c === "\\") i++; else if (c === q) q = null; continue; }
    if (c === '"' || c === "'") q = c;
    else if (c === "(") paren++;
    else if (c === ")") paren--;
    else if (!paren && chars.includes(c)) return i;
  }
  return css.length;
}
const NESTED = /^@(media|supports|layer|container|document)\b/i;
function parse(css, start = 0, end = css.length) {
  const nodes = [];
  let i = start;
  while (i < end) {
    while (i < end && /\s/.test(css[i])) i++;
    if (i >= end) break;
    if (css[i] === "@") {
      const j = until(css, i, "{;");
      const prelude = css.slice(i, j);
      if (j >= end || css[j] === ";") { nodes.push({ raw: css.slice(i, j + 1) }); i = j + 1; continue; }
      const k = block(css, j);
      if (NESTED.test(prelude)) nodes.push({ at: prelude, children: parse(css, j + 1, k - 1) });
      else nodes.push({ raw: css.slice(i, k) }); // @font-face, @keyframes, @property, @page …
      i = k;
    } else {
      const j = until(css, i, "{");
      const k = block(css, j);
      nodes.push({ selectors: splitSelectors(css.slice(i, j)), body: css.slice(j, k) });
      i = k;
    }
  }
  return nodes;
}
function splitSelectors(s) {
  const out = [];
  let cur = "", paren = 0, bracket = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "\\") { cur += c + (s[i + 1] || ""); i++; continue; }
    if (c === "(") paren++; else if (c === ")") paren--;
    else if (c === "[") bracket++; else if (c === "]") bracket--;
    if (c === "," && !paren && !bracket) { out.push(cur.trim()); cur = ""; } else cur += c;
  }
  if (cur.trim()) out.push(cur.trim());
  return out;
}

// Class names in a selector, unescaped (".sm\:text-base" → "sm:text-base").
const unescape = (s) => s.replace(/\\([0-9a-fA-F]{1,6}\s?|[\s\S])/g, (_, c) => (/^[0-9a-fA-F]{1,6}\s?$/.test(c) ? String.fromCodePoint(parseInt(c, 16)) : c));
function classesOf(sel) {
  const s = sel.replace(/:not\((?:[^()]|\([^()]*\))*\)/g, "");
  const out = [];
  const re = /\.((?:\\[0-9a-fA-F]{1,6}\s?|\\[\s\S]|[A-Za-z0-9_ -￿-])+)/g;
  let m;
  while ((m = re.exec(s))) out.push(unescape(m[1]));
  return out;
}

// Classes the page uses, plus ones the app adds on the <html> element at start-up.
const ALWAYS = ["snap-takeover"];
function pageClasses(html) {
  const set = new Set(ALWAYS);
  for (const m of html.matchAll(/\sclass="([^"]*)"/g)) {
    const v = m[1].replace(/&amp;/g, "&").replace(/&quot;/g, '"').replace(/&#x27;|&#39;/g, "'").replace(/&lt;/g, "<").replace(/&gt;/g, ">");
    for (const c of v.split(/\s+/)) if (c) set.add(c);
  }
  return set;
}

function emit(nodes, used) {
  let out = "";
  for (const n of nodes) {
    if (n.raw) out += n.raw;
    else if (n.children) { const inner = emit(n.children, used); if (inner) out += `${n.at}{${inner}}`; }
    else {
      const keep = n.selectors.filter((sel) => classesOf(sel).every((c) => used.has(c)));
      if (keep.length) out += keep.join(",") + n.body;
    }
  }
  return out;
}

let sheet = null; // { file, href, nodes }
function loadSheet() {
  try {
    const file = fs.readdirSync(CSS_DIR).find((f) => /^main\.[a-f0-9]+\.css$/.test(f));
    if (!file) return null;
    if (sheet && sheet.file === file) return sheet;
    const css = fs.readFileSync(path.join(CSS_DIR, file), "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
    sheet = { file, href: `/static/css/${file}`, nodes: parse(css) };
    return sheet;
  } catch { return null; }
}

const INLINE_RE = /<style id="main-css">[\s\S]*?<\/style>/;
// Swap the page's inlined full stylesheet for the rules it uses + a non-blocking link to the full one.
function apply(html) {
  if (!html || !INLINE_RE.test(html)) return html;
  const s = loadSheet();
  if (!s) return html;
  try {
    const css = emit(s.nodes, pageClasses(html)).replace(/<\/style/gi, "<\\/style");
    const full = `<link rel="preload" href="${s.href}" as="style" onload="this.onload=null;this.rel='stylesheet'"><noscript><link rel="stylesheet" href="${s.href}"></noscript>`;
    return html.replace(INLINE_RE, () => `<style id="main-css">${css}</style>${full}`);
  } catch { return html; }
}

module.exports = { apply, parse, classesOf, pageClasses, emit };
