// Admin push alerts: subscribe this phone/browser so new enquiries arrive even with the admin page closed.
import { api } from "./api";

const SW_URL = "/admin-sw.js";
const SCOPE = "/admin";

export const isIOS = () => typeof navigator !== "undefined" && (/iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1));
export const isStandalone = () => typeof window !== "undefined" && (window.matchMedia?.("(display-mode: standalone)").matches || window.navigator.standalone === true);
export const pushSupported = () => typeof window !== "undefined" && "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;

// Why push can't be turned on here, or "" if it can.
export const pushBlocker = () => {
  if (isIOS() && !isStandalone()) return "ios-home-screen";
  if (!pushSupported()) return "unsupported";
  if (Notification.permission === "denied") return "denied";
  return "";
};

const b64ToBytes = (b64) => {
  const pad = "=".repeat((4 - (b64.length % 4)) % 4);
  const raw = atob((b64 + pad).replace(/-/g, "+").replace(/_/g, "/"));
  return Uint8Array.from(raw, (c) => c.charCodeAt(0));
};

const registration = async () => (await navigator.serviceWorker.getRegistration(SCOPE)) || navigator.serviceWorker.register(SW_URL, { scope: SCOPE });

const deviceName = () => {
  const ua = navigator.userAgent;
  const os = /Android/.test(ua) ? "Android" : isIOS() ? "iPhone/iPad" : /Windows/.test(ua) ? "Windows" : /Mac OS/.test(ua) ? "Mac" : /Linux/.test(ua) ? "Linux" : "Device";
  const br = /Edg\//.test(ua) ? "Edge" : /SamsungBrowser/.test(ua) ? "Samsung Internet" : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Browser";
  return `${os} · ${br}${isStandalone() ? " (app)" : ""}`;
};

// Is this device currently subscribed?
export const pushStatus = async () => {
  if (pushBlocker()) return false;
  try {
    const reg = await navigator.serviceWorker.getRegistration(SCOPE);
    return Boolean(reg && (await reg.pushManager.getSubscription()) && Notification.permission === "granted");
  } catch { return false; }
};

export const enablePush = async () => {
  const block = pushBlocker();
  if (block) throw Object.assign(new Error(block), { code: block });
  const perm = await Notification.requestPermission();
  if (perm !== "granted") throw Object.assign(new Error("denied"), { code: "denied" });
  const reg = await registration();
  await navigator.serviceWorker.ready;
  const { data } = await api.get("/push/key");
  let sub = await reg.pushManager.getSubscription();
  // A subscription made with an older key would be rejected by the push service; replace it.
  if (sub && sub.options?.applicationServerKey) {
    const cur = new Uint8Array(sub.options.applicationServerKey);
    const want = b64ToBytes(data.publicKey);
    if (cur.length !== want.length || cur.some((v, i) => v !== want[i])) { await sub.unsubscribe(); sub = null; }
  }
  if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: b64ToBytes(data.publicKey) });
  const r = await api.post("/push/subscribe", { subscription: sub.toJSON(), device: deviceName() });
  return r.data;
};

export const disablePush = async () => {
  const reg = await navigator.serviceWorker.getRegistration(SCOPE);
  const sub = reg && (await reg.pushManager.getSubscription());
  if (sub) { await api.post("/push/unsubscribe", { endpoint: sub.endpoint }).catch(() => {}); await sub.unsubscribe(); }
};

export const testPush = async () => (await api.post("/push/test")).data;

// While on /admin: use the admin app manifest so "Add to Home Screen" installs the admin panel.
export const applyAdminManifest = () => {
    let link = document.querySelector('link[rel="manifest"]');
    if (!link) { link = document.createElement("link"); link.rel = "manifest"; document.head.appendChild(link); }
    const prev = link?.getAttribute("href");
    if (link) link.setAttribute("href", "/admin.webmanifest");
    const metas = [["apple-mobile-web-app-capable", "yes"], ["mobile-web-app-capable", "yes"], ["apple-mobile-web-app-title", "Rekha Admin"]].map(([name, content]) => {
      const m = document.createElement("meta"); m.name = name; m.content = content; document.head.appendChild(m); return m;
    });
    return () => { if (prev) link.setAttribute("href", prev); else link.remove(); metas.forEach((m) => m.remove()); };
};
