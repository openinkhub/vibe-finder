// Website traffic from Google Analytics 4 (the site's GA4 property, measurement ID G-HV3VD6PDDH),
// read with the GA4 Data API and the same service account key as Search Console.
//
// Setup (free, once):
//   1. Google Cloud Console (the project of the service account) → enable "Google Analytics Data API".
//   2. Google Analytics → Admin → Property access management → add the service account's email
//      (…@….iam.gserviceaccount.com) with the Viewer role.
//   3. Admin → SEO → Traffic: enter the GA4 property ID (Admin → Property details → Property ID,
//      a number such as 412345678 — not the G- measurement ID).
//
// Enquiries are the site's generate_lead events (sent on every enquiry form) and booking-button
// clicks are cta_click. Visitors who decline cookies are only partly counted by GA4, so figures
// can be lower than the real number of visits.

const GSC = require("./gsc");

const SCOPE = "https://www.googleapis.com/auth/analytics.readonly";
const API = "https://analyticsdata.googleapis.com/v1beta";
const cache = {};
const TTL = 60 * 60 * 1000;

const getProperty = async () => String(process.env.GA4_PROPERTY_ID || (await GSC.getSetting("ga4_property")) || "").replace(/^properties\//, "").trim();
async function setProperty(v) {
  const id = String(v || "").replace(/^properties\//, "").trim();
  if (id && !/^\d{5,15}$/.test(id)) throw new Error("Enter the numeric GA4 property ID (Admin → Property details), not the G- measurement ID.");
  await GSC.putSetting("ga4_property", id || null);
  for (const k of Object.keys(cache)) delete cache[k];
  return id;
}

async function report(acc, prop, body) {
  const r = await fetch(`${API}/properties/${prop}:runReport`, {
    method: "POST",
    headers: { Authorization: `Bearer ${await GSC.token(acc, SCOPE)}`, "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) {
    const msg = (j.error && j.error.message) || `HTTP ${r.status}`;
    if (/has not been used|is disabled|SERVICE_DISABLED/i.test(msg)) throw new Error("Enable the Google Analytics Data API for this project in Google Cloud Console, then try again.");
    if (r.status === 403) throw new Error(`The service account can't read this GA4 property. In Google Analytics → Admin → Property access management, add ${acc.client_email} as a Viewer.`);
    if (r.status === 404 || /not found|invalid/i.test(msg)) throw new Error("GA4 couldn't find that property ID. Check it in Google Analytics → Admin → Property details.");
    throw new Error(msg);
  }
  return j;
}

const num = (v) => (v === undefined || v === null ? 0 : Number(v));
const rows = (j, dims, mets) => (j.rows || []).map((r) => {
  const o = {};
  dims.forEach((d, i) => { o[d] = r.dimensionValues[i].value; });
  mets.forEach((m, i) => { o[m] = num(r.metricValues[i].value); });
  return o;
});
const range = (days, offset = 0) => ({ startDate: `${days + offset}daysAgo`, endDate: offset ? `${offset + 1}daysAgo` : "yesterday" });
const change = (cur, prev) => (prev ? Math.round(((cur - prev) / prev) * 100) : null);

async function summary(days = 28, { refresh = false } = {}) {
  days = [7, 28, 90].includes(Number(days)) ? Number(days) : 28;
  const acc = await GSC.getAccount();
  const prop = await getProperty();
  const base = { connected: !!acc, email: acc ? acc.client_email : null, property: prop || null, from_env: !!process.env.GA4_PROPERTY_ID, days };
  if (!acc || !prop) return base;
  const key = `${prop}:${days}`;
  if (!refresh && cache[key] && Date.now() - cache[key].t < TTL) return { ...base, ...cache[key].v };
  try {
    const M = ["activeUsers", "newUsers", "sessions", "screenPageViews", "engagementRate", "averageSessionDuration"];
    const [cur, prev, daily, pages, channels, sources, devices, events, leadPages, cities] = await Promise.all([
      report(acc, prop, { dateRanges: [range(days)], metrics: M.map((name) => ({ name })) }),
      report(acc, prop, { dateRanges: [range(days, days)], metrics: M.map((name) => ({ name })) }),
      report(acc, prop, { dateRanges: [range(days)], dimensions: [{ name: "date" }], metrics: [{ name: "sessions" }, { name: "activeUsers" }], orderBys: [{ dimension: { dimensionName: "date" } }], limit: 100 }),
      report(acc, prop, { dateRanges: [range(days)], dimensions: [{ name: "pagePath" }], metrics: [{ name: "screenPageViews" }, { name: "activeUsers" }, { name: "averageSessionDuration" }], orderBys: [{ metric: { metricName: "screenPageViews" }, desc: true }], limit: 15 }),
      report(acc, prop, { dateRanges: [range(days)], dimensions: [{ name: "sessionDefaultChannelGroup" }], metrics: [{ name: "sessions" }, { name: "activeUsers" }], orderBys: [{ metric: { metricName: "sessions" }, desc: true }], limit: 10 }),
      report(acc, prop, { dateRanges: [range(days)], dimensions: [{ name: "sessionSource" }, { name: "sessionMedium" }], metrics: [{ name: "sessions" }], orderBys: [{ metric: { metricName: "sessions" }, desc: true }], limit: 10 }),
      report(acc, prop, { dateRanges: [range(days)], dimensions: [{ name: "deviceCategory" }], metrics: [{ name: "sessions" }], orderBys: [{ metric: { metricName: "sessions" }, desc: true }] }),
      report(acc, prop, { dateRanges: [range(days), range(days, days)], dimensions: [{ name: "eventName" }], metrics: [{ name: "eventCount" }], dimensionFilter: { filter: { fieldName: "eventName", inListFilter: { values: ["generate_lead", "cta_click"] } } } }),
      report(acc, prop, { dateRanges: [range(days)], dimensions: [{ name: "pagePath" }], metrics: [{ name: "eventCount" }], dimensionFilter: { filter: { fieldName: "eventName", stringFilter: { value: "generate_lead" } } }, orderBys: [{ metric: { metricName: "eventCount" }, desc: true }], limit: 10 }),
      report(acc, prop, { dateRanges: [range(days)], dimensions: [{ name: "city" }], metrics: [{ name: "activeUsers" }], orderBys: [{ metric: { metricName: "activeUsers" }, desc: true }], limit: 8 }),
    ]);
    const t = rows(cur, [], M)[0] || {};
    const p = rows(prev, [], M)[0] || {};
    // With two date ranges GA4 adds a dateRange dimension last: date_range_0 is the current period.
    const ev = { generate_lead: [0, 0], cta_click: [0, 0] };
    for (const r of events.rows || []) {
      const name = r.dimensionValues[0].value;
      const which = r.dimensionValues[1] && r.dimensionValues[1].value === "date_range_1" ? 1 : 0;
      if (ev[name]) ev[name][which] += num(r.metricValues[0].value);
    }
    const totals = Object.fromEntries(M.map((m) => [m, { value: num(t[m]), previous: num(p[m]), change: change(num(t[m]), num(p[m])) }]));
    totals.enquiries = { value: ev.generate_lead[0], previous: ev.generate_lead[1], change: change(ev.generate_lead[0], ev.generate_lead[1]) };
    totals.booking_clicks = { value: ev.cta_click[0], previous: ev.cta_click[1], change: change(ev.cta_click[0], ev.cta_click[1]) };
    totals.conversion_rate = { value: num(t.sessions) ? Math.round((ev.generate_lead[0] / num(t.sessions)) * 1000) / 10 : 0 };
    const v = {
      fetched_at: new Date().toISOString(),
      totals,
      daily: rows(daily, ["date"], ["sessions", "activeUsers"]).map((r) => ({ date: `${r.date.slice(0, 4)}-${r.date.slice(4, 6)}-${r.date.slice(6, 8)}`, sessions: r.sessions, users: r.activeUsers })),
      pages: rows(pages, ["pagePath"], ["screenPageViews", "activeUsers", "averageSessionDuration"]).filter((r) => !/^\/admin/.test(r.pagePath)),
      channels: rows(channels, ["sessionDefaultChannelGroup"], ["sessions", "activeUsers"]),
      sources: rows(sources, ["sessionSource", "sessionMedium"], ["sessions"]),
      devices: rows(devices, ["deviceCategory"], ["sessions"]),
      lead_pages: rows(leadPages, ["pagePath"], ["eventCount"]),
      cities: rows(cities, ["city"], ["activeUsers"]).filter((r) => r.city && r.city !== "(not set)"),
      error: null,
    };
    cache[key] = { t: Date.now(), v };
    return { ...base, ...v };
  } catch (e) {
    return { ...base, error: e.message };
  }
}

module.exports = { summary, setProperty, getProperty };
