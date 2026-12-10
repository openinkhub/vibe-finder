// Email via Hostinger SMTP (the domain's own mailbox). Settings come from the admin panel
// (Admin → Email) and are stored in the settings collection; SMTP_* environment variables override them.
const nodemailer = require("nodemailer");
const { getDb, nowIso } = require("./core");

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#x27;" })[c]);
const list = (v) => String(v || "").split(/[,;\s]+/).map((x) => x.trim().toLowerCase()).filter(Boolean);

const DEFAULTS = { host: "smtp.hostinger.com", port: 465, user: "", pass: "", from_name: "Rekha Krishnamurthy", alert_to: "", alert_cc: "ria_1_a@yahoo.com" };
let cfg = { ...DEFAULTS, alert_to: process.env.ALERT_TO_EMAIL || "" };
let cfgAt = 0;
let transporter = null;

const fromEnv = () => {
  const e = process.env, o = {};
  if (e.SMTP_HOST) o.host = e.SMTP_HOST;
  if (e.SMTP_PORT) o.port = Number(e.SMTP_PORT);
  if (e.SMTP_USER) o.user = e.SMTP_USER;
  if (e.SMTP_PASS) o.pass = e.SMTP_PASS;
  if (e.SMTP_FROM_NAME) o.from_name = e.SMTP_FROM_NAME;
  if (e.ALERT_TO_EMAIL) o.alert_to = e.ALERT_TO_EMAIL;
  if (e.ALERT_CC_EMAIL) o.alert_cc = e.ALERT_CC_EMAIL;
  return o;
};

async function loadConfig(force = false) {
  if (!force && Date.now() - cfgAt < 60000) return cfg;
  let saved = {};
  try { const d = await getDb().collection("settings").findOne({ key: "smtp" }); saved = (d && d.value) || {}; } catch { /* DB not ready: keep last */ }
  const next = { ...DEFAULTS, ...saved, ...fromEnv() };
  if (!next.alert_to) next.alert_to = next.user;
  if (JSON.stringify(next) !== JSON.stringify(cfg)) transporter = null;
  cfg = next; cfgAt = Date.now();
  return cfg;
}

const configured = () => Boolean(cfg.user && cfg.pass && cfg.alert_to);
const canSend = () => Boolean(cfg.user && cfg.pass);
const sender = () => cfg.user;
const alertCc = () => list(cfg.alert_cc).filter((x) => x !== String(cfg.alert_to).toLowerCase());
const alertTo = () => ({ to: [cfg.alert_to], ...(alertCc().length ? { cc: alertCc() } : {}) });
const replyTo = () => (cfg.alert_to ? { reply_to: cfg.alert_to } : {});

// Last email result, shown in the admin panel so a failing setup is visible instead of silent.
const lastMail = { ok: null, at: null, error: null, note: null };
const alertsStatus = () => ({ email: configured(), in_app: true, provider: "smtp", host: cfg.host, sender: cfg.user || null, alert_to: cfg.alert_to || null, cc: alertCc(), last: lastMail });

const transport = () => transporter || (transporter = nodemailer.createTransport({
  host: cfg.host, port: Number(cfg.port) || 465, secure: Number(cfg.port) === 465,
  auth: { user: cfg.user, pass: cfg.pass },
  connectionTimeout: 15000, greetingTimeout: 15000, socketTimeout: 30000,
}));

// params: { to, cc?, reply_to?, subject, html, text?, attachments?: [{ filename, content (base64 or Buffer) }] }
async function send(params) {
  await loadConfig();
  const stamp = (ok, error, note) => Object.assign(lastMail, { ok, at: new Date().toISOString(), error: error || null, note: note || null });
  if (!canSend()) { stamp(false, "Email isn't set up — add the mailbox and password in Admin → Email"); throw new Error(lastMail.error); }
  const msg = {
    from: { name: cfg.from_name || "Rekha Krishnamurthy", address: cfg.user },
    to: params.to, cc: params.cc, bcc: params.bcc, replyTo: params.reply_to, subject: params.subject, html: params.html, text: params.text,
    attachments: (params.attachments || []).map((a) => ({ filename: a.filename, content: Buffer.isBuffer(a.content) ? a.content : Buffer.from(a.content, "base64"), ...(a.cid ? { cid: a.cid, contentDisposition: "inline" } : {}), ...(a.contentType ? { contentType: a.contentType } : {}) })),
  };
  try {
    const info = await transport().sendMail(msg);
    // Some servers accept the message but refuse one recipient (e.g. a CC): note it, the rest went out.
    const refused = (info.rejected || []).map(String);
    stamp(true, null, refused.length ? `Refused by the mail server: ${refused.join(", ")}` : null);
    return true;
  } catch (e) {
    transporter = null;
    stamp(false, `SMTP ${e.responseCode || e.code || ""}: ${String(e.response || e.message).slice(0, 300)}`);
    throw e;
  }
}

// Admin panel: read / save the SMTP settings (the password is never sent back).
async function getSettings() {
  await loadConfig(true);
  const env = fromEnv();
  return { host: cfg.host, port: cfg.port, user: cfg.user, from_name: cfg.from_name, alert_to: cfg.alert_to, alert_cc: cfg.alert_cc, has_pass: Boolean(cfg.pass), from_env: Object.keys(env) };
}
async function saveSettings(b = {}) {
  const cur = ((await getDb().collection("settings").findOne({ key: "smtp" })) || {}).value || {};
  const v = { ...cur };
  const email = (x) => { const t = String(x || "").trim().toLowerCase(); if (t && !EMAIL_RE.test(t)) throw new Error(`"${t}" is not a valid email address`); return t; };
  if (b.host !== undefined) v.host = String(b.host || DEFAULTS.host).trim().slice(0, 120);
  if (b.port !== undefined) { const n = Number(b.port); if (![465, 587, 25, 2525].includes(n)) throw new Error("Port must be 465 (SSL) or 587 (TLS)"); v.port = n; }
  if (b.user !== undefined) v.user = email(b.user);
  if (b.pass) v.pass = String(b.pass).slice(0, 200);
  if (b.from_name !== undefined) v.from_name = String(b.from_name || "").trim().slice(0, 80);
  if (b.alert_to !== undefined) v.alert_to = email(b.alert_to);
  if (b.alert_cc !== undefined) v.alert_cc = list(b.alert_cc).map(email).join(", ");
  await getDb().collection("settings").updateOne({ key: "smtp" }, { $set: { key: "smtp", value: v, updated_at: nowIso() } }, { upsert: true });
  transporter = null;
  await loadConfig(true);
  return getSettings();
}
// Check the login without sending anything.
async function verify() { await loadConfig(true); if (!canSend()) throw new Error("Add the mailbox and its password first"); await transport().verify(); return true; }


const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/i;
const SITE = process.env.SITE_URL || "https://rekhakrishnamurthy.com";
const PHONE = "+91 98454 80507";
const WA = "https://wa.me/919845480507";

const row = (k, v) => `<tr><td style='padding:6px 12px;color:#8B7F82;font-size:12px;text-transform:uppercase;letter-spacing:.1em'>${k}</td><td style='padding:6px 12px;color:#4A2530;font-size:15px'>${esc(v || "—")}</td></tr>`;

async function sendEnquiryAlert(enquiry, kind = "new") {
  await loadConfig(); if (!configured()) return console.info("Email alert skipped (email not set up in Admin → Email)"), false;
  const title = kind === "new" ? "New enquiry" : `Enquiry marked ${kind}`;
  const lookImg = (enquiry.look_image || "").startsWith("http") ? `<tr><td colspan='2' style='padding:12px'><img src='${esc(enquiry.look_image)}' alt='look' style='max-width:320px;border-radius:12px'/></td></tr>` : "";
  const html = `
    <table style="font-family:Georgia,serif;border-collapse:collapse;background:#FBE9F0;border-radius:16px;padding:12px">
      <tr><td colspan="2" style="padding:12px;font-size:22px;color:#E62E6B">${title} — ${esc(enquiry.name || "")}</td></tr>
      ${row("Phone", enquiry.phone)}${row("Email", enquiry.email)}${row("Service", enquiry.service)}
      ${row("Event date", enquiry.date)}${row("Look", enquiry.look)}${row("Message", enquiry.message)}
      ${lookImg}
    </table>`;
  try {
    return await send({ from: sender(), ...alertTo(), subject: `${title}: ${enquiry.name || ""} · ${enquiry.service || ""}`, html });
  } catch (e) {
    console.error("Resend alert failed:", e.message);
    return false;
  }
}

// Sent to the person who filled in any enquiry form, right after they submit it.
async function sendEnquiryConfirmation(enquiry) {
  const to = enquiry.email;
  await loadConfig(); if (!to || !EMAIL_RE.test(to) || !canSend()) return false;
  const first = (enquiry.name || "there").trim().split(/\s+/)[0];
  const isCourse = /academy|course|class|workshop|grooming|masterclass/i.test(enquiry.service || "");
  const what = enquiry.service && !/^general$/i.test(enquiry.service) ? enquiry.service : (isCourse ? "the Academy" : "makeup");
  const next = isCourse
    ? "Rekha's team will contact you shortly with batch dates, fees and the next available seat."
    : "Rekha's team will check availability for your date and contact you shortly on WhatsApp or phone.";
  const html = `
    <table style="font-family:Georgia,serif;border-collapse:collapse;background:#FBE9F0;border-radius:16px;padding:12px;max-width:520px">
      <tr><td colspan="2" style="padding:16px 20px 4px;font-size:21px;color:#E62E6B">Thank you, ${esc(first)} — we've received your enquiry</td></tr>
      <tr><td colspan="2" style="padding:4px 20px 12px;font-size:15px;color:#4A2530;line-height:1.6">Your request for <b>${esc(what)}</b> has reached Rekha Krishnamurthy Makeup &amp; Academy. ${esc(next)}</td></tr>
      ${row("Name", enquiry.name)}${row("Mobile", enquiry.phone)}${row("Service", enquiry.service)}${enquiry.date ? row("Event date", enquiry.date) : ""}${enquiry.look ? row("Look", enquiry.look) : ""}${enquiry.message ? row("Message", enquiry.message) : ""}
      <tr><td colspan="2" style="padding:14px 20px 6px;font-size:14px;color:#4A2530;line-height:1.6">Need an answer sooner? Call or WhatsApp <a href="tel:${PHONE.replace(/\s/g, "")}" style="color:#C8215A">${PHONE}</a> or <a href="${WA}" style="color:#C8215A">chat on WhatsApp</a>. You can also reply to this email.</td></tr>
      <tr><td colspan="2" style="padding:6px 20px 18px;font-size:13px;color:#8B7F82">— Rekha Krishnamurthy · Makeup Artist &amp; Educator, Bengaluru · <a href="${SITE}" style="color:#8B7F82">${SITE.replace(/^https?:\/\//, "")}</a></td></tr>
    </table>`;
  const text = `Thank you, ${first} — we've received your enquiry for ${what}. ${next}\nCall/WhatsApp ${PHONE} · ${SITE}`;
  try {
    return await send({ from: sender(), to: [to], ...replyTo(), subject: `We've received your enquiry — Rekha Krishnamurthy`, html, text });
  } catch (e) {
    console.error("Enquiry confirmation email failed:", e.message);
    return false;
  }
}

async function sendStatusEmail(enquiry, decision) {
  const to = enquiry.email;
  await loadConfig(); if (!to || !canSend()) return console.info("Status email skipped"), false;
  const first = (enquiry.name || "there").split(" ")[0];
  const service = enquiry.service || "your enquiry";
  let title, accent, message;
  if (decision === "accepted") {
    title = `You're confirmed, ${first}!`;
    accent = "#1c7a45";
    message = `Wonderful news — your ${service} booking with Rekha Krishnamurthy has been accepted. We'll be in touch shortly to finalise the details.`;
  } else {
    title = `About your ${service} enquiry`;
    accent = "#8B7F82";
    message = `Thank you for reaching out, ${first}. Unfortunately we're unable to accommodate this request right now. Please feel free to enquire again for another date or service.`;
  }
  const html = `
    <table style="font-family:Georgia,serif;border-collapse:collapse;background:#FBE9F0;border-radius:16px;padding:12px;max-width:480px">
      <tr><td style="padding:16px 20px 4px;font-size:20px;color:${accent}">${esc(title)}</td></tr>
      <tr><td style="padding:4px 20px 16px;font-size:15px;color:#4A2530;line-height:1.6">${esc(message)}</td></tr>
      <tr><td style="padding:0 20px 16px;font-size:13px;color:#8B7F82">— Rekha Krishnamurthy · Makeup Artist &amp; Educator</td></tr>
    </table>`;
  try {
    return await send({ from: sender(), to: [to], subject: title, html });
  } catch (e) {
    console.error("Status email failed:", e.message);
    return false;
  }
}

async function sendBrochureAlert(lead) {
  await loadConfig(); if (!configured()) return false;
  const html = `
    <table style="font-family:Georgia,serif;border-collapse:collapse;background:#FBE9F0;border-radius:16px;padding:12px">
      <tr><td colspan="2" style="padding:12px;font-size:20px;color:#E62E6B">Brochure request — ${esc(lead.title || "")}</td></tr>
      ${row("Name", lead.name)}${row("Mobile", lead.phone)}${row("Email", lead.email)}${row("Mode", lead.mode)}
    </table>`;
  try {
    return await send({ from: sender(), ...alertTo(), subject: `Brochure request: ${lead.title || ""}`, html });
  } catch (e) {
    console.error("Brochure alert failed:", e.message);
    return false;
  }
}

async function sendBrochureEmail(to, data, pdf) {
  await loadConfig(); if (!canSend()) return false;
  const filename = data.title.replace(/[ /]/g, "-").slice(0, 60) + ".pdf";
  const html = `
    <table style="font-family:Georgia,serif;border-collapse:collapse;background:#FBE9F0;border-radius:16px;padding:12px;max-width:480px">
      <tr><td style="padding:16px 20px 4px;font-size:20px;color:#E62E6B">Your brochure is attached</td></tr>
      <tr><td style="padding:4px 20px 16px;font-size:15px;color:#4A2530;line-height:1.6">${esc(data.title)} — ${esc(data.tagline)}</td></tr>
      <tr><td style="padding:0 20px 16px;font-size:13px;color:#8B7F82">— Rekha Krishnamurthy · Makeup Artist &amp; Educator</td></tr>
    </table>`;
  try {
    return await send({ from: sender(), to: [to], ...replyTo(), subject: `Your brochure: ${data.title}`, html, attachments: [{ filename, content: pdf.toString("base64") }] });
  } catch (e) {
    console.error("Brochure email failed:", e.message);
    return false;
  }
}

module.exports = { lastMail, send, loadConfig, getSettings, saveSettings, verify, EMAIL_RE, sendEnquiryConfirmation,
  alertsStatus, sendEnquiryAlert, sendStatusEmail, sendBrochureAlert, sendBrochureEmail };
