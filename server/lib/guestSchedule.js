// Guest-post campaign automation.
// - Shortly after each start-up, imports any new posts in server/data/guest-posts (existing slugs are skipped).
// - Every 30 minutes, for posts whose publish date is today (IST):
//     * pings IndexNow once, so search engines hear about the new post;
//     * from 10:00 IST, sends the branded partnership email once to the vendor's approved address
//       (BCC = the alert CC list). Vendors without an email address are skipped.
// Only today's posts are emailed, so a missed day never causes a burst of old emails.
// Kill switch: settings { key: "outreach_auto", value: false } stops the emails (imports and pings continue).
const { getDb } = require("./core");

const todayIST = () => new Date(Date.now() + 5.5 * 3600e3).toISOString().slice(0, 10);
const hourIST = () => new Date(Date.now() + 5.5 * 3600e3).getUTCHours();
const nowIso = () => new Date().toISOString();

async function importNew() {
  const result = await require("./guestPosts").importAll();
  const imported = result.filter((r) => r.status === "imported");
  const errors = result.filter((r) => String(r.status).startsWith("error"));
  if (imported.length) console.log(`Guest posts: imported ${imported.length}`);
  for (const e of errors) console.error(`Guest post ${e.file}: ${e.status}`);
}

async function tick() {
  const db = getDb();
  const today = todayIST();
  const due = await db.collection("guest_outreach").find({ publish_date: today }).toArray();
  if (!due.length) return;
  const indexNow = require("./seo/indexnow");
  for (const o of due.filter((x) => !x.pinged_at)) {
    try { indexNow.notify([`/blog/${o.slug}`, "/blog"], "guest post live"); } catch { /* ping is best effort */ }
    await db.collection("guest_outreach").updateOne({ slug: o.slug }, { $set: { pinged_at: nowIso() } });
  }
  if (hourIST() < 10) return;
  const flag = await db.collection("settings").findOne({ key: "outreach_auto" });
  if (flag && flag.value === false) return;
  const outreach = require("./outreach");
  for (const o of due.filter((x) => x.email && !x.emailed_at && !x.auto_error)) {
    try {
      const r = await outreach.send(o.slug);
      console.log(`Outreach email sent to ${o.vendor} <${r.to}>`);
    } catch (e) {
      // Retried on the next ticks; after 3 failures it stops (clear auto_error and auto_tries to try again).
      const tries = (o.auto_tries || 0) + 1;
      await db.collection("guest_outreach").updateOne({ slug: o.slug }, { $set: { auto_tries: tries, last_error: e.message, ...(tries >= 3 ? { auto_error: e.message } : {}) } });
      console.error(`Outreach email to ${o.vendor} failed: ${e.message}`);
    }
  }
}

function schedule() {
  const run = () => tick().catch((e) => console.error("Guest schedule:", e.message));
  setTimeout(() => importNew().catch((e) => console.error("Guest import:", e.message)).then(run), 90 * 1000);
  setInterval(run, 30 * 60 * 1000);
}

module.exports = { schedule, tick, importNew };
