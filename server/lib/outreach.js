// Branded partnership emails to the vendors featured in guest posts. Sent through the site's
// Hostinger SMTP mailbox (lib/mail), with the alert CC addresses added as BCC.
const fs = require("fs");
const path = require("path");
const sharp = require("sharp");
const { getDb, nowIso } = require("./core");
const { resolveSafe } = require("./storage");
const mail = require("./mail");

const SITE = process.env.SITE_URL || "https://rekhakrishnamurthy.com";
const LOGO = path.join(__dirname, "..", "..", "frontend", "public", "logo.png");
const COPY = path.join(__dirname, "..", "data", "outreach.json");
const C = { plum: "#4A2530", rose: "#D6245F", roseDark: "#C8215A", blush: "#FBE9F0", cream: "#FBFAF7", line: "#F1DCE3", muted: "#8B7F82", text: "#5C4E52" };
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]);
const TEMPLATES = path.join(__dirname, "..", "data", "outreach-templates.json");
// Category-specific wording (e.g. "Wedding Planners"); categories without one use the standard email.
// A vendor's own copy can name a template ("template" in outreach.json); otherwise its category's.
// An entry like { "use": "Other name" } points one category at another template.
function templateFor(category, slug) {
  let all; try { all = JSON.parse(fs.readFileSync(TEMPLATES, "utf8")); } catch { return null; }
  const own = slug ? (copyFor(slug) || {}).template : null;
  let t = all[own || category] || null;
  if (t && t.use) t = all[t.use] || null;
  return t && Array.isArray(t.paragraphs) ? t : null;
}
const copyFor = (slug) => (JSON.parse(fs.readFileSync(COPY, "utf8"))[slug] || null);

async function featuredJpeg(post) {
  try {
    if (!post || !post.featured_image || !post.featured_image.startsWith("/api/files/")) return null;
    const buf = await fs.promises.readFile(resolveSafe(decodeURIComponent(post.featured_image.slice("/api/files/".length))));
    return await sharp(buf).resize({ width: 1120, height: 640, fit: "cover", position: "attention" }).jpeg({ quality: 82 }).toBuffer();
  } catch { return null; }
}

function render({ o, post, copy, hasPhoto }) {
  const url = `${SITE}/blog/${o.slug}`;
  const tpl = templateFor(o.category, o.slug);
  const p = (t) => `<p style="margin:0 0 16px;font:15px/1.65 Arial,Helvetica,sans-serif;color:${C.text}">${t}</p>`;
  const bullets = copy.collab.map((b) => `<tr><td valign="top" style="padding:0 10px 10px 0;color:${C.rose};font:bold 15px/1.6 Arial">&#10022;</td><td style="padding:0 0 10px;font:15px/1.6 Arial,Helvetica,sans-serif;color:${C.text}">${esc(b)}</td></tr>`).join("");
  const contact = (icon, label, href) => `<tr><td style="padding:3px 10px 3px 0;font:14px Arial;color:${C.rose}">${icon}</td><td style="padding:3px 0;font:14px/1.5 Arial,Helvetica,sans-serif"><a href="${href}" style="color:${C.plum};text-decoration:none">${esc(label)}</a></td></tr>`;
  const html = `<!DOCTYPE html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(post.title)}</title></head>
<body style="margin:0;padding:0;background:${C.cream}">
<div style="display:none;max-height:0;overflow:hidden">We featured ${esc(o.vendor)} in a bridal guide on our blog — and would love to work together.</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.cream}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#ffffff;border-radius:18px;overflow:hidden;border:1px solid ${C.line}">
  <tr><td align="center" style="padding:28px 24px 18px"><a href="${SITE}"><img src="cid:rk-logo" width="220" alt="Rekha Krishnamurthy — Makeup &amp; Academy" style="display:block;width:220px;max-width:70%;height:auto;border:0"></a></td></tr>
  <tr><td style="height:4px;background:linear-gradient(90deg,${C.plum},${C.rose});background-color:${C.rose};font-size:0;line-height:0">&nbsp;</td></tr>
  <tr><td style="padding:30px 34px 8px">
    <p style="margin:0 0 6px;font:bold 11px/1.4 Arial;letter-spacing:3px;text-transform:uppercase;color:${C.roseDark}">Featured on our bridal blog ${copy.emoji}</p>
    ${tpl ? `<h1 style="margin:0 0 20px;font:normal 24px/1.3 Georgia,'Times New Roman',serif;color:${C.plum}">${esc(tpl.greeting)}</h1>${tpl.paragraphs.map((x) => p(esc(x))).join("")}`
    : `<h1 style="margin:0 0 20px;font:normal 26px/1.3 Georgia,'Times New Roman',serif;color:${C.plum}">Dear ${esc(copy.team)},</h1>
    ${p("I'm <b style=\"color:" + C.plum + "\">Rekha Krishnamurthy</b>, a bridal makeup artist and educator based in Kumaraswamy Layout, Bengaluru. Over the past 14+ years I've had the joy of getting more than 500 brides ready for their big day — from traditional South Indian muhurthams to receptions, engagements and destination weddings.")}
    ${p(esc(copy.lead))}`}
  </td></tr>
  <tr><td style="padding:4px 34px 24px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${C.blush};border-radius:14px;overflow:hidden">
      ${hasPhoto ? `<tr><td><a href="${url}"><img src="cid:rk-post" width="532" alt="${esc(post.alt_text || post.title)}" style="display:block;width:100%;height:auto;border:0"></a></td></tr>` : ""}
      <tr><td style="padding:18px 20px 20px">
        <p style="margin:0 0 6px;font:bold 11px/1.4 Arial;letter-spacing:2px;text-transform:uppercase;color:${C.roseDark}">Wedding guide</p>
        <p style="margin:0 0 10px;font:normal 20px/1.35 Georgia,serif;color:${C.plum}"><a href="${url}" style="color:${C.plum};text-decoration:none">${esc(post.title)}</a></p>
        <p style="margin:0 0 16px;font:14px/1.6 Arial,Helvetica,sans-serif;color:${C.text}">${esc(copy.about)}</p>
        <table role="presentation" cellpadding="0" cellspacing="0"><tr><td style="border-radius:999px;background:${C.rose}"><a href="${url}" style="display:inline-block;padding:12px 26px;font:bold 14px Arial,Helvetica,sans-serif;color:#ffffff;text-decoration:none;border-radius:999px">Read the guide &rarr;</a></td></tr></table>
      </td></tr>
    </table>
  </td></tr>
  <tr><td style="padding:0 34px 8px">
    ${tpl ? `<p style="margin:0 0 4px;font:bold 16px/1.5 Georgia,serif;color:${C.plum}">${esc(tpl.signoff[0])}</p>${tpl.signoff.slice(1).map((x) => `<p style="margin:0;font:13px/1.5 Arial,Helvetica,sans-serif;color:${C.muted}">${esc(x)}</p>`).join("")}`
    : `    ${p(esc(copy.intro_collab))}
    <table role="presentation" cellpadding="0" cellspacing="0" style="margin:0 0 8px">${bullets}</table>
    ${p("If you know couples who are looking for a bridal makeup artist, I'd be grateful for a referral or recommendation — and I'll happily do the same for you.")}
    ${p("It would be lovely to connect over a short call or a visit.")}
    <p style="margin:0 0 4px;font:15px/1.6 Arial,Helvetica,sans-serif;color:${C.text}">Warm regards,</p>
    <p style="margin:0;font:italic 24px/1.3 Georgia,serif;color:${C.plum}">Rekha Krishnamurthy</p>
    <p style="margin:2px 0 0;font:13px/1.5 Arial,Helvetica,sans-serif;color:${C.muted}">Bridal Makeup Artist &amp; Educator · Rekha Krishnamurthy Makeup &amp; Academy</p>`}
  </td></tr>
  <tr><td style="padding:22px 34px 28px">
    <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid ${C.line}"><tr><td style="padding-top:16px">
      <table role="presentation" cellpadding="0" cellspacing="0">
        ${contact("&#9742;", "+91 98454 80507 (call / WhatsApp)", "https://wa.me/919845480507")}
        ${contact("&#9993;", "contact@rekhakrishnamurthy.com", "mailto:contact@rekhakrishnamurthy.com")}
        ${contact("&#127760;", "rekhakrishnamurthy.com", SITE)}
        ${contact("&#9675;", "@makeupbyrekhakrishnamurthy on Instagram", "https://www.instagram.com/makeupbyrekhakrishnamurthy/")}
        ${contact("&#9906;", "32nd Cross Rd, 1st Stage, Kumaraswamy Layout, Bengaluru 560078", "https://maps.google.com/?q=Rekha+Krishnamurthy+Makeup+Kumaraswamy+Layout")}
      </table>
    </td></tr></table>
  </td></tr>
  <tr><td style="background:${C.plum};padding:16px 24px;text-align:center;font:12px/1.6 Arial,Helvetica,sans-serif;color:#F3DCE5">
    <a href="${SITE}/bridal-makeup-artist-bangalore" style="color:#ffffff;text-decoration:none">Bridal Makeup</a> &nbsp;·&nbsp;
    <a href="${SITE}/portfolio" style="color:#ffffff;text-decoration:none">Portfolio</a> &nbsp;·&nbsp;
    <a href="${SITE}/makeup-course-training-bangalore" style="color:#ffffff;text-decoration:none">Academy</a> &nbsp;·&nbsp;
    <a href="${SITE}/blog" style="color:#ffffff;text-decoration:none">Blog</a>
  </td></tr>
</table>
<p style="margin:14px 0 0;font:11px/1.5 Arial,Helvetica,sans-serif;color:${C.muted}">You're receiving this because ${esc(o.vendor)} is featured on rekhakrishnamurthy.com. Reply "no thanks" and we won't email again.</p>
</td></tr></table></body></html>`;
  const text = tpl ? [tpl.greeting, "", ...tpl.paragraphs.flatMap((x) => [x, ""]), `${post.title}`, url, "", ...tpl.signoff,
    "+91 98454 80507 (call / WhatsApp) · contact@rekhakrishnamurthy.com · rekhakrishnamurthy.com · Instagram @makeupbyrekhakrishnamurthy",
    "32nd Cross Rd, 1st Stage, Kumaraswamy Layout, Bengaluru 560078"].join("\n") : [
    `Dear ${copy.team},`, "",
    "I'm Rekha Krishnamurthy, a bridal makeup artist and educator based in Kumaraswamy Layout, Bengaluru. Over the past 14+ years I've had the joy of getting more than 500 brides ready for their big day.", "",
    copy.lead, "", `${post.title}`, url, "", copy.about, "", copy.intro_collab, ...copy.collab.map((b) => `- ${b}`), "",
    "If you know couples who are looking for a bridal makeup artist, I'd be grateful for a referral or recommendation — and I'll happily do the same for you.", "",
    "Warm regards,", "Rekha Krishnamurthy", "Bridal Makeup Artist & Educator, Rekha Krishnamurthy Makeup & Academy",
    "+91 98454 80507 (call / WhatsApp) · contact@rekhakrishnamurthy.com · rekhakrishnamurthy.com · Instagram @makeupbyrekhakrishnamurthy",
    "32nd Cross Rd, 1st Stage, Kumaraswamy Layout, Bengaluru 560078",
  ].join("\n");
  return { subject: `We featured ${o.vendor} on our bridal blog ${copy.emoji} — Rekha Krishnamurthy, Bridal Makeup Artist`, html, text };
}

async function build(slug) {
  const o = await getDb().collection("guest_outreach").findOne({ slug }, { projection: { _id: 0 } });
  if (!o) throw new Error(`No outreach record for ${slug}`);
  const post = await getDb().collection("blog_posts").findOne({ slug }, { projection: { _id: 0 } });
  if (!post) throw new Error(`Post ${slug} isn't on the blog`);
  const copy = copyFor(slug);
  if (!copy) throw new Error(`No email copy written for ${slug}`);
  const photo = await featuredJpeg(post);
  const msg = render({ o, post, copy, hasPhoto: Boolean(photo) });
  const attachments = [{ filename: "rekha-krishnamurthy-logo.png", content: fs.readFileSync(LOGO), cid: "rk-logo", contentType: "image/png" }];
  if (photo) attachments.push({ filename: "guide.jpg", content: photo, cid: "rk-post", contentType: "image/jpeg" });
  return { o, post, msg, attachments };
}

// test_to: send only to that address (no BCC, not marked as sent). Otherwise send to the vendor
// with the alert CC addresses as BCC, once (force to resend).
async function send(slug, { testTo, force } = {}) {
  const { o, post, msg, attachments } = await build(slug);
  const today = new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
  if (!testTo) {
    if (!o.email) throw new Error(`${o.vendor} has no email address on file`);
    if (String(post.publish_date).slice(0, 10) > today) throw new Error(`The post for ${o.vendor} isn't live until ${post.publish_date}`);
    if (o.emailed_at && !force) throw new Error(`${o.vendor} was already emailed on ${o.emailed_at.slice(0, 10)}`);
  }
  await mail.loadConfig(true);
  const s = await mail.getSettings();
  const bcc = testTo ? [] : String(s.alert_cc || "").split(/[,;\s]+/).filter(Boolean);
  await mail.send({ to: [testTo || o.email], ...(bcc.length ? { bcc } : {}), reply_to: s.user, subject: (testTo ? "[TEST] " : "") + msg.subject, html: msg.html, text: msg.text, attachments });
  if (!testTo) await getDb().collection("guest_outreach").updateOne({ slug }, { $set: { emailed_at: nowIso(), emailed_to: o.email, bcc } });
  return { ok: true, to: testTo || o.email, bcc, subject: msg.subject };
}

const list = () => getDb().collection("guest_outreach").find({}, { projection: { _id: 0 } }).sort({ publish_date: 1 }).toArray();

// --- Vendor outreach tab: email status plus WhatsApp / Instagram / website messages to send by hand.
const CONTACTS = path.join(__dirname, "..", "data", "outreach-contacts.json");
const contactFor = (slug) => { try { return JSON.parse(fs.readFileSync(CONTACTS, "utf8"))[slug] || null; } catch { return null; } };
const todayIST = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);

function dmMessage(o, copy) {
  const tpl = templateFor(o.category, o.slug);
  if (tpl) return [tpl.greeting, "", ...tpl.paragraphs.flatMap((x) => [x, ""]), `Our guide featuring ${o.vendor}:`, `${SITE}/blog/${o.slug}`, "", ...tpl.signoff, "📞 +91 98454 80507", "🌐 rekhakrishnamurthy.com"].join("\n");
  const team = (copy && copy.team) || o.vendor;
  return `Hello ${team}! 🌸 I'm Rekha Krishnamurthy, a bridal makeup artist in Bangalore. We've featured ${o.vendor} in a guide on our blog:\n${SITE}/blog/${o.slug}\n\n`
    + "It links straight to your page so brides can reach you. I'd love to work together — recommending each other to couples, styled shoots, or a special package for your clients. "
    + "If you meet brides looking for a makeup artist, I'd be grateful for a recommendation!\n\n📞 +91 98454 80507\n🌐 rekhakrishnamurthy.com";
}

async function overview() {
  const today = todayIST();
  const rows = await list();
  let allCopy = {}; try { allCopy = JSON.parse(fs.readFileSync(COPY, "utf8")); } catch { /* none */ }
  return { today, vendors: rows.map((o) => {
    const c = contactFor(o.slug);
    const base = { slug: o.slug, vendor: o.vendor, title: o.title, publish_date: o.publish_date, live: o.publish_date <= today,
      post_url: `${SITE}/blog/${o.slug}`, vendor_url: o.vendor_url || "" };
    if (o.email) return { ...base, channel: "Email", email: o.email, emailed_at: o.emailed_at || null,
      error: o.auto_error || o.last_error || null, status: o.emailed_at ? "sent" : (o.auto_error ? "failed" : (o.publish_date === today ? "due" : (o.publish_date < today ? "missed" : "scheduled"))) };
    const msg = o.dm_msg || dmMessage(o, allCopy[o.slug]);
    return { ...base, channel: c ? c.channel : "Instagram DM", how: c ? c.how : "", whatsapp: c && c.whatsapp ? c.whatsapp : "",
      link: c && c.link ? c.link : (o.vendor_url || ""), message: msg, custom_message: !!o.dm_msg,
      dm_sent_at: o.dm_sent_at || null, status: o.dm_sent_at ? "sent" : (o.publish_date <= today ? "due" : "scheduled") };
  }) };
}

async function markDm(slug, { sent, message }) {
  const set = {}, unset = {};
  if (sent === true) set.dm_sent_at = nowIso();
  if (sent === false) unset.dm_sent_at = "";
  if (typeof message === "string") { if (message.trim()) set.dm_msg = message.slice(0, 4000); else unset.dm_msg = ""; }
  const upd = {}; if (Object.keys(set).length) upd.$set = set; if (Object.keys(unset).length) upd.$unset = unset;
  if (!Object.keys(upd).length) throw new Error("Nothing to change");
  const r = await getDb().collection("guest_outreach").updateOne({ slug }, upd);
  if (!r.matchedCount) throw new Error("No such vendor post");
  return { ok: true };
}

module.exports = { send, build, list, render, overview, markDm };
