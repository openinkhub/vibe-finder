// Google Search Console: real average Google positions for the tracked keywords.
//
// Search Console data is private, so a plain API key cannot read it. Setup (free):
//   1. Google Cloud Console → enable "Google Search Console API".
//   2. IAM & Admin → Service accounts → create one → Keys → Add key → JSON. Download it.
//   3. Search Console → Settings → Users and permissions → Add user → the service account's
//      email (…@….iam.gserviceaccount.com), permission "Restricted" (read-only is enough).
//   4. Paste the whole JSON file into Admin → SEO → Keywords → Google Search Console.
// The key can also come from the GSC_SERVICE_ACCOUNT env var (the JSON as one line).
//
// A sync pulls the last 16 weeks of query data and logs one position per keyword per week
// (impression-weighted average, week ending Saturday) into the rank log, source
// "Search Console". It also keeps last-28-day clicks, impressions and position per keyword.
// Runs once a day by itself and on demand from the admin panel.

const crypto = require("crypto");
const { getDb, nowIso } = require("../core");

const SCOPE = "https://www.googleapis.com/auth/webmasters.readonly";
const API = "https://www.googleapis.com/webmasters/v3";
const settings = () => getDb().collection("settings");
const rankLog = () => getDb().collection("seo_rank_log");
const SOURCE = "Search Console";
const state = { running: false, last_sync: null, last_error: null, logged: 0, matched: 0 };

const getSetting = async (key) => { const s = await settings().findOne({ key }).catch(() => null); return s ? s.value : null; };
const putSetting = async (key, value) => (value === null || value === undefined || value === ""
  ? settings().deleteOne({ key }) : settings().updateOne({ key }, { $set: { value } }, { upsert: true }));

async function getAccount() {
  const raw = process.env.GSC_SERVICE_ACCOUNT || (await getSetting("gsc_service_account")) || "";
  if (!raw) return null;
  try { const j = typeof raw === "string" ? JSON.parse(raw) : raw; return j.client_email && j.private_key ? j : null; } catch { return null; }
}

// Accepts the downloaded JSON key file's contents. Returns the account's email, or throws.
async function setAccount(text) {
  const t = String(text || "").trim();
  if (!t) { await putSetting("gsc_service_account", null); await putSetting("gsc_site", null); tokenCache = null; return null; }
  let j;
  try { j = JSON.parse(t); } catch { throw new Error("That is not a JSON key file. Paste the whole file, including the { } brackets."); }
  if (j.type !== "service_account" || !j.client_email || !j.private_key) throw new Error("This JSON is not a service account key (it needs type, client_email and private_key).");
  try { crypto.createPrivateKey(j.private_key); } catch { throw new Error("The private_key in this file could not be read."); }
  await putSetting("gsc_service_account", JSON.stringify({ type: j.type, client_email: j.client_email, private_key: j.private_key, private_key_id: j.private_key_id || "", project_id: j.project_id || "" }));
  tokenCache = null;
  return j.client_email;
}

// One access token per scope (Search Console and Analytics use the same service account key).
let tokenCache = null;
const tokens = {};
const pending = {};
// Requests made at the same moment share one token request.
function token(acc, scope = SCOPE) {
  const c = tokens[scope];
  if (tokenCache && c && c.email === acc.client_email && c.exp > Date.now() + 60000) return Promise.resolve(c.value);
  const k = `${acc.client_email} ${scope}`;
  if (!pending[k]) pending[k] = fetchToken(acc, scope).finally(() => { delete pending[k]; });
  return pending[k];
}
async function fetchToken(acc, scope) {
  const now = Math.floor(Date.now() / 1000);
  const b64 = (o) => Buffer.from(JSON.stringify(o)).toString("base64url");
  const head = b64({ alg: "RS256", typ: "JWT", kid: acc.private_key_id || undefined });
  const body = b64({ iss: acc.client_email, scope, aud: "https://oauth2.googleapis.com/token", iat: now, exp: now + 3600 });
  const sig = crypto.createSign("RSA-SHA256").update(`${head}.${body}`).sign(acc.private_key).toString("base64url");
  const r = await fetch("https://oauth2.googleapis.com/token", {
    method: "POST", headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({ grant_type: "urn:ietf:params:oauth:grant-type:jwt-bearer", assertion: `${head}.${body}.${sig}` }),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error(`Google refused the key: ${j.error_description || j.error || r.status}`);
  tokenCache = true;
  tokens[scope] = { email: acc.client_email, value: j.access_token, exp: Date.now() + (j.expires_in || 3600) * 1000 };
  return j.access_token;
}

async function call(acc, path, body) {
  const r = await fetch(API + path, {
    method: body ? "POST" : "GET",
    headers: { Authorization: `Bearer ${await token(acc)}`, ...(body ? { "Content-Type": "application/json" } : {}) },
    body: body ? JSON.stringify(body) : undefined,
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = (j.error && j.error.message) || `HTTP ${r.status}`;
    if (/has not been used|disabled/i.test(msg)) throw new Error("Enable the Google Search Console API for this project in Google Cloud Console, then try again.");
    if (r.status === 403) throw new Error(`The service account has no access to this property. In Search Console add ${acc.client_email} under Settings → Users and permissions.`);
    throw new Error(msg);
  }
  return j;
}

// Properties the service account can read (after it is added as a user in Search Console).
async function sites() {
  const acc = await getAccount();
  if (!acc) return [];
  const j = await call(acc, "/sites");
  return (j.siteEntry || []).filter((s) => s.permissionLevel !== "siteUnverifiedUser").map((s) => s.siteUrl);
}

// Picks the property for this site: the saved choice, else a domain property, else the https one.
async function property(list) {
  const saved = await getSetting("gsc_site");
  if (saved && list.includes(saved)) return saved;
  const host = (process.env.PUBLIC_SITE_URL || "https://rekhakrishnamurthy.com").replace(/^https?:\/\//, "").replace(/\/.*$/, "").replace(/^www\./, "");
  return list.find((s) => s === `sc-domain:${host}`) || list.find((s) => s.replace(/^https?:\/\/(www\.)?/, "").replace(/\/$/, "") === host) || list[0] || null;
}
const setProperty = (v) => putSetting("gsc_site", v ? String(v).slice(0, 200) : null);

const iso = (d) => d.toISOString().slice(0, 10);
// Saturday that ends the week a date falls in (weeks run Sunday–Saturday).
const weekEnd = (day) => { const d = new Date(`${day}T00:00:00Z`); d.setUTCDate(d.getUTCDate() + (6 - d.getUTCDay())); return iso(d); };
const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();

async function queryRows(acc, site, start, end, dimensions) {
  const out = [];
  for (let startRow = 0; startRow < 100000; startRow += 25000) {
    const j = await call(acc, `/sites/${encodeURIComponent(site)}/searchAnalytics/query`, { startDate: start, endDate: end, dimensions, rowLimit: 25000, startRow, dataState: "final" });
    out.push(...(j.rows || []));
    if (!j.rows || j.rows.length < 25000) break;
  }
  return out;
}

// keywords: the tracked list ([{ keyword, page }]). Returns a summary.
async function sync(keywords) {
  if (state.running) return status();
  state.running = true; state.last_error = null;
  try {
    const acc = await getAccount();
    if (!acc) throw new Error("No Search Console key saved yet.");
    const list = await sites();
    const site = await property(list);
    if (!site) throw new Error(`The service account cannot see any Search Console property yet. Add ${acc.client_email} as a user in Search Console (Settings → Users and permissions).`);
    const end = new Date(Date.now() - 3 * 86400000); // Google's data is final after ~3 days
    const start = new Date(end.getTime() - 16 * 7 * 86400000);
    const rows = await queryRows(acc, site, iso(start), iso(end), ["date", "query"]);
    const want = new Map(keywords.map((k) => [norm(k.keyword), k.keyword]));
    // Per keyword per week: impression-weighted average position.
    const weeks = {};
    const last28 = {};
    const from28 = iso(new Date(end.getTime() - 27 * 86400000));
    for (const r of rows) {
      const [day, q] = r.keys;
      const kw = want.get(norm(q));
      if (!kw) continue;
      const wk = weekEnd(day);
      const w = (weeks[kw] = weeks[kw] || {});
      const a = (w[wk] = w[wk] || { imp: 0, posImp: 0, clicks: 0 });
      a.imp += r.impressions; a.posImp += r.position * r.impressions; a.clicks += r.clicks;
      if (day >= from28) {
        const t = (last28[kw] = last28[kw] || { imp: 0, posImp: 0, clicks: 0 });
        t.imp += r.impressions; t.posImp += r.position * r.impressions; t.clicks += r.clicks;
      }
    }
    let logged = 0;
    // Replace this source's entries for the whole window, so partial weeks never linger.
    await rankLog().deleteMany({ source: SOURCE, date: { $gte: iso(start) } });
    for (const [kw, w] of Object.entries(weeks)) {
      for (const [wk, a] of Object.entries(w)) {
        if (!a.imp) continue;
        const pos = Math.round(a.posImp / a.imp);
        if (pos < 1 || pos > 100) continue;
        // A week still in progress is logged on the last day with final data.
        const date = wk > iso(end) ? iso(end) : wk;
        await rankLog().deleteMany({ keyword: kw, date, source: { $ne: SOURCE } }).then(() => null);
        await rankLog().insertOne({ id: crypto.randomUUID(), keyword: kw, date, pos, url: "", source: SOURCE, impressions: a.imp, clicks: a.clicks, created_at: nowIso() });
        logged += 1;
      }
    }
    const summary = Object.fromEntries(Object.entries(last28).map(([kw, t]) => [kw, { impressions: t.imp, clicks: t.clicks, position: t.imp ? Math.round((t.posImp / t.imp) * 10) / 10 : null }]));
    await putSetting("gsc_summary", { from: from28, to: iso(end), site, keywords: summary, synced_at: nowIso() });
    Object.assign(state, { last_sync: nowIso(), logged, matched: Object.keys(weeks).length });
    await putSetting("gsc_last_sync", { at: state.last_sync, logged, matched: state.matched, site });
  } catch (e) {
    state.last_error = e.message || String(e);
  } finally {
    state.running = false;
  }
  return status();
}

async function status() {
  const acc = await getAccount();
  const last = await getSetting("gsc_last_sync");
  let list = [], site = null, error = state.last_error;
  if (acc) {
    try { list = await sites(); site = await property(list); }
    catch (e) { error = error || e.message; }
  }
  return {
    connected: !!acc, email: acc ? acc.client_email : null, from_env: !!process.env.GSC_SERVICE_ACCOUNT,
    sites: list, site, running: state.running, last_sync: last ? last.at : null,
    logged: last ? last.logged : 0, matched: last ? last.matched : 0, error,
  };
}

const summary = () => getSetting("gsc_summary");

// Daily sync in the background (first run a few minutes after start).
function schedule(getKeywords) {
  const tick = async () => { try { if (await getAccount()) await sync(await getKeywords()); } catch { /* reported in status */ } };
  setTimeout(tick, 5 * 60 * 1000).unref();
  setInterval(tick, 24 * 60 * 60 * 1000).unref();
}

module.exports = { setAccount, setProperty, sync, status, summary, schedule, SOURCE, getAccount, token, sites, property, getSetting, putSetting };
