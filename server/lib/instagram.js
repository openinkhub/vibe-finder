// Fetch the full-size photo of a public Instagram post (or reel cover) by its short code,
// using the public embed page. Used to set site images straight from Rekha's Instagram.
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0 Safari/537.36";
const CODE = /^[A-Za-z0-9_-]{5,40}$/;
const unesc = (s) => s.replace(/&amp;/g, "&");

async function imageFromPost(code) {
  if (!CODE.test(String(code || ""))) throw new Error("That is not an Instagram post code");
  const r = await fetch(`https://www.instagram.com/p/${code}/embed/captioned/`, { headers: { "User-Agent": UA, "Accept-Language": "en" } });
  if (!r.ok) throw new Error(`Instagram answered ${r.status}`);
  const html = await r.text();
  const tag = (html.match(/<img[^>]+class="EmbeddedMediaImage"[^>]*>/) || [])[0];
  if (!tag) throw new Error("No photo found in that post (it may be private or removed)");
  const srcset = unesc((tag.match(/srcset="([^"]+)"/) || [])[1] || "");
  const pick = srcset.split(",").map((s) => s.trim().split(/\s+/)).map(([u, w]) => ({ u, w: parseInt(w, 10) || 0 }))
    .filter((o) => o.u && o.w <= 1080).sort((a, b) => b.w - a.w)[0];
  const url = pick ? pick.u : unesc((tag.match(/src="([^"]+)"/) || [])[1] || "");
  if (!/^https:\/\/[^/]+\.(cdninstagram\.com|fbcdn\.net)\//.test(url)) throw new Error("Unexpected image address");
  const img = await fetch(url, { headers: { "User-Agent": UA } });
  if (!img.ok) throw new Error(`Image download failed (${img.status})`);
  return { buffer: Buffer.from(await img.arrayBuffer()), width: pick ? pick.w : 0 };
}

module.exports = { imageFromPost };
