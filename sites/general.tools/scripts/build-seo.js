#!/usr/bin/env node
/**
 * Technical SEO Static Generator for https://general.tools
 * - Groups all 13,499 SKUs from Stanley, DeWalt, Miranda & Groz using the same
 *   family-grouping logic as script.js
 * - Generates crawlable static HTML pages at /product/<slug>/index.html
 * - Generates /sitemap.xml and /robots.txt
 */
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const SITE_URL = 'https://general.tools';

function escapeHtml(str) {
  return String(str == null ? '' : str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function decodeBasicEntities(str) {
  return String(str || '')
    .replace(/&#216;|&Oslash;/gi, 'Ø')
    .replace(/&#8211;|&ndash;/gi, '–')
    .replace(/&#8212;|&mdash;/gi, '—')
    .replace(/&#174;|&reg;/gi, '®')
    .replace(/&#38;|&amp;/gi, '&');
}

function formatBaseTitle(raw) {
  const clean = decodeBasicEntities(raw).replace(/\s+/g, ' ').trim();
  if (!clean) return clean;
  const letters = clean.replace(/[^a-zA-Z]/g, '');
  if (!letters || clean !== clean.toUpperCase()) return clean;
  const ACRONYMS = new Set([
    'SDS', 'MAX', 'ABS', 'PVC', 'LED', 'DR', 'PT', 'MM', 'CM', 'XL', 'XXL',
    'TCT', 'HSE', 'PH', 'PZ', 'SL', 'CR-V', 'SAE', 'AF', 'A/F', 'HD', 'BIM',
    'HSS', 'HSS-E', 'TCRB', 'ISO', 'DIN', 'BS', 'IS', 'SC', 'SQ', 'RD', 'TIN',
    'SPPT', 'CTT', 'HRC', 'CC', 'NCC', 'RH', 'LH', 'MAXX', 'ZEDD', 'SS', 'PP',
    'PRO', 'USA', 'UK', 'MIG', 'TIG', 'AC', 'DC', 'B2B', 'OEM', 'USB', 'IP54',
    'IP65', 'NIST'
  ]);
  return clean
    .split(' ')
    .map((w) => {
      const bare = w.replace(/[^a-zA-Z0-9/-]/g, '');
      if (ACRONYMS.has(bare)) return w;
      if (/^\d+[A-Z]+$/i.test(bare)) return w.toUpperCase();
      return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
    })
    .join(' ');
}

function slugify(text) {
  return String(text || '')
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

// Identical grouping engine to script.js
const TRAILING_SIZE_RE =
  /(?:\s*[-–/,(\u00D8]?\s*)((?:\d+\s*-\s*)?\d+\/\d+\s*(?:"|''|in(?:ch(?:es)?)?|mm|cm|m|ft|dr)?(?:\s*[-–/]\s*(?:\d+\/\d+|\d+(?:\.\d+)?)\s*(?:"|''|in|mm|cm)?)?|\d+(?:\.\d+)?\s*(?:x|×)\s*\d+(?:\.\d+)?(?:\s*(?:mm|cm|m|"|in))?|\d+(?:\.\d+)?\s*(?:-|to)\s*\d+(?:\.\d+)?\s*(?:mm|cm|m|"|''|in(?:ch(?:es)?)?|pc|pcs)|\d+(?:\.\d+)?\s*(?:mm|cm|m)\s*[-–/]\s*\d+(?:\.\d+)?\s*(?:"|''|in|ft)?|\d+(?:\.\d+)?\s*(?:mm|cm|m|ft|"|''|-?inch(?:es)?|-?in\b|pcs?\b|pk\b))\)?\s*$/i;

function parseSizeValue(sizeStr) {
  const s = String(sizeStr || '').trim().toLowerCase();
  const isMetric = /(?:mm|cm|\bm\b)/.test(s);
  const isInch = /(?:["']|\bin)/.test(s);
  const isCount = /(?:pc|pk)/.test(s);
  const rank = isMetric ? 1 : isInch ? 2 : isCount ? 3 : 4;

  let baseVal = Number.POSITIVE_INFINITY;
  const mixed = s.match(/^(\d+)\s*[- ]\s*(\d+)\s*\/\s*(\d+)/);
  const frac = s.match(/^(\d+)\s*\/\s*(\d+)/);
  const num = s.match(/^(\d+(?:\.\d+)?)/);

  if (mixed) {
    baseVal = parseInt(mixed[1], 10) + parseInt(mixed[2], 10) / parseInt(mixed[3], 10);
  } else if (frac) {
    baseVal = parseInt(frac[1], 10) / parseInt(frac[2], 10);
  } else if (num) {
    baseVal = parseFloat(num[1]);
  }

  if (isMetric && Number.isFinite(baseVal)) {
    if (/\bcm\b/.test(s) && !/mm/.test(s)) baseVal *= 10;
    else if (/\bm\b/.test(s) && !/mm|cm/.test(s)) baseVal *= 1000;
  }

  return { rank, val: baseVal };
}

function addProductToBucket(buckets, order, p) {
  const rawName = decodeBasicEntities(p.name || '').trim();
  let baseName = rawName;
  let size = '';
  let key = '';

  if (p.familyKey && p.size) {
    baseName = decodeBasicEntities(p.group || rawName).trim();
    size = String(p.size).trim();
    key = `${(p.brand || '').toLowerCase()}||${(p.category || '').toLowerCase()}||${p.familyKey}`;
  } else {
    const match = rawName.match(TRAILING_SIZE_RE);
    if (match && match.index > 2) {
      const candidateBase = rawName.slice(0, match.index).replace(/[\s\-–/,(\u00D8]+$/, '').trim();
      const candidateSize = match[1].replace(/\s+/g, ' ').trim();
      if (candidateBase.length >= 3 && candidateSize.length >= 2) {
        baseName = candidateBase;
        size = candidateSize;
      }
    }
    key = size
      ? `${(p.brand || '').toLowerCase()}||${(p.category || '').toLowerCase()}||${baseName.toLowerCase()}`
      : `__single__${p.id}`;
  }

  if (!buckets.has(key)) {
    buckets.set(key, {
      id: p.id,
      slug: slugify(baseName),
      baseName,
      brand: p.brand || 'General Tools',
      category: p.category || 'Tools',
      image: p.image,
      variants: []
    });
    order.push(key);
  }

  buckets.get(key).variants.push({
    size: size || 'Standard',
    partNumber: p.model || String(p.id),
    image: p.image,
    product: p
  });
}

function finalizeFamily(fam) {
  if (fam.variants.length > 1) {
    fam.variants.sort((a, b) => {
      const pa = parseSizeValue(a.size);
      const pb = parseSizeValue(b.size);
      if (pa.rank !== pb.rank) return pa.rank - pb.rank;
      if (pa.val !== pb.val) return pa.val - pb.val;
      return a.size.localeCompare(b.size, undefined, { numeric: true, sensitivity: 'base' });
    });

    const freq = {};
    fam.variants.forEach((v) => {
      const norm = v.size.toUpperCase();
      freq[norm] = (freq[norm] || 0) + 1;
    });
    fam.variants.forEach((v) => {
      if (freq[v.size.toUpperCase()] > 1) {
        v.size = `${v.size} (${v.partNumber})`;
      }
    });

    fam.baseName = formatBaseTitle(fam.baseName);
    fam.slug = slugify(fam.baseName);
    fam.id = fam.variants[0].product.id;
    fam.image = fam.variants[0].image;
  } else if (fam.variants.length === 1) {
    fam.baseName = formatBaseTitle(decodeBasicEntities(fam.variants[0].product.name));
    fam.slug = slugify(fam.baseName);
  }
  if (!fam.baseName || !fam.baseName.trim()) {
    const first = fam.variants[0];
    const catNo = (first?.product?.specifications || []).find((s) => /cat\.?\s*no/i.test(s.label))?.value;
    fam.baseName = catNo
      ? `${fam.brand} ${fam.category} (${catNo})`
      : `${fam.brand} ${fam.category} ${first?.partNumber || fam.id}`;
    fam.slug = slugify(fam.baseName);
  }
  return fam;
}

function loadAllProducts() {
  global.window = {};
  for (const file of ['js/stanley-data.js', 'js/dewalt-data.js', 'js/miranda-data.js', 'js/groz-data.js']) {
    eval(fs.readFileSync(path.join(ROOT, file), 'utf8'));
  }
  return [
    ...(global.window.STANLEY_PRODUCTS || []),
    ...(global.window.DEWALT_PRODUCTS || []),
    ...(global.window.MIRANDA_PRODUCTS || []),
    ...(global.window.GROZ_PRODUCTS || [])
  ];
}

function buildMetaDescription(fam, primary) {
  const partNo = primary.partNumber;
  const specPairs = (primary.product.specifications || [])
    .filter((s) => s && s.label && s.value && !/^(part number|category|catalog page)$/i.test(s.label))
    .slice(0, 3)
    .map((s) => `${s.label}: ${s.value}`);
  const variantInfo = fam.variants.length > 1 ? `${fam.variants.length} sizes available. ` : '';
  const base = `${fam.baseName} (${fam.brand} Part ${partNo}) in ${fam.category}. ${variantInfo}${specPairs.join('; ')}.`;
  const clean = base.replace(/\s+/g, ' ').trim();
  if (clean.length <= 155) return clean;
  return clean.slice(0, 152).replace(/\s+\S*$/, '') + '...';
}

function buildProductHtml(fam, siblings) {
  const primary = fam.variants[0];
  const partNo = primary.partNumber;
  const brandSlug = slugify(fam.brand);
  const canonicalUrl = `${SITE_URL}/product/${fam.seoSlug}`;
  const rawImg = primary.image || fam.image || '';
  const imgSrc = rawImg ? `/${rawImg.replace(/^\/+/, '')}` : '/og-image.png';
  const absImg = `${SITE_URL}${imgSrc}`;
  const pageTitle = `${fam.baseName} – Part ${partNo} | ${fam.brand} | General Tools`;
  const metaDesc = buildMetaDescription(fam, primary);

  const specs = primary.product.specifications || [];
  const specsRows = specs
    .map(
      (s) =>
        `<tr><th scope="row">${escapeHtml(s.label)}</th><td>${escapeHtml(s.value)}</td></tr>`
    )
    .join('');

  const variantRows = fam.variants
    .map((v) => {
      const priceCell =
        Number(v.product.price) > 0
          ? `INR ${Number(v.product.price).toLocaleString('en-IN')}`
          : 'Request Quote';
      return `<tr><td><code>${escapeHtml(v.partNumber)}</code></td><td>${escapeHtml(v.size)}</td><td>${escapeHtml(priceCell)}</td><td><a class="pdp-quote-link" href="/contact?part=${encodeURIComponent(v.partNumber)}">Quote</a></td></tr>`;
    })
    .join('');

  const siblingLinks = siblings
    .map(
      (sib) =>
        `<li><a href="/product/${escapeHtml(sib.seoSlug)}">${escapeHtml(sib.baseName)} <span class="pdp-sib-part">(${escapeHtml(sib.variants[0].partNumber)})</span></a></li>`
    )
    .join('');

  const productLd = {
    '@context': 'https://schema.org',
    '@type': 'Product',
    name: fam.baseName,
    sku: partNo,
    mpn: partNo,
    image: [absImg],
    description: metaDesc,
    category: fam.category,
    brand: {
      '@type': 'Brand',
      name: fam.brand
    }
  };

  if (Number(primary.product.price) > 0) {
    productLd.offers = {
      '@type': 'Offer',
      url: canonicalUrl,
      priceCurrency: primary.product.currency || 'INR',
      price: String(primary.product.price),
      availability: 'https://schema.org/InStock',
      itemCondition: 'https://schema.org/NewCondition'
    };
  }

  const breadcrumbLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Home', item: `${SITE_URL}/` },
      { '@type': 'ListItem', position: 2, name: fam.brand, item: `${SITE_URL}/products?brand=${encodeURIComponent(brandSlug)}` },
      { '@type': 'ListItem', position: 3, name: fam.category, item: `${SITE_URL}/products?brand=${encodeURIComponent(brandSlug)}&category=${encodeURIComponent(fam.category)}` },
      { '@type': 'ListItem', position: 4, name: fam.baseName, item: canonicalUrl }
    ]
  };

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHtml(pageTitle)}</title>
  <meta name="description" content="${escapeHtml(metaDesc)}">
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}">
  <meta name="theme-color" content="#0B0F1A">
  <link rel="icon" href="/favicon.ico" sizes="any">
  <link rel="icon" type="image/svg+xml" href="/favicon.svg">
  <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32x32.png">
  <link rel="icon" type="image/png" sizes="16x16" href="/favicon-16x16.png">
  <link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
  <link rel="manifest" href="/site.webmanifest">
  <meta property="og:type" content="product">
  <meta property="og:site_name" content="General Tools">
  <meta property="og:title" content="${escapeHtml(pageTitle)}">
  <meta property="og:description" content="${escapeHtml(metaDesc)}">
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}">
  <meta property="og:image" content="${escapeHtml(absImg)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(pageTitle)}">
  <meta name="twitter:description" content="${escapeHtml(metaDesc)}">
  <meta name="twitter:image" content="${escapeHtml(absImg)}">
  <link rel="stylesheet" href="/style.min.css?v=20261208a">
  <style>
    .pdp-main{background:#FBFBFD;color:#0F172A;padding:24px 0 56px}
    .pdp-crumbs{display:flex;flex-wrap:wrap;gap:6px;font-size:.82rem;color:#475569;margin:0 0 18px;padding:0;list-style:none}
    .pdp-crumbs a:hover{text-decoration:underline;color:#0B0F1A}
    .pdp-grid{display:grid;grid-template-columns:1fr;gap:24px;align-items:start}
    @media(min-width:900px){.pdp-grid{grid-template-columns:420px minmax(0,1fr);gap:32px}}
    .pdp-stage{background:#FFFFFF;border:1px solid rgba(15,23,42,.1);border-radius:16px;padding:24px;display:flex;align-items:center;justify-content:center;aspect-ratio:4/3}
    .pdp-stage img{max-width:100%;max-height:100%;width:auto;height:auto;object-fit:contain}
    .pdp-meta{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-bottom:10px}
    .pdp-badge{display:inline-block;padding:4px 10px;border-radius:9999px;font-size:.75rem;font-weight:800;text-transform:uppercase;letter-spacing:.04em;background:#0B0F1A;color:#FFE000}
    .pdp-part-pill{display:inline-block;padding:4px 10px;border-radius:9999px;font-size:.75rem;font-weight:700;background:#F1F5F9;color:#0F172A;border:1px solid rgba(15,23,42,.12)}
    .pdp-title{margin:0 0 10px;font-size:clamp(1.5rem,3vw,2.1rem);line-height:1.2;font-weight:800;color:#0B0F1A}
    .pdp-desc{margin:0 0 18px;color:#334155;font-size:.95rem;line-height:1.55}
    .pdp-cta-row{display:flex;flex-wrap:wrap;gap:10px;margin-bottom:24px}
    .pdp-section-h2{margin:28px 0 12px;font-size:1.15rem;font-weight:800;color:#0B0F1A}
    .pdp-table{width:100%;border-collapse:collapse;background:#FFFFFF;border:1px solid rgba(15,23,42,.1);border-radius:12px;overflow:hidden;font-size:.875rem}
    .pdp-table th,.pdp-table td{padding:10px 14px;border-bottom:1px solid rgba(15,23,42,.08);text-align:left;vertical-align:top}
    .pdp-table th{width:36%;color:#475569;font-weight:700;background:#F8FAFC}
    .pdp-quote-link{display:inline-block;padding:4px 10px;border-radius:8px;background:#FFE000;color:#0B0F1A;font-weight:800;font-size:.78rem}
    .pdp-sibs{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px;padding:0;margin:0;list-style:none}
    .pdp-sibs a{display:block;padding:10px 12px;background:#FFFFFF;border:1px solid rgba(15,23,42,.1);border-radius:10px;font-size:.85rem;font-weight:600;color:#0F172A}
    .pdp-sibs a:hover{border-color:#0B0F1A}
    .pdp-sib-part{color:#475569;font-weight:500}
  </style>
  <script type="application/ld+json">${JSON.stringify(productLd)}</script>
  <script type="application/ld+json">${JSON.stringify(breadcrumbLd)}</script>
</head>
<body>
  <div class="top-notice-bar" role="region" aria-label="Site notice">
    <div class="container top-notice-inner">
      <a href="mailto:enquiry@general.tools" class="top-notice-email">enquiry@general.tools</a>
      <span class="top-notice-disclaimer">This is not an official website</span>
    </div>
  </div>
  <header class="site-header" id="site-header">
    <div class="container header-inner">
      <a href="/" class="brand-logo" aria-label="General Tools Home">
        <img src="/images/gt-logo.svg" alt="General Tools" width="120" height="19">
        <span class="brand-logo-text">TOOLS<span class="brand-logo-reg">&reg;</span></span>
      </a>
      <nav class="desktop-nav" aria-label="Primary navigation">
        <a href="/" class="nav-link">Home</a>
        <a href="/products" class="nav-link is-active">Products</a>
        <a href="/brands" class="nav-link">Brands</a>
        <a href="/parts" class="nav-link">Part Lookup</a>
        <a href="/contact" class="nav-link">Contact Us</a>
      </nav>
      <div class="header-actions">
        <a href="/contact?part=${encodeURIComponent(partNo)}" class="btn btn-primary header-quote-cta">Request Quote</a>
      </div>
    </div>
  </header>

  <main class="pdp-main" id="main-content">
    <div class="container">
      <nav aria-label="Breadcrumb">
        <ol class="pdp-crumbs">
          <li><a href="/">Home</a> &rsaquo;</li>
          <li><a href="/products?brand=${encodeURIComponent(brandSlug)}">${escapeHtml(fam.brand)}</a> &rsaquo;</li>
          <li><a href="/products?brand=${encodeURIComponent(brandSlug)}&amp;category=${encodeURIComponent(fam.category)}">${escapeHtml(fam.category)}</a> &rsaquo;</li>
          <li aria-current="page">${escapeHtml(fam.baseName)}</li>
        </ol>
      </nav>

      <div class="pdp-grid">
        <div class="pdp-stage">
          <img src="${escapeHtml(imgSrc)}" alt="${escapeHtml(`${fam.brand} ${fam.baseName} (${partNo})`)}" width="480" height="360" decoding="async">
        </div>

        <div>
          <div class="pdp-meta">
            <span class="pdp-badge">${escapeHtml(fam.brand)}</span>
            <span class="pdp-part-pill">Part ${escapeHtml(partNo)}</span>
            <span class="pdp-part-pill">${escapeHtml(fam.category)}</span>
          </div>
          <h1 class="pdp-title">${escapeHtml(fam.baseName)}</h1>
          <p class="pdp-desc">${escapeHtml(metaDesc)}</p>
          <div class="pdp-cta-row">
            <a href="/contact?part=${encodeURIComponent(partNo)}" class="btn btn-primary">Request Quote for ${escapeHtml(partNo)}</a>
            <a href="/products?brand=${encodeURIComponent(brandSlug)}&amp;category=${encodeURIComponent(fam.category)}" class="btn btn-secondary-light">More in ${escapeHtml(fam.category)}</a>
            <a href="/brands" class="btn btn-secondary-light">All Brands</a>
          </div>

          <h2 class="pdp-section-h2">Technical Specifications</h2>
          <table class="pdp-table">
            <tbody>
              ${specsRows || `<tr><th scope="row">Part Number</th><td>${escapeHtml(partNo)}</td></tr><tr><th scope="row">Brand</th><td>${escapeHtml(fam.brand)}</td></tr><tr><th scope="row">Category</th><td>${escapeHtml(fam.category)}</td></tr>`}
            </tbody>
          </table>

          <h2 class="pdp-section-h2">Available Variants &amp; Part Numbers (${fam.variants.length})</h2>
          <table class="pdp-table">
            <thead>
              <tr><th scope="col">Part Number</th><th scope="col">Size / Spec</th><th scope="col">Pricing</th><th scope="col">Action</th></tr>
            </thead>
            <tbody>
              ${variantRows}
            </tbody>
          </table>
        </div>
      </div>

      ${
        siblingLinks
          ? `<section aria-label="Related products"><h2 class="pdp-section-h2">Related ${escapeHtml(fam.brand)} ${escapeHtml(fam.category)}</h2><ul class="pdp-sibs">${siblingLinks}</ul></section>`
          : ''
      }
    </div>
  </main>

  <footer class="site-footer">
    <div class="container">
      <div class="footer-meta">
        <span>This is not an official website &bull; Independent B2B Tool Catalog Portal</span>
        <span>&copy; 2026 General Tools &amp; Instruments. All rights reserved.</span>
      </div>
    </div>
  </footer>
</body>
</html>
`;
}

function main() {
  const allProducts = loadAllProducts();
  const buckets = new Map();
  const order = [];
  for (const p of allProducts) {
    addProductToBucket(buckets, order, p);
  }
  const families = order.map((k) => finalizeFamily(buckets.get(k)));

  // Assign deterministic, unique SEO slugs: brand-basename-partnumber
  const usedSlugs = new Set();
  for (const fam of families) {
    const primaryPart = fam.variants[0]?.partNumber || String(fam.id);
    let candidate = slugify(`${fam.brand} ${fam.baseName} ${primaryPart}`).slice(0, 96).replace(/-+$/, '');
    if (!candidate) candidate = `item-${fam.id}`;
    if (usedSlugs.has(candidate)) {
      let n = 2;
      while (usedSlugs.has(`${candidate}-${n}`)) n++;
      candidate = `${candidate}-${n}`;
    }
    usedSlugs.add(candidate);
    fam.seoSlug = candidate;
  }

  // Group siblings by brand + category for internal linking
  const byGroup = new Map();
  for (const fam of families) {
    const gk = `${fam.brand}||${fam.category}`;
    if (!byGroup.has(gk)) byGroup.set(gk, []);
    byGroup.get(gk).push(fam);
  }

  const productRoot = path.join(ROOT, 'product');
  fs.rmSync(productRoot, { recursive: true, force: true });
  fs.mkdirSync(productRoot, { recursive: true });

  for (const fam of families) {
    const groupList = byGroup.get(`${fam.brand}||${fam.category}`) || [];
    const siblings = groupList.filter((x) => x !== fam).slice(0, 6);
    const outDir = path.join(productRoot, fam.seoSlug);
    fs.mkdirSync(outDir, { recursive: true });
    fs.writeFileSync(path.join(outDir, 'index.html'), buildProductHtml(fam, siblings), 'utf8');
  }

  // Write robots.txt
  const robotsTxt = `User-agent: *\nAllow: /\nDisallow: /scratch/\n\nSitemap: ${SITE_URL}/sitemap.xml\n`;
  fs.writeFileSync(path.join(ROOT, 'robots.txt'), robotsTxt, 'utf8');

  // Write sitemap.xml (core pages + all product family URLs)
  const today = new Date().toISOString().slice(0, 10);
  const coreUrls = [
    { loc: `${SITE_URL}/`, priority: '1.0', changefreq: 'weekly' },
    { loc: `${SITE_URL}/products`, priority: '0.9', changefreq: 'weekly' },
    { loc: `${SITE_URL}/brands`, priority: '0.8', changefreq: 'monthly' },
    { loc: `${SITE_URL}/parts`, priority: '0.8', changefreq: 'weekly' },
    { loc: `${SITE_URL}/contact`, priority: '0.7', changefreq: 'monthly' }
  ];

  const urlNodes = [
    ...coreUrls.map(
      (u) =>
        `  <url><loc>${u.loc}</loc><lastmod>${today}</lastmod><changefreq>${u.changefreq}</changefreq><priority>${u.priority}</priority></url>`
    ),
    ...families.map(
      (f) =>
        `  <url><loc>${SITE_URL}/product/${f.seoSlug}</loc><lastmod>${today}</lastmod><changefreq>monthly</changefreq><priority>0.6</priority></url>`
    )
  ];

  const sitemapXml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlNodes.join('\n')}\n</urlset>\n`;
  fs.writeFileSync(path.join(ROOT, 'sitemap.xml'), sitemapXml, 'utf8');

  console.log(`Built ${families.length} crawlable product pages from ${allProducts.length} SKUs.`);
  console.log(`Generated robots.txt and sitemap.xml (${coreUrls.length + families.length} URLs).`);
}

main();
