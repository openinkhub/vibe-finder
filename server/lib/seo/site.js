// Site-level SEO tools: redirects, 404 log, robots.txt, llms.txt, sitemap and real-visitor vitals.
const { getDb } = require("../core");
const { BLOG_REDIRECTS, RETIRED_SLUGS } = require("../blogSeo");
const { PAGES, SITE_URL, getOverrides, pageHtml, cached } = require("../render");
const cheerio = require("cheerio");
const { getSettings, defaultRobots, baseLlms } = require("./settings");

// ── Redirects ──
// Built-in redirects (merged duplicate posts, old client-side aliases) + ones added in the admin.
const BUILT_IN = {
  ...Object.fromEntries(Object.entries(BLOG_REDIRECTS).map(([slug, to]) => [`/blog/${slug}`, to])),
  "/look-lab": "/corporate-professional-makeup-services",
  // Common guesses for the sitemap and feed, sent to the real ones.
  "/sitemap_index.xml": "/sitemap.xml",
  "/sitemaps.xml": "/sitemap.xml",
  "/sitemap.txt": "/sitemap.xml",
  "/sitemap.html": "/sitemap.xml",
  "/feed": "/blog", "/rss": "/blog", "/rss.xml": "/blog", "/feed.xml": "/blog", "/atom.xml": "/blog", "/index.xml": "/blog",
  "/locations": "/contact",
  "/try-on": "/book-bridal-makeup-package-karnataka",
  "/legal": "/privacy",
  "/party-and-non-bridal-makeup-karnatka": "/party-and-non-bridal-makeup-karnataka",
  "/hire-celebrirt-makeup-artist-for-wedding": "/hire-celebrity-makeup-artist-for-wedding",
  // Common addresses people (and old links) guess.
  "/home": "/", "/index.html": "/", "/index.php": "/",
  "/about": "/about-us", "/about-rekha": "/about-us",
  "/services": "/bridal-makeup-bangalore", "/makeup-services": "/bridal-makeup-bangalore",
  "/bridal-makeup": "/bridal-makeup-artist-bangalore", "/bridal": "/bridal-makeup-artist-bangalore",
  "/courses": "/makeup-course-training-bangalore", "/academy": "/makeup-course-training-bangalore", "/makeup-courses": "/makeup-course-training-bangalore",
  "/self-grooming": "/self-grooming-classes", "/self-grooming-workshop": "/self-grooming-classes",
  "/gallery": "/portfolio", "/reviews": "/testimonials", "/contact-us": "/contact", "/blogs": "/blog",
  "/privacy-policy": "/privacy", "/terms-and-conditions": "/terms", "/refund-policy": "/refund", "/cookie-policy": "/cookies",
  "/groom-makeup": "/groom-makeup-artist-bangalore", "/engagement": "/engagement-makeup", "/party-makeup": "/party-makeup-artist-bangalore",
  // Old-site addresses still requested (from the 404 log).
  "/updates.php/95881/bridal-makeup-course-in-banglore-": "/bridal-makeup-course-bangalore",
  "/updates.php/95421/Bridal-makeup-package-in-Banglore-": "/book-bridal-makeup-package-karnataka",
  "/updates.php/98080/makeover-artist-": "/", "/updates.php/97627/makeover-artist-": "/",
  "/archive": "/blog", "/course": "/makeup-course-training-bangalore", "/courses": "/makeup-course-training-bangalore", "/null": "/",
  "/terms-of-service": "/terms", "/terms-of-service.html": "/terms",
  "/contactus": "/contact", "/contact.html": "/contact", "/get-in-touch": "/contact", "/pages/contact": "/contact", "/pages/contact-us": "/contact",
  "/en": "/", "/en/home": "/", "/en/index.html": "/", "/english": "/", "/main": "/", "/new": "/", "/old": "/",
  ...Object.fromEntries(Array.from({ length: 40 }, (_, n) => [`/blog${n + 1}`, "/blog"])),
};

// Address patterns that can't be listed one by one (checked after the exact list).
// Returns the target path, or null.
const SITEMAP_GUESS = /^\/([\w-]+\/)*(sitemap(_index)?|news[-_]sitemap|sitemap[-_]?\d*)\.(xml|rss|txt)$/i;
function patternRedirect(raw) {
  let p = String(raw || "");
  try { p = decodeURIComponent(p); } catch { /* keep */ }
  // A whole srcset list requested as one address ("/img/u/x/480.webp 480w, /img/u/x/800.webp 800w"):
  // send it to the first image in the list.
  if (/\s\d+w,/.test(p)) return p.split(/\s/)[0];
  // Junk stuck on the end of a link: "#section" encoded into the path, "&gsessionid=…", ";jsessionid=…",
  // "=…". Only when what's left is a real page or post, so bot junk isn't sent anywhere.
  const cut = normPath(p.replace(/[#&;=].*$/, ""));
  if (cut !== normPath(p) && (PAGES.some((x) => x.path === cut) || /^\/blog\/[a-z0-9-]+$/.test(cut))) return cut;
  // A post address with an extra segment ("/blog/<post>/<anything>") → the post.
  const post = /^(\/blog\/[a-z0-9-]+)\/[^/]+\/?$/.exec(p);
  if (post) return post[1];
  if (SITEMAP_GUESS.test(p) && p !== "/sitemap.xml") return "/sitemap.xml";
  // Old-site posts: /updates.php/<id>/<title> → the closest page by topic.
  const m = /^\/updates\.php\/\d+\/?(.*)$/i.exec(p);
  if (m) {
    const t = m[1].toLowerCase();
    if (/course|class|academy|training|learn/.test(t)) return "/makeup-course-training-bangalore";
    if (/groom(ing)?\b|self/.test(t)) return "/self-grooming-classes";
    if (/engagement/.test(t)) return "/engagement-makeup";
    if (/bridal|bride|wedding/.test(t)) return "/bridal-makeup-artist-bangalore";
    if (/party|reception|sangeet/.test(t)) return "/party-makeup-artist-bangalore";
    return "/";
  }
  return null;
}

// A wrong-case or slightly different address for a real page (e.g. /About-Us, /Contact/)
// is sent to the page instead of a 404. Exact addresses always win.
function closestPage(p) {
  const low = p.toLowerCase();
  const hits = PAGES.filter((x) => x.path.toLowerCase() === low);
  return hits.length === 1 ? hits[0].path : null;
}

let redirectCache = null;
let redirectLoading = null;
async function getRedirects() {
  // Serve the saved list at once; after a minute, refresh it in the background.
  if (redirectCache) {
    if (Date.now() - redirectCache.t >= 60000 && !redirectLoading) redirectLoading = loadRedirects().catch(() => {}).finally(() => { redirectLoading = null; });
    return redirectCache.map;
  }
  return loadRedirects();
}
async function loadRedirects() {
  const map = Object.fromEntries(Object.entries(BUILT_IN).map(([from, to]) => [from, { from, to, code: 301, builtIn: true }]));
  try {
    for (const r of await getDb().collection("redirects").find({}, { projection: { _id: 0 } }).toArray()) map[r.from] = r;
  } catch { /* db not ready */ }
  redirectCache = { t: Date.now(), map };
  return map;
}
const clearRedirects = () => { redirectCache = null; };

const normPath = (p) => {
  let x = String(p || "").trim();
  try { if (/^https?:\/\//.test(x)) x = new URL(x).pathname; } catch { /* keep */ }
  x = "/" + x.replace(/^\/+/, "");
  return x.length > 1 ? x.replace(/\/+$/, "") : x;
};

// ── 404 log ──
// Addresses that only bots and scanners ask for (other software's admin pages, backups,
// job/legal pages of foreign sites…). They get a plain 404 and are not logged.
const PROBE = /^\/(wp|wordpress|wp-[\w-]+|backup|backups|bk|bc|old|new|main|auth|admin\w*|\.env|\.git|cgi-bin|xmlrpc|phpmyadmin|careers|about\/careers|company\/careers|jobs|hiring|employment|join-us|join-our-team|join-the-team|work-with-us|work-here|opportunities|vacancies|talent|open-positions|recruitment|team|press|news|newsroom|collections|impressum|kontakt|ipfs|products\.json|__[\w-]+|ai\.txt|llm\.txt|security\.txt|news_sitemap\.xml|gtag\.js|gtm\.js|analytics\.js|seo|enquiries|content|studio|blog\/api-key|staff|wpx|v\d+|website|us|site\d*|media|store|shop|cms|portal|web|de|fr|ru|es|fonts|enhancecp|contact\/admin|\d{4}|this-page-does-not-exist[\w-]*|sa=\w*|BingSiteAuth\.xml|indexnow\.txt|humans\.txt|ads\.txt|app-ads\.txt|meta\.json)(\/|$)|\.(php|env|asp|aspx|jsp|cgi|ini|sql|zip|bak|gz|map)(\?|$)|^\/static\/(js|css)\//i;
// Job-page scanners try dozens of careers addresses (/career, /open-roles, /about-us/jobs, …).
const JOBS_PROBE = /^\/([\w-]+\/)?(careers?([-_][\w-]+)?|jobs?([-_][\w-]+)?|[\w-]*(openings|positions|vacanc(y|ies)|open-roles|open-jobs)|find-a-job|job-search|join|work-for-us)\/?$/i;
const isProbe = (p) => PROBE.test(String(p || "")) || JOBS_PROBE.test(String(p || ""));
// Image, script and style files of the old website. Answered "410 Gone" so search engines drop them.
const OLD_ASSET = /^\/(images|img|js|css|assets|uploads)\/.+\.(jpe?g|png|gif|webp|svg|js|css)$/i;
const isOldAsset = (p) => OLD_ASSET.test(String(p || "")) && !/^\/img\/u\//.test(String(p));

async function logNotFound(p, referrer) {
  try {
    await getDb().collection("not_found").updateOne({ path: p }, { $inc: { hits: 1 }, $set: { last_seen: new Date().toISOString(), referrer: (referrer || "").slice(0, 300) }, $setOnInsert: { first_seen: new Date().toISOString() } }, { upsert: true });
  } catch { /* best effort */ }
}

// ── robots.txt ──
async function robotsTxt() {
  const s = await getSettings();
  const txt = s.robots_txt || defaultRobots();
  // Keep crawlers off the WhatsApp redirect (see /whatsapp in server.js), even in a saved custom robots.txt.
  if (/^\s*disallow:\s*\/whatsapp\b/im.test(txt)) return txt;
  return /^user-agent:\s*\*\s*$/im.test(txt) ? txt.replace(/^(user-agent:\s*\*\s*)$/im, "$1\nDisallow: /whatsapp") : `User-agent: *\nDisallow: /whatsapp\n\n${txt}`;
}
// Does robots.txt (the `User-agent: *` group) allow this path?
function robotsAllowsFn(txt) {
  const groups = [];
  let cur = null;
  for (const raw of String(txt || "").split(/\r?\n/)) {
    const line = raw.replace(/#.*/, "").trim();
    const m = /^([a-z-]+)\s*:\s*(.*)$/i.exec(line);
    if (!m) continue;
    const k = m[1].toLowerCase(), v = m[2].trim();
    if (k === "user-agent") { if (!cur || cur.rules.length) groups.push((cur = { agents: [], rules: [] })); cur.agents.push(v.toLowerCase()); }
    else if ((k === "allow" || k === "disallow") && cur) cur.rules.push({ allow: k === "allow", path: v });
  }
  const g = groups.find((x) => x.agents.includes("*"));
  return (p) => {
    if (!g) return true;
    let best = null;
    for (const r of g.rules) if (r.path && p.startsWith(r.path) && (!best || r.path.length > best.path.length)) best = r;
    return !best || best.allow;
  };
}

// ── Pages/posts listed for search engines ──
async function indexableUrls() {
  const ov = await getOverrides();
  const listed = (p) => !(ov[p] && (ov[p].noindex || ov[p].in_sitemap === false));
  const out = [];
  for (const p of PAGES) if (p.canonical && listed(p.path)) out.push({ path: p.path, loc: p.canonical, title: (ov[p.path] && ov[p.path].seo_title) || p.metaTitle, desc: (ov[p.path] && ov[p.path].meta_description) || p.metaDescription, group: p.group });
  const posts = await getDb().collection("blog_posts").find(require("../blogSeo").LIVE(), { projection: { _id: 0, slug: 1, title: 1, meta_description: 1, excerpt: 1, updated_at: 1, publish_date: 1 } }).sort({ publish_date: -1 }).limit(1000).toArray();
  for (const post of posts) {
    const p = `/blog/${post.slug}`;
    if (listed(p)) out.push({ path: p, loc: `${SITE_URL}${p}`, title: (ov[p] && ov[p].seo_title) || post.title, desc: (ov[p] && ov[p].meta_description) || post.meta_description || post.excerpt, lastmod: String(post.updated_at || post.publish_date || "").slice(0, 10), group: "Blog" });
  }
  return out;
}

const PRIORITY = { "/": ["1.0", "weekly"], Services: ["0.8", "monthly"], Academy: ["0.8", "monthly"], Portfolio: ["0.7", "monthly"], Header: ["0.9", "monthly"], Blog: ["0.7", "weekly"], Legal: ["0.3", "yearly"] };
// Up to 8 content images per page (logo skipped), for <image:image> entries.
const xmlEsc = (t) => String(t).replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&apos;" })[c]);
async function pageImages(p) {
  try {
    const html = await pageHtml(p);
    if (!html) return [];
    const $ = cheerio.load(html);
    const seen = new Set();
    $("#root img[src]").each((_, el) => {
      const src = $(el).attr("src") || "";
      if (!src || /logo|\.svg($|\?)|^data:/i.test(src) || seen.size >= 8) return;
      seen.add(/^https?:/.test(src) ? src : SITE_URL + (src.startsWith("/") ? src : "/" + src));
    });
    return [...seen];
  } catch (e) { return []; }
}
async function sitemapXml() {
  return cached("sitemap.xml", async () => {
    const today = new Date().toISOString().slice(0, 10);
    const urls = await indexableUrls();
    const parts = [];
    for (const u of urls) {
      const [prio, freq] = PRIORITY[u.path] || PRIORITY[u.group] || ["0.6", "monthly"];
      const imgs = u.group === "Blog" ? [] : await pageImages(u.path);
      const imgXml = imgs.map((i) => `\n    <image:image><image:loc>${xmlEsc(i)}</image:loc></image:image>`).join("");
      parts.push(`  <url>\n    <loc>${u.loc}</loc>\n    <lastmod>${u.lastmod || today}</lastmod>\n    <changefreq>${freq}</changefreq>\n    <priority>${prio}</priority>${imgXml}\n  </url>`);
    }
    return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:image="http://www.google.com/schemas/sitemap-image/1.1">\n${parts.join("\n")}\n</urlset>\n`;
  });
}

// ── llms.txt: the hand-written intro + every indexable page and article ──
async function llmsTxt() {
  const s = await getSettings();
  const urls = await indexableUrls();
  const line = (u) => `- [${u.title.replace(/\s*\|.*$/, "")}](${u.loc})${u.desc ? `: ${u.desc}` : ""}`;
  const pages = urls.filter((u) => u.group !== "Blog" && u.group !== "Legal");
  const posts = urls.filter((u) => u.group === "Blog");
  const legal = urls.filter((u) => u.group === "Legal");
  const base = baseLlms().split(/\n## /)[0].trim();
  return `${base}\n\n## Pages\n${pages.map(line).join("\n")}\n\n## Articles\n${posts.map(line).join("\n")}\n\n## Policies\n${legal.map(line).join("\n")}\n${s.llms_extra ? `\n${s.llms_extra.trim()}\n` : ""}`;
}

// ── Real-visitor Core Web Vitals + JavaScript errors (sent by the site's tracker) ──
const num = (x, max) => (typeof x === "number" && isFinite(x) && x >= 0 && x < max ? x : undefined);
async function recordVitals(b, ua) {
  const p = normPath(b.path).slice(0, 200);
  const doc = { path: p, lcp: num(b.lcp, 120000), cls: num(b.cls, 50), inp: num(b.inp, 60000), fcp: num(b.fcp, 120000), ttfb: num(b.ttfb, 120000), v: b.v === 2 ? 2 : 1, inp_el: typeof b.inpEl === "string" ? b.inpEl.slice(0, 100) : undefined, inp_at: num(b.inpAt, 600000), mobile: /Mobi|Android|iPhone/i.test(ua || ""), at: new Date() };
  if ([doc.lcp, doc.cls, doc.inp, doc.fcp, doc.ttfb].every((v) => v === undefined)) return;
  await getDb().collection("vitals").insertOne(doc);
  for (const e of (Array.isArray(b.errors) ? b.errors : []).slice(0, 5)) {
    const message = String(e || "").slice(0, 300);
    if (message) await getDb().collection("js_errors").updateOne({ path: p, message }, { $inc: { hits: 1 }, $set: { last_seen: new Date().toISOString() } }, { upsert: true });
  }
}

const p75 = (arr) => {
  const v = arr.filter((x) => x !== undefined && x !== null).sort((a, b) => a - b);
  return v.length ? v[Math.min(v.length - 1, Math.floor(v.length * 0.75))] : null;
};
const band = (x, good, poor) => (x === null ? null : x <= good ? 100 : x >= poor ? 0 : Math.round(100 - ((x - good) / (poor - good)) * 50 - 25));
// Speed score in the spirit of PageSpeed: weighted good/needs-work/poor bands of the 75th percentile.
function vitalsScore(m) {
  const parts = [[band(m.lcp, 2500, 4000), 30], [band(m.cls, 0.1, 0.25), 25], [band(m.inp, 200, 500), 25], [band(m.fcp, 1800, 3000), 10], [band(m.ttfb, 800, 1800), 10]].filter(([s]) => s !== null);
  const w = parts.reduce((a, [, x]) => a + x, 0);
  return w ? Math.round(parts.reduce((a, [s, x]) => a + s * x, 0) / w) : null;
}

async function vitalsByPath(days = 28) {
  const since = new Date(Date.now() - days * 86400000);
  const rows = await getDb().collection("vitals").find({ at: { $gte: since } }, { projection: { _id: 0 } }).limit(50000).toArray();
  const by = {};
  for (const r of rows) (by[r.path] = by[r.path] || []).push(r);
  const out = {};
  const summarize = (list) => {
    // LCP and FCP only from visits measured with the corrected beacon (v: 2): the older one also
    // counted pages opened in background tabs and kept updating LCP after the first tap, so its
    // values run high. TTFB, CLS and INP were measured the same way by both.
    const v2 = list.filter((x) => x.v === 2);
    const src = { lcp: v2, fcp: v2, cls: list, inp: list, ttfb: list };
    const m = { samples: list.length };
    for (const k of Object.keys(src)) m[k] = p75(src[k].map((x) => x[k]));
    // How many visits measured each metric (INP needs a tap, so many visits have none).
    m.n = Object.fromEntries(Object.keys(src).map((k) => [k, src[k].filter((x) => x[k] !== undefined && x[k] !== null).length]));
    // The speed score only uses metrics measured on at least 5 visits.
    // A speed score needs LCP from at least 5 visits; without it the PageSpeed lab score is used
    // (a score from server response time alone says little about how fast the page shows).
    m.score = m.n.lcp >= 5 ? vitalsScore(Object.fromEntries(Object.entries(m).map(([k, x]) => [k, m.n[k] !== undefined && m.n[k] < 5 ? null : x]))) : null;
    // The slowest taps and what was tapped, to find the control behind a poor INP.
    m.slowTaps = list.filter((x) => x.inp >= 200).sort((a, b) => b.inp - a.inp).slice(0, 5).map((x) => ({ inp: Math.round(x.inp), el: x.inp_el || "(not recorded)", at: x.inp_at, mobile: x.mobile, when: x.at }));
    return m;
  };
  // Visits measured with the corrected beacon (v: 2, the web-vitals method) replace the older
  // measurements once a page has at least 5 of them; until then all visits in the window count.
  const current = (list) => { const n = list.filter((x) => x.v === 2); return n.length >= 5 ? n : list; };
  for (const [p, list] of Object.entries(by)) { const use = current(list); out[p] = summarize(use); if (use !== list) out[p].method = "web-vitals v2"; }
  out.__site = summarize(current(rows));
  return out;
}

module.exports = { BUILT_IN, patternRedirect, isProbe, isOldAsset, closestPage, getRedirects, clearRedirects, normPath, logNotFound, robotsTxt, robotsAllowsFn, indexableUrls, sitemapXml, llmsTxt, recordVitals, vitalsByPath };
