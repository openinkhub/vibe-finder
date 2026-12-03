import React from "react";
import { Phone, MapPin, ArrowUpRight, Mail, Clock } from "lucide-react";
import { FaInstagram, FaFacebookF, FaXTwitter, FaLinkedinIn, FaWhatsapp } from "react-icons/fa6";
import { motion } from "@/lib/motion";
import { Link } from "react-router-dom";
import { brand } from "../mock/mock";
import { Reveal } from "./fx/Reveal";
import { footerColumns } from "../lib/pages";

const socialLinks = [
  { key: "instagram", href: brand.instagramUrl, icon: FaInstagram, label: "Instagram" },
  { key: "facebook", href: brand.facebookUrl, icon: FaFacebookF, label: "Facebook" },
  { key: "twitter", href: brand.twitterUrl, icon: FaXTwitter, label: "X (Twitter)" },
  { key: "linkedin", href: brand.linkedinUrl, icon: FaLinkedinIn, label: "LinkedIn" },
];

const Col = ({ title, children, delay = 0, className = "" }) => (
  <Reveal delay={delay} className={className}>
    <p className="font-mono text-[10px] tracking-[0.24em] uppercase text-[#6E6266] mb-5">{title}</p>
    <ul className="space-y-3">{children}</ul>
  </Reveal>
);

const Footer = () => {
  const li = "text-[#4A2530] hover:text-[#C8215A] hover:translate-x-1 inline-block transition-all text-sm";

  return (
    <footer className="relative bg-[#FBE9F0] text-[#4A2530] overflow-hidden" data-testid="footer">
      <div className="h-1.5 bg-[#E62E6B]" />
      <div className="absolute -top-32 -right-24 w-[380px] h-[380px] rounded-full bg-[#E62E6B]/15 blur-3xl" />
      <div className="relative max-w-[1320px] mx-auto px-5 sm:px-6 md:px-10 pt-14 sm:pt-20 pb-24 sm:pb-10">
        <div className="grid grid-cols-2 lg:grid-cols-12 gap-6 sm:gap-10 lg:gap-8">
          <Reveal className="col-span-2 lg:col-span-4">
            <Link to="/" className="inline-block" data-testid="footer-logo-link" aria-label="Rekha Krishnamurthy Makeup & Academy">
              <motion.img width="311" height="133" src={brand.logo} alt="Rekha Krishnamurthy Makeup & Academy" className="h-12 sm:h-14 w-auto" whileHover={{ rotateY: 12, scale: 1.04 }} transition={{ type: "spring", stiffness: 240, damping: 18 }} style={{ transformPerspective: 600 }} />
            <span className="sr-only">Rekha Krishnamurthy Makeup & Academy home</span>
            </Link>
            <p className="mt-6 text-sm sm:text-base text-[#5C4E52] leading-relaxed max-w-sm">Bridal, party & editorial makeup that reads flawless on camera and feels effortless in person. Serving brides across Bangalore.</p>
            <a href={brand.siteUrl} className="mt-5 inline-flex items-center gap-1.5 text-sm font-medium text-[#C8215A] hover:gap-2.5 transition-all" data-testid="footer-site-link">rekhakrishnamurthy.com <ArrowUpRight size={15} /></a>
            <ul className="mt-6 space-y-3">
              <li className="flex items-center gap-3 text-sm"><Phone size={16} className="text-[#C8215A]" /><a href={`tel:${brand.phone.replace(/\s/g, "")}`} className="hover:text-[#C8215A]">{brand.phone}</a></li>
              <li className="flex items-center gap-3 text-sm"><MapPin size={16} className="text-[#C8215A]" /><span>{brand.location}</span></li>
              <li className="flex items-center gap-3 text-sm"><MapPin size={16} className="text-[#C8215A]" /><a href="https://share.google/nu7HoWg5cktHMEnHr" target="_blank" rel="noreferrer" className="hover:text-[#C8215A]" data-testid="footer-locate-google-link">Locate us on Google</a></li>
              <li className="flex items-center gap-3 text-sm"><FaWhatsapp size={16} className="text-[#25D366] shrink-0" /><a href={brand.whatsappUrl} target="_blank" rel="nofollow noreferrer" className="hover:text-[#25D366]">Chat on WhatsApp</a></li>
              <li className="flex items-center gap-3 text-sm"><Mail size={16} className="text-[#C8215A] shrink-0" /><a href={`mailto:${brand.email}`} className="hover:text-[#C8215A] break-all">{brand.email}</a></li>
              <li className="flex items-center gap-3 text-sm"><Clock size={16} className="text-[#C8215A] shrink-0" /><span>Open daily, 9:00 AM – 9:00 PM</span></li>
            </ul>
            <div className="mt-6 flex items-center gap-3" data-testid="footer-social-icons">
              {socialLinks.map(({ key, href, icon: Icon, label }) => (
                <a
                  key={key}
                  href={href}
                  target="_blank"
                  rel="noreferrer"
                  aria-label={label}
                  data-testid={`footer-social-${key}`}
                  className="w-9 h-9 flex items-center justify-center rounded-full bg-white border border-[#F1DCE3] text-[#4A2530] hover:bg-[#D6245F] hover:text-white hover:-translate-y-0.5 transition-all"
                >
                  <Icon size={15} />
                  <span className="sr-only">{label}</span>
                </a>
              ))}
            </div>
          </Reveal>
          {footerColumns.map((c, i) => (
            <Col key={c.title} title={c.title} delay={0.05 * (i + 1)} className="lg:col-span-2">
              {c.items.map((p) => <li key={p.path}><Link to={p.path} className={li} data-testid={`footer-${c.title.toLowerCase().replace(/\s+/g, "-")}-${p.path.slice(1)}`}>{p.name}</Link></li>)}
            </Col>
          ))}
        </div>

        <div className="mt-8 pt-6 border-t border-[#E62E6B]/20 flex flex-col md:flex-row items-center justify-between gap-3 text-center">
          <p className="font-mono text-xs text-[#6E6266]">© {new Date().getFullYear()} Rekha Krishnamurthy. All rights reserved.</p>
          <div className="flex items-center gap-4 font-mono text-xs text-[#6E6266]">
            <span>Bridal · HD · Airbrush · Self-Grooming</span>
            <button type="button" onClick={() => window.rkCookieSettings && window.rkCookieSettings()} className="underline underline-offset-2 hover:text-[#C8215A]" data-testid="footer-cookie-settings">Cookie settings</button>
          </div>
        </div>
      </div>
    </footer>
  );
};

export default Footer;
