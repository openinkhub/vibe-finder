// Bangalore wedding vendor guide, shown on the Bangalore city, area, bridal and guide pages.
// Each vendor: [name, own website or official Instagram, zone, [three descriptions]].
// Every page picks its own mix of descriptions and its own order (nearest zones first), so the
// pages do not repeat each other word for word. Rekha is not affiliated with any of these vendors.
// Zones: S = South, N = North, C = Central, E = East, "" = works across the city.
const IG = (h) => `https://www.instagram.com/${h}/`;

export const VENDOR_CATEGORIES = [
  { key: "venues", title: "Wedding Venues", list: [
    ["The Tamarind Tree", "https://www.thetamarindtree.in/", "S", [
      "Old-world venue off Kanakapura Road with stone buildings and garden spaces; a top pick for South Indian weddings.",
      "Kanakapura Road venue built in an old village style, with courtyards and gardens that suit a muhurtham by day.",
      "Rustic, heritage-look grounds in South Bangalore, so it works well for temple-style rituals and small receptions.",
    ]],
    ["Jayamahal Palace Hotel", "https://www.jayamahalpalace.com/", "C", [
      "Old palace hotel near Cantonment with wide lawns, so it suits big evening parties near the city centre.",
      "Central hotel set in a palace with large green lawns; easy for guests to reach from most parts of the city.",
      "Palace hotel close to Cantonment station, also a good choice when you need a big lawn for a large guest list.",
    ]],
    ["Aura by Area 83", "https://www.area83.in/", "S", [
      "Lawn, glasshouse and lakeside spaces on Bannerghatta Road for outdoor day and evening functions.",
      "Bannerghatta Road venue with a glasshouse and a lake view, so it suits sundown sangeets and garden weddings.",
      "Open-air lawns and a glass hall in South Bangalore; good for couples who want a green, outdoor setting.",
    ]],
    ["The Leela Bhartiya City", "https://www.theleela.com/the-leela-bhartiya-city-bengaluru/weddings", "N", [
      "Five-star hotel in North Bengaluru with ballrooms and lawns; it also has rooms for out-of-town guests.",
      "North Bengaluru hotel with grand halls, so you can host the wedding and house your guests in one place.",
      "Five-star choice near the airport side of the city, with ballrooms for big receptions and rooms on site.",
    ]],
    ["The King's Meadows", "https://www.thekingsmeadows.com/", "N", [
      "Vidyaranyapura venue with open lawns, a big indoor hall and banquet halls under one roof.",
      "North Bangalore venue that has both lawns and indoor halls, so a rain plan is built in.",
      "Large Vidyaranyapura grounds with lawns and halls, so all your functions can stay at one address.",
    ]],
  ] },
  { key: "photo", title: "Wedding Photos and Films", list: [
    ["Artsylens", "https://www.artsylens.co.in/", "", [
      "Candid wedding photos and films; they also cover every function, from haldi to the last dance.",
      "Photo and film team known for candid moments, so the album feels like your day as it happened.",
      "Covers each wedding function with both photos and film; a popular, well-reviewed team in the city.",
    ]],
    ["The Richie Films", "https://www.richiefilms.com/", "", [
      "Wedding photos, but with a strong focus on short highlight films.",
      "Team best known for its short wedding films, plus full photo coverage of the day.",
      "Choose them if a movie-style highlight film matters as much to you as the photos.",
    ]],
    ["Israni Photography", "https://www.israniphotography.com/", "", [
      "Candid and traditional wedding coverage; also offers pre-wedding shoots.",
      "Mixes posed family photos with candid shots, and also shoots pre-wedding sessions.",
      "Great for families who want both the classic group photos and candid frames.",
    ]],
    ["Pixel Stream Studios", "https://www.pixelstream.in/", "", [
      "Photo and film team for weddings; also does couple shoots.",
      "Wedding photo and video crew that can also plan your couple shoot before the big day.",
      "Covers weddings with photos and film, so you can book one team for both.",
    ]],
    ["Artistic Pictures", "https://www.artisticpicturesproduction.com/", "", [
      "Wedding photos and films, so the result feels real and unposed.",
      "Photo and film team that keeps things natural, with few staged poses.",
      "Suits couples who want an easy, story-style record of the day rather than stiff poses.",
    ]],
  ] },
  { key: "decor", title: "Wedding Décor", list: [
    ["Melting Flowers", "https://www.meltingflowers.com/", "C", [
      "Wilson Garden floral studio known for fresh-flower mandaps and stage décor.",
      "Flower studio in Wilson Garden; ask them for fresh-flower mandaps, stages and entrances.",
      "Long-known name for flower décor, so a good pick if you want a mandap made of fresh blooms.",
    ]],
    ["Unique Events", "https://www.theuniqueevents.com/", "", [
      "Simple, neat wedding setups, so each one fits the couple's taste.",
      "Décor team that keeps setups clean and personal rather than loud.",
      "Works well for couples who want calm, tidy décor that is planned around their own taste.",
    ]],
    ["Just Rajanish Fusion Flowers", IG("justrajanishfusionflowers"), "C", [
      "Flower design team for mandap and stage décor; also dresses the venue.",
      "Flower designers for mandaps, stages and the rest of the venue.",
      "Ask them for flower-led décor, from the mandap to the entrance.",
    ]],
    ["Decor by Aditya", IG("decorbyaditya"), "", [
      "Décor for weddings and also home functions, from mandaps to entrance styling.",
      "Handles both venue weddings and smaller home functions such as pooja or haldi.",
      "Useful when part of the wedding happens at home, since they also style home functions.",
    ]],
    ["Kraftstar Management", "https://www.kraftstarmanagement.com/", "", [
      "Event décor and stage setups for functions such as sangeets and evening parties.",
      "Stage and décor team for sangeets and evening parties, with lights and props.",
      "Handy for big stage setups, so look at them for a sangeet or an evening party.",
    ]],
  ] },
  { key: "mehendi", title: "Mehendi Artists", list: [
    ["Shah Mehandi Arts", IG("shahmehandiart_official"), "", [
      "Bridal and guest mehendi team that visits homes and venues across Bangalore.",
      "Mehendi team that can cover the bride and many guests at your home or venue.",
      "Book them when you need several artists at once for a busy mehendi day.",
    ]],
    ["Pushpa Mehndi Arts", "https://www.pushpamehndiarts.com/", "", [
      "Bridal mehndi, such as fine full-hand and feet designs.",
      "Known for fine bridal designs that cover the full hands and feet.",
      "A fit for brides who want a full, detailed bridal mehndi.",
    ]],
    ["Laxman Mehendi Artist", IG("laxman_bridalmehndiartist"), "E", [
      "Indiranagar-based artist for bridal mehendi; also does mothers and sisters.",
      "Bridal mehendi artist in Indiranagar who can also cover close family.",
      "East Bangalore artist for the bride's mehendi and the family's too.",
    ]],
    ["Arun Mehandi Art", IG("arun_mehandi_art_123"), "", [
      "Bridal and party mehendi in both classic and modern patterns.",
      "Does classic bridal mehendi and also lighter modern designs for guests.",
      "Choose him for a mix of old-style and modern patterns.",
    ]],
    ["Suraj Mehandi Artist", IG("suraj.mehandi_artist"), "S", [
      "South Bangalore mehendi artist for brides and the women in their homes.",
      "Arekere-based artist for bridal mehendi and family members.",
      "Handy for South Bangalore homes, since he is based near Arekere.",
    ]],
  ] },
  { key: "food", title: "Caterers", list: [
    ["Sri Hariharasuta Caterers", IG("sri_hariharasutacaterers"), "", [
      "Classic South Indian wedding meals, such as banana-leaf service.",
      "Caterer for South Indian wedding feasts served on banana leaves.",
      "Ideal pick for a muhurtham lunch with full South Indian dishes.",
    ]],
    ["The BBQ Catering Company", "https://www.thebbqcatering.com/", "", [
      "Live grill counters for sangeets and evening parties.",
      "Brings live barbecue counters to sangeets and evening parties.",
      "Pick them when you want food cooked live in front of guests.",
    ]],
    ["Barbeque Nation", "https://www.barbequenation.com/", "", [
      "The grill chain also caters weddings with live-grill menus.",
      "Known grill chain that also takes wedding and party orders.",
      "A familiar name for grill menus, so it suits a relaxed evening function.",
    ]],
    ["The Creative Kitchen", "https://www.thecreativekitchen.co.in/", "S", [
      "Jayanagar kitchen that cooks many cuisines for weddings and parties.",
      "Jayanagar caterer with menus from many regions for weddings and parties.",
      "South Bangalore kitchen for mixed menus, so both families find dishes they love.",
    ]],
    ["Ashirwad Caterers", IG("ashirwadcaterersofficial"), "N", [
      "Sahakar Nagar team for wedding meals.",
      "North Bangalore caterer based in Sahakar Nagar for wedding meals.",
      "Handy for North Bangalore venues, since they are based in Sahakar Nagar.",
    ]],
  ] },
  { key: "planners", title: "Wedding Planners", list: [
    ["Bowtie Hospitality", "https://www.bowtiehospitality.in/", "", [
      "Full wedding planning, from venue and vendors to guest care.",
      "Planner that handles the venue, vendors and guests, so the family can relax.",
      "Helpful when you want one team to run the whole wedding for you.",
    ]],
    ["Oh Yes Events", "https://www.ohyesevents.com/", "", [
      "Wedding planning and décor for city weddings, and also for weddings out of town.",
      "Plans weddings in Bangalore and also away from the city.",
      "Look at them if you may take the wedding out of town.",
    ]],
    ["Poonam Mayank Sharma", "https://www.poonammayanksharma.co.in/", "", [
      "Wedding planner and flower designer behind Flowers by Design.",
      "Planner who also designs flower décor, under the name Flowers by Design.",
      "Helpful when you want planning and flower décor from the same person.",
    ]],
    ["Shobha Creations", "https://www.shobhacreations.in/", "", [
      "Planning and décor for classic weddings and home functions.",
      "Plans classic weddings and also smaller functions held at home.",
      "Suits families who want a classic, ritual-first wedding plan.",
    ]],
    ["Bling It On", "https://www.blingiton.in/", "", [
      "Wedding planning and design with a focus on themed weddings.",
      "Planner for couples who want a clear theme running through each function.",
      "Pick them if you want a themed wedding with matching design across events.",
    ]],
  ] },
  { key: "wear", title: "Bridal Wear", list: [
    ["Mysore Saree Udyog", "https://www.mysoresareeudyog.com/", "C", [
      "Long-running silk saree house, a go-to for Kanjeevaram and Mysore silk bridal sarees.",
      "Old silk saree store for Kanjeevaram and Mysore silk wedding sarees.",
      "Visit them for the muhurtham saree, since silk sarees are their speciality.",
    ]],
    ["Roopali Bhakthavatsala", IG("roopalibofficial"), "", [
      "Bangalore label for bridal and party wear.",
      "Local designer label for wedding and party outfits.",
      "Bangalore designer to see for bridal and event wear.",
    ]],
    ["Ela by Jisha", IG("ela_by_jisha"), "", [
      "Made-to-measure bridal wear such as sarees, lehengas, anarkalis and gowns.",
      "Stitches bridal outfits to your size, from lehengas to gowns.",
      "Helpful when you want an outfit made to measure for each function.",
    ]],
    ["Seema Singh Design Studio", "https://www.seemasinghdesignstudio.com/", "", [
      "Design studio for bridal lehengas and party outfits.",
      "Studio for bridal lehengas and outfits for the sangeet and reception.",
      "Look here for lehengas and evening outfits.",
    ]],
    ["Elan Design Studio", "https://www.elandesignstudio.in/", "C", [
      "Commercial Street boutique for couture bridal gowns and dresses.",
      "Boutique on Commercial Street for bridal gowns and dresses.",
      "Central Bangalore store to visit if you plan to wear a gown.",
    ]],
  ] },
  { key: "jewels", title: "Bridal Jewellery", list: [
    ["Ravi's Wedding Collection", IG("raviswedding"), "E", [
      "Store for bridal jewellery sets; it also stocks wedding add-ons.",
      "Shop for bridal sets and other wedding add-ons.",
      "One stop for bridal jewellery sets and small wedding extras.",
    ]],
    ["Pihtara Jewels", "https://www.pihtarajewels.com/", "", [
      "Bangalore label for bridal and festive jewellery.",
      "Local label for wedding and festival jewellery.",
      "Bangalore brand to see for bridal and festive pieces.",
    ]],
    ["Tarinika", "https://www.tarinika.in/", "", [
      "Online brand for antique-finish and temple-style jewellery.",
      "Shop online for temple-style and antique-look pieces.",
      "Strong choice for temple-style sets at a lower cost than gold.",
    ]],
    ["Reia Diamonds", "https://reia.diamonds/", "S", [
      "Lab-grown diamond jewellery with custom bridal and engagement pieces; flagship in Jayanagar.",
      "Jayanagar store for lab-grown diamond rings and bridal sets made to order.",
      "Look here for engagement rings and custom bridal pieces in lab-grown diamonds.",
    ]],
    ["Regal Jewellers", "https://www.regaljewellers.net/", "", [
      "Long-running Bangalore jeweller with a classic bridal gold range.",
      "Old Bangalore jeweller for classic bridal gold.",
      "Great for traditional gold sets for the muhurtham.",
    ]],
  ] },
  { key: "cards", title: "Wedding Cards and Invites", list: [
    ["Euphoria Calls", IG("euphoriacalls"), "", [
      "Bespoke wedding cards and matching paper goods.",
      "Makes custom wedding cards plus matching paper items.",
      "Pick them for one-of-a-kind cards designed around your wedding.",
    ]],
    ["Blessed Days", IG("blesseddaysinvites"), "S", [
      "South Bangalore studio for printed and phone invites; also does gift boxes and hampers.",
      "Makes printed cards and phone invites, and also gift boxes.",
      "South Bangalore team for cards, e-invites and hampers in one order.",
    ]],
    ["Art by Rachana", IG("art.by.rachana"), "", [
      "Illustrated invites, couple portraits and save-the-dates.",
      "Hand-drawn invites and couple portraits.",
      "Choose her for a drawn, artistic invite or a save-the-date.",
    ]],
    ["King of Cards", "https://kingofcards.in/", "", [
      "Bangalore maker of classic printed wedding cards, so you can order online.",
      "Order classic printed wedding cards online from this Bangalore maker.",
      "Works well for traditional printed cards in bulk.",
    ]],
    ["Invitations Redefined", IG("invitationsredefined"), "", [
      "Phone-friendly invites such as e-invites, video invites and save-the-dates.",
      "Makes e-invites and video invites to share on the phone.",
      "Handy for invites you send on WhatsApp.",
    ]],
  ] },
  { key: "music", title: "DJs and Music", list: [
    ["DJ Hemanth", IG("djhemanthofficial"), "", [
      "Bollywood and Bhangra sets for sangeets and evening parties; also brings live dhol on request.",
      "Plays Bollywood and Bhangra for sangeets, and can add a live dhol.",
      "A fit for a high-energy sangeet, with dhol on request.",
    ]],
    ["Shine HVK", IG("shine_hvk"), "", [
      "DJ since 2006 mixing Bollywood, house and chart music for weddings.",
      "Wedding DJ since 2006 who mixes Bollywood with chart music.",
      "Long-time DJ for weddings, with a mix of Bollywood and dance music.",
    ]],
    ["DJ Jasmeet", IG("djjasmeet"), "", [
      "Long-time dance-music DJ and radio host; also a good fit for large parties.",
      "Well-known Bangalore DJ and radio host for big wedding parties.",
      "Pick him for a large crowd that wants Bollywood dance music.",
    ]],
    ["DJ TT", IG("djttindia"), "", [
      "Long-time Bangalore DJ with hundreds of weddings and corporate events behind him.",
      "Bangalore DJ who has played hundreds of weddings.",
      "Seasoned DJ for weddings and receptions across the city.",
    ]],
  ] },
];

// Per page: where the list is "near", zones to list first, and the page's own intro.
export const VENDOR_PAGES = {
  "/premium-south-indian-bridal-makeup-karnataka": { near: "Bangalore", zones: [], intro: [
    "Planning a Bangalore wedding means booking far more than makeup. So here is a short list of well-reviewed local venues, photo teams, décor teams, mehendi artists, caterers, planners, bridal wear, jewellers, card makers and DJs, with a link to each one's own site or official page.",
  ] },
  "/bridal-makeup-artist-bangalore": { near: "Bangalore", zones: [], intro: [
    "Once your bridal makeup is booked, the next step is the rest of the team. This list covers the vendors brides ask Rekha about most, from venues to DJs, each with a link to their own site.",
  ] },
  "/bridal-makeup-Bangalore": { near: "Bangalore", zones: [], intro: [
    "This planning guide would not be complete without the other people on your wedding team. So here are trusted local names in ten categories. Book the venue and photographer first, since good ones fill up months ahead.",
  ] },
  "/bridal-makeup-bangalore": { near: "Bangalore", zones: [], intro: [
    "Makeup is one part of the day; however, most families also need a venue, photos, food and music. Here is a quick list of local vendors in each category, with links to their own pages.",
  ] },
  "/best-bridal-makup-artist-in-bangalore": { near: "Bangalore", zones: [], intro: [
    "The same shortlisting method works for every vendor: look at real work, read reviews and compare what is included. To start, here are well-reviewed Bangalore vendors in ten categories.",
  ] },
  "/bridal-makeup-hsr-layout": { near: "HSR Layout", zones: ["S", "E"], intro: [
    "Getting married in or near HSR Layout? Here are well-reviewed Bangalore vendors for the rest of your wedding. Those in South and East Bangalore come first in each list, as they are the easiest to reach from HSR.",
  ] },
  "/party-makeup-jp-nagar": { near: "JP Nagar", zones: ["S", "C"], intro: [
    "For a wedding or party in JP Nagar, these local vendors cover the rest of the plan. South Bangalore names come first in each list, so you can start with the ones closest to you.",
  ] },
  "/bridal-makeup-artist-jayanagar": { near: "Jayanagar", zones: ["S", "C"], intro: [
    "Jayanagar families often book vendors close to home, such as a Jayanagar caterer or jeweller. So this list puts South Bangalore vendors first in each category, followed by trusted names across the city.",
  ] },
  "/pre-wedding-makeup-artist-banashankari": { near: "Banashankari", zones: ["S", "C"], intro: [
    "Planning a pre-wedding shoot or a wedding from Banashankari? Here are Bangalore vendors for the rest of your events. Those in South Bangalore are listed first, as they are a short drive away.",
  ] },
  "/wedding-makeup-artist-indiranagar": { near: "Indiranagar", zones: ["E", "C"], intro: [
    "For an Indiranagar wedding, here are trusted vendors across Bangalore. However, East and Central Bangalore names come first in each list, so you can meet them without a long drive. Also, book the venue and photographer early, since good ones fill up months ahead.",
  ] },
  "/bridal-makeup-artist-koramangala": { near: "Koramangala", zones: ["S", "E", "C"], intro: [
    "Koramangala sits close to both South and Central Bangalore, so most vendors here are an easy drive away. Nearby names come first in each list below.",
  ] },
};

// Small stable hash, so each page always gets the same mix of descriptions.
const SALT = "s681";
const hash = (s) => { let h = 7; for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0; return h; };

export const vendorGroupsFor = (path) => {
  const cfg = VENDOR_PAGES[path] || VENDOR_PAGES["/premium-south-indian-bridal-makeup-karnataka"];
  const rank = (z) => { if (!cfg.zones.length) return 0; const i = cfg.zones.indexOf(z); return i < 0 ? cfg.zones.length + (z ? 1 : 0) : i; };
  return VENDOR_CATEGORIES.map((c) => ({
    title: `${c.title} ${cfg.near === "Bangalore" ? "in" : "near"} ${cfg.near}`,
    list: c.list
      .map(([name, url, zone, d], k) => ({ name, url, zone, k, desc: d[hash(SALT + path + name) % d.length] }))
      .sort((a, b) => rank(a.zone) - rank(b.zone) || a.k - b.k)
      .map(({ name, url, desc }) => [name, url, desc]),
  }));
};
