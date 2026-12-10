// Email alerts via the Resend REST API (same templates as the old alerts.py).
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#x27;" })[c]);

const configured = () => Boolean(process.env.RESEND_API_KEY) && Boolean(process.env.ALERT_TO_EMAIL);
// Last email result, shown in the admin panel so a failing setup is visible instead of silent.
const lastMail = { ok: null, at: null, error: null, note: null };
const alertsStatus = () => ({ email: configured(), in_app: true, sender_domain: (sender().split("@")[1] || ""), cc: alertCc(), last: lastMail });
const sender = () => process.env.SENDER_EMAIL || "onboarding@resend.dev";
// Every business notification (enquiry and brochure alerts) is copied to this address.
const alertCc = () => (process.env.ALERT_CC_EMAIL || "ria_1_a@yahoo.com").split(",").map((x) => x.trim()).filter((x) => x && x.toLowerCase() !== String(process.env.ALERT_TO_EMAIL || "").toLowerCase());
const alertTo = () => ({ to: [process.env.ALERT_TO_EMAIL], ...(alertCc().length ? { cc: alertCc() } : {}) });

async function post(params) {
  const r = await fetch("https://api.resend.com/emails", {
    method: "POST",
    headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify(params),
  });
  if (!r.ok) { const err = new Error(`Resend ${r.status}: ${(await r.text()).slice(0, 300)}`); err.status = r.status; throw err; }
  return true;
}

async function send(params) {
  const stamp = (ok, error, note) => Object.assign(lastMail, { ok, at: new Date().toISOString(), error: error || null, note: note || null });
  try {
    await post(params);
    stamp(true);
    return true;
  } catch (e) {
    // Sending domain not verified in Resend: fall back to Resend's shared test sender. Resend only
    // delivers that to the Resend account owner's own address, so the CC is dropped.
    if (/domain is not verified/i.test(e.message) && params.from !== "onboarding@resend.dev") {
      const { cc, ...rest } = params;
      try {
        await post({ ...rest, from: "Rekha Website <onboarding@resend.dev>" });
        stamp(true, e.message, "Sent from onboarding@resend.dev because rekhakrishnamurthy.com is not verified in Resend (no CC possible until it is).");
        return true;
      } catch (e2) { stamp(false, `${e.message} | fallback: ${e2.message}`); throw e2; }
    }
    // Resend refuses the whole email when one recipient isn't allowed (e.g. a CC address while the
    // sending domain isn't verified). The alert still matters more than the copy: retry without CC.
    if (params.cc && params.cc.length && e.status >= 400 && e.status < 500) {
      const { cc, ...rest } = params;
      try {
        await post(rest);
        stamp(true, e.message, `Sent without the CC (${cc.join(", ")}) — Resend refused it. Verify the sending domain in Resend to allow CC copies.`);
        console.error("Resend refused the CC; alert sent without it:", e.message);
        return true;
      } catch (e2) { stamp(false, e2.message); throw e2; }
    }
    stamp(false, e.message);
    throw e;
  }
}

const EMAIL_RE = /^[^\s@<>()",;:]+@[^\s@<>()",;:]+\.[a-z]{2,}$/i;
const SITE = process.env.SITE_URL || "https://rekhakrishnamurthy.com";
const PHONE = "+91 98454 80507";
const WA = "https://wa.me/919845480507";
const replyTo = () => (process.env.ALERT_TO_EMAIL ? { reply_to: process.env.ALERT_TO_EMAIL } : {});

const row = (k, v) => `<tr><td style='padding:6px 12px;color:#8B7F82;font-size:12px;text-transform:uppercase;letter-spacing:.1em'>${k}</td><td style='padding:6px 12px;color:#4A2530;font-size:15px'>${esc(v || "—")}</td></tr>`;

async function sendEnquiryAlert(enquiry, kind = "new") {
  if (!configured()) return console.info("Email alert skipped (RESEND_API_KEY/ALERT_TO_EMAIL not set)"), false;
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
  if (!to || !EMAIL_RE.test(to) || !process.env.RESEND_API_KEY) return false;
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
  if (!to || !configured()) return console.info("Status email skipped"), false;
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
  if (!configured()) return false;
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
  if (!process.env.RESEND_API_KEY) return false;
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

module.exports = { lastMail, send, EMAIL_RE, sendEnquiryConfirmation,
  alertsStatus, sendEnquiryAlert, sendStatusEmail, sendBrochureAlert, sendBrochureEmail };
