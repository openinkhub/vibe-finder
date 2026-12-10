import React, { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { RotateCcw, RotateCw, ZoomIn, ZoomOut, Check, X, Loader2, Maximize, FlipHorizontal } from "lucide-react";

// Frames the admin can crop to. `r` is width ÷ height; null keeps the photo's own shape.
// `guides` are dashed boxes showing what other places that reuse the photo will cut off.
export const FRAMES = {
  hero: {
    output: 1920,
    presets: [
      { key: "hero", label: "Page hero (4:3)", r: 4 / 3 },
      { key: "wide", label: "Wide banner (2:1)", r: 2 },
      { key: "free", label: "Original shape", r: null },
    ],
    guides: [
      { label: "Phone view", r: 1.17 },
      { label: "Home-page card", r: 2 },
    ],
  },
  portfolio: {
    output: 1600,
    presets: [
      { key: "card", label: "Gallery card (7:6)", r: 7 / 6 },
      { key: "portrait", label: "Portrait (4:5)", r: 4 / 5 },
      { key: "square", label: "Square (1:1)", r: 1 },
      { key: "free", label: "Original shape", r: null },
    ],
    guides: [{ label: "Phone view", r: 0.77 }],
  },
};

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

// Largest box of ratio `r` that fits inside a W×H frame, centred.
const guideBox = (W, H, r) => {
  let w = W, h = W / r;
  if (h > H) { h = H; w = H * r; }
  return { left: (W - w) / 2, top: (H - h) / 2, width: w, height: h };
};

const loadImage = (src) => new Promise((resolve, reject) => {
  const img = new Image();
  img.decoding = "async";
  img.onload = () => resolve(img);
  img.onerror = () => reject(new Error("This photo could not be opened"));
  img.src = src;
});

/**
 * Crop / zoom / rotate a photo before upload.
 * Props: source (File or URL), kind ("hero" | "portfolio"), title, onCancel(), onApply(file).
 */
export const PhotoEditor = ({ source, kind = "hero", title = "Adjust photo", onCancel, onApply }) => {
  const cfg = FRAMES[kind] || FRAMES.hero;
  const [img, setImg] = useState(null);
  const [err, setErr] = useState("");
  const [preset, setPreset] = useState(cfg.presets[0]);
  const [zoom, setZoom] = useState(1);
  const [rot, setRot] = useState(0); // 0, 90, 180, 270
  const [flip, setFlip] = useState(false);
  const [off, setOff] = useState({ x: 0, y: 0 }); // image centre relative to frame centre, in stage px
  const [showGuides, setShowGuides] = useState(true);
  const [busy, setBusy] = useState(false);
  const [saveErr, setSaveErr] = useState("");
  const [stageW, setStageW] = useState(640);
  const wrapRef = useRef(null);
  const drag = useRef(null);

  // Load the photo (object URL for a new file, same-site URL for one already uploaded).
  useEffect(() => {
    let url = typeof source === "string" ? source : URL.createObjectURL(source);
    let alive = true;
    loadImage(url).then((i) => alive && setImg(i)).catch((e) => alive && setErr(e.message));
    return () => { alive = false; if (typeof source !== "string") URL.revokeObjectURL(url); };
  }, [source]);

  // Size the stage to the space available.
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => setStageW(Math.max(240, Math.min(760, el.clientWidth))));
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  const turned = rot % 180 !== 0;
  const iw = img ? (turned ? img.naturalHeight : img.naturalWidth) : 1;
  const ih = img ? (turned ? img.naturalWidth : img.naturalHeight) : 1;
  const ratio = preset.r || iw / ih;
  const maxH = typeof window !== "undefined" ? Math.max(260, window.innerHeight * 0.56) : 480;
  let W = stageW, H = W / ratio;
  if (H > maxH) { H = maxH; W = H * ratio; }
  const cover = Math.max(W / iw, H / ih);
  const scale = cover * zoom;
  const slackX = Math.max(0, (iw * scale - W) / 2);
  const slackY = Math.max(0, (ih * scale - H) / 2);
  const ox = clamp(off.x, -slackX, slackX);
  const oy = clamp(off.y, -slackY, slackY);

  // Keep the picture covering the frame whenever the frame or zoom changes.
  useEffect(() => { setOff((o) => ({ x: clamp(o.x, -slackX, slackX), y: clamp(o.y, -slackY, slackY) })); }, [slackX, slackY]);

  const reset = () => { setZoom(1); setOff({ x: 0, y: 0 }); setRot(0); setFlip(false); };

  const onPointerDown = (e) => {
    e.currentTarget.setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, ox, oy };
  };
  const onPointerMove = (e) => {
    if (!drag.current) return;
    setOff({ x: drag.current.ox + (e.clientX - drag.current.x), y: drag.current.oy + (e.clientY - drag.current.y) });
  };
  const onPointerUp = () => { drag.current = null; };
  const onWheel = useCallback((e) => { e.preventDefault(); setZoom((z) => clamp(z * (e.deltaY < 0 ? 1.08 : 1 / 1.08), 1, 5)); }, []);
  const stageRef = useRef(null);
  useEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [onWheel, img]);

  const onKey = (e) => {
    const step = e.shiftKey ? 20 : 5;
    const moves = { ArrowLeft: [step, 0], ArrowRight: [-step, 0], ArrowUp: [0, step], ArrowDown: [0, -step] };
    if (moves[e.key]) { e.preventDefault(); setOff({ x: ox + moves[e.key][0], y: oy + moves[e.key][1] }); }
    if (e.key === "+" || e.key === "=") setZoom((z) => clamp(z * 1.1, 1, 5));
    if (e.key === "-") setZoom((z) => clamp(z / 1.1, 1, 5));
  };

  const apply = async () => {
    if (!img) return;
    setBusy(true); setSaveErr("");
    try {
      // Never upscale: the output is at most as many pixels as the photo really has across the frame.
      const srcAcross = W / scale;
      const OW = Math.round(Math.min(cfg.output, srcAcross));
      const OH = Math.round(OW / ratio);
      const k = OW / W;
      const cv = document.createElement("canvas");
      cv.width = OW; cv.height = OH;
      const ctx = cv.getContext("2d");
      ctx.imageSmoothingQuality = "high";
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, OW, OH);
      ctx.translate(OW / 2 + ox * k, OH / 2 + oy * k);
      ctx.rotate((rot * Math.PI) / 180);
      if (flip) ctx.scale(-1, 1);
      const dw = img.naturalWidth * scale * k, dh = img.naturalHeight * scale * k;
      ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
      const blob = await new Promise((res) => cv.toBlob(res, "image/jpeg", 0.92));
      if (!blob) throw new Error("Could not save the edited photo");
      const base = (typeof source === "string" ? source.split("/").pop() : source.name || "photo").replace(/\.[a-z0-9]+$/i, "");
      await onApply(new File([blob], `${base}-edited.jpg`, { type: "image/jpeg" }));
    } catch (e) {
      setSaveErr((e && e.response) ? "Upload failed — please try again." : (e.message || "Could not save the edited photo"));
    } finally { setBusy(false); }
  };

  const imgStyle = {
    position: "absolute", left: "50%", top: "50%",
    width: img ? img.naturalWidth * scale : 0, height: img ? img.naturalHeight * scale : 0,
    transform: `translate(-50%, -50%) translate(${ox}px, ${oy}px) rotate(${rot}deg) scaleX(${flip ? -1 : 1})`,
    maxWidth: "none", userSelect: "none", pointerEvents: "none",
  };
  const btn = "w-9 h-9 rounded-full border border-[#F1DCE3] bg-white text-[#4A2530] hover:border-[#E62E6B] flex items-center justify-center";

  return createPortal(
    <div className="fixed inset-0 z-[200] bg-[#2A1219]/70 backdrop-blur-sm flex items-center justify-center p-3 sm:p-6" role="dialog" aria-modal="true" aria-label={title} data-testid="photo-editor">
      <div className="bg-[#FBFAF7] rounded-3xl w-full max-w-[860px] max-h-[96vh] overflow-auto shadow-2xl">
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <div>
            <div className="font-display text-xl text-[#4A2530]">{title}</div>
            <div className="text-xs text-[#8B7F82]">Drag to move · scroll or use the slider to zoom · arrow keys nudge</div>
          </div>
          <button onClick={onCancel} className={btn} aria-label="Close" data-testid="photo-editor-close"><X size={16} /></button>
        </div>

        <div className="px-5 flex flex-wrap gap-2" data-testid="photo-editor-presets">
          {cfg.presets.map((p) => (
            <button key={p.key} onClick={() => setPreset(p)} className={`px-3 py-1.5 rounded-full text-xs font-medium border ${preset.key === p.key ? "bg-[#4A2530] border-[#4A2530] text-white" : "bg-white border-[#F1DCE3] text-[#4A2530] hover:border-[#E62E6B]"}`} data-testid={`photo-editor-frame-${p.key}`}>{p.label}</button>
          ))}
        </div>

        <div ref={wrapRef} className="px-5 py-4 flex justify-center">
          {err ? <div className="text-sm text-[#C81F57] py-16" data-testid="photo-editor-error">{err}</div> : !img ? (
            <div className="py-24 text-[#8B7F82]"><Loader2 className="animate-spin" /></div>
          ) : (
            <div ref={stageRef} tabIndex={0} onKeyDown={onKey} onPointerDown={onPointerDown} onPointerMove={onPointerMove} onPointerUp={onPointerUp} onPointerCancel={onPointerUp}
              className="relative overflow-hidden rounded-2xl bg-[#EBE6DB] cursor-grab active:cursor-grabbing outline-none focus-visible:ring-2 focus-visible:ring-[#E62E6B] touch-none"
              style={{ width: W, height: H }} data-testid="photo-editor-stage">
              <img src={img.src} alt="" draggable={false} style={imgStyle} />
              {/* rule-of-thirds grid */}
              <div className="absolute inset-0 pointer-events-none" style={{ backgroundImage: "linear-gradient(to right, rgba(255,255,255,.35) 1px, transparent 1px), linear-gradient(to bottom, rgba(255,255,255,.35) 1px, transparent 1px)", backgroundSize: `${W / 3}px ${H / 3}px`, backgroundPosition: "-1px -1px" }} />
              {showGuides && cfg.guides.filter((g) => Math.abs(g.r - ratio) > 0.05).map((g) => {
                const b = guideBox(W, H, g.r);
                return (
                  <div key={g.label} className="absolute pointer-events-none border-2 border-dashed border-white/90 rounded-lg" style={{ ...b, boxShadow: "0 0 0 1px rgba(74,37,48,.35)" }}>
                    <span className="absolute left-1 top-1 text-[10px] font-mono bg-[#4A2530]/80 text-white px-1.5 py-0.5 rounded">{g.label}</span>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <div className="px-5 pb-2 flex flex-wrap items-center gap-3">
          <ZoomOut size={16} className="text-[#8B7F82]" />
          <input type="range" min={1} max={5} step={0.01} value={zoom} onChange={(e) => setZoom(+e.target.value)} className="flex-1 min-w-[140px] accent-[#D6245F]" aria-label="Zoom" data-testid="photo-editor-zoom" />
          <ZoomIn size={16} className="text-[#8B7F82]" />
          <span className="font-mono text-xs text-[#8B7F82] w-12 text-right">{Math.round(zoom * 100)}%</span>
          <div className="flex gap-1.5">
            <button onClick={() => setRot((r) => (r + 270) % 360)} className={btn} aria-label="Rotate left" data-testid="photo-editor-rotate-left"><RotateCcw size={15} /></button>
            <button onClick={() => setRot((r) => (r + 90) % 360)} className={btn} aria-label="Rotate right" data-testid="photo-editor-rotate-right"><RotateCw size={15} /></button>
            <button onClick={() => setFlip((f) => !f)} className={btn} aria-label="Mirror" data-testid="photo-editor-flip"><FlipHorizontal size={15} /></button>
            <button onClick={reset} className={btn} aria-label="Fit whole frame" title="Reset" data-testid="photo-editor-reset"><Maximize size={15} /></button>
          </div>
        </div>
        <label className="px-5 flex items-center gap-2 text-xs text-[#5C4E52] select-none">
          <input type="checkbox" checked={showGuides} onChange={(e) => setShowGuides(e.target.checked)} className="accent-[#D6245F]" />
          Show dashed guides for where the same photo is cropped tighter (phones, home-page cards). Keep the face inside them.
        </label>

        <div className="px-5 py-4 flex items-center justify-end gap-2">
          {saveErr && <span className="mr-auto text-xs text-[#C81F57]" data-testid="photo-editor-save-error">{saveErr}</span>}
          <button onClick={onCancel} className="px-5 py-2.5 rounded-full border border-[#F1DCE3] text-[#4A2530] text-sm" data-testid="photo-editor-cancel">Cancel</button>
          <button onClick={apply} disabled={!img || busy} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#D6245F] text-white text-sm font-medium hover:bg-[#C81F57] disabled:opacity-50" data-testid="photo-editor-apply">
            {busy ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Use this crop
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default PhotoEditor;
