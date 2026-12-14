import React, { useEffect, useMemo, useState } from "react";
import { Loader2, Mail, MessageCircle, Instagram, Globe, Copy, Check, ExternalLink, RotateCcw, Send } from "lucide-react";
import { toast } from "sonner";
import { api, errorText } from "../../lib/api";

const fmt = (d) => new Date(`${d}T00:00:00`).toLocaleDateString("en-IN", { weekday: "short", day: "numeric", month: "short" });
const when = (iso) => new Date(iso).toLocaleString("en-IN", { day: "numeric", month: "short", hour: "numeric", minute: "2-digit" });
const ICONS = { Email: Mail, WhatsApp: MessageCircle, "Instagram DM": Instagram, "Contact form": Globe };
const BADGE = {
  sent: "bg-[#E7F5EC] text-[#1E7A44]",
  due: "bg-[#D6245F] text-white",
  failed: "bg-[#FDE7E7] text-[#B42318]",
  missed: "bg-[#FFF1DC] text-[#8A4B00]",
  scheduled: "bg-[#F4EEF0] text-[#6D5359]",
};
const btn = "inline-flex items-center gap-1.5 min-h-[40px] px-4 rounded-full text-sm font-medium transition-colors";

function waHref(v, message) {
  return v.whatsapp ? `https://wa.me/${v.whatsapp}?text=${encodeURIComponent(message)}` : v.link;
}
const openLabel = (v) => (v.channel === "WhatsApp" ? "Open WhatsApp" : v.channel === "Instagram DM" ? "Open Instagram" : "Open their website");

function DmCard({ v, onChanged }) {
  const [msg, setMsg] = useState(v.message);
  const [busy, setBusy] = useState("");
  const [copied, setCopied] = useState(false);
  useEffect(() => setMsg(v.message), [v.message]);
  const dirty = msg !== v.message;

  const put = async (body, label) => {
    setBusy(label);
    try { await api.put(`/outreach/${v.slug}/dm`, body); await onChanged(); }
    catch (e) { toast.error(errorText(e)); } finally { setBusy(""); }
  };
  const copy = async () => {
    try { await navigator.clipboard.writeText(msg); setCopied(true); setTimeout(() => setCopied(false), 1800); }
    catch { toast.error("Couldn't copy — select the text and copy it yourself"); }
  };
  const sent = v.status === "sent";

  return (
    <div className="mt-3 space-y-3">
      {v.how && <p className="text-xs text-[#8B7F82]">{v.how}</p>}
      <textarea value={msg} onChange={(e) => setMsg(e.target.value)} rows={7}
        className="w-full rounded-xl border border-[#F1DCE3] bg-[#FBFAF7] px-3 py-2.5 text-sm text-[#4A2530] focus:outline-none focus:border-[#E62E6B]"
        aria-label={`Message to ${v.vendor}`} />
      <div className="flex flex-wrap items-center gap-2">
        <a href={waHref(v, msg)} target="_blank" rel="noopener noreferrer" className={`${btn} bg-[#D6245F] text-white hover:bg-[#C8215A]`}>
          <ExternalLink size={15} /> {openLabel(v)}
        </a>
        <button type="button" onClick={copy} className={`${btn} bg-[#4A2530] text-white hover:bg-[#3a1c25]`}>
          {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? "Copied" : "Copy message"}
        </button>
        {dirty && (
          <button type="button" onClick={() => put({ message: msg }, "save")} className={`${btn} border border-[#F1DCE3] bg-white text-[#4A2530] hover:border-[#E62E6B]`}>
            {busy === "save" ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Save message
          </button>
        )}
        {v.custom_message && !dirty && (
          <button type="button" onClick={() => put({ message: "" }, "reset")} className={`${btn} text-[#8B7F82] hover:text-[#C8215A]`}>
            <RotateCcw size={14} /> Use standard text
          </button>
        )}
        <button type="button" onClick={() => put({ sent: !sent }, "sent")}
          className={`${btn} ml-auto border ${sent ? "border-[#1E7A44] bg-[#E7F5EC] text-[#1E7A44]" : "border-[#F1DCE3] bg-white text-[#4A2530] hover:border-[#E62E6B]"}`}>
          {busy === "sent" ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} {sent ? "Sent ✓ (undo)" : "Mark as sent"}
        </button>
      </div>
    </div>
  );
}

function EmailRow({ v, onChanged }) {
  const [busy, setBusy] = useState(false);
  const retry = async () => {
    setBusy(true);
    try { await api.post("/outreach/send", { slug: v.slug }); toast.success(`Email sent to ${v.email}`); await onChanged(); }
    catch (e) { toast.error(errorText(e)); } finally { setBusy(false); }
  };
  return (
    <div className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-[#5C4E52]">
      <span className="break-all">{v.email}</span>
      {v.status === "sent" && <span className="text-[#1E7A44]">Sent {when(v.emailed_at)}</span>}
      {v.status === "scheduled" && <span className="text-[#8B7F82]">Sends automatically from 10:00 on {fmt(v.publish_date)}</span>}
      {v.status === "due" && <span className="text-[#C8215A]">Sends automatically from 10:00 today</span>}
      {v.status === "failed" && <span className="text-[#B42318]">Failed: {v.error}</span>}
      {v.status === "missed" && <span className="text-[#8A4B00]">Not sent on its day{v.error ? ` (${v.error})` : ""}</span>}
      {(v.status === "failed" || v.status === "missed" || (v.status === "due" && v.error)) && (
        <button type="button" onClick={retry} className={`${btn} bg-[#D6245F] text-white`}>
          {busy ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Send now
        </button>
      )}
    </div>
  );
}

const FILTERS = [["todo", "To do"], ["messages", "WhatsApp & DMs"], ["email", "Emails"], ["all", "All"]];

export const VendorOutreach = () => {
  const [data, setData] = useState(null);
  const [filter, setFilter] = useState("todo");
  const load = () => api.get("/outreach/overview").then((r) => setData(r.data)).catch((e) => toast.error(errorText(e)));
  useEffect(() => { load(); }, []);

  const counts = useMemo(() => {
    const v = data?.vendors || [];
    return {
      due: v.filter((x) => x.channel !== "Email" && x.status === "due").length,
      emailsSent: v.filter((x) => x.channel === "Email" && x.status === "sent").length,
      emails: v.filter((x) => x.channel === "Email").length,
      dmsSent: v.filter((x) => x.channel !== "Email" && x.status === "sent").length,
      dms: v.filter((x) => x.channel !== "Email").length,
      failed: v.filter((x) => x.status === "failed" || x.status === "missed").length,
    };
  }, [data]);

  if (!data) return <div className="flex items-center gap-2 text-sm text-[#8B7F82]"><Loader2 size={16} className="animate-spin" /> Loading vendors…</div>;

  const shown = data.vendors.filter((v) => {
    if (filter === "messages") return v.channel !== "Email";
    if (filter === "email") return v.channel === "Email";
    if (filter === "todo") return (v.channel !== "Email" && v.status === "due") || v.status === "failed" || v.status === "missed";
    return true;
  });

  return (
    <div>
      <p className="text-sm text-[#5C4E52] mb-5 max-w-2xl">
        Each guest post's vendor is contacted on the day their post goes live. Emails go out automatically. WhatsApp, Instagram and website messages need you:
        tap the button, check the message, press Send there, then mark it as sent here.
      </p>
      <div className="flex flex-wrap gap-2 mb-5 text-sm">
        <span className="px-3 py-1.5 rounded-full bg-[#D6245F] text-white font-medium">{counts.due} message{counts.due === 1 ? "" : "s"} to send now</span>
        <span className="px-3 py-1.5 rounded-full bg-white border border-[#F1DCE3] text-[#4A2530]">Emails sent {counts.emailsSent} of {counts.emails}</span>
        <span className="px-3 py-1.5 rounded-full bg-white border border-[#F1DCE3] text-[#4A2530]">Messages sent {counts.dmsSent} of {counts.dms}</span>
        {counts.failed > 0 && <span className="px-3 py-1.5 rounded-full bg-[#FDE7E7] text-[#B42318]">{counts.failed} email{counts.failed === 1 ? "" : "s"} not sent</span>}
      </div>
      <div className="flex flex-wrap gap-2 mb-6" role="group" aria-label="Show">
        {FILTERS.map(([k, label]) => (
          <button key={k} type="button" onClick={() => setFilter(k)} aria-pressed={filter === k}
            className={`${btn} border ${filter === k ? "bg-[#4A2530] border-[#4A2530] text-white" : "bg-white border-[#F1DCE3] text-[#4A2530] hover:border-[#E62E6B]"}`}>{label}</button>
        ))}
      </div>
      {shown.length === 0 && (
        <p className="text-sm text-[#8B7F82] bg-white border border-[#F1DCE3] rounded-2xl px-5 py-6">
          {filter === "todo" ? "Nothing to send right now. The next vendor shows up here on their post's go-live day." : "No vendors here."}
        </p>
      )}
      <div className="space-y-4">
        {shown.map((v) => {
          const Icon = ICONS[v.channel] || Globe;
          return (
            <div key={v.slug} className={`bg-white rounded-2xl border p-4 sm:p-5 ${v.status === "due" && v.channel !== "Email" ? "border-[#D6245F] ring-1 ring-[#D6245F]" : "border-[#F1DCE3]"}`}>
              <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
                <span className="text-sm font-semibold text-[#C8215A]">{fmt(v.publish_date)}</span>
                <h3 className="font-display text-xl text-[#4A2530]">{v.vendor}</h3>
                <span className="inline-flex items-center gap-1 text-xs px-2.5 py-1 rounded-full bg-[#FBE9F0] text-[#4A2530]"><Icon size={13} /> {v.channel}</span>
                <span className={`text-xs px-2.5 py-1 rounded-full font-medium ${BADGE[v.status]}`}>
                  {v.status === "sent" ? "Sent" : v.status === "due" ? (v.channel === "Email" ? "Today" : "Send now") : v.status === "failed" ? "Failed" : v.status === "missed" ? "Missed" : "Scheduled"}
                </span>
                <a href={v.post_url} target="_blank" rel="noopener noreferrer" className="ml-auto text-xs text-[#8B7F82] hover:text-[#C8215A] underline">
                  {v.live ? "View post" : "Post (not live yet)"}
                </a>
              </div>
              {v.channel === "Email" ? <EmailRow v={v} onChanged={load} />
                : v.status === "scheduled"
                  ? <p className="mt-2 text-sm text-[#8B7F82]">{v.channel}{v.how ? ` · ${v.how}` : ""}. The message appears here on {fmt(v.publish_date)}.</p>
                  : <DmCard v={v} onChanged={load} />}
              {v.channel !== "Email" && v.dm_sent_at && <p className="mt-2 text-xs text-[#1E7A44]">Marked sent {when(v.dm_sent_at)}</p>}
            </div>
          );
        })}
      </div>
    </div>
  );
};
