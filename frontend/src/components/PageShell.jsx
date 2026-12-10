import React, { useEffect, useMemo } from "react";
import { PageExtras, extrasFaq } from "./PageExtras";
import { srcSetFor } from "../lib/img";
import { Link, useLocation } from "react-router-dom";
import { ArrowUpRight, Phone, Instagram } from "lucide-react";
import { FaWhatsapp, FaFacebookF, FaXTwitter, FaLinkedinIn } from "react-icons/fa6";
import Navbar from "./Navbar";
import Footer from "./Footer";
import FloatingButtons from "./FloatingButtons";
import { MobileBookBar } from "./MobileBookBar";
import { Reveal } from "./fx/Reveal";
import { TiltCard } from "./fx/TiltCard";
import { brand } from "../mock/mock";
import { authorBio, authorBioShort } from "../content/site";
import { useSeo, useJsonLd } from "./Seo";
import { shortCta } from "../lib/ctaLabel";

export const PageShell = ({ children, title, page, faq }) => {
  useSeo(page);
  const allFaq = useMemo(() => { const extra = extrasFaq(page?.path); return extra.length ? [...(faq || []), ...extra] : faq; }, [faq, page]);
  useJsonLd(page, allFaq);
  useEffect(() => { window.scrollTo(0, 0); if (title && !page) document.title = `${title} · Rekha Krishnamurthy`; }, [title, page]);
  return (
    <div className="bg-[#F4F1EA] min-h-screen">
      <Navbar solid />
      <main id="main" className="pt-24 sm:pt-28">
        {page?.path && page.path !== "/" && (
          <nav aria-label="Breadcrumb" className="max-w-[1320px] mx-auto px-5 sm:px-6 md:px-10 pb-4" data-testid="breadcrumb">
            <ol className="flex flex-wrap items-center gap-1.5 text-xs sm:text-sm text-[#6E6266]">
              <li><Link to="/" className="hover:text-[#C8215A] underline-offset-2 hover:underline">Home</Link></li>
              <li aria-hidden="true">›</li>
              <li aria-current="page" className="text-[#4A2530]">{page.h1 || page.name}</li>
            </ol>
          </nav>
        )}
        {children}{page?.path && <PageExtras path={page.path} />}</main>
      <Footer />
      <FloatingButtons />
      <MobileBookBar />
    </div>
  );
};

// The hero is on screen at once, so it is not faded in: an entrance animation starting from
// opacity 0 delays the largest paint (LCP) until it finishes.
export const PageHero = ({ eyebrow, title, subtitle, image, imageAlt, imageFocus, cta = "Book Your Free Consult", ctaTo = "/contact", onCta }) => (
  <section className="max-w-[1320px] mx-auto px-5 sm:px-6 md:px-10 grid lg:grid-cols-[1.1fr_0.9fr] gap-8 lg:gap-14 items-center pb-12 md:pb-20" data-testid="page-hero">
    <div>
      {eyebrow && <span className="font-mono text-[11px] tracking-[0.28em] uppercase text-[#C8215A]" data-testid="page-eyebrow">{eyebrow}</span>}
      <p className="font-display text-[#4A2530] text-4xl sm:text-5xl lg:text-6xl leading-[1.05] mt-4" data-testid="page-title">{title}</p>
      {subtitle && <p className="mt-5 text-sm sm:text-base text-[#5C4E52] leading-relaxed max-w-xl" data-testid="page-subtitle">{subtitle.split(/\*\*(.+?)\*\*/).map((p, i) => i % 2 === 1 ? <strong key={i} className="font-semibold text-[#4A2530]">{p}</strong> : p)}</p>}
      {onCta
        ? <button type="button" onClick={onCta} aria-label={cta} className="mt-8 inline-flex items-center gap-2 px-5 sm:px-7 py-3 sm:py-3.5 rounded-full bg-[#D6245F] text-white text-sm sm:text-base font-medium hover:bg-[#C81F57] transition-colors shadow-lg shadow-[#E62E6B]/25" data-testid="page-cta"><span className="sm:hidden">{shortCta(cta)}</span><span className="hidden sm:inline">{cta}</span> <ArrowUpRight size={16} /></button>
        : <Link to={ctaTo} aria-label={cta} className="mt-8 inline-flex items-center gap-2 px-5 sm:px-7 py-3 sm:py-3.5 rounded-full bg-[#D6245F] text-white text-sm sm:text-base font-medium hover:bg-[#C81F57] transition-colors shadow-lg shadow-[#E62E6B]/25" data-testid="page-cta"><span className="sm:hidden">{shortCta(cta)}</span><span className="hidden sm:inline">{cta}</span> <ArrowUpRight size={16} /></Link>}
    </div>
    {image && (
      <div>
        <TiltCard max={6} className="rk-photo-frame rounded-[24px] overflow-hidden shadow-[0_30px_80px_-30px_rgba(230,46,107,0.45)]">
          <img width="1000" height="920" fetchPriority="high" decoding="async" src={image} srcSet={srcSetFor(image)} sizes="(min-width: 768px) 50vw, 100vw" alt={imageAlt || title} style={imageFocus ? { objectPosition: imageFocus } : undefined} className="rk-photo w-full h-[300px] sm:h-[380px] md:h-[460px] object-cover" />
        </TiltCard>
      </div>
    )}
  </section>
);

export const AuthorBio = () => {
  const { pathname } = useLocation();
  const linkCls = "text-[#C8215A] underline decoration-[#E62E6B]/40 underline-offset-2";
  // **bold** and [text](https://…) links.
  const parseBold = (text) =>
    text.split(/(\*\*.+?\*\*|\[[^\]]+\]\([^)\s]+\))/).map((p, i) => {
      const b = p.match(/^\*\*(.+)\*\*$/);
      if (b) return <strong key={i} className="font-semibold text-[#4A2530]">{b[1]}</strong>;
      const l = p.match(/^\[([^\]]+)\]\(([^)\s]+)\)$/);
      if (l) return <a key={i} href={l[2]} target="_blank" rel="noopener" className={linkCls}>{l[1]}</a>;
      return p;
    });
  const bioText = pathname === "/about-us" ? authorBio.text : authorBioShort;
  return (
    <Reveal>
      <div className="bg-white rounded-3xl p-6 sm:p-8 border border-[#F1DCE3] flex flex-col sm:flex-row gap-5 sm:gap-7 items-start" data-testid="author-bio">
        <img width="140" height="60" loading="lazy" decoding="async" src={brand.logo} alt="Rekha Krishnamurthy" className="h-12 w-auto shrink-0" />
        <div>
          <div className="font-display text-xl text-[#4A2530]">{authorBio.title}</div>
          <p className="mt-2 text-sm text-[#5C4E52] leading-relaxed">{parseBold(bioText)}</p>
          <div className="mt-4 flex flex-wrap gap-x-5 gap-y-2 text-sm">
            <span className="text-[#5C4E52]">📍 Based in Bangalore</span>
            <a href={`tel:${brand.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1.5 text-[#C8215A]"><Phone size={14} /> {brand.phone}</a>
            <a href={brand.instagramUrl} target="_blank" rel="noreferrer" aria-label="Instagram" title="Instagram" className="inline-flex items-center gap-1.5 text-[#C8215A]"><Instagram size={14} /><span className="sr-only">Rekha on Instagram</span></a>
            <a href={brand.facebookUrl} target="_blank" rel="noreferrer" aria-label="Facebook" title="Facebook" className="inline-flex items-center gap-1.5 text-[#C8215A]"><FaFacebookF size={13} /><span className="sr-only">Rekha on Facebook</span></a>
            <a href={brand.twitterUrl} target="_blank" rel="noreferrer" aria-label="X" title="X" className="inline-flex items-center gap-1.5 text-[#C8215A]"><FaXTwitter size={13} /><span className="sr-only">Rekha on X</span></a>
            <a href={brand.linkedinUrl} target="_blank" rel="noreferrer" aria-label="LinkedIn" title="LinkedIn" className="inline-flex items-center gap-1.5 text-[#C8215A]"><FaLinkedinIn size={13} /><span className="sr-only">Rekha on LinkedIn</span></a>
            <a href={brand.whatsappUrl} target="_blank" rel="nofollow noreferrer" aria-label="WhatsApp" title="WhatsApp" className="inline-flex items-center gap-1.5 text-[#25D366]"><FaWhatsapp size={14} /><span className="sr-only">Chat with Rekha on WhatsApp</span></a>
          </div>
        </div>
      </div>
    </Reveal>
  );
};

export default PageShell;
