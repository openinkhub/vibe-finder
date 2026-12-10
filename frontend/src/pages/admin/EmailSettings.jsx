import React, { useEffect, useState } from "react";
import { Loader2, Check, Send, ShieldCheck, AlertTriangle, CheckCircle2 } from "lucide-react";
import { toast } from "sonner";
import { api, errorText } from "../../lib/api";

const inputCls = "w-full px-3 py-2.5 rounded-xl border border-[#F1DCE3] bg-[#FBFAF7] text-[#4A2530] text-sm focus:outline-none focus:border-[#E62E6B]";
const Field = ({ label, hint, children }) => (
  <label className="block">
    <span className="block text-xs font-medium text-[#4A2530] mb-1.5">{label}</span>
    {children}
    {hint && <span className="block text-[11px] text-[#8B7F82] mt-1">{hint}</span>}
  </label>
);

export const EmailSettings = () => {
  const [s, setS] = useState(null);
  const [form, setForm] = useState({});
  const [pass, setPass] = useState("");
  const [busy, setBusy] = useState("");
  const [check, setCheck] = useState(null);

  const load = () => api.get("/mail/settings").then((r) => { setS(r.data); setForm({ host: r.data.host, port: r.data.port, user: r.data.user, from_name: r.data.from_name, alert_to: r.data.alert_to, alert_cc: r.data.alert_cc }); }).catch((e) => toast.error(errorText(e)));
  useEffect(() => { load(); }, []);
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  const save = async (e) => {
    e.preventDefault();
    setBusy("save"); setCheck(null);
    try {
      const body = { ...form, ...(pass ? { pass } : {}) };
      await api.put("/mail/settings", body);
      setPass("");
      const v = await api.post("/mail/verify");
      setCheck(v.data);
      toast[v.data.ok ? "success" : "error"](v.data.ok ? "Saved — Hostinger accepted the mailbox login" : "Saved, but Hostinger refused the login — check the password");
      load();
    } catch (err) { toast.error(errorText(err)); } finally { setBusy(""); }
  };
  const test = async () => {
    setBusy("test");
    try {
      const r = await api.post("/alerts/test-email");
      if (r.data.ok) toast.success(`Test alert sent to ${[s.alert_to, ...(r.data.status?.cc || [])].filter(Boolean).join(" + ")}${r.data.last?.note ? ` (${r.data.last.note})` : ""}`, { duration: 9000 });
      else toast.error(r.data.last?.error || "The test email failed", { duration: 12000 });
      load();
    } catch (err) { toast.error(errorText(err)); } finally { setBusy(""); }
  };

  if (!s) return <div className="py-16 flex justify-center text-[#C8215A]"><Loader2 className="animate-spin" /></div>;
  const last = s.status?.last;
  const ready = s.has_pass && s.user;

  return (
    <div className="space-y-5" data-testid="email-settings">
      <div className={`rounded-2xl border px-4 py-3 text-sm flex items-start gap-2.5 ${ready ? "bg-[#EAF7EF] border-[#BFE6CC] text-[#1c7a45]" : "bg-[#FFF6E5] border-[#F5D9A3] text-[#7A4B00]"}`} data-testid="email-status">
        {ready ? <ShieldCheck size={17} className="shrink-0 mt-0.5" /> : <AlertTriangle size={17} className="shrink-0 mt-0.5" />}
        <div>
          {ready ? <>Emails go out from <b>{s.user}</b> through Hostinger. Alerts go to <b>{s.alert_to}</b>{s.alert_cc ? <> with a copy to <b>{s.alert_cc}</b></> : null}.</>
            : <>Email isn't set up yet. Enter the Hostinger mailbox (for example contact@rekhakrishnamurthy.com) and its password below. You can create or reset a mailbox in Hostinger hPanel → Emails.</>}
          {last?.at && <div className="mt-1 text-xs opacity-90">Last email: {last.ok ? "sent" : "failed"} at {new Date(last.at).toLocaleString()}{last.error && !last.ok ? ` — ${last.error}` : ""}{last.note ? ` — ${last.note}` : ""}</div>}
        </div>
      </div>

      <form onSubmit={save} className="bg-white rounded-3xl p-5 border border-[#F1DCE3] grid sm:grid-cols-2 gap-4" data-testid="email-form">
        <Field label="Mailbox (sends all emails)" hint="A Hostinger email address on rekhakrishnamurthy.com">
          <input type="email" required value={form.user || ""} onChange={set("user")} placeholder="contact@rekhakrishnamurthy.com" className={inputCls} autoComplete="username" data-testid="email-user" />
        </Field>
        <Field label="Mailbox password" hint={s.has_pass ? "Saved. Leave empty to keep it; type a new one to change it." : "The password of that mailbox (set in Hostinger hPanel → Emails)."}>
          <input type="password" value={pass} onChange={(e) => setPass(e.target.value)} placeholder={s.has_pass ? "•••••••• (saved)" : "Mailbox password"} className={inputCls} autoComplete="new-password" data-testid="email-pass" />
        </Field>
        <Field label="Sender name" hint="Shown as the 'From' name in inboxes">
          <input value={form.from_name || ""} onChange={set("from_name")} className={inputCls} data-testid="email-from-name" />
        </Field>
        <Field label="Send enquiry alerts to" hint="Where new enquiry and brochure alerts arrive (defaults to the mailbox)">
          <input type="email" value={form.alert_to || ""} onChange={set("alert_to")} placeholder={form.user || "you@email.com"} className={inputCls} data-testid="email-alert-to" />
        </Field>
        <Field label="Copy alerts to (CC)" hint="Separate several addresses with commas">
          <input value={form.alert_cc || ""} onChange={set("alert_cc")} className={inputCls} data-testid="email-alert-cc" />
        </Field>
        <div className="grid grid-cols-[1fr_110px] gap-3">
          <Field label="SMTP server"><input value={form.host || ""} onChange={set("host")} className={inputCls} data-testid="email-host" /></Field>
          <Field label="Port"><select value={form.port || 465} onChange={set("port")} className={inputCls} data-testid="email-port"><option value={465}>465 (SSL)</option><option value={587}>587 (TLS)</option></select></Field>
        </div>
        {s.from_env?.length > 0 && <p className="sm:col-span-2 text-[11px] text-[#8B7F82]">Set on the server and used instead of the values here: {s.from_env.join(", ")}.</p>}
        <div className="sm:col-span-2 flex flex-wrap items-center gap-3">
          <button type="submit" disabled={!!busy} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#D6245F] text-white text-sm font-medium hover:bg-[#C81F57] disabled:opacity-50" data-testid="email-save">{busy === "save" ? <Loader2 size={15} className="animate-spin" /> : <Check size={15} />} Save &amp; check login</button>
          <button type="button" onClick={test} disabled={!!busy || !ready} className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full border border-[#F1DCE3] text-[#4A2530] text-sm hover:border-[#E62E6B] disabled:opacity-50" data-testid="email-test">{busy === "test" ? <Loader2 size={15} className="animate-spin" /> : <Send size={15} />} Send test alert</button>
          {check && (check.ok
            ? <span className="inline-flex items-center gap-1.5 text-xs text-[#1c7a45]"><CheckCircle2 size={14} /> Login OK</span>
            : <span className="text-xs text-[#C81F57]" data-testid="email-verify-error">Login failed: {check.error}</span>)}
        </div>
      </form>

      <div className="text-xs text-[#8B7F82] leading-relaxed">
        What gets emailed: every new enquiry and brochure request (to you, with the CC), a confirmation to the client after each enquiry, the brochure PDF to anyone who requests it, and the accept/decline email when you answer an enquiry.
      </div>
    </div>
  );
};

export default EmailSettings;
