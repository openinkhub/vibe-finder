const express = require("express");
const { ah, HttpError } = require("../lib/core");
const { requireAdmin } = require("../lib/auth");
const push = require("../lib/push");

const router = express.Router();

router.get("/push/key", requireAdmin, ah(async (_req, res) => res.json({ publicKey: await push.publicKey(), devices: await push.count() })));

router.post("/push/subscribe", requireAdmin, ah(async (req, res) => {
  const b = req.body || {};
  try { res.json(await push.subscribe(b.subscription, { device: b.device, user: req.user && (req.user.email || req.user.id) })); }
  catch (e) { throw new HttpError(422, e.message); }
}));

router.post("/push/unsubscribe", requireAdmin, ah(async (req, res) => res.json(await push.unsubscribe((req.body || {}).endpoint))));

router.post("/push/test", requireAdmin, ah(async (_req, res) => res.json(await push.notifyAll({ title: "Test alert ✅", body: "Push alerts are working on this device.", url: "/admin", tag: "test" }))));

module.exports = router;
