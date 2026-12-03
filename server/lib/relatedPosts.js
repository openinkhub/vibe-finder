// "Related articles" for a blog post: posts on the same topic plus the previous and next post by
// date. Every post then gets several links from other posts (not only from the /blog list), which
// helps search engines find and value it.
const { getDb } = require("./core");
const { LIVE } = require("./blogSeo");

const STOP = new Set("a an and the in for of to on with your you how what why which is are vs or at by from as be can do does best guide tips complete practical beginners beginner bangalore bengaluru karnataka india 2026 2027 makeup".split(" "));
const words = (t) => new Set(String(t || "").toLowerCase().replace(/[^a-z0-9\s-]/g, " ").split(/[\s-]+/).filter((w) => w.length > 2 && !STOP.has(w)));

let cache = null;
async function livePosts() {
  if (cache && Date.now() - cache.t < 5 * 60 * 1000) return cache.list;
  const list = await getDb().collection("blog_posts").find(LIVE(), { projection: { _id: 0, slug: 1, title: 1, category: 1, focus_keyword: 1, publish_date: 1 } }).sort({ publish_date: -1, slug: 1 }).toArray();
  cache = { t: Date.now(), list };
  return list;
}
const clearRelated = () => { cache = null; };

async function relatedFor(post, n = 4) {
  if (!post) return [];
  const all = await livePosts();
  const mine = words(`${post.title} ${post.focus_keyword}`);
  const scored = all.filter((p) => p.slug !== post.slug).map((p) => {
    const theirs = words(`${p.title} ${p.focus_keyword}`);
    let shared = 0;
    for (const w of theirs) if (mine.has(w)) shared += 1;
    const score = shared / Math.max(1, Math.min(mine.size, theirs.size)) + (p.category && p.category === post.category ? 0.35 : 0);
    return { p, score };
  }).sort((a, b) => b.score - a.score || String(b.p.publish_date).localeCompare(String(a.p.publish_date)));
  const picked = scored.slice(0, n).map((x) => x.p);
  // Previous and next post by date, so every post is linked from its neighbours too.
  const i = all.findIndex((p) => p.slug === post.slug);
  for (const p of [all[i - 1], all[i + 1]]) if (i >= 0 && p && !picked.some((x) => x.slug === p.slug)) picked.push(p);
  return picked.map((p) => ({ slug: p.slug, title: p.title, category: p.category || "" }));
}

module.exports = { relatedFor, clearRelated };
