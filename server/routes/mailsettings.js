const express = require("express");
const { ah, HttpError } = require("../lib/core");
const { requireAdmin } = require("../lib/auth");
const mail = require("../lib/mail");

const router = express.Router();

router.get("/mail/settings", requireAdmin, ah(async (_req, res) => res.json({ ...(await mail.getSettings()), status: mail.alertsStatus() })));

router.put("/mail/settings", requireAdmin, ah(async (req, res) => {
  try { res.json(await mail.saveSettings(req.body || {})); } catch (e) { throw new HttpError(422, e.message); }
}));

// Log in to the mail server without sending anything.
router.post("/mail/verify", requireAdmin, ah(async (_req, res) => {
  try { await mail.verify(); res.json({ ok: true }); }
  catch (e) { res.json({ ok: false, error: `${e.responseCode || e.code || ""} ${String(e.response || e.message).slice(0, 300)}`.trim() }); }
}));

// Vendor partnership emails for guest posts.
router.get("/outreach", requireAdmin, ah(async (_req, res) => res.json(await require("../lib/outreach").list())));
router.get("/outreach/overview", requireAdmin, ah(async (_req, res) => res.json(await require("../lib/outreach").overview())));
router.put("/outreach/:slug/dm", requireAdmin, ah(async (req, res) => {
  const b = req.body || {};
  try { res.json(await require("../lib/outreach").markDm(String(req.params.slug), { sent: typeof b.sent === "boolean" ? b.sent : undefined, message: typeof b.message === "string" ? b.message : undefined })); }
  catch (e) { throw new HttpError(422, e.message); }
}));
router.get("/outreach/preview/:slug", requireAdmin, ah(async (req, res) => {
  try { const { msg } = await require("../lib/outreach").build(req.params.slug); res.type("html").send(msg.html.replace(/cid:rk-logo/g, "/logo.png")); }
  catch (e) { throw new HttpError(404, e.message); }
}));
router.post("/outreach/send", requireAdmin, ah(async (req, res) => {
  const b = req.body || {};
  if (!b.slug) throw new HttpError(422, "slug is required");
  try { res.json(await require("../lib/outreach").send(String(b.slug), { testTo: b.test_to ? String(b.test_to).trim() : "", force: !!b.force })); }
  catch (e) { throw new HttpError(422, e.message); }
}));

module.exports = router;
