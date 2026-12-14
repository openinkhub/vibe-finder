import React, { useCallback, useEffect, useRef, useState } from "react";
import { LogOut, RefreshCw, Phone, Mail, Calendar, Sparkles, Trash2, Loader2, Lock, ArrowLeft, Bell, BellRing, Mic, Inbox, IndianRupee, Images, Scissors, CalendarDays, MessageCircle, Image as ImageIcon, GraduationCap, BookOpen, CheckCircle2, XCircle, Newspaper, SearchCheck, Handshake } from "lucide-react";
import { Link } from "react-router-dom";
import { toast } from "sonner";
import { api, errorText, TOKEN_KEY, imgUrl } from "../lib/api";
import { PricingEditor } from "./admin/PricingEditor";
import { PortfolioEditor } from "./admin/PortfolioEditor";
import { ServicesEditor } from "./admin/ServicesEditor";
import { CalendarEditor } from "./admin/CalendarEditor";
import { HeroImagesEditor } from "./admin/HeroImagesEditor";
import { BatchesEditor } from "./admin/BatchesEditor";
import { BlogEditor } from "./admin/BlogEditor";
import { SeoPanel } from "./admin/SeoPanel";
import { EmailSettings } from "./admin/EmailSettings";
import { VendorOutreach } from "./admin/VendorOutreach";
import { COURSE_SERVICES } from "../lib/pages";
import { brand } from "../mock/mock";
import { pushBlocker, pushStatus, enablePush, disablePush, testPush, applyAdminManifest, isIOS } from "../lib/push";

const STATUSES = ["new", "replied", "booked", "closed"];
const STATUS_STYLE = {
  new: "bg-[#E62E6B] text-white",
  replied: "bg-[#F4B7CE] text-[#4A2530]",
  booked: "bg-[#1c7a45] text-white",
  closed: "bg-[#EBE6DB] text-[#8B7F82]",
};

const inputCls = "w-full px-4 py-3 rounded-xl border border-[#F1DCE3] bg-[#FBFAF7] text-[#4A2530] focus:outline-none focus:border-[#E62E6B] focus:ring-2 focus:ring-[#E62E6B]/15 transition-all";

const Login = ({ onLogin }) => {
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e) => {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const { data } = await api.post("/auth/login", form);
      localStorage.setItem(TOKEN_KEY, data.token);
      onLogin(data.user);
    } catch (err) { setError(errorText(err)); } finally { setBusy(false); }
  };
  return (
    <div className="min-h-screen bg-[#F4F1EA] flex items-center justify-center px-5 py-16">
      <form onSubmit={submit} className="w-full max-w-sm bg-white rounded-[28px] p-8 border border-[#F1DCE3] shadow-[0_30px_80px_-40px_rgba(230,46,107,0.45)]" data-testid="admin-login-form">
        <img width="311" height="133" src={brand.logo} alt="Rekha Krishnamurthy" className="h-12 w-auto" />
        <div className="mt-6 flex items-center gap-2 text-[#C8215A]"><Lock size={16} /><span className="font-mono text-[11px] tracking-[0.24em] uppercase">Studio admin</span></div>
        <h1 className="font-display text-3xl text-[#4A2530] mt-2">Sign in</h1>
        {error && <div className="mt-4 bg-[#FBE9F0] text-[#C81F57] px-4 py-3 rounded-xl text-sm" data-testid="admin-login-error">{error}</div>}
        <div className="mt-6 space-y-4">
          <input type="email" required placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} className={inputCls} data-testid="admin-email-input" />
          <input type="password" required placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} className={inputCls} data-testid="admin-password-input" />
        </div>
        <button type="submit" disabled={busy} className="mt-6 w-full py-3.5 rounded-full bg-[#D6245F] text-white font-medium hover:bg-[#C81F57] transition-colors disabled:opacity-60 inline-flex items-center justify-center gap-2" data-testid="admin-login-btn">{busy && <Loader2 size={16} className="animate-spin" />} Sign in</button>
        <Link to="/" className="mt-5 inline-flex items-center gap-1.5 text-sm text-[#8B7F82] hover:text-[#C8215A]" data-testid="admin-back-link"><ArrowLeft size={14} /> Back to site</Link>
      </form>
    </div>
  );
};

const EnquiryCard = ({ e, onStatus, onAccept, onReject, onDelete, busy }) => (
  <div className={`bg-white rounded-3xl p-5 sm:p-6 border ${e.seen === false ? "border-[#E62E6B]/60 shadow-lg shadow-[#E62E6B]/10" : "border-[#F1DCE3]"}`} data-testid={`enquiry-card-${e.id}`}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div className="flex items-start gap-3">
        {e.look_image && <img src={imgUrl(e.look_image)} alt={e.look || "look"} className="w-16 h-20 rounded-xl object-cover border border-[#F1DCE3] shrink-0" data-testid={`enquiry-look-image-${e.id}`} />}
        <div>
        <div className="font-display text-xl text-[#4A2530] flex items-center gap-2">{e.seen === false && <span className="w-2 h-2 rounded-full bg-[#E62E6B] animate-pulse" title="New" />}{e.name}{e.source === "voice" && <span className="inline-flex items-center gap-1 text-[10px] font-mono uppercase bg-[#FBE9F0] text-[#C8215A] px-2 py-0.5 rounded-full"><Mic size={10} /> voice</span>}</div>
              <div className="font-mono text-[10px] uppercase tracking-wider text-[#8B7F82] mt-1 flex items-center gap-2 flex-wrap">{COURSE_SERVICES.includes(e.service) ? <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#4A2530] text-white" data-testid={`enquiry-course-tag-${e.id}`}><GraduationCap size={10} /> {e.service}</span> : e.service}{e.date ? ` · ${e.date}` : ""} · {new Date(e.created_at).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}{e.terms_accepted && <span className="px-2 py-0.5 rounded-full bg-[#FBE9F0] text-[#C8215A]" data-testid={`enquiry-terms-tag-${e.id}`}>T&C accepted</span>}</div>
        </div>
      </div>
      <span className={`px-3 py-1 rounded-full text-xs font-medium ${STATUS_STYLE[e.status]}`} data-testid={`enquiry-status-${e.id}`}>{e.status}</span>
    </div>
    <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#5C4E52]">
      <a href={`tel:${e.phone.replace(/\s/g, "")}`} className="flex items-center gap-1.5 hover:text-[#C8215A]"><Phone size={14} className="text-[#C8215A]" /> {e.phone}</a>
      {e.email && <a href={`mailto:${e.email}`} className="flex items-center gap-1.5 hover:text-[#C8215A]"><Mail size={14} className="text-[#C8215A]" /> {e.email}</a>}
      {e.date && <span className="flex items-center gap-1.5"><Calendar size={14} className="text-[#C8215A]" /> {e.date}</span>}
      {e.look && <span className="flex items-center gap-1.5 bg-[#FBE9F0] px-2.5 py-0.5 rounded-full"><Sparkles size={13} className="text-[#C8215A]" /> {e.look}</span>}
    </div>
    {e.message && <p className="mt-3 text-sm text-[#5C4E52] leading-relaxed bg-[#FBFAF7] rounded-xl px-4 py-3">{e.message}</p>}
    <div className="mt-4 flex flex-wrap items-center gap-2">
      {e.status === "booked" ? (
        <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#1c7a45]/10 text-[#1c7a45] border border-[#1c7a45]/30" data-testid={`enquiry-accepted-locked-${e.id}`}><CheckCircle2 size={13} /> Accepted</span>
      ) : e.status === "closed" ? (
        <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#C81F57]/10 text-[#C81F57] border border-[#C81F57]/30" data-testid={`enquiry-rejected-locked-${e.id}`}><XCircle size={13} /> Rejected</span>
      ) : (
        <>
          <button onClick={() => onAccept(e.id)} disabled={busy} className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#1c7a45]/10 text-[#1c7a45] border border-[#1c7a45]/30 hover:bg-[#1c7a45] hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed" data-testid={`enquiry-accept-${e.id}`}>{busy ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />} Accept</button>
          <button onClick={() => onReject(e.id)} disabled={busy} className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold bg-[#C81F57]/10 text-[#C81F57] border border-[#C81F57]/30 hover:bg-[#C81F57] hover:text-white transition-colors disabled:opacity-50 disabled:cursor-not-allowed" data-testid={`enquiry-reject-${e.id}`}>{busy ? <Loader2 size={13} className="animate-spin" /> : <XCircle size={13} />} Reject</button>
        </>
      )}
      {STATUSES.filter((s) => s !== e.status).map((s) => (
        <button key={s} onClick={() => onStatus(e.id, s)} className="px-3 py-1.5 rounded-full text-xs font-medium border border-[#F1DCE3] text-[#4A2530] hover:border-[#E62E6B] hover:text-[#C8215A] transition-colors capitalize" data-testid={`enquiry-set-${s}-${e.id}`}>Mark {s}</button>
      ))}
      <div className="flex-1" />
      <a href={`https://wa.me/${e.phone.replace(/[^0-9]/g, "")}?text=${encodeURIComponent(`Hi ${e.name.split(" ")[0]}, this is Rekha Krishnamurthy 💄 Thank you for your ${e.service.toLowerCase()} enquiry${e.date ? ` for ${e.date}` : ""}${e.look ? ` — I love that you picked the "${e.look}" look` : ""}! I'd be happy to hold your date. When would be a good time for a quick free consultation call?`)}`} target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-medium bg-[#25D366] text-white" data-testid={`enquiry-whatsapp-${e.id}`}><MessageCircle size={12} /> Reply on WhatsApp</a>
      <button onClick={() => onDelete(e.id)} className="w-8 h-8 rounded-full flex items-center justify-center text-[#8B7F82] hover:text-[#C81F57] hover:bg-[#FBE9F0]" aria-label="Delete" data-testid={`enquiry-delete-${e.id}`}><Trash2 size={14} /></button>
    </div>
  </div>
);

const EnquiriesSection = ({ group, title, items, filter, setFilter, stats, unseen, markSeen }) => (
  <>
    <div className="flex flex-wrap items-end justify-between gap-4">
      <div>
        <span className="font-mono text-[11px] tracking-[0.28em] uppercase text-[#C8215A]">{group === "course" ? "Course enquiries" : "Service enquiries"}</span>
        <h1 className="font-display text-4xl sm:text-5xl text-[#4A2530] mt-3">{title}</h1>
      </div>
      {unseen > 0 && <button onClick={markSeen} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full border border-[#E62E6B] text-[#C8215A] text-sm font-medium hover:bg-[#FBE9F0]" data-testid={`admin-mark-seen-${group}`}><Bell size={15} /> Mark {unseen} as seen</button>}
    </div>

    <div className="mt-8 grid grid-cols-2 sm:grid-cols-5 gap-3" data-testid={`admin-stats-${group}`}>
      {["total", ...STATUSES].map((k) => (
        <button key={k} onClick={() => setFilter(k === "total" ? "all" : k)} className={`text-left rounded-2xl p-4 border transition-colors ${(filter === "all" && k === "total") || filter === k ? "bg-[#D6245F] border-[#E62E6B] text-white" : "bg-white border-[#F1DCE3] text-[#4A2530] hover:border-[#E62E6B]"}`} data-testid={`admin-filter-${group}-${k}`}>
          <div className="font-display text-3xl">{stats[k]}</div>
          <div className="font-mono text-[10px] uppercase tracking-wider opacity-70 mt-1">{k}</div>
        </button>
      ))}
    </div>

    <div className="mt-8 space-y-4" data-testid={`admin-enquiry-list-${group}`}>
      {items.length === 0 && <div className="bg-white rounded-3xl p-10 text-center text-[#8B7F82] border border-[#F1DCE3]" data-testid={`admin-empty-${group}`}>No {group} enquiries {filter !== "all" ? `marked ${filter}` : "yet"}.</div>}
    </div>
  </>
);

export default function Admin() {
  const [user, setUser] = useState(undefined);
  const [items, setItems] = useState([]);
  const [stats, setStats] = useState(null);
  const [serviceFilter, setServiceFilter] = useState("all");
  const [courseFilter, setCourseFilter] = useState("all");
  const [loading, setLoading] = useState(false);
  const [tab, setTab] = useState("service-enquiries");
  const [notify, setNotify] = useState(false);
  const [pushMenu, setPushMenu] = useState(false);
  const [pushBusy, setPushBusy] = useState(false);
  const [actioningId, setActioningId] = useState(null);
  const prevUnseen = useRef(null);

  const logout = useCallback(() => { localStorage.removeItem(TOKEN_KEY); setUser(false); }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const [a, b] = await Promise.all([api.get("/enquiries", { params: { status: "all" } }), api.get("/enquiries/stats")]);
      setItems(a.data); setStats(b.data);
      const unseen = b.data.unseen || 0;
      if (prevUnseen.current != null && unseen > prevUnseen.current) {
        toast(`${unseen - prevUnseen.current} new enquir${unseen - prevUnseen.current === 1 ? "y" : "ies"} just arrived`, { icon: "💄" });
      }
      prevUnseen.current = unseen;
    } catch (err) {
      if (err?.response?.status === 401) logout(); else toast.error(errorText(err));
    } finally { setLoading(false); }
  }, [logout]);

  useEffect(() => {
    if (!localStorage.getItem(TOKEN_KEY)) { setUser(false); return; }
    api.get("/auth/me").then((r) => setUser(r.data)).catch(() => logout());
  }, [logout]);

  useEffect(() => { if (user) refresh(); }, [user, refresh]);
  useEffect(() => {
    if (!user) return;
    const id = setInterval(() => refresh(), 20000);
    return () => clearInterval(id);
  }, [user, refresh]);

  const markSeen = async () => { try { await api.post("/enquiries/mark-seen"); refresh(); } catch (err) { toast.error(errorText(err)); } };
  // Push alerts (phones and browsers, even with the admin page closed).
  useEffect(() => applyAdminManifest(), []);
  useEffect(() => { if (user) pushStatus().then(setNotify); }, [user]);
  const [outreachDue, setOutreachDue] = useState(0);
  useEffect(() => {
    if (!user) return;
    api.get("/outreach/overview").then((r) => setOutreachDue(r.data.vendors.filter((v) => (v.channel !== "Email" && v.status === "due") || v.status === "failed" || v.status === "missed").length)).catch(() => {});
  }, [user, tab]);
  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;
    const onMsg = (e) => { if (e.data?.type === "refresh") refresh(); };
    navigator.serviceWorker.addEventListener("message", onMsg);
    return () => navigator.serviceWorker.removeEventListener("message", onMsg);
  }, [refresh]);
  const PUSH_HELP = {
    "ios-home-screen": "On iPhone: tap Share → Add to Home Screen, open “Rekha Admin” from the home screen, log in, then tap the bell again.",
    unsupported: "This browser can't receive push alerts. Use Chrome, Edge, Firefox or Samsung Internet (or Safari on Mac).",
    denied: "Notifications are blocked for this site. Allow them in the browser's site settings (lock icon next to the address), then tap the bell again.",
  };
  const enableNotify = async () => {
    if (notify) { setPushMenu((m) => !m); return; }
    const block = pushBlocker();
    if (block) { toast(PUSH_HELP[block], { duration: 12000 }); return; }
    setPushBusy(true);
    try {
      const r = await enablePush();
      setNotify(true);
      toast.success(`Alerts on for this device (${r.devices} device${r.devices === 1 ? "" : "s"} in total). New enquiries will now pop up even when the admin page is closed.`);
    } catch (err) {
      const code = err.code || (err.name === "NotAllowedError" ? "denied" : "");
      toast.error(PUSH_HELP[code] || (err.response ? errorText(err) : "Couldn't turn on alerts — this browser couldn't reach its push service. Check the internet connection and try again."), { duration: 10000 });
    } finally { setPushBusy(false); }
  };
  const sendTestPush = async () => {
    setPushMenu(false);
    try { const r = await testPush(); toast.success(`Test alert sent to ${r.sent} device${r.sent === 1 ? "" : "s"}`); } catch (err) { toast.error(errorText(err)); }
  };
  const turnOffPush = async () => {
    setPushMenu(false);
    try { await disablePush(); setNotify(false); toast("Alerts turned off on this device"); } catch (err) { toast.error(errorText(err)); }
  };

  const setStatus = async (id, status) => {
    try { await api.patch(`/enquiries/${id}`, { status }); toast.success(`Marked ${status}`); refresh(); } catch (err) { toast.error(errorText(err)); }
  };
  const accept = async (id) => {
    if (actioningId) return;
    setActioningId(id);
    try { await api.post(`/enquiries/${id}/accept`); toast.success("Accepted — confirmation email sent"); await refresh(); } catch (err) { toast.error(errorText(err)); } finally { setActioningId(null); }
  };
  const reject = async (id) => {
    if (actioningId) return;
    setActioningId(id);
    try { await api.post(`/enquiries/${id}/reject`); toast.success("Rejected — email sent"); await refresh(); } catch (err) { toast.error(errorText(err)); } finally { setActioningId(null); }
  };
  const remove = async (id) => {
    if (!window.confirm("Delete this enquiry?")) return;
    try { await api.delete(`/enquiries/${id}`); toast.success("Deleted"); refresh(); } catch (err) { toast.error(errorText(err)); }
  };

  if (user === undefined) return <div className="min-h-screen bg-[#F4F1EA] flex items-center justify-center text-[#C8215A]"><Loader2 className="animate-spin" /></div>;
  if (!user) return <Login onLogin={setUser} />;

  const isCourse = (e) => COURSE_SERVICES.includes(e.service);
  const groupStats = (group) => {
    const g = items.filter((e) => (group === "course" ? isCourse(e) : !isCourse(e)));
    const out = { total: g.length };
    STATUSES.forEach((s) => { out[s] = g.filter((e) => e.status === s).length; });
    return out;
  };
  const groupUnseen = (group) => items.filter((e) => (group === "course" ? isCourse(e) : !isCourse(e)) && e.seen === false).length;
  const filteredItems = (group, filter) => items.filter((e) => (group === "course" ? isCourse(e) : !isCourse(e))).filter((e) => filter === "all" || e.status === filter);

  const serviceItems = filteredItems("service", serviceFilter);
  const courseItems = filteredItems("course", courseFilter);

  return (
    <div className="min-h-screen bg-[#F4F1EA]" data-testid="admin-dashboard">
      <header className="bg-white/90 backdrop-blur border-b border-[#F1DCE3]">
        <div className="max-w-[1100px] mx-auto px-5 sm:px-8 py-4 flex items-center justify-between gap-4">
          <Link to="/" className="flex items-center gap-3" data-testid="admin-logo-link"><img width="311" height="133" src={brand.logo} alt="Rekha Krishnamurthy" className="h-9 sm:h-10 w-auto" /></Link>
          <div className="flex items-center gap-2 sm:gap-3">
            <span className="hidden sm:block font-mono text-[10px] uppercase tracking-wider text-[#8B7F82]">{user.email}</span>
            <div className="relative">
              <button onClick={enableNotify} disabled={pushBusy} className={`relative w-10 h-10 rounded-full border flex items-center justify-center ${notify ? "border-[#E62E6B] text-[#C8215A]" : "border-[#F1DCE3] text-[#4A2530]"}`} aria-label={notify ? "Alert settings" : "Turn on enquiry alerts"} title={notify ? "Alerts on for this device" : "Turn on enquiry alerts"} data-testid="admin-notify-btn">
                {pushBusy ? <Loader2 size={16} className="animate-spin" /> : notify ? <BellRing size={16} /> : <Bell size={16} />}
                {stats?.unseen > 0 && <span className="absolute -top-1 -right-1 min-w-[18px] h-[18px] px-1 rounded-full bg-[#D6245F] text-white text-[10px] font-bold flex items-center justify-center" data-testid="admin-unseen-badge">{stats.unseen}</span>}
              </button>
              {pushMenu && (
                <div className="absolute right-0 top-12 z-50 w-56 bg-white rounded-2xl border border-[#F1DCE3] shadow-xl p-2 text-sm" data-testid="admin-push-menu">
                  <div className="px-3 py-2 text-xs text-[#8B7F82]">Enquiry alerts are on for this device{isIOS() ? " (home-screen app)" : ""}.</div>
                  <button onClick={sendTestPush} className="w-full text-left px-3 py-2 rounded-xl hover:bg-[#FBE9F0] text-[#4A2530]" data-testid="admin-push-test">Send a test alert</button>
                  <button onClick={turnOffPush} className="w-full text-left px-3 py-2 rounded-xl hover:bg-[#FBE9F0] text-[#8B7F82]" data-testid="admin-push-off">Turn off on this device</button>
                </div>
              )}
            </div>
            <button onClick={() => refresh()} className="w-10 h-10 rounded-full border border-[#F1DCE3] flex items-center justify-center text-[#4A2530] hover:text-[#C8215A]" aria-label="Refresh" data-testid="admin-refresh-btn"><RefreshCw size={16} className={loading ? "animate-spin" : ""} /></button>
            <button onClick={logout} className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-[#D6245F] text-white text-sm font-medium hover:bg-[#C81F57]" data-testid="admin-logout-btn"><LogOut size={15} /> Logout</button>
          </div>
        </div>
      </header>

      <main className="max-w-[1100px] mx-auto px-5 sm:px-8 py-8 sm:py-12">
        <div className="flex flex-wrap gap-2 mb-8" data-testid="admin-tabs">
          {[
            ["service-enquiries", "Service Enquiries", Inbox, groupUnseen("service")],
            ["course-enquiries", "Course Enquiries", GraduationCap, groupUnseen("course")],
            ["calendar", "Calendar", CalendarDays, 0],
            ["services", "Services", Scissors, 0],
            ["pricing", "Pricing", IndianRupee, 0],
            ["portfolio", "Portfolio", Images, 0],
            ["heroes", "Page heroes", ImageIcon, 0],
            ["batches", "Batches", BookOpen, 0],
            ["blog", "Blog", Newspaper, 0],
            ["outreach", "Vendor outreach", Handshake, outreachDue],
            ["seo", "SEO", SearchCheck, 0],
            ["email", "Email", Mail, 0],
          ].map(([k, label, Icon, badge]) => (
            <button key={k} onClick={() => setTab(k)} className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-full text-sm font-medium border transition-colors ${tab === k ? "bg-[#D6245F] border-[#E62E6B] text-white" : "bg-white border-[#F1DCE3] text-[#4A2530] hover:border-[#E62E6B]"}`} data-testid={`admin-tab-${k}`}>
              <Icon size={15} /> {label}{badge > 0 && <span className={`ml-1 px-1.5 rounded-full text-[10px] ${tab === k ? "bg-white text-[#C8215A]" : "bg-[#D6245F] text-white"}`}>{badge}</span>}
            </button>
          ))}
        </div>

        {tab === "calendar" && (<><span className="font-mono text-[11px] tracking-[0.28em] uppercase text-[#C8215A]">Availability</span><h1 className="font-display text-4xl sm:text-5xl text-[#4A2530] mt-3 mb-2">Booked dates & hours</h1><p className="text-sm text-[#5C4E52] mb-8">Only you can edit this. Visitors see it read-only on the site so they enquire for open slots.</p><CalendarEditor /></>)}
        {tab === "services" && (<><span className="font-mono text-[11px] tracking-[0.28em] uppercase text-[#C8215A]">Editable content</span><h1 className="font-display text-4xl sm:text-5xl text-[#4A2530] mt-3 mb-8">Services</h1><ServicesEditor /></>)}
        {tab === "pricing" && (<><span className="font-mono text-[11px] tracking-[0.28em] uppercase text-[#C8215A]">Editable content</span><h1 className="font-display text-4xl sm:text-5xl text-[#4A2530] mt-3 mb-8">Pricing cards</h1><PricingEditor /></>)}
        {tab === "portfolio" && (<><span className="font-mono text-[11px] tracking-[0.28em] uppercase text-[#C8215A]">Editable content</span><h1 className="font-display text-4xl sm:text-5xl text-[#4A2530] mt-3 mb-8">Portfolio photos</h1><PortfolioEditor /></>)}
        {tab === "heroes" && (<><span className="font-mono text-[11px] tracking-[0.28em] uppercase text-[#C8215A]">Editable content</span><h1 className="font-display text-4xl sm:text-5xl text-[#4A2530] mt-3 mb-8">Page hero images</h1><HeroImagesEditor /></>)}
        {tab === "batches" && (<><span className="font-mono text-[11px] tracking-[0.28em] uppercase text-[#C8215A]">Academy</span><h1 className="font-display text-4xl sm:text-5xl text-[#4A2530] mt-3 mb-8">Next batch dates</h1><BatchesEditor /></>)}
        {tab === "blog" && (<><span className="font-mono text-[11px] tracking-[0.28em] uppercase text-[#C8215A]">Editable content</span><h1 className="font-display text-4xl sm:text-5xl text-[#4A2530] mt-3 mb-8">Blog posts</h1><BlogEditor /></>)}
        {tab === "outreach" && (<><span className="font-mono text-[11px] tracking-[0.28em] uppercase text-[#C8215A]">Guest post partners</span><h1 className="font-display text-4xl sm:text-5xl text-[#4A2530] mt-3 mb-8">Vendor outreach</h1><VendorOutreach /></>)}
        {tab === "email" && (<><span className="font-mono text-[11px] tracking-[0.28em] uppercase text-[#C8215A]">Settings</span><h1 className="font-display text-4xl sm:text-5xl text-[#4A2530] mt-3 mb-8">Email (Hostinger)</h1><EmailSettings /></>)}
        {tab === "seo" && (<><span className="font-mono text-[11px] tracking-[0.28em] uppercase text-[#C8215A]">Search & AI visibility</span><h1 className="font-display text-4xl sm:text-5xl text-[#4A2530] mt-3 mb-8">SEO</h1><SeoPanel /></>)}

        {(tab === "service-enquiries" || tab === "course-enquiries") && stats?.alerts && !stats.alerts.email && <p className="mb-6 text-xs text-[#8B7F82] bg-white border border-[#F1DCE3] rounded-xl px-4 py-2.5 inline-block" data-testid="admin-alerts-note">In-app alerts are on. Email alerts are off until the Hostinger mailbox is set up — <button onClick={() => setTab("email")} className="underline text-[#C8215A]">open Email settings</button>.</p>}

        {tab === "service-enquiries" && (
          <>
            <EnquiriesSection group="service" title="Who's waiting to hear from you" items={serviceItems} filter={serviceFilter} setFilter={setServiceFilter} stats={groupStats("service")} unseen={groupUnseen("service")} markSeen={markSeen} />
            <div className="space-y-4" data-testid="admin-enquiry-list-service-cards">
              {serviceItems.map((e) => <EnquiryCard key={e.id} e={e} onStatus={setStatus} onAccept={accept} onReject={reject} onDelete={remove} busy={actioningId === e.id} />)}
            </div>
          </>
        )}
        {tab === "course-enquiries" && (
          <>
            <EnquiriesSection group="course" title="Academy leads to follow up" items={courseItems} filter={courseFilter} setFilter={setCourseFilter} stats={groupStats("course")} unseen={groupUnseen("course")} markSeen={markSeen} />
            <div className="space-y-4" data-testid="admin-enquiry-list-course-cards">
              {courseItems.map((e) => <EnquiryCard key={e.id} e={e} onStatus={setStatus} onAccept={accept} onReject={reject} onDelete={remove} busy={actioningId === e.id} />)}
            </div>
          </>
        )}
      </main>
    </div>
  );
}
