import React, { useEffect, useState } from "react";
import { Phone, MapPin, Instagram, Mail, Check, Loader2, Sparkles, X, CalendarCheck } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa6";
import { brand } from "../mock/mock";
import { COURSE_SERVICES } from "../lib/pages";
import { openBooking } from "../lib/booking";
import { scrollToId } from "./Navbar";
import { api, errorText, imgUrl } from "../lib/api";
import { enquiryMessage, openWhatsApp, waLink, PHONE_PATTERN } from "../lib/whatsapp";
import { VoiceEnquiry } from "./VoiceEnquiry";
import { BookMeCompact } from "./BookMeCompact";
import { Availability } from "./Availability";
import { Reveal } from "./fx/Reveal";
import { TiltCard } from "./fx/TiltCard";

const Contact = ({ showBooking = true, requireTerms = false }) => {
  const [agreed, setAgreed] = useState(false);
  const [form, setForm] = useState(() => ({ name: "", email: "", phone: "", service: sessionStorage.getItem("rk_service") || "Bridal", date: "", message: "" }));
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [look, setLook] = useState(() => sessionStorage.getItem("rk_selected_look") || "");
  const [lookImage, setLookImage] = useState(() => sessionStorage.getItem("rk_selected_look_image") || "");
  const [source, setSource] = useState("form");
  const handle = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  useEffect(() => {
    const sync = () => { setLook(sessionStorage.getItem("rk_selected_look") || ""); setLookImage(sessionStorage.getItem("rk_selected_look_image") || ""); };
    window.addEventListener("focus", sync);
    const id = setInterval(sync, 1500);
    return () => { window.removeEventListener("focus", sync); clearInterval(id); };
  }, []);

  const [waText, setWaText] = useState("");
  const submit = async (e) => {
    e.preventDefault();
    setError("");
    const text = enquiryMessage("I've sent a request on your website.", [["Name", form.name], ["Mobile", form.phone], ["Email", form.email], ["Service", form.service], ["Event date", form.date], ["Look", look], ["Message", form.message]]);
    setWaText(text);
    openWhatsApp(text);
    setSending(true);
    try {
      await api.post("/enquiries", { ...form, email: form.email.trim(), date: form.date || null, message: form.message || null, look: look || null, look_image: lookImage || null, source, terms_accepted: requireTerms ? true : null });
      setSent(true);
      setAgreed(false);
      setForm({ name: "", email: "", phone: "", service: "Bridal", date: "", message: "" });
      sessionStorage.removeItem("rk_selected_look");
      sessionStorage.removeItem("rk_selected_look_image");
      setLook("");
      setLookImage("");
      setSource("form");
      setTimeout(() => setSent(false), 30000);
    } catch (err) {
      setError(errorText(err, "Couldn't send your request — please try again or WhatsApp us."));
    } finally {
      setSending(false);
    }
  };

  const inputCls = "w-full px-4 py-3 rounded-xl border border-[#F1DCE3] bg-[#FBFAF7] text-[#4A2530] text-base focus:outline-none focus:border-[#E62E6B] focus:ring-2 focus:ring-[#E62E6B]/15 transition-all";
  const contactRow = "flex items-center gap-4 group";
  const iconBox = "w-12 h-12 rounded-2xl bg-[#FBE9F0] flex items-center justify-center text-[#C8215A] group-hover:bg-[#E62E6B] group-hover:text-white transition-colors";

  return (
    <section id="contact" className="relative bg-[#F4F1EA] py-20 md:py-32 scroll-mt-20" data-testid="contact-section">
      <div className="max-w-[1320px] mx-auto px-5 sm:px-6 md:px-10 grid lg:grid-cols-[1fr_1.2fr] gap-10 lg:gap-12">
        <Reveal className="min-w-0">
          <span className="font-mono text-[11px] tracking-[0.28em] uppercase text-[#C8215A]">Get in touch</span>
          <h2 className="font-display text-[#4A2530] text-4xl sm:text-5xl lg:text-6xl leading-tight mt-4 sm:mt-5">Let's talk about your date</h2>
          <p className="mt-5 sm:mt-6 text-sm sm:text-base text-[#5C4E52] leading-relaxed max-w-md">Tell us about your event: Bridal/Non-Bridal, Date/Venue/Location, Event Timing & No. of People who require our assistance, and anything else relevant. We shall revert back and let you know our availability with our best quote. You can simply reach us on a WhatsApp call for a quick response.</p>

          <div className="mt-8 sm:mt-9 space-y-5">
            <a href={`tel:${brand.phone.replace(/\s/g, "")}`} className={contactRow} data-testid="contact-phone-link">
              <span className={iconBox}><Phone size={20} /></span>
              <div><div className="font-mono text-[10px] uppercase tracking-wider text-[#6E6266]">Phone</div><div className="text-[#4A2530] group-hover:text-[#C8215A] transition-colors">{brand.phone}</div></div>
            </a>
            <div className={contactRow}>
              <span className={iconBox}><MapPin size={20} /></span>
              <div><div className="font-mono text-[10px] uppercase tracking-wider text-[#6E6266]">Studio</div><div className="text-[#4A2530]">{brand.location}</div></div>
            </div>
            <a href={brand.instagramUrl} target="_blank" rel="noreferrer" className={contactRow} data-testid="contact-instagram-link">
              <span className={iconBox}><Instagram size={20} /></span>
              <div><div className="font-mono text-[10px] uppercase tracking-wider text-[#6E6266]">Instagram</div><div className="text-[#4A2530] group-hover:text-[#C8215A] transition-colors break-all">{brand.instagram}</div></div>
            </a>
            <a href={`mailto:${brand.email}`} className={contactRow} data-testid="contact-email-link">
              <span className={iconBox}><Mail size={20} /></span>
              <div><div className="font-mono text-[10px] uppercase tracking-wider text-[#6E6266]">Email</div><div className="text-[#4A2530] group-hover:text-[#C8215A] transition-colors break-all">{brand.email}</div></div>
            </a>
          </div>

          <div className="mt-8 sm:mt-9 flex flex-col sm:flex-row sm:flex-wrap gap-3">
            {showBooking && <button type="button" onClick={() => openBooking()} className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#D6245F] text-white font-medium hover:bg-[#C81F57] hover:-translate-y-0.5 transition-all shadow-lg shadow-[#E62E6B]/25 w-full sm:w-auto" data-testid="contact-book-slot-btn"><CalendarCheck size={18} /> Book Your Slot</button>}
            <a href={brand.whatsappUrl} target="_blank" rel="nofollow noreferrer" className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full bg-[#25D366] text-white font-medium hover:bg-[#1eb959] hover:-translate-y-0.5 transition-all w-full sm:w-auto" data-testid="contact-whatsapp-btn"><FaWhatsapp size={18} /> Chat on WhatsApp</a>
            <a href={`tel:${brand.phone.replace(/\s/g, "")}`} className="inline-flex items-center justify-center gap-2 px-6 py-3.5 rounded-full border border-[#E62E6B] text-[#C8215A] font-medium hover:bg-[#D6245F] hover:text-white transition-colors w-full sm:w-auto" data-testid="contact-call-btn"><Phone size={18} /> Call now</a>
          </div>

          <div className="mt-8 sm:mt-9 space-y-5">
            <BookMeCompact onBook={() => document.querySelector('[data-testid="contact-name-input"]')?.focus()} />
            <Availability />
          </div>
        </Reveal>

        <Reveal delay={0.15} className="min-w-0">
          <TiltCard max={3} lift={false} glare={false} className="bg-white rounded-3xl p-6 sm:p-8 md:p-10 border border-[#F1DCE3] shadow-[0_30px_80px_-40px_rgba(230,46,107,0.45)]">
            {sent && <div className="mb-5 flex items-center gap-2 bg-[#EAF7EF] text-[#1c7a45] px-4 py-3 rounded-xl text-sm" data-testid="contact-success"><Check size={16} className="shrink-0" /> <span className="flex-1">Thank you! Your request has been received. We'll reach out shortly.</span>{waText && <a href={waLink(waText)} target="_blank" rel="noreferrer" className="shrink-0 inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-[#25D366] text-white text-xs font-medium" data-testid="contact-whatsapp"><FaWhatsapp size={14} /> Send on WhatsApp</a>}</div>}
            {error && <div className="mb-5 flex items-center gap-2 bg-[#FBE9F0] text-[#C81F57] px-4 py-3 rounded-xl text-sm" data-testid="contact-error"><X size={16} /> {error}</div>}
            {look && (
              <div className="mb-5 flex items-center justify-between gap-2 bg-[#FBE9F0] text-[#4A2530] px-4 py-3 rounded-xl text-sm" data-testid="contact-look-chip">
                <span className="flex items-center gap-2">{lookImage ? <img src={imgUrl(lookImage)} alt={look} className="w-10 h-10 rounded-lg object-cover border border-white" data-testid="contact-look-thumb" /> : <Sparkles size={15} className="text-[#C8215A]" />} Booking look: <span className="font-semibold">{look}</span></span>
                <button type="button" onClick={() => { sessionStorage.removeItem("rk_selected_look"); sessionStorage.removeItem("rk_selected_look_image"); setLook(""); setLookImage(""); }} className="text-[#6E6266] hover:text-[#C8215A]" aria-label="Remove look" data-testid="contact-look-remove"><X size={15} /></button>
              </div>
            )}
            <div className="mb-6">
              <VoiceEnquiry onResult={({ fields }) => { setForm((f) => ({ ...f, name: fields.name || f.name, phone: fields.phone || f.phone, email: fields.email || f.email, service: fields.service || f.service, date: fields.date || f.date, message: fields.message || f.message })); setSource("voice"); }} />
            </div>
            <form onSubmit={submit} className="space-y-5" data-testid="contact-form">
              <div className="grid sm:grid-cols-2 gap-5">
                <div><label htmlFor="contact-name" className="block text-sm text-[#5C4E52] mb-2">Name</label><input id="contact-name" name="name" value={form.name} onChange={handle} required placeholder="Full name" className={inputCls} data-testid="contact-name-input" /></div>
                <div><label htmlFor="contact-email" className="block text-sm text-[#5C4E52] mb-2">Email *</label><input type="email" id="contact-email" name="email" value={form.email} onChange={handle} required autoComplete="email" title="Enter your email address — we send your enquiry confirmation here" placeholder="you@email.com" className={inputCls} data-testid="contact-email-input" /></div>
              </div>
              <div className="grid sm:grid-cols-2 gap-5">
                <div><label htmlFor="contact-phone" className="block text-sm text-[#5C4E52] mb-2">Mobile number *</label><input id="contact-phone" name="phone" value={form.phone} onChange={handle} required pattern={PHONE_PATTERN} type="tel" inputMode="tel" autoComplete="tel" title="Enter a 10-digit mobile number" placeholder="+91 98XXX XXXXX" className={inputCls} data-testid="contact-phone-input" /></div>
                <div><label htmlFor="contact-service" className="block text-sm text-[#5C4E52] mb-2">Service</label>
                  <select id="contact-service" name="service" value={form.service} onChange={handle} className={inputCls} data-testid="contact-service-select">
                    <optgroup label="Makeup">{["Bridal", "Engagement", "Non-Bridal", "Party", "Groom", "Editorial", "Fashion", "Photo Shoot", "Personal Shopping"].map((s) => <option key={s}>{s}</option>)}</optgroup>
                    <optgroup label="Courses & workshops">{COURSE_SERVICES.map((s) => <option key={s}>{s}</option>)}</optgroup>
                  </select>
                </div>
              </div>
              <div><label htmlFor="contact-date" className="block text-sm text-[#5C4E52] mb-2">Event date</label><input type="date" id="contact-date" name="date" value={form.date} onChange={handle} className={inputCls} data-testid="contact-date-input" /></div>
              <div><label htmlFor="contact-message" className="block text-sm text-[#5C4E52] mb-2">Message</label><textarea id="contact-message" name="message" value={form.message} onChange={handle} rows={4} placeholder="Tell us about your event & vision..." className={`${inputCls} resize-none`} data-testid="contact-message-input" /></div>
              {requireTerms && (
                <label className="flex items-start gap-3 text-sm text-[#5C4E52] cursor-pointer" data-testid="contact-terms-label">
                  <input type="checkbox" checked={agreed} onChange={(e) => setAgreed(e.target.checked)} required className="mt-1 w-4 h-4 accent-[#E62E6B]" data-testid="contact-terms-checkbox" />
                  <span>I agree to the <a href="#booking-terms" onClick={(e) => { e.preventDefault(); scrollToId("booking-terms"); }} className="text-[#C8215A] underline underline-offset-2 hover:text-[#C81F57]" data-testid="contact-terms-link">booking terms & conditions</a>.</span>
                </label>
              )}
              <button type="submit" disabled={sending || (requireTerms && !agreed)} className="w-full py-4 rounded-full bg-[#D6245F] text-white font-medium hover:bg-[#C81F57] transition-colors shadow-xl shadow-[#E62E6B]/30 disabled:opacity-60 inline-flex items-center justify-center gap-2" data-testid="contact-submit-btn">{sending && <Loader2 size={16} className="animate-spin" />} {sending ? "Sending…" : "Send Enquiry"}</button>
            </form>
          </TiltCard>
        </Reveal>
      </div>
    </section>
  );
};

export default Contact;
