/* eslint-disable no-undef, camelcase */
// After a deploy, a visitor whose page was opened earlier may ask for a script file that the
// new build no longer has ("ChunkLoadError: Loading chunk 123 failed"). Wrap webpack's chunk
// loader: retry once (a network blip), and if it still fails, reload the page once so the
// visitor gets the current build. A reload is attempted at most once a minute per tab.
const CHUNK_ERR = /ChunkLoadError|Loading (CSS )?chunk [\w-]+ failed/i;
const KEY = "rk_chunk_reload_at";

export const isChunkError = (e) => CHUNK_ERR.test(String((e && (e.name + " " + e.message)) || e || ""));

function reloadOnce() {
  try {
    const last = Number(sessionStorage.getItem(KEY) || 0);
    if (Date.now() - last < 60000) return false;
    sessionStorage.setItem(KEY, String(Date.now()));
  } catch (e) { /* storage blocked: still reload once */ }
  window.location.reload();
  return true;
}

try {
  if (typeof __webpack_require__ !== "undefined" && __webpack_require__.e) {
    const load = __webpack_require__.e;
    __webpack_require__.e = (id) =>
      load(id).catch((err) => {
        if (!isChunkError(err)) throw err;
        return new Promise((resolve) => setTimeout(resolve, 600))
          .then(() => load(id))
          .catch((err2) => {
            if (reloadOnce()) return new Promise(() => {}); // the page is reloading
            throw err2;
          });
      });
  }
} catch (e) { /* never block the app */ }

// Errors that escape anyway (e.g. from a library's own loader) get the same treatment.
window.addEventListener("unhandledrejection", (e) => { if (isChunkError(e.reason)) { e.preventDefault(); reloadOnce(); } });
window.addEventListener("error", (e) => { if (isChunkError(e.error || e.message)) reloadOnce(); }, true);
