// Vendor guest posts: approved Markdown files in server/data/guest-posts are imported into the
// blog by an admin (POST /api/blog/import-guest-posts). Each file's front matter carries the post
// fields, its publish date, the vendor's details (kept in `guest_outreach` for the intro emails,
// never on the public post) and `image_from` — a site page whose photo becomes the featured image.
const fs = require("fs");
const path = require("path");
const { getDb, uuid, nowIso } = require("./core");
const { resolveSafe, storeProcessedImage } = require("./storage");

const DIR = path.join(__dirname, "..", "data", "guest-posts");

function parse(file) {
  const raw = fs.readFileSync(path.join(DIR, file), "utf8").replace(/\r/g, "");
  const m = raw.match(/^---\n([\s\S]*?)\n---\n([\s\S]*)$/);
  if (!m) throw new Error(`${file}: missing front matter`);
  const meta = {};
  for (const line of m[1].split("\n")) {
    const i = line.indexOf(":");
    if (i > 0) meta[line.slice(0, i).trim()] = line.slice(i + 1).trim();
  }
  return { file, meta, body: m[2].trim() };
}

const list = () => (fs.existsSync(DIR) ? fs.readdirSync(DIR).filter((f) => f.endsWith(".md")).sort() : []);

// Featured image = the photo shown on another page of the site (re-encoded as a new blog image).
async function imageFor(pagePath) {
  const doc = await getDb().collection("page_images").findOne({ path: pagePath });
  if (!doc || !doc.image || !doc.image.startsWith("/api/files/")) throw new Error(`No uploaded photo on ${pagePath}`);
  const buf = await fs.promises.readFile(resolveSafe(decodeURIComponent(doc.image.slice("/api/files/".length))));
  return storeProcessedImage(buf, "blog", 1600, 100 * 1024, 300);
}

async function importAll({ only, dryRun } = {}) {
  const posts = getDb().collection("blog_posts");
  const out = [];
  for (const file of list()) {
    const { meta, body } = parse(file);
    if (only && !only.includes(meta.slug)) continue;
    if (!meta.slug || !meta.title || !meta.publish_date) { out.push({ file, status: "skipped: needs slug, title and publish_date" }); continue; }
    if (await posts.findOne({ slug: meta.slug })) { out.push({ file, slug: meta.slug, status: "exists" }); continue; }
    if (dryRun) { out.push({ file, slug: meta.slug, status: "would import", publish_date: meta.publish_date }); continue; }
    try {
      const featured_image = await imageFor(meta.image_from);
      const now = nowIso();
      const doc = {
        id: uuid(), slug: meta.slug, title: meta.title.slice(0, 150),
        meta_title: (meta.meta_title || meta.title).slice(0, 70), meta_description: (meta.meta_description || meta.excerpt || "").slice(0, 160),
        focus_keyword: (meta.focus_keyword || "").slice(0, 80), category: (meta.category || "Wedding Guides").slice(0, 40),
        excerpt: (meta.excerpt || "").slice(0, 300), key_takeaway: (meta.key_takeaway || "").slice(0, 400), body, faqs: [],
        interlink_url: (meta.interlink_url || "").slice(0, 200), alt_text: (meta.alt_text || meta.title).slice(0, 150),
        author: "Rekha Krishnamurthy", publish_date: meta.publish_date, featured_image, order: 0, guest_post: true, created_at: now, updated_at: now,
      };
      await posts.insertOne({ ...doc });
      await getDb().collection("guest_outreach").updateOne({ slug: meta.slug }, { $set: {
        slug: meta.slug, title: doc.title, publish_date: meta.publish_date, vendor: meta.vendor || "", vendor_url: meta.vendor_url || "",
        email: (meta.vendor_email || "").toLowerCase(), instagram_only: /instagram\.com/i.test(meta.vendor_url || ""), category: meta.vendor_category || "", updated_at: now,
      }, $setOnInsert: { created_at: now, emailed_at: null } }, { upsert: true });
      out.push({ file, slug: meta.slug, status: "imported", publish_date: meta.publish_date });
    } catch (e) {
      out.push({ file, slug: meta.slug, status: `error: ${e.message}` });
    }
  }
  require("./relatedPosts").clearRelated();
  return out;
}

module.exports = { importAll, list, parse };
