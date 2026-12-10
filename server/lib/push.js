// Web Push alerts to the admin's phones and browsers (works with the admin page closed).
// VAPID keys are created once and kept in the settings collection, so no server config is needed.
// Loaded defensively: if the host hasn't installed the package yet, the site keeps running without push.
let webpush = null;
try { webpush = require("web-push"); } catch (e) { console.error("Push alerts unavailable (web-push not installed):", e.message); }
const { getDb, nowIso } = require("./core");

const settings = () => getDb().collection("settings");
const subs = () => getDb().collection("push_subs");
const CONTACT = "mailto:" + (process.env.ALERT_TO_EMAIL || "contact@rekhakrishnamurthy.com");

let keysPromise = null;
function keys() {
  if (!webpush) return Promise.reject(new Error("Push alerts aren't installed on the server yet — redeploy the site"));
  if (!keysPromise) {
    keysPromise = (async () => {
      if (process.env.VAPID_PUBLIC_KEY && process.env.VAPID_PRIVATE_KEY) return { publicKey: process.env.VAPID_PUBLIC_KEY, privateKey: process.env.VAPID_PRIVATE_KEY };
      const s = await settings().findOne({ key: "vapid_keys" });
      if (s && s.value && s.value.publicKey) return s.value;
      const k = webpush.generateVAPIDKeys();
      // Another instance may have written keys at the same moment; keep whichever landed first.
      await settings().updateOne({ key: "vapid_keys" }, { $setOnInsert: { key: "vapid_keys", value: k, updated_at: nowIso() } }, { upsert: true });
      return (await settings().findOne({ key: "vapid_keys" })).value;
    })().catch((e) => { keysPromise = null; throw e; });
  }
  return keysPromise;
}

const publicKey = async () => (await keys()).publicKey;

async function subscribe(sub, meta = {}) {
  if (!sub || typeof sub.endpoint !== "string" || !/^https:\/\//.test(sub.endpoint) || !sub.keys || !sub.keys.p256dh || !sub.keys.auth) throw new Error("Invalid push subscription");
  const doc = { endpoint: sub.endpoint.slice(0, 1000), keys: { p256dh: String(sub.keys.p256dh).slice(0, 200), auth: String(sub.keys.auth).slice(0, 100) }, device: String(meta.device || "").slice(0, 120), user: meta.user || null, updated_at: nowIso() };
  await subs().updateOne({ endpoint: doc.endpoint }, { $set: doc, $setOnInsert: { created_at: nowIso() } }, { upsert: true });
  return { ok: true, devices: await subs().countDocuments({}) };
}

async function unsubscribe(endpoint) {
  await subs().deleteOne({ endpoint: String(endpoint || "") });
  return { ok: true, devices: await subs().countDocuments({}) };
}

const count = () => subs().countDocuments({});

// payload: { title, body, url, tag }
async function notifyAll(payload) {
  let list;
  try { list = await subs().find({}).limit(50).toArray(); } catch (e) { return console.error("Push: could not read subscriptions:", e.message), { sent: 0 }; }
  if (!list.length || !webpush) return { sent: 0 };
  const k = await keys();
  const opts = { vapidDetails: { subject: CONTACT, publicKey: k.publicKey, privateKey: k.privateKey }, TTL: 24 * 3600, urgency: "high" };
  const body = JSON.stringify({ title: payload.title, body: payload.body || "", url: payload.url || "/admin", tag: payload.tag || "enquiry" });
  let sent = 0;
  await Promise.all(list.map(async (s) => {
    try { await webpush.sendNotification({ endpoint: s.endpoint, keys: s.keys }, body, opts); sent++; }
    catch (e) {
      // 404/410: the phone or browser dropped this subscription — forget it.
      if (e.statusCode === 404 || e.statusCode === 410) await subs().deleteOne({ endpoint: s.endpoint }).catch(() => {});
      else console.error("Push failed:", e.statusCode || "", (e.body || e.message || "").toString().slice(0, 160));
    }
  }));
  return { sent, devices: list.length };
}

// Fire-and-forget helpers used by the enquiry and brochure routes.
const enquiryPush = (enq, kind = "new") => notifyAll({
  title: kind === "new" ? "New enquiry 💄" : `Enquiry marked ${kind}`,
  body: [enq.name, enq.service, enq.date].filter(Boolean).join(" · "),
  url: "/admin", tag: `enquiry-${enq.id || Date.now()}`,
}).catch((e) => console.error("Push error:", e.message));

const brochurePush = (lead) => notifyAll({
  title: "Brochure request 📄",
  body: [lead.name, lead.title, lead.phone].filter(Boolean).join(" · "),
  url: "/admin", tag: `brochure-${lead.id || Date.now()}`,
}).catch((e) => console.error("Push error:", e.message));

module.exports = { publicKey, subscribe, unsubscribe, count, notifyAll, enquiryPush, brochurePush };
