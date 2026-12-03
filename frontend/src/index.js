import "./lib/chunkReload";
import React from "react";
import ReactDOM from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import "@/index.css";
import App, { preloadRoute } from "@/App";
import { startVitals, loadSeoOverrides } from "@/lib/seoClient";
import { registerWebMcpTools } from "@/lib/webmcp";

// Stale script files after a deploy ("ChunkLoadError") are handled by ./lib/chunkReload (imported first).

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      staleTime: 60_000,
      refetchOnWindowFocus: false,
    },
  },
});

const rootEl = document.getElementById("root");
const hadSnapshot = rootEl.children.length > 0;
const render = () => {
  // Elements on screen when the app replaces the pre-rendered HTML keep their final state
  // (no second intro animation); pages opened later animate as usual.
  if (hadSnapshot) document.documentElement.classList.add("snap-takeover");
  ReactDOM.createRoot(rootEl).render(
  <React.StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </React.StrictMode>,
  );
  if (hadSnapshot) {
    setTimeout(() => {
      document.querySelectorAll("#root .fade-up").forEach((el) => { el.style.animation = "none"; });
      document.documentElement.classList.remove("snap-takeover");
    }, 1500);
  }
};

// Load the current route's code first, so React replaces the pre-rendered HTML in one step.
startVitals();
registerWebMcpTools();
loadSeoOverrides();
// When the page arrived pre-rendered, let the browser paint it before the app takes over.
const afterFirstPaint = (fn) => (hadSnapshot ? requestAnimationFrame(() => setTimeout(fn, 0)) : fn());
// Pages arrive with only the CSS rules they use (the full stylesheet loads without blocking; see
// server/lib/criticalCss.js). The app's own markup can use other rules, so it waits for the full
// stylesheet before replacing the page (at most 3 s).
const fullCssReady = () => new Promise((resolve) => {
  const has = () => [...document.styleSheets].some((s) => s.href && s.href.includes("/static/css/main."));
  const link = document.querySelector('link[as="style"][href*="/static/css/main."]');
  if (!link || has()) return resolve();
  const done = () => resolve();
  link.addEventListener("load", () => setTimeout(done, 0), { once: true });
  link.addEventListener("error", done, { once: true });
  setTimeout(done, 3000);
});
Promise.all([preloadRoute(window.location.pathname).catch(() => {}), fullCssReady()]).finally(() => afterFirstPaint(render));
