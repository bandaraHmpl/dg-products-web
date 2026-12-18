/* Build a clean Hosting payload from the reviewed allowlist. No dependencies. */
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const target = path.join(root, 'hosting-public');
const marker = '.dg-generated-hosting';
const files = [
  "404.html",
  "about.html",
  "admin.html",
  "contact.html",
  "css/admin-responsive.css",
  "css/product-responsive.css",
  "css/shop-responsive.css",
  "css/styles.css",
  "images/20-contact-background.webp",
  "images/21-home-background.webp",
  "images/22-shop-banner.webp",
  "images/23-about-background.webp",
  "images/24-footer-background.webp",
  "images/25-home-unified-background.webp",
  "images/contact-bg.webp",
  "images/hero-products.webp",
  "images/logo.png",
  "index.html",
  "js/about.js",
  "js/admin-about.js",
  "js/admin.js",
  "js/cloudinary-upload.js",
  "js/common.js",
  "js/contact-carousel.js",
  "js/data.js",
  "js/firebase-config.js",
  "js/firestore-about.js",
  "js/firestore-products.js",
  "js/firestore-reviews.js",
  "js/gallery-rotation.js",
  "js/home.js",
  "js/product.js",
  "js/shop.js",
  "policies.html",
  "js/policies.js",
  "product.html",
  "robots.txt",
  "shop.html",
  "sitemap.xml"
];
const markerPath = path.join(target, marker);
const markerText = 'DG PRODUCTS generated deployment output.\n';
const allowed = new Set([...files, marker]);
const parents = new Set(files.map(f => path.posix.dirname(f)).filter(f => f !== '.'));

function validateOutput(dir, prefix = '') {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix + entry.name;
    if (entry.isDirectory() && parents.has(rel)) {
      validateOutput(path.join(dir, entry.name), rel + '/');
    } else if (!entry.isFile() || !allowed.has(rel)) {
      throw new Error('Unexpected Hosting output: ' + rel + '. Move it outside hosting-public before deploying.');
    }
  }
}

// Validate sources before touching generated files.
const sources = files.map(file => {
  const source = path.join(root, file);
  if (!fs.lstatSync(source).isFile() || !fs.realpathSync(source).startsWith(root + path.sep)) {
    throw new Error('Invalid Hosting source: ' + file);
  }
  return { file, bytes: fs.readFileSync(source) };
});

if (fs.existsSync(target)) {
  if (!fs.lstatSync(target).isDirectory() ||
      !fs.existsSync(markerPath) || !fs.lstatSync(markerPath).isFile() ||
      fs.readFileSync(markerPath, 'utf8') !== markerText) {
    throw new Error('hosting-public is not a DG generated folder; refusing to modify it.');
  }
  validateOutput(target);
} else {
  fs.mkdirSync(target);
  fs.writeFileSync(markerPath, markerText);
}

// Windows-safe: never rename or remove the entire output directory.
for (const { file, bytes } of sources) {
  const dest = path.join(target, file);
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  if (!fs.existsSync(dest) || !fs.readFileSync(dest).equals(bytes)) {
    fs.writeFileSync(dest, bytes);
  }
}
validateOutput(target);
for (const { file, bytes } of sources) {
  if (!fs.readFileSync(path.join(target, file)).equals(bytes)) {
    throw new Error('Hosting output verification failed: ' + file);
  }
}
console.log('DG Hosting build: ' + files.length + ' reviewed public files.');
