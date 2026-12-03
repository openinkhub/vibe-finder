// SEO values saved in the admin (fetched once) and the site's own speed tracker.
import { API } from "./api";

let overrides = null;
let pending = null;
export const loadSeoOverrides = () => {
  if (overrides) return Promise.resolve(overrides);
  if (!pending) {
    pending = fetch(`${API}/seo/public-meta`).then((r) => (r.ok ? r.json() : {})).catch(() => ({})).then((d) => { overrides = d || {}; return overrides; });
  }
  return pending;
};
export const seoOverrideFor = (path) => (overrides ? overrides[path] : undefined);

// Schema that only the server adds (auto FAQ, custom schema) belongs to the page first loaded;
// remove it once the visitor moves to another page inside the app.
const firstPath = typeof window !== "undefined" ? window.location.pathname.replace(/\/+$/, "") || "/" : "/";
export const dropServerOnlySchema = (path) => {
  if (path === firstPath) return;
  ["ld-json-autofaq", "ld-json-custom"].forEach((id) => { const el = document.getElementById(id); if (el) el.remove(); });
};

// ── Real-visitor Core Web Vitals + JavaScript errors, sent once when the page is hidden ──
export const startVitals = () => {
  if (typeof window === "undefined" || !("PerformanceObserver" in window) || window.location.pathname.startsWith("/admin")) return;
  // Measured the way Google's web-vitals library does (v: 2): times count from page activation
  // (prerendered pages), LCP stops at the first tap or key press, and LCP/FCP are skipped for pages
  // opened in a background tab.
  const m = { path: window.location.pathname, errors: [], v: 2 };
  let act = 0;
  try { const nav0 = performance.getEntriesByType("navigation")[0]; act = (nav0 && nav0.activationStart) || 0; } catch { /* ignore */ }
  const rel = (t) => Math.max(0, t - act);
  let hiddenAt = document.visibilityState === "hidden" && !document.prerendering ? 0 : Infinity;
  let leftAt = Infinity;
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") { const now = performance.now(); if (hiddenAt === Infinity) hiddenAt = now; if (leftAt === Infinity) leftAt = now; } }, { capture: true });
  let lcpStop = Infinity;
  const stopLcp = () => { if (lcpStop === Infinity) lcpStop = performance.now(); };
  ["keydown", "click"].forEach((t) => window.addEventListener(t, stopLcp, { once: true, capture: true }));
  const observe = (type, cb, opts = {}) => {
    try { new PerformanceObserver((list) => list.getEntries().forEach(cb)).observe({ type, buffered: true, ...opts }); } catch { /* unsupported */ }
  };
  observe("largest-contentful-paint", (e) => { if (e.startTime < lcpStop && e.startTime < hiddenAt) m.lcp = rel(e.startTime); });
  observe("paint", (e) => { if (e.name === "first-contentful-paint" && e.startTime < hiddenAt) m.fcp = rel(e.startTime); });
  let cls = 0, sess = 0, last = 0, first = 0;
  observe("layout-shift", (e) => {
    if (e.hadRecentInput) return;
    if (sess && e.startTime - last < 1000 && e.startTime - first < 5000) sess += e.value; else { sess = e.value; first = e.startTime; }
    last = e.startTime;
    cls = Math.max(cls, sess);
    m.cls = cls;
  });
  // Slowest tap/key press, with what was tapped (tag, id/class, text) so a slow control can be found.
  // A tap that takes the visitor away (WhatsApp, phone, Instagram) is only counted until the page was hidden.
  const what = (el) => { try { const a = el && el.closest ? (el.closest("a,button,[role=button],input,select,textarea,label") || el) : el; if (!a) return ""; const href = a.getAttribute && a.getAttribute("href"); return `${a.nodeName.toLowerCase()}${a.id ? "#" + a.id : ""}${href ? "[" + href.replace(/[?#].*$/, "").slice(0, 40) + "]" : ""} ${(a.getAttribute && (a.getAttribute("aria-label") || a.getAttribute("data-testid"))) || (a.textContent || "").trim().slice(0, 30)}`.slice(0, 100); } catch { return ""; } };
  // The tapped node may already be gone when the timing arrives (e.g. a menu icon swapped), so keep
  // a description of the last thing pressed as a fallback.
  let lastPressed = "";
  ["pointerdown", "keydown"].forEach((t) => window.addEventListener(t, (ev) => { lastPressed = what(ev.target); }, { capture: true, passive: true }));
  observe("event", (e) => {
    if (!e.interactionId) return;
    const d = Math.min(e.duration, Math.max(0, leftAt - e.startTime));
    if (d > (m.inp || 0)) { m.inp = d; m.inpEl = (e.target && e.target.isConnected && what(e.target)) || lastPressed; m.inpAt = Math.round(e.startTime); }
  }, { durationThreshold: 40 });
  try { const nav = performance.getEntriesByType("navigation")[0]; if (nav && nav.responseStart > 0) m.ttfb = rel(nav.responseStart); } catch { /* ignore */ }
  // "ResizeObserver loop..." is a harmless browser notice, not a site error.
  // Old-build "Loading chunk … failed" errors are handled by lib/chunkReload (retry, then reload).
  const handled = (x) => /ChunkLoadError|Loading (CSS )?chunk [\w-]+ failed/i.test(String(x || ""));
  window.addEventListener("error", (e) => { if (m.errors.length < 5 && e.message && !/^ResizeObserver loop/.test(e.message) && !handled(e.message)) m.errors.push(`${e.message}${e.filename ? ` @ ${String(e.filename).split("/").pop()}:${e.lineno}` : ""}`); });
  window.addEventListener("unhandledrejection", (e) => { if (m.errors.length < 5 && !handled((e.reason && (e.reason.name + " " + e.reason.message)) || e.reason)) m.errors.push(`Unhandled: ${String((e.reason && e.reason.message) || e.reason).slice(0, 200)}`); });
  let sent = false;
  const send = (force) => {
    if (sent || (force !== true && document.visibilityState !== "hidden")) return;
    sent = true;
    const body = JSON.stringify(m);
    try { if (!navigator.sendBeacon || !navigator.sendBeacon(`${API}/seo/vitals`, body)) fetch(`${API}/seo/vitals`, { method: "POST", body, keepalive: true }); } catch { /* ignore */ }
  };
  document.addEventListener("visibilitychange", send);
  window.addEventListener("pagehide", () => send(true));
};
