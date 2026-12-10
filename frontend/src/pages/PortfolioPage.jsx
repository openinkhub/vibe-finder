import React, { useEffect, useState } from "react";
import { motion, useTransform, useMotionValue, useSpring } from "@/lib/motion";
import { api, imgUrl } from "../lib/api";
import { srcSetFor } from "../lib/img";
import { portfolio as fallback } from "../mock/mock";
import { Reveal } from "../components/fx/Reveal";
import { TiltCard } from "../components/fx/TiltCard";
import { PageShell, PageHero } from "../components/PageShell";
import { SeoIntro } from "../components/SeoIntro";
import { getPage } from "../lib/pages";
import { usePageImage, heroImageAlt, usePageImages, heroFocus } from "../hooks/usePageImages";

const ParallaxGallery = ({ items }) => {
  const mx = useMotionValue(0), my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 60, damping: 20 }), sy = useSpring(my, { stiffness: 60, damping: 20 });
  useEffect(() => {
    const onMove = (e) => { mx.set(e.clientX / window.innerWidth - 0.5); my.set(e.clientY / window.innerHeight - 0.5); };
    const onTilt = (e) => { if (e.gamma == null) return; mx.set(Math.max(-0.5, Math.min(0.5, e.gamma / 60))); my.set(Math.max(-0.5, Math.min(0.5, (e.beta - 45) / 60))); };
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("deviceorientation", onTilt, { passive: true });
    return () => { window.removeEventListener("pointermove", onMove); window.removeEventListener("deviceorientation", onTilt); };
  }, [mx, my]);
  const depths = [60, 25, 90, 40, 70, 20, 50, 85, 35];
  return (
    <section className="relative bg-[#EBE6DB] py-20 md:py-32 overflow-hidden" data-testid="parallax-gallery">
      <div className="max-w-[1320px] mx-auto px-5 sm:px-6 md:px-10">
        <Reveal className="max-w-2xl mb-10 md:mb-14">
          <span className="font-mono text-[11px] tracking-[0.28em] uppercase text-[#C8215A]">Parallax gallery</span>
          <h2 className="font-display text-[#4A2530] text-4xl sm:text-5xl lg:text-6xl leading-tight mt-4">Frames in depth</h2>
          <p className="mt-4 text-sm sm:text-base text-[#5C4E52]">Move your cursor — or tilt your phone — and the contact sheet drifts in layers.</p>
        </Reveal>
        <div className="grid grid-cols-2 md:grid-cols-3 gap-4 md:gap-6" style={{ perspective: 1400 }}>
          {items.map((p, i) => {
            const d = depths[i % depths.length];
            return <ParallaxItem key={p.id || i} p={p} d={d} sx={sx} sy={sy} i={i} />;
          })}
        </div>
      </div>
    </section>
  );
};

const ParallaxItem = ({ p, d, sx, sy, i }) => {
  const x = useTransform(sx, (v) => v * d);
  const y = useTransform(sy, (v) => v * d);
  const rotateY = useTransform(sx, (v) => v * 10);
  const rotateX = useTransform(sy, (v) => -v * 10);
  return (
    <motion.div style={{ x, y, rotateX, rotateY, z: d }} className={`${i % 3 === 1 ? "md:mt-16" : i % 3 === 2 ? "md:-mt-8" : ""}`} data-testid={`parallax-item-${i}`}>
      <TiltCard max={6} className="rounded-2xl overflow-hidden shadow-[0_30px_70px_-30px_rgba(74,37,48,0.45)]">
        <img width="600" height="560" decoding="async" src={imgUrl(p.image)} srcSet={srcSetFor(p.image)} sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw" alt={p.alt_text || p.caption} loading="lazy" style={p.focus ? { objectPosition: p.focus } : undefined} className="rk-photo w-full h-[220px] sm:h-[280px] md:h-[340px] object-cover" />
        <div className="absolute bottom-3 left-3 font-mono text-[10px] text-white bg-[#D6245F]/90 px-2 py-1 rounded">{p.cat} · {p.caption}</div>
      </TiltCard>
    </motion.div>
  );
};

export const PortfolioGallery = ({ limit }) => {
  const [items, setItems] = useState(fallback);
  useEffect(() => { api.get("/content/portfolio").then((r) => { if (r.data?.length) setItems(r.data); }).catch(() => {}); }, []);
  return <ParallaxGallery items={limit ? items.slice(0, limit) : items} />;
};

export default function PortfolioPage() {
  const page = getPage("/portfolio");
  const map = usePageImages();
  const image = usePageImage(page);
  return (
    <PageShell page={page} title="Portfolio">
      <div className="bg-[#F4F1EA]" data-testid="portfolio-page">
        <PageHero eyebrow={page.eyebrow} title={page.heroHeadline} subtitle={page.heroSub} image={image} imageAlt={heroImageAlt(page, map)} imageFocus={heroFocus(page, map)} />
        <SeoIntro page={page} />
        <PortfolioGallery />
      </div>
    </PageShell>
  );
}
