/* ============================================================
   DG PRODUCTS: shared code (loaded on every public page, after data.js)
   - icons, images (Cloudinary), colour palettes
   - products + reviews storage, language / currency
   - header + footer (injected here, so they exist in ONE place only)
   - page-to-page loading animation
   - tap the footer logo four times within 2 seconds => admin.html
   Page scripts use DG.ready(fn) and listen to the "dg:rerender" event
   (fired after language / currency changes).
   ============================================================ */

/* Icons: Lucide (https://lucide.dev) - ISC License. Inlined SVG paths, no network needed. */
const ICON_PATHS = {
  "image": "<rect x=\"3\" y=\"3\" width=\"18\" height=\"18\" rx=\"2\"/><circle cx=\"8.5\" cy=\"8.5\" r=\"1.5\"/><path d=\"m21 15-5-5L5 21\"/>",
  "log-out": "<path d=\"M10 17l5-5-5-5\"/><path d=\"M15 12H3\"/><path d=\"M15 3h4a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2h-4\"/>",
  "phone": "<path d=\"M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z\"/>",
  "mail": "<rect width=\"20\" height=\"16\" x=\"2\" y=\"4\" rx=\"2\"/> <path d=\"m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7\"/>",
  "map-pin": "<path d=\"M20 10c0 4.993-5.539 10.193-7.399 11.799a1 1 0 0 1-1.202 0C9.539 20.193 4 14.993 4 10a8 8 0 0 1 16 0\"/> <circle cx=\"12\" cy=\"10\" r=\"3\"/>",
  "leaf": "<path d=\"M11 20A7 7 0 0 1 9.8 6.1C15.5 5 17 4.48 19 2c1 2 2 4.18 2 8 0 5.5-4.78 10-10 10Z\"/> <path d=\"M2 21c0-3 1.85-5.36 5.08-6C9.5 14.52 12 13 13 12\"/>",
  "settings": "<path d=\"M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.1a2 2 0 0 1 1 1.72v.51a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.39a2 2 0 0 0-.73-2.73l-.15-.08a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2z\"/> <circle cx=\"12\" cy=\"12\" r=\"3\"/>",
  "square-pen": "<path d=\"M12 3H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7\"/> <path d=\"M18.375 2.625a1 1 0 0 1 3 3l-9.013 9.014a2 2 0 0 1-.853.505l-2.873.84a.5.5 0 0 1-.62-.62l.84-2.873a2 2 0 0 1 .506-.852z\"/>",
  "package": "<path d=\"M11 21.73a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73z\"/> <path d=\"M12 22V12\"/> <path d=\"m3.3 7 7.703 4.734a2 2 0 0 0 1.994 0L20.7 7\"/> <path d=\"m7.5 4.27 9 5.15\"/>",
  "trash-2": "<path d=\"M3 6h18\"/> <path d=\"M19 6v14c0 1-1 2-2 2H7c-1 0-2-1-2-2V6\"/> <path d=\"M8 6V4c0-1 1-2 2-2h4c1 0 2 1 2 2v2\"/> <line x1=\"10\" x2=\"10\" y1=\"11\" y2=\"17\"/> <line x1=\"14\" x2=\"14\" y1=\"11\" y2=\"17\"/>",
  "check": "<path d=\"M20 6 9 17l-5-5\"/>",
  "x": "<path d=\"M18 6 6 18\"/> <path d=\"m6 6 12 12\"/>",
  "frown": "<circle cx=\"12\" cy=\"12\" r=\"10\"/> <path d=\"M16 16s-1.5-2-4-2-4 2-4 2\"/> <line x1=\"9\" x2=\"9.01\" y1=\"9\" y2=\"9\"/> <line x1=\"15\" x2=\"15.01\" y1=\"9\" y2=\"9\"/>",
  "star": "<path d=\"M11.525 2.295a.53.53 0 0 1 .95 0l2.31 4.679a2.123 2.123 0 0 0 1.595 1.16l5.166.756a.53.53 0 0 1 .294.904l-3.736 3.638a2.123 2.123 0 0 0-.611 1.878l.882 5.14a.53.53 0 0 1-.771.56l-4.618-2.428a2.122 2.122 0 0 0-1.973 0L6.396 21.01a.53.53 0 0 1-.77-.56l.881-5.139a2.122 2.122 0 0 0-.611-1.879L2.16 9.795a.53.53 0 0 1 .294-.906l5.165-.755a2.122 2.122 0 0 0 1.597-1.16z\"/>",
  "arrow-right": "<path d=\"M5 12h14\"/> <path d=\"m12 5 7 7-7 7\"/>",
  "arrow-left": "<path d=\"m12 19-7-7 7-7\"/> <path d=\"M19 12H5\"/>",
  "minus": "<path d=\"M5 12h14\"/>",
  "plus": "<path d=\"M5 12h14\"/> <path d=\"M12 5v14\"/>",
  "search": "<circle cx=\"11\" cy=\"11\" r=\"8\"/> <path d=\"m21 21-4.3-4.3\"/>",
  "menu": "<line x1=\"4\" x2=\"20\" y1=\"12\" y2=\"12\"/> <line x1=\"4\" x2=\"20\" y1=\"6\" y2=\"6\"/> <line x1=\"4\" x2=\"20\" y1=\"18\" y2=\"18\"/>",
  "badge-check": "<path d=\"M3.85 8.62a4 4 0 0 1 4.78-4.77 4 4 0 0 1 6.74 0 4 4 0 0 1 4.78 4.78 4 4 0 0 1 0 6.74 4 4 0 0 1-4.77 4.78 4 4 0 0 1-6.75 0 4 4 0 0 1-4.78-4.77 4 4 0 0 1 0-6.76Z\"/> <path d=\"m9 12 2 2 4-4\"/>",
  "circle-check-big": "<path d=\"M21.801 10A10 10 0 1 1 17 3.335\"/> <path d=\"m9 11 3 3L22 4\"/>",
  "info": "<circle cx=\"12\" cy=\"12\" r=\"10\"/> <path d=\"M12 16v-4\"/> <path d=\"M12 8h.01\"/>",
  "share-2": "<circle cx=\"18\" cy=\"5\" r=\"3\"/> <circle cx=\"6\" cy=\"12\" r=\"3\"/> <circle cx=\"18\" cy=\"19\" r=\"3\"/> <line x1=\"8.59\" x2=\"15.42\" y1=\"13.51\" y2=\"17.49\"/> <line x1=\"15.41\" x2=\"8.59\" y1=\"6.51\" y2=\"10.49\"/>",
  "shopping-bag": "<path d=\"M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4Z\"/> <path d=\"M3 6h18\"/> <path d=\"M16 10a4 4 0 0 1-8 0\"/>",
  "globe": "<circle cx=\"12\" cy=\"12\" r=\"10\"/> <path d=\"M12 2a14.5 14.5 0 0 0 0 20 14.5 14.5 0 0 0 0-20\"/> <path d=\"M2 12h20\"/>",
  "file-text": "<path d=\"M15 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7Z\"/> <path d=\"M14 2v4a2 2 0 0 0 2 2h4\"/> <path d=\"M10 9H8\"/> <path d=\"M16 13H8\"/> <path d=\"M16 17H8\"/>"
};

function icon(name, size = 18, extraClass = "", filled = false) {
  const inner = ICON_PATHS[name];
  if (!inner) return "";
  return `<svg class="icon icon-${name} ${extraClass}" width="${size}" height="${size}" viewBox="0 0 24 24" fill="${filled ? "currentColor" : "none"}" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false">${inner}</svg>`;
}

/* Replace <i data-icon="phone" data-size="20"></i> placeholders with real SVGs */
function hydrateIcons(root = document) {
  root.querySelectorAll("[data-icon]").forEach(el => {
    const name = el.getAttribute("data-icon");
    const size = parseInt(el.getAttribute("data-size") || "18", 10);
    const filled = el.hasAttribute("data-filled");
    const wrap = document.createElement("span");
    wrap.className = "icon-wrap " + (el.getAttribute("class") || "");
    wrap.innerHTML = icon(name, size, "", filled);
    el.replaceWith(wrap);
  });
}

// Turns a public ID / Cloudinary URL into an optimised delivery URL (auto format + quality + width)
function cld(src, w = 800, square = false) {
  if (!src) return "";
  src = String(src);
  const tf = `f_auto,q_auto,w_${w}` + (square ? ",c_fill,ar_1:1,g_auto" : "");
  const m = src.match(/^(https?:\/\/res\.cloudinary\.com\/[^/]+\/image\/upload\/)(.+)$/);
  if (m) return m[1] + tf + "/" + m[2];
  if (/^(https?:|data:|\/\/)/.test(src) || src.startsWith("images/")) return src;
  return `https://res.cloudinary.com/${CLOUDINARY_CLOUD_NAME}/image/upload/${tf}/${src}`;
}

// Branded placeholder if an image fails to load
const IMG_PLACEHOLDER = "data:image/svg+xml," + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200"><rect width="200" height="200" fill="#E7F3E2"/><circle cx="100" cy="100" r="54" fill="#78B83D"/><text x="100" y="116" font-family="Arial" font-weight="700" font-size="44" text-anchor="middle" fill="#0A4023">DG</text></svg>');
function imgFallback(el) { el.onerror = null; el.src = IMG_PLACEHOLDER; el.style.objectFit = "cover"; }

// Fills every <img data-cld="key"> and the favicon from IMAGE_PATHS
function hydrateCloudinaryImages() {
  document.querySelectorAll("[data-cld]").forEach(img => {
    img.onerror = () => imgFallback(img);
    img.src = cld(IMAGE_PATHS[img.dataset.cld] || img.dataset.cld, parseInt(img.dataset.w, 10) || 800);
  });
  const fav = document.querySelector('link[rel="icon"]');
  if (fav) fav.href = cld(IMAGE_PATHS.logoPng, 64);
}

/* ============================================================
   COLOUR SYSTEM
   Website: Burgundy #0A4023, Cream #F8FBF5, Dark Brown #213A2B, Gold #78B83D (see styles.css)
   Each product has its own palette [main, secondary, cream tint, accent] used only as accents.
   Add a new product in the admin and pick a preset or custom colours.
   ============================================================ */
const PRODUCT_PALETTES = {
  lime:     { label: "Ceylon Lime Pickle: Green, Brown, Cream, Gold", tag: "Natural & Traditional", colors: ["#3F6B2B", "#6B4423", "#F6EDD2", "#78B83D"] },
  chicken:  { label: "Spicy Chicken Sambal: Chili Red, Deep Brown, Cream, Warm Brown", tag: "Rich & Spicy", colors: ["#C62B1D", "#3B2015", "#FBEDD8", "#8B4E2B"] },
  fish:     { label: "Traditional Fish Sambal: Deep Brown, Rust Red, Cream, Earth Brown", tag: "Traditional & Rich", colors: ["#3E2519", "#A8472B", "#F8EBD6", "#7B5A3C"] },
  tea:      { label: "Ceylon Cinnamon Tea: Gold, Cinnamon Brown, Cream", tag: "Premium & Elegant", colors: ["#78B83D", "#8A4B24", "#FFF4DE", "#B98E43"] },
  cinnamon: { label: "Pure Ceylon Cinnamon Powder: Cinnamon Brown, Tan, Cream, Gold", tag: "Natural & Premium", colors: ["#8A4B24", "#C8A27B", "#FFF1DC", "#78B83D"] }
};

function lum(hex) {
  const n = parseInt(String(hex).slice(1), 16);
  const f = v => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
  return 0.2126 * f((n >> 16) & 255) + 0.7152 * f((n >> 8) & 255) + 0.0722 * f(n & 255);
}
function paletteFor(p) {
  if (Array.isArray(p.colors) && p.colors.length === 4 &&
      p.colors.every(color => typeof color === "string" && /^#[0-9a-f]{6}$/i.test(color))) return p.colors;
  return (Object.hasOwn(PRODUCT_PALETTES, p.palette) ? PRODUCT_PALETTES[p.palette] : PRODUCT_PALETTES.lime).colors;
}
// CSS variables for a product's cards / detail page / banner slide
function paletteStyle(p) {
  const [a, b, c, d] = paletteFor(p);
  const dk = lum(a) <= lum(b) ? a : b, lt = dk === a ? b : a;
  return `--p-a:${a};--p-b:${b};--p-c:${c};--p-d:${d};--p-dk:${dk};--p-lt:${lt};--p-on:${lum(a) > 0.35 ? "#213A2B" : "#ffffff"}`;
}
function getCategoryName(cat) {
  const map = { traditional: "catTraditional", spiced: "catSpiced", special: "catSpecial", sambal: "catSambal", tea: "catTea", spice: "catSpice" };
  return getTranslation(map[cat] || "categoryOther");
}

/* ===== FIRESTORE LIVE REVIEWS SYNC ===== */

let productReviews = [];

let firestoreReviewsUnsubscribe = null;
let firestoreReviewsStarting = false;
let firestoreReviewsLoaded = false;
let firestoreReviewsFailed = false;

async function startPublicReviewsLiveSync() {
  if (!["shop", "product"].includes(DG.page())) {
    return;
  }

  if (firestoreReviewsUnsubscribe || firestoreReviewsStarting) {
    return;
  }

  firestoreReviewsStarting = true;

  try {
    const { listenToApprovedReviews } =
      await import("./firestore-reviews.js");

    firestoreReviewsUnsubscribe = listenToApprovedReviews(
      (reviews) => {
        const nextReviews = Array.isArray(reviews) ? reviews : [];
        if (firestoreReviewsLoaded && JSON.stringify(productReviews) === JSON.stringify(nextReviews)) return;
        productReviews = nextReviews;

        firestoreReviewsLoaded = true;
        firestoreReviewsFailed = false;

        window.dispatchEvent(
          new CustomEvent("dg:rerender")
        );

        console.log(
          "DG PRODUCTS: Firestore reviews synchronized:",
          productReviews.length
        );
      },

      (error) => {
        firestoreReviewsFailed = true;

        console.error(
          "DG PRODUCTS: Firestore reviews sync error:",
          error
        );
      }
    );

  } catch (error) {
    firestoreReviewsFailed = true;

    console.error(
      "DG PRODUCTS: Unable to start reviews listener:",
      error
    );

  } finally {
    firestoreReviewsStarting = false;
  }
}

function getApprovedReviewsForProduct(productId) {
  return productReviews.filter(r => r.productId === productId && r.status === "approved");
}

function getProductRatingStats(productId) {
  const approved = getApprovedReviewsForProduct(productId);
  const count = approved.length;
  if (count === 0) {
    return {
      count: 0,
      average: "0.0",
      breakdown: { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 }
    };
  }
  const sum = approved.reduce((acc, r) => acc + (Number(r.rating) || 5), 0);
  const avg = (sum / count).toFixed(1);

  const breakdown = { 5: 0, 4: 0, 3: 0, 2: 0, 1: 0 };
  approved.forEach(r => {
    const star = Math.min(5, Math.max(1, Math.round(r.rating)));
    breakdown[star] = (breakdown[star] || 0) + 1;
  });

  return { count, average: avg, breakdown };
}

function renderStarsHtml(rating) {
  const rounded = Math.min(5, Math.max(0, Math.round(Number(rating) || 0)));
  let html = "";
  for (let i = 1; i <= 5; i++) {
    html += i <= rounded
      ? icon("star", 16, "star-filled", true)
      : icon("star", 16, "star-empty", false);
  }
  return html;
}

/* ---------- Shared state ---------- */
let currentLanguage = localStorage.getItem("dg_active_language") || "en";
let currentCurrency = localStorage.getItem("dg_active_currency") || "LKR";
if (typeof TRANSLATIONS !== "undefined" && !TRANSLATIONS[currentLanguage]) currentLanguage = "en";
if (currentCurrency !== "LKR" && currentCurrency !== "USD") currentCurrency = "LKR";

// Firestore is the catalogue authority. Never inject old demo products.
function isProductAvailable(p) { return p?.available === true; }
function normalizeProduct(p) {
  p.palette = p.palette || "lime";
  p.available = p.available === true;
  p.main = p.main === true;

  // Correct the exact copied or incomplete translations found in the audited
  // catalogue. Only the known original values are replaced; subsequent edits
  // from the catalogue manager remain authoritative.
  if (p.id === "dg-1797400236227" && p.name?.en === "Traditional Ceylon Lime Pickle") {
    p.name = { ...p.name };
    if (p.name.si === "සාම්ප්‍රදායික ලුණු දෙහි") p.name.si = "සාම්ප්‍රදායික ශ්‍රී ලාංකික ලුණු දෙහි";
    if (p.name.ta === "பாரம்பரிய எலுமிச்சை ஊறுகாய்") p.name.ta = "பாரம்பரிய இலங்கை எலுமிச்சை ஊறுகாய்";
    if (p.additionalInfo?.en === "Lime, Salt, Sugar, Chilli Flakes.") {
      p.additionalInfo = { ...p.additionalInfo };
      if (!p.additionalInfo.si || p.additionalInfo.si === p.additionalInfo.en) {
        p.additionalInfo.si = "දෙහි, ලුණු, සීනි, කෑලි මිරිස්.";
      }
      if (!p.additionalInfo.ta || p.additionalInfo.ta === p.additionalInfo.en) {
        p.additionalInfo.ta = "எலுமிச்சை, உப்பு, சீனி, மிளகாய்த் துகள்கள்.";
      }
    }
  }
  if (p.id === "dg-1797400837258" && p.name?.en === "Spicy Chicken Sambal") {
    p.name = { ...p.name };
    if (p.name.si === "කුකුල් මස් සම්බෝල") p.name.si = "සැර කුකුල් මස් සම්බෝල";
  }
  return p;
}
let productsInventory = [];

/* ===== FIRESTORE LIVE PRODUCTS SYNC ===== */

let firestoreProductsUnsubscribe = null;
let firestoreProductsStarting = false;
let firestoreProductsLoaded = false;
let firestoreProductsFailed = false;

async function startPublicProductsLiveSync() {
  // Run only on pages that display products.
  if (!["home", "shop", "product"].includes(DG.page())) return;

  // Prevent duplicate listeners.
  if (firestoreProductsUnsubscribe || firestoreProductsStarting) return;

  firestoreProductsStarting = true;

  try {
    const { listenToProducts } = await import("./firestore-products.js");

    firestoreProductsUnsubscribe = listenToProducts(
      (firestoreProducts) => {
        if (!Array.isArray(firestoreProducts)) {
          console.error("Invalid products data received from Firestore.");
          return;
        }

        const updatedProducts = firestoreProducts.map(
          product => normalizeProduct({ ...product })
        );

        // Skip re-render when nothing changed
        // (Firestore sends 2 snapshots per write: local + server confirm).
        if (
          firestoreProductsLoaded &&
          JSON.stringify(productsInventory) === JSON.stringify(updatedProducts)
        ) {
          return;
        }

        // Firestore is the source of truth.
        productsInventory = updatedProducts;
        firestoreProductsLoaded = true;

        firestoreProductsFailed = false;

        // Refresh the selected product on product.html.
        if (DG.page() === "product") {
          const id = new URLSearchParams(window.location.search).get("id");
          selectedProduct = productsInventory.find(p => p.id === id) || null;
        }

        // home.js, shop.js and product.js listen to this event.
        window.dispatchEvent(new CustomEvent("dg:rerender"));

        console.log(
          "DG PRODUCTS: Firestore products synchronized:",
          productsInventory.length
        );
      },

      (error) => {
        // Keep only the last confirmed Firestore catalogue.
        console.error("DG PRODUCTS: Firestore live sync error:", error);
        firestoreProductsFailed = true;
        window.dispatchEvent(new CustomEvent("dg:rerender"));
      }
    );
  } catch (error) {
    firestoreProductsFailed = true;
    console.error("DG PRODUCTS: Unable to start products listener:", error);
    window.dispatchEvent(new CustomEvent("dg:rerender"));
  } finally {
    firestoreProductsStarting = false;
  }
}



function formatPrice(priceInLkr) {
  if (typeof priceInLkr !== "number" && typeof priceInLkr !== "string") return "—";
  priceInLkr = Number(priceInLkr);
  if (!Number.isFinite(priceInLkr) || priceInLkr < 0) return "—";
  if (currentCurrency === "USD") {
    const usd = (priceInLkr / EXCHANGE_RATE_USD_TO_LKR).toFixed(2);
    return `$${usd}`;
  }
  if (currentLanguage === "si") return `රු. ${priceInLkr.toLocaleString()}`;
  if (currentLanguage === "ta") return `ரூ. ${priceInLkr.toLocaleString()}`;
  return `Rs. ${priceInLkr.toLocaleString()}`;
}

function getTranslation(key, fallback = "") {
  const langDict = TRANSLATIONS[currentLanguage] || TRANSLATIONS.en;
  return langDict[key] || TRANSLATIONS.en[key] || fallback;
}

function tf(key, values = {}) {
  return getTranslation(key).replace(/\{(\w+)\}/g, (match, name) => values[name] ?? match);
}
function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
}
function localizedField(field) {
  if (typeof field === "string") return field;
  return field?.[currentLanguage] || field?.en || "";
}
function localizedProductTag(product) {
  const tag = String(product.tag || "").trim();
  if (!tag) return "";
  if (tag.toLowerCase() === "coming soon") return isProductComingSoon(product) ? comingSoonText() : "";
  if (product.tagTranslations?.[currentLanguage] && currentLanguage !== "en") return product.tagTranslations[currentLanguage];
  const keys = {
    "traditional": "tagTraditional", "ceylon cinnamon": "tagCinnamon",
    "natural & traditional": "tagNaturalTraditional", "rich & spicy": "tagRichSpicy",
    "traditional & rich": "tagTraditionalRich", "premium & elegant": "tagPremiumElegant",
    "natural & premium": "tagNaturalPremium"
  };
  return keys[tag.toLowerCase()] ? getTranslation(keys[tag.toLowerCase()]) : tag;
}
function localizedCertificateTitle(title, index) {
  const raw = String(title || "").trim();
  const normalized = raw.toLowerCase().replace(/[–—]/g, "-").replace(/\s+/g, " ");
  const keys = {
    "business registration certificate": "certRegTitle",
    "business registration": "certRegTitle",
    "idb digital marketing workshop certificate": "certWorkshop",
    "lime pickle laboratory test report - page 3 of 3": "certLabReport"
  };
  return keys[normalized] ? getTranslation(keys[normalized]) : raw || tf("certificateNumber", {n:index+1});
}
function localizedUploadError(error) {
  const keys = {
    "Please select an image.": "a_selectImages",
    "Only JPG, JPEG, PNG and WEBP images are allowed.": "a_fileType",
    "The selected image is empty.": "a_fileEmpty",
    "Image size must not exceed 5 MB.": "a_fileSize",
    "Network error. Please try again.": "a_networkError",
    "Upload timed out. Please try again.": "a_uploadTimeout",
    "Upload cancelled.": "a_uploadCancelled"
  };
  return keys[error?.message] || "a_uploadFailed";
}
function setLocalizedMessage(element, key, values = {}) {
  if (!element) return;
  element._dgMessage = key ? {key, values} : null;
  element.textContent = key ? tf(key, values) : "";
}
function localizeReviewDate(review) {
  const date = review.createdAt?.toDate?.() || (review.date ? new Date(review.date) : null);
  if (!date || isNaN(date.getTime())) return review.date || "";
  return new Intl.DateTimeFormat({en:"en-LK",si:"si-LK",ta:"ta-LK"}[currentLanguage], {dateStyle:"medium"}).format(date);
}
/* ---------- Tiny helper object for page scripts ---------- */
const DG = {
  _queue: [],
  _ready: false,
  page: () => document.body.dataset.page || "",
  ready(fn) { this._ready ? fn() : this._queue.push(fn); },
  go(href) { goTo(href); }
};

/* ---------- Language / currency ---------- */
function applyTranslations() {
  document.documentElement.lang = currentLanguage;

  document.querySelectorAll("[data-i18n]").forEach(el => {
    const val = getTranslation(el.getAttribute("data-i18n"));
    if (val) el.textContent = val;
  });
  document.querySelectorAll("[data-i18n-placeholder]").forEach(el => {
    const val = getTranslation(el.getAttribute("data-i18n-placeholder"));
    if (val) el.setAttribute("placeholder", val);
  });
  ["aria-label", "title", "alt"].forEach(attr => {
    document.querySelectorAll("[data-i18n-" + attr + "]").forEach(el => {
      const val = getTranslation(el.getAttribute("data-i18n-" + attr));
      if (val) el.setAttribute(attr, val);
    });
  });
  ["admin-login-error", "form-prod-upload-status", "about-upload-status"].forEach(id => {
    const el = document.getElementById(id);
    if (el?._dgMessage) el.textContent = tf(el._dgMessage.key, el._dgMessage.values);
  });
  const contactWa = document.getElementById("contact-whatsapp-link");
  if (contactWa) contactWa.href = "https://wa.me/" + WHATSAPP_PHONE_NUMBER + "?text=" + encodeURIComponent(getTranslation("contactWaMessage"));
  const menu = document.getElementById("mobile-menu-btn");
  if (menu) menu.setAttribute("aria-label", getTranslation(menu.getAttribute("aria-expanded") === "true" ? "a_menuClose" : "a_menuOpen"));
  document.querySelectorAll(".lang-opt-btn").forEach(btn => {
    btn.classList.toggle("active", btn.getAttribute("data-lang") === currentLanguage);
  });
  document.querySelectorAll(".curr-opt-btn").forEach(btn => {
    btn.classList.toggle("active", btn.getAttribute("data-curr") === currentCurrency);
  });

  // pages re-draw their own dynamic parts (product grid, product detail, hero...)
  window.dispatchEvent(new CustomEvent("dg:rerender"));
}

function setLanguage(lang) {
  if (TRANSLATIONS[lang]) {
    currentLanguage = lang;
    localStorage.setItem("dg_active_language", lang);
    applyTranslations();
  }
}

function setCurrency(curr) {
  if (curr === "LKR" || curr === "USD") {
    currentCurrency = curr;
    localStorage.setItem("dg_active_currency", curr);
    applyTranslations();
  }
}

/* ---------- Toast ---------- */
function showToast(msg) {
  let toast = document.getElementById("app-toast-notification");
  if (!toast) {
    toast = document.createElement("div");
    toast.id = "app-toast-notification";
    toast.className = "app-toast";
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(toast._timeout);
  toast._timeout = setTimeout(() => toast.classList.remove("show"), 2800);
}

/* ============================================================
   HEADER + FOOTER (written once, injected into every page)
   Pages only need:  <div id="site-header"></div>  and  <div id="site-footer"></div>
   ============================================================ */
const NAV_ITEMS = [
  { id: "home",    href: "index.html",   key: "navHome",    label: "Home" },
  { id: "about",   href: "about.html",   key: "navAbout",   label: "About Us" },
  { id: "shop",    href: "shop.html",    key: "navShop",    label: "Shop" },
  { id: "contact", href: "contact.html", key: "navContact", label: "Contact Us" }
];

function selectorPills() {
  return `
    <div class="selector-pill" role="group" aria-label="Language Selector" data-i18n-aria-label="languageSelector">
      <button class="selector-option lang-opt-btn" data-lang="si" title="සිංහල">සිංහල</button>
      <button class="selector-option lang-opt-btn" data-lang="en" title="English">EN</button>
      <button class="selector-option lang-opt-btn" data-lang="ta" title="தமிழ்">தமிழ்</button>
    </div>
    <div class="selector-pill" role="group" aria-label="Currency Selector" data-i18n-aria-label="currencySelector">
      <button class="selector-option curr-opt-btn" data-curr="LKR" title="Sri Lankan Rupee">LKR</button>
      <button class="selector-option curr-opt-btn" data-curr="USD" title="US Dollar">USD</button>
    </div>`;
}

function headerHtml() {
  const links = (cls) => NAV_ITEMS.map(n =>
    `<a href="${n.href}" class="${cls}" data-nav="${n.id}" data-i18n="${n.key}">${n.label}</a>`).join("");
  return `
    <header class="site-header">
      <div class="container header-container">
        <a href="index.html" class="brand-lockup" title="DG Products">
          <img data-cld="logoPng" data-w="900" alt="DG PRODUCTS Logo" class="brand-logo-img" />
          <div class="brand-text-block"><span class="brand-name">DG PRODUCTS</span></div>
        </a>

        <nav class="main-nav" aria-label="Primary Site Navigation" data-i18n-aria-label="primaryNavigation">${links("nav-link")}</nav>

        <div class="header-actions">
          ${selectorPills()}
          <button id="mobile-menu-btn" class="action-btn mobile-menu-btn" aria-label="Open menu" aria-expanded="false" aria-controls="mobile-nav-drawer" title="Menu" data-i18n-title="menuLabel">
            <i data-icon="menu" data-size="20"></i>
          </button>
        </div>
      </div>

      <nav id="mobile-nav-drawer" class="mobile-nav-drawer" aria-label="Mobile Navigation" data-i18n-aria-label="mobileNavigation">
        <div class="container">
          ${links("mobile-nav-link")}
        </div>
      </nav>

    </header>`;
}

/* Phone-only side dock: language + currency tucked on the right edge */
function sideDockHtml(withCurrency = true) {
  return `
    <aside id="side-dock" class="side-dock" aria-label="Language and currency" data-i18n-aria-label="languageCurrency">
      <button type="button" id="side-dock-handle" class="side-dock-handle" aria-expanded="false" aria-controls="side-dock-panel" aria-label="Language and currency" data-i18n-aria-label="languageCurrency">
        ${icon("globe", 22)}
      </button>
      <div id="side-dock-panel" class="side-dock-panel">
        <div class="side-dock-group" role="group" aria-label="Language" data-i18n-aria-label="languageSelector">
          <button type="button" class="side-dock-opt lang-opt-btn" data-lang="si">සිංහල</button>
          <button type="button" class="side-dock-opt lang-opt-btn" data-lang="en">EN</button>
          <button type="button" class="side-dock-opt lang-opt-btn" data-lang="ta">தமிழ்</button>
        </div>
        ${withCurrency ? `<div class="side-dock-group" role="group" aria-label="Currency" data-i18n-aria-label="currencySelector">
          <button type="button" class="side-dock-opt curr-opt-btn" data-curr="LKR">LKR</button>
          <button type="button" class="side-dock-opt curr-opt-btn" data-curr="USD">USD</button>
        </div>` : ""}
      </div>
    </aside>`;
}

function setSideDock(open) {
  const dock = document.getElementById("side-dock");
  const btn = document.getElementById("side-dock-handle");
  if (!dock || !btn) return;
  dock.classList.toggle("open", open);
  btn.setAttribute("aria-expanded", String(open));
}

function footerHtml() {
  const links = NAV_ITEMS.map(n =>
    `<li><a href="${n.href}" class="footer-link" data-i18n="${n.key}">${n.label}</a></li>`).join("");
  return `
    <footer class="site-footer">
      <div class="container">
        <div class="footer-top-grid">
          <div class="footer-brand-col">
            <a href="index.html" class="brand-lockup secret-admin-trigger" title="DG Products">
              <img data-cld="logoPng" data-w="900" alt="DG Products Shield Logo" class="brand-logo-img" />
              <div class="brand-text-block"><span class="brand-name">DG PRODUCTS</span></div>
            </a>
            <p class="footer-desc" data-i18n="footerAboutText">DG PRODUCTS. Authentic Sri Lankan flavours from Mahiyanganaya, crafted with care and inspired by tradition.</p>
          </div>
          <div>
            <h4 class="footer-heading" data-i18n="footerLinksTitle">Quick Links</h4>
            <ul class="footer-links-list">${links}<li><a href="policies.html" class="footer-link" data-i18n="navPolicies">${getTranslation("navPolicies", "Privacy &amp; Business Policies")}</a></li></ul>
          </div>
          <div>
            <h4 class="footer-heading" data-i18n="footerHoursTitle">Delivery & Hours</h4>
            <p class="footer-desc" data-i18n="footerHoursText">Monday to Sunday: 8:00 AM - 8:00 PM. Islandwide courier delivery available.</p>
          </div>
          <div>
            <h4 class="footer-heading" data-i18n="footerHotline">WhatsApp Order Hotline</h4>
            <p class="footer-desc" data-i18n="footerQueries">Direct orders & questions:</p>
            <p style="font-size:1.1rem; font-weight:700; color:#b8e0a0;" class="tabular">${BRAND_INFO.phoneDisplay}</p>
            <p style="font-size:0.8rem; color:rgba(255,255,255,0.78); margin-top:4px;"><span data-i18n="registrationLabel">Reg. No:</span> ${BRAND_INFO.regNo}</p>
          </div>
        </div>
        <div class="footer-bottom-bar">
          <p data-i18n="footerCopyright">&copy; 2026 DG PRODUCTS. All rights reserved.</p>
        </div>
      </div>
    </footer>`;
}

function injectLayout() {
  const h = document.getElementById("site-header");
  const f = document.getElementById("site-footer");
  if (h) h.outerHTML = headerHtml();
  if (f) f.outerHTML = footerHtml();
  if (h && !document.getElementById("side-dock")) document.body.insertAdjacentHTML("beforeend", sideDockHtml());

  // highlight the current page in the menus
  const current = document.body.dataset.nav || DG.page();
  document.querySelectorAll("[data-nav]").forEach(a => {
    a.classList.toggle("active", a.getAttribute("data-nav") === current);
  });
}

/* ---------- Mobile menu ---------- */
function closeMobileMenu() {
  const drawer = document.getElementById("mobile-nav-drawer");
  const btn = document.getElementById("mobile-menu-btn");
  if (drawer) drawer.classList.remove("open");
  if (btn) {
    btn.setAttribute("aria-expanded", "false");
    btn.setAttribute("aria-label", getTranslation("a_menuOpen"));
    btn.innerHTML = icon("menu", 20);
  }
}

function toggleMobileMenu() {
  const drawer = document.getElementById("mobile-nav-drawer");
  const btn = document.getElementById("mobile-menu-btn");
  if (!drawer || !btn) return;
  const open = drawer.classList.toggle("open");
  btn.setAttribute("aria-expanded", String(open));
  btn.setAttribute("aria-label", getTranslation(open ? "a_menuClose" : "a_menuOpen"));
  btn.innerHTML = icon(open ? "x" : "menu", 20);
}

/* ---------- Secret admin: four quick footer logo taps ---------- */

const ADMIN_TAP_COUNT = 4;
const ADMIN_TAP_WINDOW_MS = 2000;

function bindAdminQuickTap() {
  document.querySelectorAll(".secret-admin-trigger").forEach(el => {
    let tapCount = 0;
    let firstTapTime = 0;

    el.addEventListener("click", e => {
      e.preventDefault();
      e.stopPropagation();

      if (e.button !== 0) return;

      const now = performance.now();

      if (
        tapCount === 0 ||
        now - firstTapTime > ADMIN_TAP_WINDOW_MS
      ) {
        tapCount = 0;
        firstTapTime = now;
      }

      tapCount++;

      if (tapCount >= ADMIN_TAP_COUNT) {
        tapCount = 0;
        firstTapTime = 0;
        goTo("admin.html");
      }
    }, true);

    el.addEventListener("contextmenu", e => {
      e.preventDefault();
    });
  });
}

/* ============================================================
   PAGE-TO-PAGE LOADING ANIMATION
   - #page-loader is plain HTML in every page (so it shows instantly)
   - leaving a page: overlay fades in, then we navigate
   - new page: overlay fades out once the page is ready
   ============================================================ */
const LOADER_MIN_MS = 80;      // shortest time the loader stays visible on arrival
const LEAVE_MS = 90;           // fade-in time before navigating away

function goTo(href) {
  const root = document.documentElement;
  if (root.classList.contains("page-leaving")) return;
  root.classList.add("page-leaving");
  setTimeout(() => { window.location.href = href; }, LEAVE_MS);
  // safety: if the browser stays on this page, take the overlay away again
  setTimeout(() => root.classList.remove("page-leaving"), 5000);
}

function revealPage() {
  const root = document.documentElement;
  const splashShowing = !!document.getElementById("intro-splash") && !root.classList.contains("no-splash");
  const wait = splashShowing ? 0 : Math.max(0, LOADER_MIN_MS - performance.now());
  setTimeout(() => root.classList.add("page-ready"), wait);
}

function bindPageTransitions() {
  document.addEventListener("click", (e) => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest("a[href]");
    if (!a) return;
    if ((a.target && a.target !== "_self") || a.hasAttribute("download")) return;

    let url;
    try { url = new URL(a.href, window.location.href); } catch (err) { return; }
    if (!/^(https?:|file:)$/.test(url.protocol) || url.origin !== window.location.origin) return;

    const samePage = url.pathname === window.location.pathname && url.search === window.location.search;
    if (samePage && url.hash) return;                       // in-page anchor: browser handles it
    if (samePage) { e.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); return; }

    e.preventDefault();
    goTo(url.href);
  });

  // coming back with the Back button: the old page may be restored from cache
  window.addEventListener("pageshow", (e) => {
    document.documentElement.classList.remove("page-leaving");
    if (e.persisted) document.documentElement.classList.add("page-ready");
  });
}

/* ============================================================
   START
   ============================================================ */
document.addEventListener("DOMContentLoaded", () => {
  const layout = document.body.dataset.layout;     // admin.html uses data-layout="none"
  if (layout !== "none") injectLayout();
  // admin page has no site header, but on phones it gets the same side dock (language only)
  if (layout === "none" && DG.page() === "admin" && !document.getElementById("side-dock")) {
    document.body.insertAdjacentHTML("beforeend", sideDockHtml(false));
  }

  hydrateIcons();
  hydrateCloudinaryImages();

  document.querySelectorAll(".lang-opt-btn").forEach(btn =>
    btn.addEventListener("click", () => setLanguage(btn.getAttribute("data-lang"))));
  document.querySelectorAll(".curr-opt-btn").forEach(btn =>
    btn.addEventListener("click", () => setCurrency(btn.getAttribute("data-curr"))));
  document.getElementById("mobile-menu-btn")?.addEventListener("click", toggleMobileMenu);
  bindAdminQuickTap();
  bindPageTransitions();

  // side dock: tap the globe to open, pick a language / currency, it folds away again
  document.getElementById("side-dock-handle")?.addEventListener("click", () => {
    setSideDock(!document.getElementById("side-dock").classList.contains("open"));
  });
  document.querySelectorAll("#side-dock .side-dock-opt").forEach(b =>
    b.addEventListener("click", () => setTimeout(() => setSideDock(false), 350)));
  document.addEventListener("click", (e) => {
    if (!e.target.closest("#side-dock")) setSideDock(false);
  });
  window.addEventListener("scroll", () => setSideDock(false), { passive: true });
  document.getElementById("mobile-menu-btn")?.addEventListener("click", () => setSideDock(false));

  document.addEventListener("keydown", (e) => {
    if (e.key !== "Escape") return;
    closeMobileMenu();
    setSideDock(false);
  });

  window.addEventListener("scroll", () => {
    document.querySelector(".site-header")?.classList.toggle("scrolled", window.scrollY > 20);
  }, { passive: true });

  // page scripts (home.js, shop.js, product.js, admin.js) start here...
  DG._ready = true;
  DG._queue.forEach(fn => fn());
  DG._queue = [];

  // Apply language and currency translations.
  applyTranslations();

  // Start real-time Firestore products updates.
  startPublicProductsLiveSync();
  startPublicReviewsLiveSync();

  revealPage();
});

/* ---------- Keep language / currency in sync across open tabs (site + admin) ---------- */
window.addEventListener("storage", (e) => {
  if (e.key === "dg_active_language" && e.newValue && TRANSLATIONS[e.newValue] && e.newValue !== currentLanguage) {
    currentLanguage = e.newValue;
    applyTranslations();
  }
  if (e.key === "dg_active_currency" && (e.newValue === "LKR" || e.newValue === "USD") && e.newValue !== currentCurrency) {
    currentCurrency = e.newValue;
    applyTranslations();
  }
});
/* ===== PRODUCT COMING SOON STATUS ===== */

function isProductComingSoon(product) {
    return !isProductAvailable(product) &&
        String(product.tag || "").trim().toLowerCase() === "coming soon";
}

function comingSoonText() {
    return ({
        en: "Coming Soon",
        si: "ළඟදීම",
        ta: "விரைவில்"
    })[currentLanguage] || "Coming Soon";
}

function comingSoonDescription() {
    return ({
        en: "This product is not on sale yet. Explore our available products in the meantime.",
        si: "මෙම නිෂ්පාදනය තවම අලෙවියට නිකුත් කර නැත. දැනට ලබාගත හැකි නිෂ්පාදන බලන්න.",
        ta: "இந்த தயாரிப்பு இன்னும் விற்பனைக்கு வரவில்லை. தற்போது கிடைக்கும் தயாரிப்புகளைப் பாருங்கள்."
    })[currentLanguage] || "This product is not on sale yet.";
}
