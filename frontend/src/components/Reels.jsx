import React, { useEffect, useState } from "react";
import { srcSetFor } from "../lib/img";
import { Play, Instagram as IgIcon } from "lucide-react";
import { reels as mockReels, brand } from "../mock/mock";
import { Reveal } from "./fx/Reveal";
import { TiltCard } from "./fx/TiltCard";
import { api, imgUrl } from "../lib/api";

const Reels = () => {
  const [items, setItems] = useState(mockReels);

  useEffect(() => {
    api.get("/content/reels").then((r) => { if (r.data?.length) setItems(r.data); }).catch(() => {});
  }, []);

  return (
    <section id="reels" className="relative bg-[#EBE6DB] py-20 md:py-28 scroll-mt-20" data-testid="reels-section">
      <div className="max-w-[1320px] mx-auto px-5 sm:px-6 md:px-10">
        <Reveal className="flex flex-col md:flex-row md:items-end md:justify-between gap-5 md:gap-8 mb-8 md:mb-12">
          <div className="max-w-2xl">
            <span className="font-mono text-[11px] tracking-[0.28em] uppercase text-[#C8215A]">Reels · {brand.instagram}</span>
            <h2 className="font-display text-[#4A2530] text-4xl sm:text-5xl lg:text-6xl leading-tight mt-4 sm:mt-5">Behind the brush with your makeup artist</h2>
            <p className="mt-4 sm:mt-5 text-sm sm:text-base text-[#5C4E52]">Real brides, real looks — straight from Rekha's Instagram. Tap a reel to watch it.</p>
          </div>
          <a href={brand.instagramUrl} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 px-7 py-3.5 rounded-full bg-[#D6245F] text-white font-medium hover:bg-[#C81F57] hover:-translate-y-0.5 transition-all w-fit shrink-0 shadow-lg shadow-[#E62E6B]/25" data-testid="instagram-follow-btn">
            <IgIcon size={18} /> Follow on Instagram
          </a>
        </Reveal>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3 sm:gap-4" style={{ perspective: 1400 }}>
          {items.map((r, i) => (
            <Reveal key={r.id || r.title} delay={i * 0.07} rotate={18}>
              <TiltCard as="a" href={r.url || brand.instagramUrl} target="_blank" rel="noreferrer" aria-label={`Watch reel: ${r.title}`} max={12} className="w-full rounded-2xl overflow-hidden aspect-[9/14] bg-[#FBE9F0] text-left shadow-[0_24px_60px_-30px_rgba(230,46,107,0.55)]" data-testid={`reel-card-${i}`}>
                <img width="400" height="700" loading="lazy" decoding="async" src={imgUrl(r.image)} srcSet={srcSetFor(r.image)} sizes="(min-width: 1024px) 17vw, (min-width: 768px) 33vw, 50vw" alt={r.title} className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                <div className="absolute inset-0 bg-gradient-to-t from-[#E62E6B]/90 via-[#E62E6B]/10 to-transparent" />
                <div className="absolute inset-0 flex items-center justify-center">
                  <span className="w-12 h-12 rounded-full bg-white/90 backdrop-blur flex items-center justify-center text-[#C8215A] group-hover:scale-110 group-hover:bg-[#D6245F] group-hover:text-white transition-all duration-300 shadow-lg" style={{ transform: "translateZ(40px)" }}><Play size={18} className="ml-0.5 fill-current" /></span>
                </div>
                <span className="absolute top-3 right-3 flex items-center gap-1 font-mono text-[10px] text-white bg-[#D6245F]/90 px-2 py-1 rounded"><IgIcon size={11} />{r.time || "Reel"}</span>
                <div className="absolute bottom-0 left-0 p-3 sm:p-4"><div className="font-display text-sm font-semibold text-white leading-snug">{r.title}</div></div>
              </TiltCard>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
};

export default Reels;
