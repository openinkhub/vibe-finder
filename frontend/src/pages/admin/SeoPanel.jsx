import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Loader2, RefreshCw, Search, X, CheckCircle2, AlertTriangle, XCircle, MinusCircle, Wand2, Undo2, Save, Plus, Trash2, ExternalLink, ArrowRightLeft, FileWarning, Gauge, Settings2, KeyRound, ListChecks, SearchCheck, BarChart3 } from "lucide-react";
import { toast } from "sonner";

// The site root is the home page; show it by name so it does not look empty.
const pageLabel = (p) => (p === "/" ? "Home page (/)" : p);
import { api, errorText } from "../../lib/api";

const fieldCls = "px-3.5 py-2.5 rounded-xl border border-[#F1DCE3] bg-[#FBFAF7] text-[#4A2530] text-sm focus:outline-none focus:border-[#E62E6B] transition-all";
const inputCls = "w-full px-3.5 py-2.5 rounded-xl border border-[#F1DCE3] bg-[#FBFAF7] text-[#4A2530] text-sm focus:outline-none focus:border-[#E62E6B] transition-all";
const labelCls = "block text-xs font-mono uppercase tracking-wider text-[#8B7F82] mb-1.5";
const btn = "inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-medium transition-colors disabled:opacity-50";
const btnPrimary = `${btn} bg-[#E62E6B] text-white hover:bg-[#C81F57]`;
const btnGhost = `${btn} bg-white border border-[#F1DCE3] text-[#4A2530] hover:border-[#E62E6B]`;
const card = "bg-white rounded-2xl border border-[#F1DCE3]";
const CATS = [["seo", "SEO"], ["content", "Content"], ["readability", "Readability"], ["performance", "Speed"]];

const scoreColor = (s) => (s === null || s === undefined ? "text-[#8B7F82] bg-[#F4F1EA]" : s >= 90 ? "text-[#1c7a45] bg-[#E6F4EC]" : s >= 70 ? "text-[#8a5a00] bg-[#FFF3D6]" : "text-[#B3123F] bg-[#FDE4EA]");

export const ScoreBadge = ({ score, label, big }) => (
  <span className={`inline-flex items-center justify-center rounded-full font-semibold ${big ? "w-14 h-14 text-lg" : "min-w-[38px] h-7 px-2 text-xs"} ${scoreColor(score)}`} title={label}>
    {score === null || score === undefined ? "–" : score}
  </span>
);

const StatusIcon = ({ s }) => {
  if (s === "pass") return <CheckCircle2 size={16} className="text-[#1c7a45] shrink-0" />;
  if (s === "warn") return <AlertTriangle size={16} className="text-[#C88A00] shrink-0" />;
  if (s === "fail") return <XCircle size={16} className="text-[#C81F57] shrink-0" />;
  return <MinusCircle size={16} className="text-[#B9AEB1] shrink-0" />;
};

// Google-style result preview.
const SerpPreview = ({ title, description, url }) => (
  <div className="rounded-xl border border-[#F1DCE3] bg-white p-4 font-sans" data-testid="seo-serp-preview">
    <div className="text-xs text-[#4d5156] truncate">{url}</div>
    <div className="text-[18px] leading-snug text-[#1a0dab] truncate">{title || "(no title)"}</div>
    <div className="text-[13px] text-[#4d5156] line-clamp-2">{description || "(no description)"}</div>
    <div className="mt-2 text-[11px] text-[#8B7F82]">Title {String(title || "").length}/60 · Description {String(description || "").length}/160</div>
  </div>
);

// Checks grouped by score category.
export const CheckList = ({ results, compact }) => {
  const [open, setOpen] = useState(compact ? null : "seo");
  return (
    <div className="space-y-2">
      {CATS.map(([cat, label]) => {
        const rows = results.filter((r) => r.cat === cat);
        if (!rows.length) return null;
        const bad = rows.filter((r) => r.status === "fail" || r.status === "warn").length;
        return (
          <div key={cat} className="border border-[#F1DCE3] rounded-xl overflow-hidden">
            <button type="button" onClick={() => setOpen(open === cat ? null : cat)} className="w-full flex items-center justify-between px-4 py-2.5 bg-[#FBFAF7] text-sm font-medium text-[#4A2530]">
              <span>{label}</span>
              <span className="text-xs text-[#8B7F82]">{bad ? `${bad} to improve` : "All good"} {open === cat ? "▴" : "▾"}</span>
            </button>
            {open === cat && (
              <ul className="divide-y divide-[#F6E9EE]">
                {rows.map((r) => (
                  <li key={r.id} className="px-4 py-2.5 flex gap-3 text-sm" data-testid={`seo-check-${r.id}`}>
                    <StatusIcon s={r.status} />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-baseline gap-x-2">
                        <span className="font-medium text-[#4A2530]">{r.label}</span>
                        {r.kpi && <span className="text-[10px] font-mono text-[#8B7F82]" title={`Webpage SEO Checklist row(s) · weight ${r.weight}`}>{r.kpi}</span>}
                        {r.value && <span className="text-xs text-[#8B7F82] break-all">{String(r.value).slice(0, 120)}</span>}
                        {r.auto && r.status !== "pass" && r.status !== "na" && <span className="text-[10px] font-mono uppercase text-[#C8215A]">auto-fix</span>}
                      </div>
                      {r.msg && r.status !== "pass" && <div className="text-xs text-[#5C4E52]">{r.msg}</div>}
                      {r.fix && r.status !== "pass" && <div className="text-xs text-[#1c7a45]">→ {r.fix}</div>}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        );
      })}
    </div>
  );
};

// ── Detail panel for one page or post ──
export const SeoItemPanel = ({ path, onClose, onChanged }) => {
  const [item, setItem] = useState(null);
  const [f, setF] = useState({});
  const [busy, setBusy] = useState("");
  const load = useCallback(async () => {
    try {
      const { data } = await api.get("/seo/report/item", { params: { path } });
      setItem(data);
      const o = data.override || {};
      setF({ seo_title: o.seo_title || "", meta_description: o.meta_description || "", keyphrase: o.keyphrase || "", related_keywords: (o.related_keywords || []).join(", "), canonical: o.canonical || "", og_title: o.og_title || "", og_description: o.og_description || "", og_image: o.og_image || "", noindex: !!o.noindex, nofollow: !!o.nofollow, in_sitemap: o.in_sitemap !== false, custom_schema: o.custom_schema || "" });
    } catch (e) { toast.error(errorText(e)); }
  }, [path]);
  useEffect(() => { load(); }, [load]);

  const isPost = item && item.kind === "post";
  const save = async () => {
    setBusy("save");
    try {
      const body = { path, ...f };
      // Blog posts keep title, description and keyword on the post itself (edit them in the post form).
      if (isPost) { delete body.seo_title; delete body.meta_description; delete body.keyphrase; }
      await api.put("/seo/meta", body);
      await api.get("/seo/report", { params: { refresh: 1 } });
      toast.success("Saved");
      await load(); onChanged && onChanged();
    } catch (e) { toast.error(errorText(e)); } finally { setBusy(""); }
  };
  const auto = async () => {
    setBusy("auto");
    try {
      const { data } = await api.post("/seo/autoconfig", { apply: true, paths: [path] });
      toast.success(data.count ? "Auto-configured" : "Nothing to fix automatically");
      await load(); onChanged && onChanged();
    } catch (e) { toast.error(errorText(e)); } finally { setBusy(""); }
  };
  const undo = async () => {
    setBusy("undo");
    try { await api.post("/seo/rollback", { path }); toast.success("Last automatic change undone"); await load(); onChanged && onChanged(); }
    catch (e) { toast.error(errorText(e)); } finally { setBusy(""); }
  };
  const hasAuto = item && (item.history || []).some((h) => h.source === "auto" && !h.undone);

  return (
    <div className="fixed inset-0 z-50 bg-black/30 flex justify-end" onClick={onClose} data-testid="seo-item-panel">
      <div className="w-full max-w-[760px] h-full overflow-y-auto bg-[#F4F1EA] p-5 sm:p-7" onClick={(e) => e.stopPropagation()}>
        <div className="flex items-start justify-between gap-4 mb-5">
          <div className="min-w-0">
            <span className="font-mono text-[11px] tracking-[0.28em] uppercase text-[#C8215A]">{item ? (isPost ? "Blog post" : item.group || "Page") : "Loading"}</span>
            <h2 className="font-display text-2xl sm:text-3xl text-[#4A2530] mt-1 break-words">{item ? item.name : path}</h2>
            <a href={path} target="_blank" rel="noreferrer" className="text-xs text-[#8B7F82] hover:text-[#C8215A] inline-flex items-center gap-1">{path} <ExternalLink size={11} /></a>
          </div>
          <button onClick={onClose} className="w-10 h-10 rounded-full border border-[#F1DCE3] bg-white flex items-center justify-center shrink-0" aria-label="Close"><X size={16} /></button>
        </div>
        {!item ? <Loader2 className="animate-spin text-[#C8215A]" /> : (
          <div className="space-y-5">
            <div className="flex flex-wrap gap-4">
              {CATS.map(([k, label]) => <div key={k} className="flex flex-col items-center gap-1"><ScoreBadge score={item.scores[k]} big /><span className="text-xs text-[#5C4E52]">{label}</span></div>)}
            </div>
            <SerpPreview title={item.title} description={item.description} url={item.url} />
            <div className="flex flex-wrap gap-2">
              <button onClick={auto} disabled={!!busy} className={btnPrimary} data-testid="seo-item-auto">{busy === "auto" ? <Loader2 size={15} className="animate-spin" /> : <Wand2 size={15} />} Auto-configure this {isPost ? "post" : "page"}</button>
              {hasAuto && <button onClick={undo} disabled={!!busy} className={btnGhost} data-testid="seo-item-undo"><Undo2 size={15} /> Undo last auto change</button>}
            </div>
            <CheckList results={item.results} />

            <div className={`${card} p-5 space-y-4`}>
              <h3 className="font-display text-xl text-[#4A2530]">SEO snippet</h3>
              {isPost && <p className="text-xs text-[#8B7F82]">The SEO title, meta description and focus keyword of a post are edited in Blog → edit post.</p>}
              {!isPost && <>
                <div><label className={labelCls}>SEO title <span className="normal-case">(blank = {item.override && item.override.seo_title ? "site default" : "current"})</span></label><input value={f.seo_title} placeholder={item.title} onChange={(e) => setF({ ...f, seo_title: e.target.value })} className={inputCls} data-testid="seo-field-title" /></div>
                <div><label className={labelCls}>Meta description</label><textarea rows={3} value={f.meta_description} placeholder={item.description} onChange={(e) => setF({ ...f, meta_description: e.target.value })} className={inputCls} data-testid="seo-field-description" /></div>
                <div><label className={labelCls}>Focus keyphrase</label><input value={f.keyphrase} placeholder={item.keyphrase} onChange={(e) => setF({ ...f, keyphrase: e.target.value })} className={inputCls} data-testid="seo-field-keyphrase" /></div>
              </>}
              <div><label className={labelCls}>Related keywords (comma separated)</label><input value={f.related_keywords} onChange={(e) => setF({ ...f, related_keywords: e.target.value })} className={inputCls} /></div>
              <div><label className={labelCls}>Canonical URL (blank = this page)</label><input value={f.canonical} placeholder={item.url} onChange={(e) => setF({ ...f, canonical: e.target.value })} className={inputCls} /></div>
              <div className="grid sm:grid-cols-2 gap-4">
                <div><label className={labelCls}>Social title</label><input value={f.og_title} onChange={(e) => setF({ ...f, og_title: e.target.value })} className={inputCls} /></div>
                <div><label className={labelCls}>Social image URL</label><input value={f.og_image} placeholder="/og-image.webp" onChange={(e) => setF({ ...f, og_image: e.target.value })} className={inputCls} /></div>
              </div>
              <div><label className={labelCls}>Social description</label><textarea rows={2} value={f.og_description} onChange={(e) => setF({ ...f, og_description: e.target.value })} className={inputCls} /></div>
              <div className="flex flex-wrap gap-5 text-sm text-[#4A2530]">
                <label className="inline-flex items-center gap-2"><input type="checkbox" checked={!f.noindex} onChange={(e) => setF({ ...f, noindex: !e.target.checked })} /> Show in Google (index)</label>
                <label className="inline-flex items-center gap-2"><input type="checkbox" checked={!f.nofollow} onChange={(e) => setF({ ...f, nofollow: !e.target.checked })} /> Follow links</label>
                <label className="inline-flex items-center gap-2"><input type="checkbox" checked={f.in_sitemap} onChange={(e) => setF({ ...f, in_sitemap: e.target.checked })} /> Include in sitemap</label>
              </div>
              <div><label className={labelCls}>Custom schema (JSON-LD, optional)</label><textarea rows={4} value={f.custom_schema} placeholder='{"@context":"https://schema.org","@type":"..."}' onChange={(e) => setF({ ...f, custom_schema: e.target.value })} className={`${inputCls} font-mono text-[12px]`} /></div>
              <button onClick={save} disabled={!!busy} className={btnPrimary} data-testid="seo-item-save">{busy === "save" ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Save</button>
            </div>

            {(item.history || []).length > 0 && (
              <div className={`${card} p-5`}>
                <h3 className="font-display text-xl text-[#4A2530] mb-3">Change history</h3>
                <ul className="space-y-2 text-xs text-[#5C4E52]">
                  {item.history.map((h, i) => (
                    <li key={i} className="border-b border-[#F6E9EE] pb-2">
                      <span className="font-mono">{h.at.slice(0, 16).replace("T", " ")}</span> · {h.source === "auto" ? "Auto-configure" : "Edited"} by {h.by}{h.undone ? " · undone" : ""}
                      <div className="text-[#8B7F82] break-words">{Object.keys(h.after || {}).filter((k) => k !== "path").join(", ")}</div>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
};

// ── Page report table ──
const PageReport = ({ report, reload, loading, kindFilter = "all" }) => {
  const [q, setQ] = useState("");
  const [kind, setKind] = useState(kindFilter);
  const [group, setGroup] = useState("all");
  const [sort, setSort] = useState(["seo", 1]);
  const [open, setOpen] = useState(null);
  const groups = useMemo(() => [...new Set((report ? report.items : []).map((i) => i.group).filter(Boolean))], [report]);
  const rows = useMemo(() => {
    if (!report) return [];
    let r = report.items.filter((i) => (kind === "all" || i.kind === kind) && (group === "all" || i.group === group) && (!q || `${i.name} ${i.path} ${i.keyphrase}`.toLowerCase().includes(q.toLowerCase())));
    const [k, dir] = sort;
    const val = (i) => (k === "issues" ? i.issues : k === "name" ? i.name : k === "updated" ? i.updated || "" : i.scores[k] ?? -1);
    return r.sort((a, b) => (val(a) > val(b) ? dir : val(a) < val(b) ? -dir : 0));
  }, [report, kind, group, q, sort]);
  const Th = ({ k, children }) => (
    <th className="px-3 py-2.5 text-left font-mono text-[10px] uppercase tracking-wider text-[#8B7F82] cursor-pointer whitespace-nowrap" onClick={() => setSort([k, sort[0] === k ? -sort[1] : 1])}>{children}{sort[0] === k ? (sort[1] > 0 ? " ↑" : " ↓") : ""}</th>
  );
  if (!report) return <Loader2 className="animate-spin text-[#C8215A]" />;
  return (
    <div data-testid="seo-page-report">
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mb-5">
        {CATS.map(([k, label]) => (
          <div key={k} className={`${card} p-4 flex items-center gap-3`}><ScoreBadge score={report.totals[k]} big /><div><div className="text-sm font-medium text-[#4A2530]">{label}</div><div className="text-xs text-[#8B7F82]">site average</div></div></div>
        ))}
      </div>
      <div className="grid lg:grid-cols-2 gap-3 mb-5">
        <SpeedLabCard onDone={() => reload(true)} />
        <VitalsCard />
      </div>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <div className="relative flex-1 min-w-[200px]"><Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-[#8B7F82]" /><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search pages, URLs, keyphrases" className={`${inputCls} pl-9`} data-testid="seo-report-search" /></div>
        <select value={kind} onChange={(e) => setKind(e.target.value)} className={fieldCls}><option value="all">Pages & posts ({report.items.length})</option><option value="page">Pages ({report.totals.pages})</option><option value="post">Blog posts ({report.totals.posts})</option></select>
        <select value={group} onChange={(e) => setGroup(e.target.value)} className={fieldCls}><option value="all">All sections</option>{groups.map((g) => <option key={g}>{g}</option>)}</select>
        <button onClick={() => reload(true)} className={btnGhost} data-testid="seo-report-refresh"><RefreshCw size={14} className={loading ? "animate-spin" : ""} /> Re-check</button>
      </div>
      <div className={`${card} overflow-x-auto`}>
        <table className="w-full text-sm">
          <thead className="bg-[#FBFAF7] border-b border-[#F1DCE3]"><tr><Th k="name">Page</Th><Th k="seo">SEO</Th><Th k="content">Content</Th><Th k="readability">Readability</Th><Th k="performance">Speed</Th><Th k="issues">Issues</Th><th className="px-3 py-2.5 text-left font-mono text-[10px] uppercase tracking-wider text-[#8B7F82]">Keyphrase</th><Th k="updated">Updated</Th><th /></tr></thead>
          <tbody className="divide-y divide-[#F6E9EE]">
            {rows.map((i) => (
              <tr key={i.path} className="hover:bg-[#FFF8FA] cursor-pointer" onClick={() => setOpen(i.path)} data-testid={`seo-row-${i.path}`}>
                <td className="px-3 py-2.5 max-w-[280px]">
                  <div className="font-medium text-[#4A2530] truncate">{i.name}</div>
                  <div className="text-xs text-[#8B7F82] truncate">{i.path}{i.noindex ? " · noindex" : ""}{!i.inSitemap && !i.noindex ? " · not in sitemap" : ""}</div>
                </td>
                {CATS.map(([k]) => <td key={k} className="px-3 py-2.5"><ScoreBadge score={i.scores[k]} /></td>)}
                <td className="px-3 py-2.5 text-xs">{i.issues ? <span className="text-[#C81F57]">{i.issues} fail</span> : <span className="text-[#1c7a45]">0 fail</span>}{i.warnings ? <span className="text-[#8a5a00]"> · {i.warnings} warn</span> : ""}</td>
                <td className="px-3 py-2.5 text-xs text-[#5C4E52] max-w-[180px] truncate">{i.keyphrase || <span className="text-[#C81F57]">none</span>}</td>
                <td className="px-3 py-2.5 text-xs text-[#8B7F82] whitespace-nowrap">{i.updated || i.date || "–"}</td>
                <td className="px-3 py-2.5"><span className="text-xs font-medium text-[#C8215A]">Report</span></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="text-xs text-[#8B7F82] mt-3">Checked {new Date(report.generated_at).toLocaleString()}. Speed scores come from real visitors (last 28 days) once a page has 5+ visits, otherwise from the weekly PageSpeed lab test (card above).</p>
      {open && <SeoItemPanel path={open} onClose={() => setOpen(null)} onChanged={() => reload(true)} />}
    </div>
  );
};

// ── Auto-configure ──
const AutoConfigure = ({ reload }) => {
  const [plan, setPlan] = useState(null);
  const [busy, setBusy] = useState("");
  const preview = async () => {
    setBusy("preview");
    try { const { data } = await api.post("/seo/autoconfig", {}); setPlan(data); } catch (e) { toast.error(errorText(e)); } finally { setBusy(""); }
  };
  const apply = async () => {
    setBusy("apply");
    try { const { data } = await api.post("/seo/autoconfig", { apply: true }); toast.success(`Updated ${data.count} page(s)`); setPlan(null); reload(true); }
    catch (e) { toast.error(errorText(e)); } finally { setBusy(""); }
  };
  const show = (v) => (v && typeof v === "object" ? (Array.isArray(v) ? `${v.length} FAQ question(s) → FAQ schema` : v.alt || JSON.stringify(v)) : String(v));
  return (
    <div className="space-y-4" data-testid="seo-autoconfig">
      <div className={`${card} p-5 text-sm text-[#5C4E52] space-y-2`}>
        <p>Auto-configure applies the rules in <b>Rules & settings</b> to every page and post. It only touches values that fail a check — titles over 60 characters, missing or broken descriptions, missing keyphrases, reused image alt text, FAQ schema for questions already on the page — and leaves anything you edited by hand alone.</p>
        <p>Writing quality (readability, word count, keyphrase use in the copy) is never rewritten; those appear as suggestions in each page's report. Every change can be undone from the page's report.</p>
      </div>
      <div className="flex gap-2">
        <button onClick={preview} disabled={!!busy} className={btnGhost} data-testid="seo-autoconfig-preview">{busy === "preview" ? <Loader2 size={15} className="animate-spin" /> : <ListChecks size={15} />} Preview changes</button>
        {plan && plan.count > 0 && <button onClick={apply} disabled={!!busy} className={btnPrimary} data-testid="seo-autoconfig-apply">{busy === "apply" ? <Loader2 size={15} className="animate-spin" /> : <Wand2 size={15} />} Apply {plan.count} change set(s)</button>}
      </div>
      {plan && (plan.count === 0 ? <p className="text-sm text-[#1c7a45]">Everything that can be fixed automatically is already in order.</p> : (
        <div className={`${card} divide-y divide-[#F6E9EE]`}>
          {plan.plan.map((p) => (
            <div key={p.path} className="p-4 text-sm">
              <div className="font-medium text-[#4A2530]">{p.name} <span className="text-xs text-[#8B7F82]">{p.path}</span></div>
              <ul className="mt-1 space-y-1">
                {Object.entries(p.changes).map(([k, v]) => (
                  <li key={k} className="text-xs"><span className="font-mono text-[#C8215A]">{k.replace(/_/g, " ")}</span>: {p.before[k] && typeof p.before[k] !== "object" ? <span className="line-through text-[#8B7F82] mr-1">{String(p.before[k]).slice(0, 120)}</span> : null}<span className="text-[#1c7a45]">{show(v).slice(0, 200)}</span></li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      ))}
    </div>
  );
};

// ── Rules & settings ──
const RULE_LABELS = {
  keyphrase_from_h1: "Pick a focus keyphrase for pages that have none",
  alt_from_title: "Write page-specific alt text for hero images that have none or reuse another page's",
  canonical_self: "Self-referencing canonical URL on every page",
  index_all: "Index every page (unless you switch a page off)",
  follow_all: "Follow links on every page",
  sitemap_all: "List every indexable page in sitemap.xml and llms.txt",
  og_from_seo: "Social (Open Graph / Twitter) tags copy the SEO title and description",
  overwrite_manual: "Let auto-configure overwrite values edited by hand",
};
const SettingsTab = () => {
  const [s, setS] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => { api.get("/seo/settings").then(({ data }) => setS({ ...data, entitiesText: data.entities.map((e) => e.join(" / ")).join("\n"), robotsText: data.robots_txt || data.robots_default })).catch((e) => toast.error(errorText(e))); }, []);
  if (!s) return <Loader2 className="animate-spin text-[#C8215A]" />;
  const setRule = (k, v) => setS({ ...s, rules: { ...s.rules, [k]: v } });
  const save = async () => {
    setBusy(true);
    try {
      const body = { brand: s.brand, business: s.business, rules: s.rules, cta_pattern: s.cta_pattern, llms_extra: s.llms_extra, entities: s.entitiesText.split("\n").map((l) => l.split("/").map((x) => x.trim()).filter(Boolean)).filter((x) => x.length), robots_txt: s.robotsText.trim() === String(s.robots_default).trim() ? null : s.robotsText };
      await api.put("/seo/settings", body);
      toast.success("Settings saved");
    } catch (e) { toast.error(errorText(e)); } finally { setBusy(false); }
  };
  return (
    <div className="space-y-5" data-testid="seo-settings">
      <div className={`${card} p-5 space-y-4`}>
        <h3 className="font-display text-xl text-[#4A2530]">Automation rules</h3>
        <div className="grid sm:grid-cols-2 gap-4">
          <div><label className={labelCls}>Page title pattern</label><input value={s.rules.title_page} onChange={(e) => setRule("title_page", e.target.value)} className={inputCls} /><p className="text-[11px] text-[#8B7F82] mt-1">Tokens: {"{h1} {brand} {keyphrase}"} — used only when a title is missing, too short or duplicated</p></div>
          <div><label className={labelCls}>Post title pattern</label><input value={s.rules.title_post} onChange={(e) => setRule("title_post", e.target.value)} className={inputCls} /><p className="text-[11px] text-[#8B7F82] mt-1">Tokens: {"{title} {brand} {keyphrase}"}</p></div>
          <div><label className={labelCls}>Max title length</label><input type="number" value={s.rules.title_max} onChange={(e) => setRule("title_max", e.target.value)} className={inputCls} /></div>
          <div className="grid grid-cols-2 gap-2"><div><label className={labelCls}>Description min</label><input type="number" value={s.rules.description_min} onChange={(e) => setRule("description_min", e.target.value)} className={inputCls} /></div><div><label className={labelCls}>Description max</label><input type="number" value={s.rules.description_max} onChange={(e) => setRule("description_max", e.target.value)} className={inputCls} /></div></div>
        </div>
        <div className="space-y-2">
          {Object.entries(RULE_LABELS).map(([k, label]) => <label key={k} className="flex items-center gap-2 text-sm text-[#4A2530]"><input type="checkbox" checked={!!s.rules[k]} onChange={(e) => setRule(k, e.target.checked)} /> {label}</label>)}
        </div>
      </div>
      <div className={`${card} p-5 space-y-4`}>
        <h3 className="font-display text-xl text-[#4A2530]">Brand & business</h3>
        <div className="grid sm:grid-cols-2 gap-4">
          <div><label className={labelCls}>Brand name</label><input value={s.brand} onChange={(e) => setS({ ...s, brand: e.target.value })} className={inputCls} /></div>
          {Object.keys(s.business).map((k) => <div key={k}><label className={labelCls}>{k}</label><input value={s.business[k]} onChange={(e) => setS({ ...s, business: { ...s.business, [k]: e.target.value } })} className={inputCls} /></div>)}
        </div>
        <div><label className={labelCls}>Entities every page should mention (one per line, alternatives separated by /)</label><textarea rows={4} value={s.entitiesText} onChange={(e) => setS({ ...s, entitiesText: e.target.value })} className={inputCls} /></div>
        <div><label className={labelCls}>Call-to-action words (for the search-intent check)</label><input value={s.cta_pattern} onChange={(e) => setS({ ...s, cta_pattern: e.target.value })} className={inputCls} /></div>
      </div>
      <div className={`${card} p-5 space-y-4`}>
        <h3 className="font-display text-xl text-[#4A2530]">robots.txt & llms.txt</h3>
        <div><label className={labelCls}>robots.txt</label><textarea rows={8} value={s.robotsText} onChange={(e) => setS({ ...s, robotsText: e.target.value })} className={`${inputCls} font-mono text-[12px]`} /></div>
        <div><label className={labelCls}>Extra text for llms.txt (pages and posts are listed automatically)</label><textarea rows={4} value={s.llms_extra} onChange={(e) => setS({ ...s, llms_extra: e.target.value })} className={`${inputCls} font-mono text-[12px]`} /></div>
        <div className="flex gap-4 text-xs"><a href="/robots.txt" target="_blank" rel="noreferrer" className="text-[#C8215A]">View robots.txt</a><a href="/llms.txt" target="_blank" rel="noreferrer" className="text-[#C8215A]">View llms.txt</a><a href="/sitemap.xml" target="_blank" rel="noreferrer" className="text-[#C8215A]">View sitemap.xml</a></div>
      </div>
      <IndexNowCard />
      <button onClick={save} disabled={busy} className={btnPrimary} data-testid="seo-settings-save">{busy ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Save settings</button>
    </div>
  );
};

// ── IndexNow: Bing and other engines hear about new or changed URLs straight away ──
const IndexNowCard = () => {
  const [d, setD] = useState(null);
  const [busy, setBusy] = useState(false);
  const load = () => api.get("/seo/indexnow").then(({ data }) => setD(data)).catch(() => setD(null));
  useEffect(() => { load(); }, []);
  const sendAll = async () => {
    setBusy(true);
    try { const { data } = await api.post("/seo/indexnow/submit-all"); toast[data.status >= 200 && data.status < 300 ? "success" : "error"](data.status >= 200 && data.status < 300 ? `Sent ${data.count} URLs to ${(data.results || []).map((r) => r.engine).join(" and ") || "IndexNow"}` : data.skipped ? "IndexNow is off on this copy of the site" : `IndexNow answered ${data.status || "no response"}${data.error ? `: ${data.error}` : ""}`); load(); }
    catch (e) { toast.error(errorText(e)); } finally { setBusy(false); }
  };
  if (!d) return null;
  const ok = (st) => st >= 200 && st < 300;
  return (
    <div className={`${card} p-5 space-y-3`} data-testid="seo-indexnow">
      <div className="flex items-center justify-between gap-3 flex-wrap">
        <h3 className="font-display text-xl text-[#4A2530]">IndexNow (Bing, Yandex, Yep and others)</h3>
        <button onClick={sendAll} disabled={busy || !d.enabled} className={btnGhost} data-testid="seo-indexnow-send-all">{busy ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />} Send every page now</button>
      </div>
      <p className="text-sm text-[#5C4E52]">New, edited and deleted posts and pages are sent automatically. Scheduled posts are sent on the day they go live. {d.enabled ? "" : "(Off on this copy of the site — only the live site sends.)"}</p>
      <div className="text-xs text-[#8B7F82] flex gap-4 flex-wrap"><a href={d.key_file} target="_blank" rel="noreferrer" className="text-[#C8215A]">Key file</a>{["IndexNow", "Yep"].map((n) => <span key={n}>Full submission ({n}): {(d.full_by_engine || {})[n] ? new Date(d.full_by_engine[n]).toLocaleString() : "not yet"}</span>)}</div>
      {d.log.length > 0 && <ul className="text-xs divide-y divide-[#F4E8EC]">{d.log.slice(0, 8).map((l, i) => <li key={i} className="py-1.5 flex gap-3"><span className="shrink-0">{(l.results || [{ engine: "IndexNow", status: l.status }]).map((r) => <span key={r.engine} className={`mr-2 ${ok(r.status) ? "text-[#1c7a45]" : "text-[#B3123F]"}`}>{r.engine} {r.status || "failed"}</span>)}</span><span className="text-[#8B7F82] shrink-0">{new Date(l.at).toLocaleString()}</span><span className="text-[#4A2530]">{l.count} URL{l.count === 1 ? "" : "s"} — {l.reason}{l.error ? ` — ${l.error}` : ""}</span></li>)}</ul>}
    </div>
  );
};

// ── Redirects ──
const Redirects = ({ prefill, clearPrefill }) => {
  const [list, setList] = useState(null);
  const [f, setF] = useState({ from: "", to: "", code: 301 });
  const load = () => api.get("/seo/redirects").then(({ data }) => setList(data)).catch((e) => toast.error(errorText(e)));
  useEffect(() => { load(); }, []);
  useEffect(() => { if (prefill) { setF({ from: prefill, to: "", code: 301 }); clearPrefill(); } }, [prefill, clearPrefill]);
  const add = async (e) => {
    e.preventDefault();
    try { await api.post("/seo/redirects", f); setF({ from: "", to: "", code: 301 }); toast.success("Redirect added"); load(); } catch (err) { toast.error(errorText(err)); }
  };
  const del = async (from) => { try { await api.delete("/seo/redirects", { params: { from } }); load(); } catch (e) { toast.error(errorText(e)); } };
  return (
    <div className="space-y-4" data-testid="seo-redirects">
      <form onSubmit={add} className={`${card} p-5 grid sm:grid-cols-[1fr_1fr_110px_auto] gap-3 items-end`}>
        <div><label className={labelCls}>Old address</label><input required value={f.from} placeholder="/old-page" onChange={(e) => setF({ ...f, from: e.target.value })} className={inputCls} data-testid="seo-redirect-from" /></div>
        <div><label className={labelCls}>Send visitors to</label><input required value={f.to} placeholder="/new-page" onChange={(e) => setF({ ...f, to: e.target.value })} className={inputCls} data-testid="seo-redirect-to" /></div>
        <div><label className={labelCls}>Type</label><select value={f.code} onChange={(e) => setF({ ...f, code: Number(e.target.value) })} className={inputCls}><option value={301}>301 permanent</option><option value={302}>302 temporary</option></select></div>
        <button className={btnPrimary} data-testid="seo-redirect-add"><Plus size={15} /> Add</button>
      </form>
      {!list ? <Loader2 className="animate-spin text-[#C8215A]" /> : (
        <div className={`${card} divide-y divide-[#F6E9EE]`}>
          {list.map((r) => (
            <div key={r.from} className="px-4 py-3 flex items-center gap-3 text-sm">
              <span className="font-mono text-xs text-[#4A2530] break-all flex-1">{r.from}</span><ArrowRightLeft size={13} className="text-[#8B7F82] shrink-0" /><span className="font-mono text-xs text-[#4A2530] break-all flex-1">{r.to}</span>
              <span className="text-[11px] text-[#8B7F82] w-16">{r.code}{r.builtIn ? " · built-in" : ""}</span>
              {r.builtIn ? <span className="w-8" /> : <button onClick={() => del(r.from)} className="w-8 h-8 rounded-full border border-[#F1DCE3] text-[#8B7F82] hover:text-[#C81F57] flex items-center justify-center" aria-label="Delete redirect"><Trash2 size={13} /></button>}
            </div>
          ))}
        </div>
      )}
    </div>
  );
};

// ── 404 log ──
const NotFoundLog = ({ onRedirect }) => {
  const [list, setList] = useState(null);
  const load = () => api.get("/seo/404").then(({ data }) => setList(data)).catch((e) => toast.error(errorText(e)));
  useEffect(() => { load(); }, []);
  const clearAll = async () => { await api.delete("/seo/404"); load(); };
  const del = async (path) => { await api.delete("/seo/404", { params: { path } }); load(); };
  if (!list) return <Loader2 className="animate-spin text-[#C8215A]" />;
  return (
    <div className="space-y-4" data-testid="seo-404">
      <p className="text-sm text-[#5C4E52]">Addresses visitors or search engines asked for that don't exist. Redirect the useful ones to the closest live page.</p>
      {list.length === 0 ? <p className="text-sm text-[#1c7a45]">No missing pages logged.</p> : (
        <>
          <div className={`${card} divide-y divide-[#F6E9EE]`}>
            {list.map((r) => (
              <div key={r.path} className="px-4 py-3 flex items-center gap-3 text-sm">
                <div className="flex-1 min-w-0"><div className="font-mono text-xs text-[#4A2530] break-all">{r.path}</div><div className="text-[11px] text-[#8B7F82] truncate">{r.hits} hit(s) · last {String(r.last_seen).slice(0, 10)}{r.referrer ? ` · from ${r.referrer}` : ""}</div></div>
                <button onClick={() => onRedirect(r.path)} className="text-xs font-medium text-[#C8215A]">Redirect</button>
                <button onClick={() => del(r.path)} className="w-8 h-8 rounded-full border border-[#F1DCE3] text-[#8B7F82] hover:text-[#C81F57] flex items-center justify-center" aria-label="Dismiss"><X size={13} /></button>
              </div>
            ))}
          </div>
          <button onClick={clearAll} className={btnGhost}><Trash2 size={14} /> Clear log</button>
        </>
      )}
    </div>
  );
};

// ── Speed (real visitors) ──
const fmt = { lcp: (v) => `${(v / 1000).toFixed(1)} s`, fcp: (v) => `${(v / 1000).toFixed(1)} s`, ttfb: (v) => `${Math.round(v)} ms`, inp: (v) => `${Math.round(v)} ms`, cls: (v) => v.toFixed(2) };
// Lab speed test card: API key, run button and progress across all pages and posts.
const SpeedLabCard = ({ onDone }) => {
  const [st, setSt] = useState(null);
  const [key, setKey] = useState("");
  const [showKey, setShowKey] = useState(false);
  const poll = useCallback(async () => {
    try { const { data } = await api.get("/seo/speed/status"); setSt(data); return data; } catch { return null; }
  }, []);
  useEffect(() => { poll(); }, [poll]);
  useEffect(() => {
    if (!st || !st.running) return undefined;
    const t = setInterval(async () => { const d = await poll(); if (d && !d.running) { clearInterval(t); onDone && onDone(); if (d.stopped) toast.error(d.stopped); else toast.success("Speed tests finished"); } }, 5000);
    return () => clearInterval(t);
  }, [st && st.running, poll, onDone]); // eslint-disable-line react-hooks/exhaustive-deps
  const start = async (force) => {
    try { const { data } = await api.post("/seo/speed/run", { force }); setSt(data); if (data.running) toast.success(`Testing ${data.total} page(s) — this runs in the background`); else toast.success("Every page already has a recent result"); }
    catch (e) { toast.error(errorText(e)); }
  };
  const saveKey = async () => {
    try { const { data } = await api.put("/seo/speed/key", { key }); setSt(data); setKey(""); setShowKey(false); toast.success(data.has_key ? "API key saved" : "API key removed"); }
    catch (e) { toast.error(errorText(e)); }
  };
  const tested = st ? `${st.pages_tested} of ${st.pages_total} pages tested in the last 7 days` : "";
  return (
    <div className={`${card} p-5`} data-testid="seo-speed-lab">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <h3 className="font-display text-xl text-[#4A2530]">PageSpeed lab test (mobile)</h3>
          <p className="text-sm text-[#5C4E52] mt-1">Google PageSpeed Insights, run on every page and blog post. Fills the Speed column until enough real visits are measured. Re-tests automatically once a week and carries on after restarts.</p>
          {st && <p className="text-xs text-[#6E6266] mt-2" data-testid="seo-speed-coverage">{tested}{st.finished_at && !st.running ? ` · last run ${new Date(st.finished_at).toLocaleString()}` : ""}{st.failed ? ` · ${st.failed} failed` : ""}</p>}
        </div>
        {st && st.running
          ? <span className="inline-flex items-center gap-2 text-sm text-[#5C4E52]" data-testid="seo-speed-progress"><Loader2 size={15} className="animate-spin text-[#C8215A]" /> Testing {st.done}/{st.total}{st.current ? ` · ${st.current}` : ""}</span>
          : <span className="inline-flex flex-wrap items-center gap-2">
              <button onClick={() => start(false)} disabled={st && !st.has_key} className={`${btnPrimary} disabled:opacity-50`} data-testid="seo-speed-run"><Gauge size={15} /> Run speed test (all pages)</button>
              {st && st.pages_tested > 0 && <button onClick={() => start(true)} disabled={!st.has_key} className={`${btnGhost} disabled:opacity-50`} data-testid="seo-speed-rerun">Re-test everything</button>}
            </span>}
      </div>
      {st && st.stopped && !st.running && <p className="mt-3 text-sm text-[#C81F57]" data-testid="seo-speed-stopped">{st.stopped}</p>}
      {st && !st.key_from_env && (
        <div className="mt-4 border-t border-[#F6E9EE] pt-4">
          {!st.has_key && <p className="text-sm text-[#5C4E52] mb-2">Google needs a free PageSpeed API key: in Google Cloud Console, enable <b>PageSpeed Insights API</b>, then create an API key under <b>Credentials</b> and paste it here.</p>}
          {st.has_key && !showKey
            ? <p className="text-xs text-[#1c7a45]">API key saved. <button onClick={() => setShowKey(true)} className="underline text-[#4A2530]">Change</button></p>
            : <div className="flex flex-wrap items-center gap-2">
                <input type="password" value={key} onChange={(e) => setKey(e.target.value)} placeholder="PageSpeed API key" autoComplete="off" className="w-full sm:w-80 px-3 py-2 rounded-xl border border-[#F1DCE3] text-sm" data-testid="seo-speed-key" />
                <button onClick={saveKey} disabled={!key && !st.has_key} className={`${btnGhost} disabled:opacity-50`} data-testid="seo-speed-key-save">{key || !st.has_key ? "Save key" : "Remove key"}</button>
              </div>}
        </div>
      )}
    </div>
  );
};

// Real-visitor measurements (site-wide), plus any JavaScript errors visitors hit.
const VitalsCard = () => {
  const [d, setD] = useState(null);
  const load = () => api.get("/seo/vitals").then(({ data }) => setD(data)).catch(() => setD({ site: null, errors: [], days: 28 }));
  useEffect(() => { load(); }, []);
  if (!d) return null;
  return (
    <div className={`${card} p-5 text-sm text-[#5C4E52]`} data-testid="seo-vitals">
      Measured on real visitors' devices by the site itself (no Google account needed), last {d.days} days, 75th percentile — the same way Google's Core Web Vitals are judged. Targets: LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1.
      {d.site && <div className="flex flex-wrap gap-4 mt-4">{["lcp", "inp", "cls", "fcp", "ttfb"].map((k) => <div key={k} className="text-center"><div className="text-lg font-semibold text-[#4A2530]">{d.site[k] === null ? "–" : fmt[k](d.site[k])}</div><div className="text-[11px] uppercase font-mono text-[#8B7F82]">{k}</div></div>)}<div className="text-center"><ScoreBadge score={d.site.score} big /></div></div>}
      {!d.site && <p className="mt-3">No visits measured yet — data appears as people use the site.</p>}
      {d.errors && d.errors.length > 0 && (
        <div className="mt-4 border-t border-[#F6E9EE] pt-3">
          <div className="text-xs font-medium text-[#C81F57] mb-1">JavaScript errors reported by visitors</div>
          <ul className="space-y-1 text-xs">{d.errors.slice(0, 5).map((e, i) => <li key={i}><span className="font-mono break-all">{e.message}</span> <span className="text-[#8B7F82]">· {e.path} · {e.hits}×</span></li>)}</ul>
          <button onClick={async () => { await api.delete("/seo/js-errors"); load(); }} className={`${btnGhost} mt-2`}><Trash2 size={14} /> Clear</button>
        </div>
      )}
    </div>
  );
};

// ── Keyword briefcase ──
const fmtNum = (n) => (n ? Number(n).toLocaleString("en-IN") : "–");
const PosBadge = ({ pos }) => (pos ? <span className={`inline-flex items-center justify-center min-w-[34px] h-7 px-2 rounded-full text-xs font-semibold ${pos <= 3 ? "bg-[#E6F4EC] text-[#1c7a45]" : pos <= 10 ? "bg-[#FFF3D6] text-[#8a5a00]" : "bg-[#F4F1EA] text-[#5C4E52]"}`}>{pos}</span> : <span className="inline-flex items-center justify-center min-w-[34px] h-7 px-2 rounded-full text-xs bg-[#F4F1EA] text-[#8B7F82]" title="Not in the top 100">–</span>);
const Change = ({ c }) => (c === null || c === undefined ? <span className="text-[#B9AEB1] text-xs">–</span> : c === 0 ? <span className="text-xs text-[#8B7F82]">0</span> : <span className={`text-xs font-semibold ${c > 0 ? "text-[#1c7a45]" : "text-[#C81F57]"}`}>{c > 0 ? "▲" : "▼"} {Math.abs(c)}</span>);

// ── Google Search Console: real Google positions for the tracked keywords ──
const GscCard = ({ onSynced }) => {
  const [st, setSt] = useState(null);
  const [key, setKey] = useState("");
  const [edit, setEdit] = useState(false);
  const [busy, setBusy] = useState("");
  const load = useCallback(() => api.get("/seo/gsc").then(({ data }) => setSt(data)).catch(() => setSt(null)), []);
  useEffect(() => { load(); }, [load]);
  const saveKey = async () => {
    setBusy("key");
    try { const { data } = await api.put("/seo/gsc/key", { key }); setSt(data); setKey(""); setEdit(false); toast.success(key ? "Search Console key saved" : "Search Console key removed"); }
    catch (e) { toast.error(errorText(e)); } finally { setBusy(""); }
  };
  const setSite = async (site) => { try { const { data } = await api.put("/seo/gsc/site", { site }); setSt(data); } catch (e) { toast.error(errorText(e)); } };
  const sync = async () => {
    setBusy("sync");
    try { const { data } = await api.post("/seo/gsc/sync"); setSt(data); if (data.error) toast.error(data.error); else { toast.success(`Synced: ${data.matched} keywords found in Search Console`); onSynced && onSynced(); } }
    catch (e) { toast.error(errorText(e)); } finally { setBusy(""); }
  };
  if (!st) return null;
  return (
    <div className={`${card} p-5`} data-testid="seo-gsc">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="max-w-2xl">
          <h3 className="font-display text-xl text-[#4A2530]">Google Search Console</h3>
          <p className="text-sm text-[#5C4E52] mt-1">Fills the Position, Change and Best columns with Google's real average position for each keyword (one entry per week, last 16 weeks), plus clicks and impressions. Syncs by itself once a day.</p>
          {st.connected && <p className="text-xs text-[#6E6266] mt-2" data-testid="seo-gsc-status">Service account: <span className="font-mono">{st.email}</span>{st.last_sync ? ` · last sync ${new Date(st.last_sync).toLocaleString()} · ${st.matched} keywords found` : " · not synced yet"}</p>}
        </div>
        {st.connected && <button onClick={sync} disabled={!!busy || !st.site} className={`${btnPrimary} disabled:opacity-50`} data-testid="seo-gsc-sync">{busy === "sync" || st.running ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />} Sync now</button>}
      </div>
      {st.error && <p className="mt-3 text-sm text-[#C81F57]" data-testid="seo-gsc-error">{st.error}</p>}
      {st.connected && st.sites.length > 0 && (
        <div className="mt-3 flex flex-wrap items-center gap-2 text-sm text-[#5C4E52]">
          <span>Property:</span>
          <select value={st.site || ""} onChange={(e) => setSite(e.target.value)} className="px-3 py-2 rounded-xl border border-[#F1DCE3] text-sm">{st.sites.map((x) => <option key={x} value={x}>{x}</option>)}</select>
        </div>
      )}
      {!st.from_env && (
        <div className="mt-4 border-t border-[#F6E9EE] pt-4">
          {(!st.connected || edit) ? (
            <>
              {!st.connected && (
                <ol className="text-sm text-[#5C4E52] mb-3 list-decimal pl-5 space-y-1">
                  <li>In <b>Google Cloud Console</b> (same project as the PageSpeed key is fine), enable <b>Google Search Console API</b>.</li>
                  <li>Go to <b>IAM &amp; Admin → Service accounts</b>, create a service account, then <b>Keys → Add key → Create new key → JSON</b>. A .json file downloads.</li>
                  <li>In <b>Search Console → Settings → Users and permissions → Add user</b>, add the service account's email (ends in <span className="font-mono">iam.gserviceaccount.com</span>) with <b>Restricted</b> permission.</li>
                  <li>Open the .json file, copy everything in it and paste it below.</li>
                </ol>
              )}
              <textarea value={key} onChange={(e) => setKey(e.target.value)} rows={4} placeholder='Paste the whole JSON key file here: { "type": "service_account", ... }' autoComplete="off" spellCheck={false} className="w-full px-3 py-2 rounded-xl border border-[#F1DCE3] text-xs font-mono" data-testid="seo-gsc-key" />
              <div className="mt-2 flex flex-wrap gap-2">
                <button onClick={saveKey} disabled={!key || !!busy} className={`${btnPrimary} disabled:opacity-50`} data-testid="seo-gsc-key-save">{busy === "key" ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Save key</button>
                {edit && <button onClick={() => { setEdit(false); setKey(""); }} className={btnGhost}>Cancel</button>}
              </div>
            </>
          ) : (
            <p className="text-xs text-[#1c7a45]">Key saved. <button onClick={() => setEdit(true)} className="underline text-[#4A2530]">Change</button> · <button onClick={async () => { if (window.confirm("Remove the Search Console key?")) { const { data } = await api.put("/seo/gsc/key", { key: "" }); setSt(data); } }} className="underline text-[#4A2530]">Remove</button></p>
          )}
        </div>
      )}
    </div>
  );
};

const Keywords = () => {
  const [data, setData] = useState(null);
  const [busy, setBusy] = useState(false);
  const [open, setOpen] = useState(null);
  const [f, setF] = useState({ keyword: "", page: "", volume: "", note: "" });
  const today = new Date().toISOString().slice(0, 10);
  const [log, setLog] = useState({ date: today, pos: "", url: "", source: "" });
  const load = useCallback(async (refresh) => {
    setBusy(true);
    try { const { data: d } = await api.get("/seo/keywords", { params: refresh ? { refresh: 1 } : {} }); setData(d); }
    catch (e) { toast.error(errorText(e)); } finally { setBusy(false); }
  }, []);
  useEffect(() => { load(false); }, [load]);
  const persist = async (next) => {
    try { await api.put("/seo/settings", { keywords: next.map(({ keyword, page, note, volume, country, vol_checked }) => ({ keyword, page, note, volume, country, vol_checked })) }); await load(false); }
    catch (e) { toast.error(errorText(e)); }
  };
  const addRank = async (k) => {
    try { await api.post("/seo/keywords/rank", { keyword: k.keyword, ...log, pos: log.pos === "" ? null : Number(log.pos), url: log.url || k.page }); setLog({ date: today, pos: "", url: "", source: log.source }); toast.success("Position saved"); await load(false); }
    catch (e) { toast.error(errorText(e)); }
  };
  const delRank = async (id) => { try { await api.delete("/seo/keywords/rank", { params: { id } }); await load(false); } catch (e) { toast.error(errorText(e)); } };
  if (!data) return <Loader2 className="animate-spin text-[#C8215A]" />;
  const list = data.keywords;
  const ranked = list.filter((k) => k.latest && k.latest.pos);
  const top10 = ranked.filter((k) => k.latest.pos <= 10).length;
  const avgOn = list.length ? Math.round(list.reduce((a, k) => a + (k.onpage ? k.onpage.score : 0), 0) / list.length) : null;
  return (
    <div className="space-y-4" data-testid="seo-keywords">
      <div className="flex flex-wrap items-start gap-3 justify-between">
        <p className="text-sm text-[#5C4E52] max-w-2xl">Track the search terms you want to rank for. Each term is checked against its target page (title, heading, description, text and more). Log the Google position from Search Console or your rank report to see progress over time.</p>
        <button onClick={() => load(true)} className={btnGhost} disabled={busy}>{busy ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />} Re-check pages</button>
      </div>
      <GscCard onSynced={() => load(false)} />
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {[["Tracked terms", list.length], ["Ranking", ranked.length], ["In the top 10", top10], ["Avg. on-page", avgOn === null ? "–" : `${avgOn}%`]].map(([l, v]) => (
          <div key={l} className={`${card} px-4 py-3`}><div className="font-mono text-[10px] uppercase tracking-wider text-[#8B7F82]">{l}</div><div className="font-display text-2xl text-[#4A2530] mt-1">{v}</div></div>
        ))}
      </div>
      <form onSubmit={(e) => { e.preventDefault(); if (f.keyword.trim()) { persist([...list, f]); setF({ keyword: "", page: "", volume: "", note: "" }); } }} className={`${card} p-5 grid sm:grid-cols-[1.4fr_1.4fr_0.7fr_1fr_auto] gap-3 items-end`}>
        <div><label className={labelCls}>Keyword</label><input value={f.keyword} onChange={(e) => setF({ ...f, keyword: e.target.value })} className={inputCls} data-testid="seo-keyword-input" /></div>
        <div><label className={labelCls}>Target page</label><select value={f.page} onChange={(e) => setF({ ...f, page: e.target.value })} className={inputCls}><option value="">— choose —</option>{data.pages.map((p) => <option key={p} value={p}>{pageLabel(p)}</option>)}</select></div>
        <div><label className={labelCls}>Searches / mo</label><input type="number" min="0" value={f.volume} onChange={(e) => setF({ ...f, volume: e.target.value })} className={inputCls} /></div>
        <div><label className={labelCls}>Note</label><input value={f.note} onChange={(e) => setF({ ...f, note: e.target.value })} className={inputCls} /></div>
        <button className={btnPrimary}><Plus size={15} /> Add</button>
      </form>
      {list.length > 0 && (
        <div className={`${card} overflow-x-auto`}>
          <table className="w-full text-sm" data-testid="seo-keyword-table">
            <thead className="bg-[#FBFAF7]"><tr>{["Search term", "Searches", "Target page", "On-page", "Position", "Change", "Best", ""].map((h) => <th key={h} className="px-3 py-2 text-left font-mono text-[10px] uppercase text-[#8B7F82]">{h}</th>)}</tr></thead>
            <tbody className="divide-y divide-[#F6E9EE]">
              {list.map((k, n) => (
                <React.Fragment key={k.keyword}>
                  <tr className="hover:bg-[#FFFBFC] cursor-pointer" onClick={() => setOpen(open === k.keyword ? null : k.keyword)}>
                    <td className="px-3 py-2.5"><div className="font-medium text-[#4A2530]">{k.keyword}</div>{k.note && <div className="text-xs text-[#8B7F82]">{k.note}</div>}</td>
                    <td className="px-3 py-2.5 text-[#5C4E52]" title={!k.volume && k.vol_checked ? "Too few searches for keyword tools to measure" : undefined}>{!k.volume && k.vol_checked ? "<10" : fmtNum(k.volume)}</td>
                    <td className="px-3 py-2.5 text-xs text-[#5C4E52] max-w-[220px] truncate">{k.page ? pageLabel(k.page) : <span className="text-[#8a5a00]">None chosen</span>}</td>
                    <td className="px-3 py-2.5"><ScoreBadge score={k.onpage ? k.onpage.score : null} label="On-page targeting" /></td>
                    <td className="px-3 py-2.5"><PosBadge pos={k.latest && k.latest.pos} />{k.latest && <div className="text-[10px] text-[#8B7F82] mt-0.5">{k.latest.date}{k.latest.source === "Search Console" ? " · GSC" : ""}</div>}{!(k.latest && k.latest.pos) && k.gsc && !k.gsc.impressions && <div className="text-[10px] text-[#8a5a00] mt-0.5">No Google impressions in 28 days</div>}</td>
                    <td className="px-3 py-2.5">{k.change === null && k.history.filter((h) => h.pos).length < 2 ? <span className="text-[10px] text-[#8B7F82]">needs 2 ranked checks</span> : <Change c={k.change} />}</td>
                    <td className="px-3 py-2.5 text-xs text-[#5C4E52]">{k.bestPos || "–"}</td>
                    <td className="px-3 py-2.5 text-right"><button onClick={(e) => { e.stopPropagation(); if (window.confirm(`Stop tracking "${k.keyword}"?`)) persist(list.filter((_, j) => j !== n)); }} className="w-8 h-8 rounded-full border border-[#F1DCE3] text-[#8B7F82] hover:text-[#C81F57] inline-flex items-center justify-center" aria-label="Remove keyword"><Trash2 size={13} /></button></td>
                  </tr>
                  {open === k.keyword && (
                    <tr><td colSpan={8} className="bg-[#FFFBFC] px-4 py-4">
                      <div className="grid lg:grid-cols-2 gap-5">
                        <div>
                          <div className="font-mono text-[10px] uppercase tracking-wider text-[#8B7F82] mb-2">On-page check{k.page ? ` · ${pageLabel(k.page)}` : ""}</div>
                          {k.onpage ? (
                            <ul className="space-y-1.5">{k.onpage.signals.map((s) => <li key={s.id} className="flex items-center gap-2 text-sm text-[#4A2530]"><StatusIcon s={s.ok ? "pass" : "fail"} /> {s.label}{s.detail ? <span className="text-xs text-[#8B7F82]">({s.detail})</span> : null}</li>)}</ul>
                          ) : <p className="text-sm text-[#8a5a00]">Choose a target page to check it.</p>}
                          {k.best && k.best.path !== k.page && k.best.score > (k.onpage ? k.onpage.score : 0) && <p className="mt-3 text-xs text-[#5C4E52]">Best match on the site today: <b>{pageLabel(k.best.path)}</b> ({k.best.score}%). Point the term there, or strengthen the target page.</p>}
                          {k.local && <p className="mt-3 text-xs text-[#5C4E52]">"Near me" searches are answered from the searcher's location: the Google Business Profile, reviews and the address on the site matter most. The page check looks for the rest of the phrase.</p>}
                          <div className="mt-3 flex flex-wrap gap-2 items-center">
                            <select value={k.page} onChange={(e) => persist(list.map((x) => (x.keyword === k.keyword ? { ...x, page: e.target.value } : x)))} className={fieldCls} aria-label="Target page"><option value="">— target page —</option>{data.pages.map((p) => <option key={p} value={p}>{pageLabel(p)}</option>)}</select>
                            <input type="number" min="0" defaultValue={k.volume || ""} onBlur={(e) => Number(e.target.value) !== k.volume && persist(list.map((x) => (x.keyword === k.keyword ? { ...x, volume: e.target.value } : x)))} className={`${fieldCls} w-32`} placeholder="Searches/mo" aria-label="Searches per month" />
                          </div>
                        </div>
                        <div>
                          {k.gsc && <div className="mb-4 text-sm text-[#4A2530]" data-testid="seo-kw-gsc"><div className="font-mono text-[10px] uppercase tracking-wider text-[#8B7F82] mb-1">Search Console · last 28 days</div>{k.gsc.impressions ? <span>{fmtNum(k.gsc.impressions)} impressions · {fmtNum(k.gsc.clicks)} clicks · avg. position {k.gsc.position}</span> : <span className="text-[#8a5a00]">No impressions for this exact term yet.</span>}</div>}
                          <div className="font-mono text-[10px] uppercase tracking-wider text-[#8B7F82] mb-2">Log a position</div>
                          <div className="flex flex-wrap gap-2 items-end">
                            <input type="date" value={log.date} onChange={(e) => setLog({ ...log, date: e.target.value })} className={fieldCls} aria-label="Date" />
                            <input type="number" min="1" max="100" value={log.pos} onChange={(e) => setLog({ ...log, pos: e.target.value })} className={`${fieldCls} w-24`} placeholder="Pos." aria-label="Position" />
                            <input value={log.url} onChange={(e) => setLog({ ...log, url: e.target.value })} className={`${fieldCls} flex-1 min-w-[140px]`} placeholder={k.page || "Ranking URL"} aria-label="Ranking URL" />
                            <button onClick={() => addRank(k)} className={btnPrimary} data-testid="seo-rank-save"><Save size={14} /> Save</button>
                          </div>
                          <p className="text-[11px] text-[#8B7F82] mt-1.5">Leave the position blank if the site is not in the top 100.</p>
                          {k.history.length > 0 && (
                            <ul className="mt-3 divide-y divide-[#F6E9EE] border border-[#F6E9EE] rounded-xl bg-white">
                              {k.history.slice().reverse().map((h) => (
                                <li key={h.id} className="flex items-center gap-3 px-3 py-2 text-sm"><span className="text-xs text-[#8B7F82] w-24">{h.date}</span><PosBadge pos={h.pos} /><span className="flex-1 text-xs text-[#5C4E52] truncate">{h.url}{h.source ? ` · ${h.source}` : ""}</span><button onClick={() => delRank(h.id)} className="text-[#B9AEB1] hover:text-[#C81F57]" aria-label="Delete entry"><X size={13} /></button></li>
                              ))}
                            </ul>
                          )}
                        </div>
                      </div>
                    </td></tr>
                  )}
                </React.Fragment>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

// ── Report for a single blog post, opened from the Blog list ──
// ── Google index status (Search Console URL Inspection) ──
const IDX_LABEL = {
  indexed: ["Indexed", "bg-[#E6F4EC] text-[#1c7a45]"],
  pending: ["Not indexed yet", "bg-[#FFF3D6] text-[#8a5a00]"],
  unknown: ["Unknown to Google", "bg-[#FFF3D6] text-[#8a5a00]"],
  duplicate: ["Duplicate", "bg-[#FFF3D6] text-[#8a5a00]"],
  problem: ["Problem", "bg-[#FDE7E7] text-[#B42318]"],
  error: ["Couldn't check", "bg-[#F4F1EA] text-[#5C4E52]"],
};
const idxKey = (r) => r.status || (r.error ? "error" : "pending");
const IndexingTab = () => {
  const [st, setSt] = useState(null);
  const [filter, setFilter] = useState("issues");
  const [busy, setBusy] = useState("");
  const load = useCallback(() => api.get("/seo/index-status").then(({ data }) => setSt(data)).catch((e) => toast.error(errorText(e))), []);
  useEffect(() => { load(); }, [load]);
  useEffect(() => { if (!st || !st.running) return undefined; const t = setInterval(load, 4000); return () => clearInterval(t); }, [st, load]);
  const runAll = async () => {
    setBusy("all");
    try { const { data } = await api.post("/seo/index-status/run"); setSt(data); toast.success("Checking every page with Google — this takes a few minutes"); }
    catch (e) { toast.error(errorText(e)); } finally { setBusy(""); }
  };
  const recheck = async (path) => {
    setBusy(path);
    try { await api.post("/seo/index-status/inspect", { path }); await load(); toast.success("Checked with Google"); }
    catch (e) { toast.error(errorText(e)); } finally { setBusy(""); }
  };
  if (!st) return <div className="flex items-center gap-2 text-sm text-[#8B7F82]"><Loader2 size={16} className="animate-spin" /> Loading…</div>;
  if (!st.connected) return (
    <div className={`${card} p-5`}>
      <h3 className="font-display text-xl text-[#4A2530]">Google index status</h3>
      <p className="text-sm text-[#5C4E52] mt-2 max-w-2xl">Shows whether Google has actually indexed each page, and why not if it hasn't. It uses the Google Search Console connection: add the service account key under <b>Keywords → Google Search Console</b> first.</p>
    </div>
  );
  const rows = st.pages || [];
  const c = st.counts || {};
  const shown = rows.filter((r) => filter === "all" || (filter === "issues" ? idxKey(r) !== "indexed" : idxKey(r) === filter));
  const notIndexed = rows.length - (c.indexed || 0);
  return (
    <div className="space-y-5">
      <div className={`${card} p-5`} data-testid="seo-index">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="max-w-2xl">
            <h3 className="font-display text-xl text-[#4A2530]">Google index status</h3>
            <p className="text-sm text-[#5C4E52] mt-1">Google's own answer for every page in the sitemap: indexed or not, why, when it last crawled the page and which address it treats as the main one. Checks run by themselves once a week; Google allows about 2,000 a day.</p>
            <p className="text-xs text-[#6E6266] mt-2">
              {st.running ? `Checking ${st.done} of ${st.total} pages…` : st.last_run ? `Last full check ${new Date(st.last_run.at).toLocaleString()} · ${st.last_run.checked} pages` : "Not checked yet"}
            </p>
            {st.error && <p className="text-sm text-[#C81F57] mt-2">{st.error}</p>}
          </div>
          <button onClick={runAll} disabled={!!busy || st.running} className={btnPrimary} data-testid="seo-index-run">
            {st.running || busy === "all" ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />} {st.running ? "Checking…" : "Check all pages now"}
          </button>
        </div>
        {rows.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            <span className="px-3 py-1.5 rounded-full bg-[#E6F4EC] text-[#1c7a45] font-medium">{c.indexed || 0} indexed</span>
            <span className={`px-3 py-1.5 rounded-full font-medium ${notIndexed ? "bg-[#FFF3D6] text-[#8a5a00]" : "bg-[#F4F1EA] text-[#5C4E52]"}`}>{notIndexed} not indexed</span>
            <span className="px-3 py-1.5 rounded-full bg-white border border-[#F1DCE3] text-[#5C4E52]">{rows.length} pages checked</span>
          </div>
        )}
      </div>
      {rows.length > 0 && (
        <div className={`${card} p-5`}>
          <div className="flex flex-wrap gap-2 mb-4">
            {[["issues", `Not indexed (${notIndexed})`], ["indexed", `Indexed (${c.indexed || 0})`], ...["pending", "unknown", "duplicate", "problem", "error"].filter((k) => c[k]).map((k) => [k, `${IDX_LABEL[k][0]} (${c[k]})`]), ["all", "All"]].map(([k, label]) => (
              <button key={k} onClick={() => setFilter(k)} className={`px-3 py-1.5 rounded-full text-xs font-medium border ${filter === k ? "bg-[#4A2530] border-[#4A2530] text-white" : "bg-white border-[#F1DCE3] text-[#4A2530]"}`}>{label}</button>
            ))}
          </div>
          {shown.length === 0 ? <p className="text-sm text-[#8B7F82]">{filter === "issues" ? "Every checked page is indexed by Google." : "No pages here."}</p> : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead><tr className="text-left text-xs text-[#8B7F82] border-b border-[#F6E9EE]"><th className="py-2 pr-3 font-medium">Page</th><th className="py-2 pr-3 font-medium">Status</th><th className="py-2 pr-3 font-medium">Google says</th><th className="py-2 pr-3 font-medium">Last crawl</th><th className="py-2 font-medium" /></tr></thead>
                <tbody>
                  {shown.map((r) => {
                    const [label, cls] = IDX_LABEL[idxKey(r)] || IDX_LABEL.pending;
                    const canonDiff = r.google_canonical && r.user_canonical && r.google_canonical.replace(/\/$/, "") !== r.user_canonical.replace(/\/$/, "");
                    return (
                      <tr key={r.path} className="border-b border-[#FBF2F5] align-top">
                        <td className="py-2.5 pr-3 text-[#4A2530] break-all">{pageLabel(r.path)}</td>
                        <td className="py-2.5 pr-3"><span className={`text-xs px-2.5 py-1 rounded-full font-medium whitespace-nowrap ${cls}`}>{label}</span></td>
                        <td className="py-2.5 pr-3 text-[#5C4E52]">{r.coverage || r.error || "–"}{canonDiff && <div className="text-xs text-[#8a5a00] mt-1 break-all">Google's main version: {r.google_canonical}</div>}</td>
                        <td className="py-2.5 pr-3 text-[#6E6266] whitespace-nowrap">{r.last_crawl ? new Date(r.last_crawl).toLocaleDateString() : "–"}</td>
                        <td className="py-2.5 whitespace-nowrap text-right">
                          {r.link && <a href={r.link} target="_blank" rel="noopener noreferrer" className="text-xs underline text-[#4A2530] mr-3">Search Console</a>}
                          <button onClick={() => recheck(r.path)} disabled={!!busy || st.running} className="text-xs underline text-[#C8215A] disabled:opacity-50">{busy === r.path ? "Checking…" : "Re-check"}</button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
          <p className="text-xs text-[#8B7F82] mt-4">"Not indexed yet" usually means Google found the page but hasn't added it — common for new posts. Internal links from strong pages and "Request indexing" in Search Console speed it up.</p>
        </div>
      )}
    </div>
  );
};

// ── Website traffic (Google Analytics 4) ──
const fmtK = (n) => (n >= 1000 ? `${(n / 1000).toFixed(n >= 10000 ? 0 : 1)}k` : String(Math.round(n)));
const fmtDur = (s) => { const m = Math.floor(s / 60), x = Math.round(s % 60); return m ? `${m}m ${x}s` : `${x}s`; };
const Delta = ({ c }) => (c === null || c === undefined ? <span className="text-xs text-[#8B7F82]">no earlier data</span> : <span className={`text-xs font-semibold ${c > 0 ? "text-[#1c7a45]" : c < 0 ? "text-[#C81F57]" : "text-[#8B7F82]"}`}>{c > 0 ? "▲" : c < 0 ? "▼" : ""} {Math.abs(c)}% vs previous</span>);
const Bars = ({ items, label, value, fmt = fmtK }) => {
  const max = Math.max(1, ...items.map(value));
  return (
    <div className="space-y-2">
      {items.map((it, i) => (
        <div key={i} className="text-sm">
          <div className="flex justify-between gap-3"><span className="text-[#4A2530] truncate">{label(it)}</span><span className="text-[#5C4E52] tabular-nums">{fmt(value(it))}</span></div>
          <div className="h-1.5 rounded-full bg-[#F6E9EE] mt-1"><div className="h-1.5 rounded-full bg-[#D6245F]" style={{ width: `${(value(it) / max) * 100}%` }} /></div>
        </div>
      ))}
    </div>
  );
};
const TrafficTab = () => {
  const [d, setD] = useState(null);
  const [days, setDays] = useState(28);
  const [prop, setProp] = useState("");
  const [busy, setBusy] = useState(false);
  const load = useCallback((refresh) => { setBusy(true); return api.get("/seo/traffic", { params: { days, ...(refresh ? { refresh: 1 } : {}) } }).then(({ data }) => setD(data)).catch((e) => toast.error(errorText(e))).finally(() => setBusy(false)); }, [days]);
  useEffect(() => { load(false); }, [load]);
  const saveProp = async () => {
    setBusy(true);
    try { const { data } = await api.put("/seo/traffic/property", { property: prop }); setD(data); setProp(""); if (data.error) toast.error(data.error); else toast.success("Google Analytics connected"); }
    catch (e) { toast.error(errorText(e)); } finally { setBusy(false); }
  };
  if (!d) return <div className="flex items-center gap-2 text-sm text-[#8B7F82]"><Loader2 size={16} className="animate-spin" /> Loading traffic…</div>;
  if (!d.connected) return (
    <div className={`${card} p-5`}><h3 className="font-display text-xl text-[#4A2530]">Website traffic</h3><p className="text-sm text-[#5C4E52] mt-2 max-w-2xl">Traffic comes from Google Analytics through the same Google service account as Search Console. Add that key under <b>Keywords → Google Search Console</b> first.</p></div>
  );
  const setup = (
    <div className={`${card} p-5`} data-testid="seo-traffic-setup">
      <h3 className="font-display text-xl text-[#4A2530]">{d.property ? "Google Analytics property" : "Connect Google Analytics"}</h3>
      {!d.property && (
        <ol className="text-sm text-[#5C4E52] mt-3 list-decimal pl-5 space-y-1 max-w-2xl">
          <li>In <b>Google Cloud Console</b> (same project as the Search Console key), enable <b>Google Analytics Data API</b>.</li>
          <li>In <b>Google Analytics → Admin → Property access management</b>, add <span className="font-mono break-all">{d.email}</span> with the <b>Viewer</b> role.</li>
          <li>In <b>Admin → Property details</b>, copy the <b>Property ID</b> (a number, not the G-… ID) and paste it below.</li>
        </ol>
      )}
      <div className="mt-3 flex flex-wrap gap-2">
        <input value={prop} onChange={(e) => setProp(e.target.value)} placeholder={d.property ? `Property ${d.property}` : "GA4 property ID, e.g. 412345678"} inputMode="numeric" className={`${fieldCls} w-64`} data-testid="seo-traffic-property" />
        <button onClick={saveProp} disabled={!prop || busy} className={btnPrimary}>{busy ? <Loader2 size={15} className="animate-spin" /> : <Save size={15} />} Save</button>
      </div>
    </div>
  );
  if (!d.property) return setup;
  const t = d.totals || {};
  const tiles = t.activeUsers ? [
    ["Visitors", fmtK(t.activeUsers.value), t.activeUsers.change],
    ["New visitors", fmtK(t.newUsers.value), t.newUsers.change],
    ["Visits (sessions)", fmtK(t.sessions.value), t.sessions.change],
    ["Page views", fmtK(t.screenPageViews.value), t.screenPageViews.change],
    ["Enquiries", String(t.enquiries.value), t.enquiries.change],
    ["Booking clicks", String(t.booking_clicks.value), t.booking_clicks.change],
    ["Enquiry rate", `${t.conversion_rate.value}%`, null, "of visits send an enquiry"],
    ["Engaged visits", `${Math.round(t.engagementRate.value * 100)}%`, t.engagementRate.change],
    ["Avg. visit length", fmtDur(t.averageSessionDuration.value), t.averageSessionDuration.change],
  ] : [];
  const maxDay = Math.max(1, ...(d.daily || []).map((x) => x.sessions));
  return (
    <div className="space-y-5" data-testid="seo-traffic">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex gap-2">{[7, 28, 90].map((n) => <button key={n} onClick={() => setDays(n)} className={`px-3.5 py-2 rounded-full text-xs font-medium border ${days === n ? "bg-[#4A2530] border-[#4A2530] text-white" : "bg-white border-[#F1DCE3] text-[#4A2530]"}`}>Last {n} days</button>)}</div>
        <div className="flex items-center gap-3 text-xs text-[#6E6266]">
          {d.fetched_at && <span>Updated {new Date(d.fetched_at).toLocaleTimeString()}</span>}
          <button onClick={() => load(true)} disabled={busy} className={btnGhost}>{busy ? <Loader2 size={15} className="animate-spin" /> : <RefreshCw size={15} />} Refresh</button>
        </div>
      </div>
      {d.error && <div className={`${card} p-5 text-sm text-[#C81F57]`}>{d.error}</div>}
      {tiles.length > 0 && (
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-5 gap-3">
          {tiles.map(([label, value, ch, note]) => (
            <div key={label} className={`${card} p-4`}><p className="text-xs text-[#8B7F82]">{label}</p><p className="font-display text-3xl text-[#4A2530] mt-1">{value}</p><div className="mt-1">{note ? <span className="text-xs text-[#8B7F82]">{note}</span> : <Delta c={ch} />}</div></div>
          ))}
        </div>
      )}
      {(d.daily || []).length > 0 && (
        <div className={`${card} p-5`}>
          <h3 className="font-display text-lg text-[#4A2530] mb-3">Visits per day</h3>
          <div className="flex items-end gap-[3px] h-32">
            {d.daily.map((x) => <div key={x.date} title={`${x.date}: ${x.sessions} visits`} className="flex-1 min-w-0 rounded-t bg-[#D6245F] hover:bg-[#4A2530]" style={{ height: `${Math.max(2, (x.sessions / maxDay) * 100)}%` }} />)}
          </div>
          <div className="flex justify-between text-xs text-[#8B7F82] mt-2"><span>{d.daily[0].date}</span><span>{d.daily[d.daily.length - 1].date}</span></div>
        </div>
      )}
      <div className="grid lg:grid-cols-2 gap-5">
        {(d.pages || []).length > 0 && <div className={`${card} p-5`}><h3 className="font-display text-lg text-[#4A2530] mb-3">Top pages</h3><Bars items={d.pages.slice(0, 10)} label={(x) => pageLabel(x.pagePath)} value={(x) => x.screenPageViews} /></div>}
        {(d.channels || []).length > 0 && <div className={`${card} p-5`}><h3 className="font-display text-lg text-[#4A2530] mb-3">Where visitors come from</h3><Bars items={d.channels} label={(x) => x.sessionDefaultChannelGroup} value={(x) => x.sessions} /></div>}
        {(d.lead_pages || []).length > 0 && <div className={`${card} p-5`}><h3 className="font-display text-lg text-[#4A2530] mb-3">Pages that bring enquiries</h3><Bars items={d.lead_pages} label={(x) => pageLabel(x.pagePath)} value={(x) => x.eventCount} /></div>}
        {(d.sources || []).length > 0 && <div className={`${card} p-5`}><h3 className="font-display text-lg text-[#4A2530] mb-3">Top sources</h3><Bars items={d.sources} label={(x) => `${x.sessionSource} / ${x.sessionMedium}`} value={(x) => x.sessions} /></div>}
        {(d.devices || []).length > 0 && <div className={`${card} p-5`}><h3 className="font-display text-lg text-[#4A2530] mb-3">Devices</h3><Bars items={d.devices} label={(x) => x.deviceCategory} value={(x) => x.sessions} /></div>}
        {(d.cities || []).length > 0 && <div className={`${card} p-5`}><h3 className="font-display text-lg text-[#4A2530] mb-3">Top cities</h3><Bars items={d.cities} label={(x) => x.city} value={(x) => x.activeUsers} /></div>}
      </div>
      <p className="text-xs text-[#8B7F82]">From Google Analytics 4. Visitors who decline cookies are only partly counted, so real numbers can be higher. Enquiries are enquiry-form submissions; booking clicks are taps on Book / Consult buttons.</p>
      {setup}
    </div>
  );
};

export const useSeoReport = () => {
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(false);
  const reload = useCallback(async (force) => {
    setLoading(true);
    try { const { data } = await api.get("/seo/report", { params: force ? { refresh: 1 } : {} }); setReport(data); }
    catch (e) { toast.error(errorText(e)); } finally { setLoading(false); }
  }, []);
  useEffect(() => { reload(false); }, [reload]);
  return { report, loading, reload };
};

const SUBTABS = [
  ["report", "Page report", ListChecks],
  ["auto", "Auto-configure", Wand2],
  ["settings", "Rules & settings", Settings2],
  ["redirects", "Redirects", ArrowRightLeft],
  ["404", "404 log", FileWarning],
  ["keywords", "Keywords", KeyRound],
  ["indexing", "Indexing", SearchCheck],
  ["traffic", "Traffic", BarChart3],
];

export const SeoPanel = () => {
  const [sub, setSub] = useState("report");
  const [prefill, setPrefill] = useState("");
  const { report, loading, reload } = useSeoReport();
  const clearPrefill = useCallback(() => setPrefill(""), []);
  return (
    <div data-testid="seo-panel">
      <div className="flex flex-wrap gap-2 mb-6">
        {SUBTABS.map(([k, label, Icon]) => (
          <button key={k} onClick={() => setSub(k)} className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-medium border ${sub === k ? "bg-[#4A2530] border-[#4A2530] text-white" : "bg-white border-[#F1DCE3] text-[#4A2530] hover:border-[#4A2530]"}`} data-testid={`seo-subtab-${k}`}><Icon size={13} /> {label}</button>
        ))}
      </div>
      {sub === "report" && <PageReport report={report} reload={reload} loading={loading} />}
      {sub === "auto" && <AutoConfigure reload={reload} />}
      {sub === "settings" && <SettingsTab />}
      {sub === "redirects" && <Redirects prefill={prefill} clearPrefill={clearPrefill} />}
      {sub === "404" && <NotFoundLog onRedirect={(p) => { setPrefill(p); setSub("redirects"); }} />}
      {sub === "keywords" && <Keywords />}
      {sub === "indexing" && <IndexingTab />}
      {sub === "traffic" && <TrafficTab />}
    </div>
  );
};

export default SeoPanel;
