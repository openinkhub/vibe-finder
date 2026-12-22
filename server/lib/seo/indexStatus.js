// Google index status per page, from Search Console's URL Inspection API (the same service
// account key as the keyword sync; read-only access to the property is enough).
//
// For each page and blog post in the sitemap it records Google's own answer: indexed or not,
// the coverage state ("Submitted and indexed", "Crawled - currently not indexed", ...), the last
// crawl, the canonical Google chose, and robots / fetch problems. Results are kept in the
// seo_index collection and feed the "Google index status" check in the page report.
//
// Google allows 2,000 inspections a day and 600 a minute per property, so a full run goes one
// page at a time (about one a second) and stops for the day if Google says the quota is used.
// A full run happens by itself once a week, and on demand from Admin → SEO → Indexing.

const { getDb, nowIso } = require("../core");
const GSC = require("./gsc");

const API = "https://searchconsole.googleapis.com/v1/urlInspection/index:inspect";
const coll = () => getDb().collection("seo_index");
const WEEK = 7 * 24 * 60 * 60 * 1000;
const state = { running: false, done: 0, total: 0, started_at: null, finished_at: null, error: null, stopped_for_quota: false };

// Google's coverage states, grouped into what they mean for the owner.
function classify(r) {
  const verdict = r.verdict || "";
  const cov = String(r.coverageState || "");
  if (verdict === "PASS" || /indexed/i.test(cov) && !/not indexed/i.test(cov)) return "indexed";
  if (/discovered|crawled - currently not indexed|currently not indexed/i.test(cov)) return "pending";
  if (/unknown to google|url is unknown/i.test(cov)) return "unknown";
  if (/duplicate|alternate page|canonical/i.test(cov)) return "duplicate";
  if (/excluded by .noindex|blocked by robots|redirect|not found|404|soft 404|server error|5xx|blocked/i.test(cov)) return "problem";
  return verdict === "FAIL" ? "problem" : "pending";
}

async function inspect(acc, site, url) {
  const r = await fetch(API, {
    method: "POST",
    headers: { Authorization: `Bearer ${await GSC.token(acc)}`, "Content-Type": "application/json" },
    body: JSON.stringify({ inspectionUrl: url, siteUrl: site, languageCode: "en-US" }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = (j.error && j.error.message) || `HTTP ${r.status}`;
    const e = new Error(msg);
    if (r.status === 429 || /quota/i.test(msg)) e.quota = true;
    if (/has not been used|disabled/i.test(msg)) e.message = "Enable the Google Search Console API for this project in Google Cloud Console, then try again.";
    if (r.status === 403) e.message = `The service account can't inspect this property. In Search Console add ${acc.client_email} under Settings → Users and permissions.`;
    throw e;
  }
  const ir = (j.inspectionResult || {}).indexStatusResult || {};
  return {
    verdict: ir.verdict || null,
    coverage: ir.coverageState || null,
    indexing_state: ir.indexingState || null,
    robots: ir.robotsTxtState || null,
    fetch: ir.pageFetchState || null,
    last_crawl: ir.lastCrawlTime || null,
    crawled_as: ir.crawledAs || null,
    google_canonical: ir.googleCanonical || null,
    user_canonical: ir.userCanonical || null,
    referring: (ir.referringUrls || []).slice(0, 3),
    in_sitemap: (ir.sitemap || []).length > 0,
    link: (j.inspectionResult || {}).inspectionResultLink || null,
  };
}

async function setup() {
  const acc = await GSC.getAccount();
  if (!acc) throw new Error("Connect Google Search Console first (SEO → Keywords → Google Search Console).");
  const site = await GSC.property(await GSC.sites());
  if (!site) throw new Error(`The service account has no Search Console property yet. Add ${acc.client_email} as a user in Search Console.`);
  return { acc, site };
}

async function saveOne(path, url, data, error) {
  const doc = error
    ? { path, url, error, checked_at: nowIso() }
    : { path, url, ...data, status: classify({ verdict: data.verdict, coverageState: data.coverage }), error: null, checked_at: nowIso() };
  await coll().updateOne({ path }, error ? { $set: { error, error_at: nowIso() } } : { $set: doc, $unset: { error_at: "" } }, { upsert: true });
  return doc;
}

// Inspect one page now (from the page report).
async function inspectOne(path) {
  const { acc, site } = await setup();
  const urls = await require("./site").indexableUrls();
  const u = urls.find((x) => x.path === path);
  if (!u) throw new Error("That page isn't in the sitemap, so Google isn't asked to index it.");
  const data = await inspect(acc, site, u.loc);
  const doc = await saveOne(path, u.loc, data);
  require("./inventory").invalidateInventory();
  return doc;
}

// Inspect every page in the sitemap, in the background.
async function runAll({ onlyStale = false } = {}) {
  if (state.running) return status();
  const { acc, site } = await setup();
  const urls = await require("./site").indexableUrls();
  const known = Object.fromEntries((await coll().find({}, { projection: { _id: 0, path: 1, checked_at: 1 } }).toArray()).map((d) => [d.path, d.checked_at]));
  const todo = onlyStale ? urls.filter((u) => !known[u.path] || Date.now() - Date.parse(known[u.path]) > WEEK - 3600e3) : urls;
  Object.assign(state, { running: true, done: 0, total: todo.length, started_at: nowIso(), finished_at: null, error: null, stopped_for_quota: false });
  (async () => {
    for (const u of todo) {
      try { await saveOne(u.path, u.loc, await inspect(acc, site, u.loc)); }
      catch (e) {
        if (e.quota) { state.stopped_for_quota = true; state.error = "Google's daily limit for inspections was reached; the rest are checked tomorrow."; break; }
        state.error = e.message;
        await saveOne(u.path, u.loc, null, e.message);
        if (/Enable the Google|can't inspect this property/.test(e.message)) break;
      }
      state.done += 1;
      await new Promise((r) => setTimeout(r, 1100));
    }
    // Pages taken out of the sitemap since the last run.
    await coll().deleteMany({ path: { $nin: urls.map((u) => u.path) } }).catch(() => {});
    Object.assign(state, { running: false, finished_at: nowIso() });
    await GSC.putSetting("seo_index_last_run", { at: state.finished_at, checked: state.done, error: state.error });
    require("./inventory").invalidateInventory();
  })().catch((e) => Object.assign(state, { running: false, error: e.message, finished_at: nowIso() }));
  return status();
}

const byPath = async () => Object.fromEntries((await coll().find({}, { projection: { _id: 0 } }).toArray().catch(() => [])).map((d) => [d.path, d]));

async function status() {
  const acc = await GSC.getAccount().catch(() => null);
  const last = await GSC.getSetting("seo_index_last_run").catch(() => null);
  const rows = await coll().find({}, { projection: { _id: 0 } }).sort({ path: 1 }).toArray().catch(() => []);
  const counts = rows.reduce((m, r) => { const k = r.status || (r.error ? "error" : "pending"); m[k] = (m[k] || 0) + 1; return m; }, {});
  return { connected: !!acc, ...state, last_run: last, counts, pages: rows };
}

// Weekly run of the pages not checked in the last 7 days; resumes after a quota stop the next day.
function schedule() {
  const tick = async () => {
    try {
      if (!state.running && (await GSC.getAccount())) await runAll({ onlyStale: true });
    } catch { /* shown in status */ }
  };
  setTimeout(tick, 20 * 60 * 1000).unref();
  setInterval(tick, 24 * 60 * 60 * 1000).unref();
}

module.exports = { inspectOne, runAll, status, byPath, schedule, classify };
