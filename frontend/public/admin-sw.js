/* Admin push alerts. Only shows notifications; it does not cache or intercept any page requests. */
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (e) => e.waitUntil(self.clients.claim()));

self.addEventListener("push", (event) => {
  let d = {};
  try { d = event.data ? event.data.json() : {}; } catch (_) { d = { title: "New alert", body: event.data ? event.data.text() : "" }; }
  const title = d.title || "Rekha Krishnamurthy — new alert";
  event.waitUntil(self.registration.showNotification(title, {
    body: d.body || "",
    icon: "/logo192.png",
    badge: "/favicon-32x32.png",
    tag: d.tag || "enquiry",
    renotify: true,
    requireInteraction: false,
    data: { url: d.url || "/admin" },
  }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = new URL((event.notification.data && event.notification.data.url) || "/admin", self.location.origin).href;
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const w of wins) {
      if (w.url.startsWith(self.location.origin + "/admin")) { await w.focus(); w.postMessage({ type: "refresh" }); return; }
    }
    await self.clients.openWindow(url);
  })());
});
