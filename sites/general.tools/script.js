/**
 * General Tools & Commercial Supply — Core UI, Family Variant Grouping & Catalog Engine
 * Minimal Vanilla JS • Groups 1,925 SKUs into Product Families Once on Load
 */
(function () {
  const PAGE_STEP = 36;
  const MAX_VISIBLE_CHIPS = 6;

  const SVG = {
    eye: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>',
    quote: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="12" y1="18" x2="12" y2="12"/><line x1="9" y1="15" x2="15" y2="15"/></svg>',
    mail: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>',
    info: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>',
    wrench: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/></svg>',
    ruler: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.41 2.41 0 0 1 0-3.4l2.6-2.6a2.41 2.41 0 0 1 3.4 0Z"/><path d="m14.5 12.5 2-2"/><path d="m11.5 9.5 2-2"/><path d="m8.5 6.5 2-2"/><path d="m17.5 15.5 2-2"/></svg>',
    box: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M21 16V8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16z"/><polyline points="3.27 6.96 12 12.01 20.73 6.96"/><line x1="12" y1="22.08" x2="12" y2="12"/></svg>',
    zap: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"/></svg>',
    shield: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
    scissors: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>',
    x: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>'
  };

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
      .map(w => {
        const bare = w.replace(/[^a-zA-Z0-9/-]/g, '');
        if (ACRONYMS.has(bare)) return w;
        if (/^\d+[A-Z]+$/i.test(bare)) return w.toUpperCase();
        return w.charAt(0).toUpperCase() + w.slice(1).toLowerCase();
      })
      .join(' ');
  }

  function slugify(text) {
    return String(text || '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');
  }

  /* ========================================================================
     VARIANT GROUPING ENGINE (Executed ONCE on Load)
     Extracts trailing size tokens: mm/cm/m, inches & fractions, ranges, NxM, PC/PK
     ======================================================================== */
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

    // Scale cm and m to mm-equivalent so 6MM–24MM sort before 1M/3M/5M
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
      fam.variants.forEach(v => {
        const norm = v.size.toUpperCase();
        freq[norm] = (freq[norm] || 0) + 1;
      });
      fam.variants.forEach(v => {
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

    // Build pre-lowercased search token blob ONCE per family to eliminate inner loops during typing
    const parts = [fam.baseName, fam.brand, fam.category];
    for (let i = 0; i < fam.variants.length; i++) {
      const v = fam.variants[i];
      parts.push(v.partNumber, v.size, v.product.name || '');
      if (v.product.features && v.product.features.length) {
        parts.push(v.product.features.join(' '));
      }
    }
    fam._searchBlob = parts.join('\n').toLowerCase();
    return fam;
  }

  function groupVariants(products) {
    const buckets = new Map();
    const order = [];
    for (const p of products || []) {
      addProductToBucket(buckets, order, p);
    }
    return order.map(k => finalizeFamily(buckets.get(k)));
  }

  function yieldToMain() {
    if (typeof scheduler !== 'undefined' && typeof scheduler.yield === 'function') {
      return scheduler.yield();
    }
    return new Promise(resolve => setTimeout(resolve, 0));
  }

  async function groupVariantsAsync(products) {
    const list = products || [];
    const buckets = new Map();
    const order = [];
    const CHUNK = 500;
    for (let i = 0; i < list.length; i += CHUNK) {
      const end = Math.min(i + CHUNK, list.length);
      for (let j = i; j < end; j++) {
        addProductToBucket(buckets, order, list[j]);
      }
      if (end < list.length) await yieldToMain();
    }
    const families = new Array(order.length);
    for (let i = 0; i < order.length; i += CHUNK) {
      const end = Math.min(i + CHUNK, order.length);
      for (let j = i; j < end; j++) {
        families[j] = finalizeFamily(buckets.get(order[j]));
      }
      if (end < order.length) await yieldToMain();
    }
    return families;
  }

  let cachedFamilies = null;
  let cachedFamiliesPromise = null;
  let familyById = new Map();
  let familyByProductId = new Map();

  function indexFamilies(families) {
    familyById = new Map();
    familyByProductId = new Map();
    for (let i = 0; i < families.length; i++) {
      const fam = families[i];
      familyById.set(String(fam.id), fam);
      for (let j = 0; j < fam.variants.length; j++) {
        const v = fam.variants[j];
        familyByProductId.set(String(v.product.id), fam);
        if (v.partNumber) familyByProductId.set(String(v.partNumber).toLowerCase(), fam);
      }
    }
  }

  function ensureFamiliesLoaded() {
    if (cachedFamilies) return cachedFamilies;
    const all = [
      ...(window.STANLEY_PRODUCTS || []),
      ...(window.DEWALT_PRODUCTS || []),
      ...(window.MIRANDA_PRODUCTS || []),
      ...(window.GROZ_PRODUCTS || [])
    ];
    if (!all.length && window.GT_HOME_FEATURED_FAMILIES && window.GT_HOME_FEATURED_FAMILIES.length) {
      indexFamilies(window.GT_HOME_FEATURED_FAMILIES);
      return window.GT_HOME_FEATURED_FAMILIES;
    }
    cachedFamilies = groupVariants(all);
    indexFamilies(cachedFamilies);
    return cachedFamilies;
  }

  async function ensureFamiliesLoadedAsync() {
    if (cachedFamilies) return cachedFamilies;
    if (cachedFamiliesPromise) return cachedFamiliesPromise;
    const all = [
      ...(window.STANLEY_PRODUCTS || []),
      ...(window.DEWALT_PRODUCTS || []),
      ...(window.MIRANDA_PRODUCTS || []),
      ...(window.GROZ_PRODUCTS || [])
    ];
    cachedFamiliesPromise = groupVariantsAsync(all).then(fams => {
      cachedFamilies = fams;
      indexFamilies(fams);
      cachedFamiliesPromise = null;
      return fams;
    });
    return cachedFamiliesPromise;
  }

  function invalidateCatalogFamilies() {
    cachedFamilies = null;
    cachedFamiliesPromise = null;
  }

  function batchWriteHtml(el, html) {
    if (!el) return;
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function' && typeof document.createRange === 'function') {
      const renderToken = (Number(el.dataset.renderToken || 0) + 1);
      el.dataset.renderToken = String(renderToken);
      window.requestAnimationFrame(() => {
        if (el.dataset.renderToken !== String(renderToken)) return;
        const range = document.createRange();
        range.selectNodeContents(el);
        const frag = range.createContextualFragment(html);
        el.replaceChildren(frag);
      });
      return;
    }
    el.innerHTML = html;
  }

  function getFamilyForProduct(product) {
    if (!product) return null;
    if (!cachedFamilies && window.GT_HOME_FEATURED_FAMILIES && !(window.STANLEY_PRODUCTS && window.STANLEY_PRODUCTS.length)) {
      indexFamilies(window.GT_HOME_FEATURED_FAMILIES);
    } else {
      ensureFamiliesLoaded();
    }
    return (
      familyByProductId.get(String(product.id)) ||
      (product.model ? familyByProductId.get(String(product.model).toLowerCase()) : null) ||
      null
    );
  }

  window.groupVariants = groupVariants;
  window.getCatalogFamilies = ensureFamiliesLoaded;
  window.getCatalogFamiliesAsync = ensureFamiliesLoadedAsync;
  window.invalidateCatalogFamilies = invalidateCatalogFamilies;
  window.getFamilyForProduct = getFamilyForProduct;

  function getPartType(categoryName) {
    const cat = (categoryName || '').toLowerCase();
    if ((cat.includes('set') && !cat.includes('spanner')) || cat.includes('socket')) return 'Tool Sets & Kits';
    if (cat.includes('measuring')) return 'Measuring & Layout';
    if (cat.includes('power') || cat.includes('specialty')) return 'Power & Laser Tools';
    if (cat.includes('storage') || cat.includes('truck')) return 'Storage & Material Handling';
    if (cat.includes('accessor')) return 'Accessories';
    return 'Hand Tools & Spanners';
  }

  function getMoqBucket(product) {
    const spec = (product.specifications || []).find(s => /minimum order/i.test(s.label));
    const val = spec ? spec.value : String(product.moq || '1');
    const num = parseInt(val, 10);
    return !isNaN(num) && num > 1 ? 'Bulk Pack (2+)' : 'Single Unit (1)';
  }

  function getCategoryIcon(catName) {
    const c = catName.toLowerCase();
    if (c.includes('measur')) return SVG.ruler;
    if (c.includes('power') || c.includes('insulat')) return SVG.zap;
    if (c.includes('cut') || c.includes('drill') || c.includes('tap') || c.includes('endmill') || c.includes('burr') || c.includes('toolbit') || c.includes('carbide') || c.includes('tct')) return SVG.scissors;
    if (c.includes('storage') || c.includes('truck') || c.includes('set')) return SVG.box;
    if (c.includes('strik') || c.includes('clamp')) return SVG.shield;
    return SVG.wrench;
  }

  /* ========================================================================
     FAMILY PRODUCT CARD RENDERER + 150ms VARIANT SWITCHING
     ======================================================================== */
  function renderFamilyCardHtml(family, initialIdx = 0) {
    const fallback = window.GT_FALLBACK_IMG || '';
    const variants = family.variants;
    const safeIdx = initialIdx >= 0 && initialIdx < variants.length ? initialIdx : 0;
    const active = variants[safeIdx];
    const vp = active.product;
    const partNo = active.partNumber;
    const isMulti = variants.length > 1;

    const brandBadge =
      family.brand === 'DeWalt'
        ? '<span class="brand-badge brand-badge-dewalt">DeWalt®</span>'
        : family.brand === 'Miranda'
        ? '<span class="brand-badge brand-badge-miranda">Miranda®</span>'
        : family.brand === 'Groz'
        ? '<span class="brand-badge brand-badge-groz">Groz®</span>'
        : '<span class="brand-badge brand-badge-stanley">Stanley®</span>';

    const firstSize = variants[0].size;
    const lastSize = variants[variants.length - 1].size;
    const summaryText =
      variants.length <= 1
        ? ''
        : firstSize !== lastSize
        ? `${variants.length} sizes (${firstSize}–${lastSize})`
        : `${variants.length} options`;

    const specSnippet =
      !isMulti && vp.specifications && vp.specifications[1]
        ? `${vp.specifications[1].label}: ${vp.specifications[1].value}`
        : vp.size
        ? `Size: ${vp.size}`
        : family.category;

    const famIdAttr = escapeHtml(String(family.id));

    return `
      <article class="product-card" data-family-id="${famIdAttr}" data-selected-idx="${safeIdx}">
        <div class="product-stage is-loading" data-action-quickview onclick="window.openFamilyQuickView('${famIdAttr}', this)">
          <img
            src="${escapeHtml(active.image || family.image)}"
            alt="${escapeHtml(vp.name)}"
            width="240"
            height="180"
            loading="lazy"
            decoding="async"
            onload="this.parentElement.classList.remove('is-loading')"
            onerror="this.onerror=null;this.src='${fallback}';this.parentElement.classList.remove('is-loading')"
          >
          <div class="product-top-badges">
            ${brandBadge}
          </div>
          <button
            type="button"
            class="quick-view-btn"
            onclick="event.stopPropagation();window.openFamilyQuickView('${famIdAttr}', this)"
            aria-label="Quick view ${escapeHtml(family.baseName)}"
            title="View Full Specs & Sizes"
          >${SVG.eye}</button>
        </div>

        <div class="product-body">
          <div>
            <div class="product-cat-label">${escapeHtml(family.category)}</div>
            <h3 class="product-title" onclick="window.openFamilyQuickView('${famIdAttr}', this)" title="${escapeHtml(family.baseName)}">${escapeHtml(family.baseName)}</h3>
            ${
              isMulti
                ? `<div class="family-meta-row">
                     <span class="family-summary-pill">${escapeHtml(summaryText)}</span>
                   </div>`
                : ''
            }
          </div>

          <div class="product-actions">
            <div class="product-primary-row">
              <button
                type="button"
                class="btn btn-secondary-light btn-specs"
                onclick="window.openFamilyQuickView('${famIdAttr}', this)"
                title="View product details and specifications"
              >
                ${SVG.info}
                <span class="label-desktop">Specs</span><span class="label-mobile">View Details</span>
              </button>
              <button
                type="button"
                class="btn btn-primary btn-add-quote"
                data-card-add-btn
                onclick="window.addFamilyVariantToCart('${famIdAttr}', this)"
              >
                ${SVG.quote}
                <span>Add to quote</span>
              </button>
            </div>
          </div>
        </div>
      </article>
    `;
  }

  function closeAllVariantPopovers(exceptCard) {
    document.querySelectorAll('.variant-popover.is-open').forEach(pop => {
      const card = pop.closest('.product-card');
      if (exceptCard && card === exceptCard) return;
      pop.classList.remove('is-open');
      card?.classList.remove('has-popover-open');
      card?.querySelector('[data-variant-more]')?.setAttribute('aria-expanded', 'false');
    });
  }

  function selectCardVariant(card, variantIdx) {
    if (!card) return;
    ensureFamiliesLoaded();
    const fam = familyById.get(String(card.dataset.familyId));
    if (!fam || !fam.variants[variantIdx]) return;

    const v = fam.variants[variantIdx];
    const vp = v.product;
    const partNo = v.partNumber;
    const toastText = fam.variants.length > 1 ? `${fam.baseName} ${v.size}` : fam.baseName;

    card.dataset.selectedIdx = String(variantIdx);
    card.querySelectorAll('[data-variant-idx]').forEach(btn => {
      const isMatch = Number(btn.dataset.variantIdx) === variantIdx;
      btn.setAttribute('aria-checked', String(isMatch));
      btn.setAttribute('tabindex', isMatch ? '0' : '-1');
    });
    const moreBtn = card.querySelector('[data-variant-more]');
    if (moreBtn) {
      const hc = Number(moreBtn.dataset.hiddenCount || 0);
      if (variantIdx >= MAX_VISIBLE_CHIPS) {
        moreBtn.innerHTML = `${escapeHtml(v.size)} (+${hc} more) &#9662;`;
        moreBtn.style.background = 'var(--accent)';
        moreBtn.style.color = 'var(--bg-dark)';
        moreBtn.style.borderStyle = 'solid';
        moreBtn.style.borderColor = 'var(--bg-dark)';
      } else {
        moreBtn.innerHTML = `+${hc} more &#9662;`;
        moreBtn.style.background = '';
        moreBtn.style.color = '';
        moreBtn.style.borderStyle = '';
        moreBtn.style.borderColor = '';
      }
    }
    closeAllVariantPopovers();

    const imgEl = card.querySelector('.product-stage img');
    const tagEl = card.querySelector('[data-card-part-tag]');
    const lineEl = card.querySelector('[data-card-part-line]');
    const inqEl = card.querySelector('[data-card-inquire-link]');
    const fadeTargets = [imgEl, tagEl, lineEl].filter(Boolean);

    fadeTargets.forEach(el => el.classList.add('is-fading'));

    setTimeout(() => {
      if (tagEl) tagEl.textContent = `#${partNo}`;
      if (lineEl) lineEl.textContent = `Part Number: #${partNo}`;
      if (imgEl && v.image && imgEl.getAttribute('src') !== v.image) {
        imgEl.setAttribute('src', v.image);
        imgEl.setAttribute('alt', vp.name);
      }
      if (inqEl) {
        inqEl.setAttribute(
          'href',
          `contact.html?part=${encodeURIComponent(partNo)}&name=${encodeURIComponent(toastText)}&brand=${encodeURIComponent(fam.brand)}`
        );
      }
      fadeTargets.forEach(el => el.classList.remove('is-fading'));
    }, 150);
  }

  function getSelectedVariantForCard(familyId, triggerEl) {
    ensureFamiliesLoaded();
    const fam = familyById.get(String(familyId));
    if (!fam) return { fam: null, idx: 0, variant: null };
    const card = triggerEl && triggerEl.closest ? triggerEl.closest('.product-card') : null;
    const idx = card ? Number(card.dataset.selectedIdx || 0) : 0;
    return { fam, idx, variant: fam.variants[idx] || fam.variants[0] };
  }

  window.addFamilyVariantToCart = function (familyId, triggerEl) {
    const { fam, variant } = getSelectedVariantForCard(familyId, triggerEl);
    if (!fam || !variant) return;
    const label = fam.variants.length > 1 ? `${fam.baseName} ${variant.size}` : fam.baseName;
    if (typeof window.addToCart === 'function') {
      window.addToCart(variant.product.id, 1, {
        toastLabel: label,
        displayName: label,
        size: variant.size
      });
    }
  };

  window.openFamilyQuickView = function (familyId, triggerEl) {
    const { fam, idx, variant } = getSelectedVariantForCard(familyId, triggerEl);
    if (!fam || !variant) return;
    if (typeof window.openProductModal === 'function') {
      window.openProductModal(variant.product.id, { family: fam, sizeIndex: idx });
    }
  };

  // Delegated card chip clicks, "+N more" popover toggle, and radiogroup arrow keys
  document.addEventListener('click', (e) => {
    const chip = e.target.closest('.product-card [data-variant-idx]');
    if (chip) {
      const card = chip.closest('.product-card');
      selectCardVariant(card, Number(chip.dataset.variantIdx));
      return;
    }

    const moreBtn = e.target.closest('.product-card [data-variant-more]');
    if (moreBtn) {
      e.stopPropagation();
      const card = moreBtn.closest('.product-card');
      const pop = card?.querySelector('.variant-popover');
      if (!pop) return;
      const willOpen = !pop.classList.contains('is-open');
      closeAllVariantPopovers(card);
      pop.classList.toggle('is-open', willOpen);
      card.classList.toggle('has-popover-open', willOpen);
      moreBtn.setAttribute('aria-expanded', String(willOpen));
      return;
    }

    if (!e.target.closest('.variant-selector-wrap')) {
      closeAllVariantPopovers();
    }
  });

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeAllVariantPopovers();
      return;
    }
    const chip = e.target.closest('.product-card .variant-radiogroup [data-variant-idx]');
    if (!chip) return;
    const rg = chip.closest('.variant-radiogroup');
    const card = chip.closest('.product-card');
    const chips = Array.from(rg.querySelectorAll('[data-variant-idx]')).filter(el => el.offsetParent !== null);
    if (chips.length === 0) return;
    const curr = chips.indexOf(chip);
    let next = -1;
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (curr + 1) % chips.length;
    else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (curr - 1 + chips.length) % chips.length;
    else if (e.key === 'Home') next = 0;
    else if (e.key === 'End') next = chips.length - 1;

    if (next > -1) {
      e.preventDefault();
      selectCardVariant(card, Number(chips[next].dataset.variantIdx));
      chips[next].focus();
    }
  });

  function mountMobileTabBar() {
    if (!document.body || typeof document.createElement !== 'function') return;
    if (document.getElementById('mobile-bottom-tabbar')) return;

    const path = (window.location && window.location.pathname ? window.location.pathname : '').toLowerCase();
    const activePage = path.includes('products')
      ? 'products.html'
      : path.includes('brands')
      ? 'brands.html'
      : path.includes('parts')
      ? 'parts.html'
      : path.includes('contact')
      ? 'contact.html'
      : 'index.html';

    const tabs = [
      {
        href: 'index.html',
        label: 'Home',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/><polyline points="9 22 9 12 15 12 15 22"/></svg>'
      },
      {
        href: 'products.html',
        label: 'Products',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/></svg>'
      },
      {
        href: 'brands.html',
        label: 'Brands',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2"/></svg>'
      },
      {
        href: 'parts.html',
        label: 'Parts',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>'
      },
      {
        href: 'contact.html',
        label: 'Contact',
        icon: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>'
      }
    ];

    const nav = document.createElement('nav');
    nav.id = 'mobile-bottom-tabbar';
    nav.className = 'mobile-tabbar';
    nav.setAttribute('aria-label', 'Mobile navigation');
    nav.innerHTML = tabs
      .map(t => {
        const active = t.href === activePage;
        return `<a href="${t.href}" class="mobile-tab-item${active ? ' is-active' : ''}"${active ? ' aria-current="page"' : ''}>${t.icon}<span>${t.label}</span></a>`;
      })
      .join('');
    document.body.appendChild(nav);
  }

  /* ========================================================================
     GLOBAL: Sticky Header Shrink, Floating Tab Bar, Search, GPU Scroll Reveal
     ======================================================================== */
  function initGlobalHeaderAndMotion() {
    mountMobileTabBar();

    const header = document.getElementById('site-header');
    if (header) {
      let scrollTicking = false;
      const updateHeaderScroll = () => {
        scrollTicking = false;
        const scrolled = window.scrollY > 24;
        header.classList.toggle('is-scrolled', scrolled);
      };
      const onScroll = () => {
        if (!scrollTicking) {
          scrollTicking = true;
          requestAnimationFrame(updateHeaderScroll);
        }
      };
      updateHeaderScroll();
      window.addEventListener('scroll', onScroll, { passive: true });
    }

    const searchBtn = document.getElementById('header-search-btn');
    const searchBar = document.getElementById('header-search-bar');
    const headerSearchInput = document.getElementById('header-search-input');
    const headerSearchForm = document.getElementById('header-search-form');

    if (searchBtn) {
      searchBtn.addEventListener('click', () => {
        const catalogSearch = document.getElementById('catalog-search');
        if (catalogSearch) {
          catalogSearch.scrollIntoView({ behavior: 'smooth', block: 'center' });
          setTimeout(() => catalogSearch.focus(), 180);
          return;
        }
        if (searchBar) {
          const open = searchBar.classList.toggle('is-open');
          searchBtn.setAttribute('aria-expanded', String(open));
          if (open && headerSearchInput) headerSearchInput.focus();
        }
      });
    }

    if (headerSearchForm && headerSearchInput) {
      headerSearchForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const q = headerSearchInput.value.trim();
        window.location.href = q ? `products.html?q=${encodeURIComponent(q)}` : 'products.html';
      });
    }

    const reveals = document.querySelectorAll('.reveal-up');
    if (reveals.length) {
      const reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      if (reduced || !('IntersectionObserver' in window)) {
        reveals.forEach(el => el.classList.add('is-visible'));
      } else {
        const io = new IntersectionObserver(
          (entries) => {
            let visibleBatchIdx = 0;
            entries.forEach(entry => {
              if (entry.isIntersecting) {
                const staggerStep = Math.min(visibleBatchIdx++, 3);
                entry.target.style.transitionDelay = `${staggerStep * 40}ms`;
                entry.target.style.willChange = 'transform, opacity';
                entry.target.classList.add('is-visible');
                entry.target.addEventListener(
                  'transitionend',
                  () => {
                    entry.target.style.willChange = 'auto';
                    entry.target.style.transitionDelay = '';
                  },
                  { once: true }
                );
                io.unobserve(entry.target);
              }
            });
          },
          { threshold: 0.05, rootMargin: '0px 0px -20px 0px' }
        );
        reveals.forEach(el => io.observe(el));
      }
    }
  }

  /* ========================================================================
     HOME PAGE: Featured Carousel, Category Grid, FAQ Accordion
     ======================================================================== */
  function initHomePage() {
    const carouselTrack = document.getElementById('featured-carousel-track');
    const catGrid = document.getElementById('home-category-grid');
    const faqCount = document.querySelectorAll ? document.querySelectorAll('.faq-trigger').length : 0;
    if (!carouselTrack && !catGrid && !faqCount) return;

    const hasFullCatalog =
      (window.STANLEY_PRODUCTS && window.STANLEY_PRODUCTS.length) ||
      (window.DEWALT_PRODUCTS && window.DEWALT_PRODUCTS.length) ||
      (window.MIRANDA_PRODUCTS && window.MIRANDA_PRODUCTS.length) ||
      (window.GROZ_PRODUCTS && window.GROZ_PRODUCTS.length);

    if (hasFullCatalog) {
      const families = ensureFamiliesLoaded();
      if (carouselTrack && families.length) {
        const preferredModels = ['STMT98109-1', 'DWMT81534-1', 'MRD-0001', '70-942E', 'MRD-0674', 'DWMT81610-0', 'MAM1-SC', 'MRD-3584'];
        const picked = [];
        preferredModels.forEach(m => {
          const fam = familyByProductId.get(m.toLowerCase());
          if (fam && !picked.includes(fam)) picked.push(fam);
        });
        families.forEach(f => {
          if (picked.length < 8 && !picked.includes(f)) picked.push(f);
        });
        batchWriteHtml(carouselTrack, picked.map(f => renderFamilyCardHtml(f, 0)).join(''));
      }
      if (catGrid && families.length) {
        const counts = {};
        families.forEach(f => {
          counts[f.category] = (counts[f.category] || 0) + 1;
        });
        const topCats = Object.entries(counts).sort((a, b) => b[1] - a[1]).slice(0, 8);
        batchWriteHtml(
          catGrid,
          topCats
            .map(
              ([cat, count]) => `
        <a href="products.html?category=${encodeURIComponent(cat)}" class="category-tile">
          <div class="category-tile-icon">${getCategoryIcon(cat)}</div>
          <div style="min-width:0;">
            <div class="category-tile-name">${escapeHtml(cat)}</div>
            <div class="category-tile-count">${count.toLocaleString()} product lines</div>
          </div>
        </a>`
            )
            .join('')
        );
      }
    } else if (window.GT_HOME_FEATURED_FAMILIES && window.GT_HOME_FEATURED_FAMILIES.length) {
      const featFamilies = window.GT_HOME_FEATURED_FAMILIES;
      indexFamilies(featFamilies);
      if (carouselTrack) {
        batchWriteHtml(carouselTrack, featFamilies.map(f => renderFamilyCardHtml(f, 0)).join(''));
      }
      if (catGrid && window.GT_HOME_TOP_CATEGORIES) {
        batchWriteHtml(
          catGrid,
          window.GT_HOME_TOP_CATEGORIES
            .map(
              ([cat, count]) => `
        <a href="products.html?category=${encodeURIComponent(cat)}" class="category-tile">
          <div class="category-tile-icon">${getCategoryIcon(cat)}</div>
          <div style="min-width:0;">
            <div class="category-tile-name">${escapeHtml(cat)}</div>
            <div class="category-tile-count">${Number(count).toLocaleString()} product lines</div>
          </div>
        </a>`
            )
            .join('')
        );
      }
    }

    if (carouselTrack) {
      document.getElementById('carousel-prev-btn')?.addEventListener('click', () => carouselTrack.scrollBy({ left: -310, behavior: 'smooth' }));
      document.getElementById('carousel-next-btn')?.addEventListener('click', () => carouselTrack.scrollBy({ left: 310, behavior: 'smooth' }));
    }

    document.querySelectorAll('.faq-trigger').forEach(btn => {
      btn.addEventListener('click', () => {
        const expanded = btn.getAttribute('aria-expanded') === 'true';
        const panel = document.getElementById(btn.getAttribute('aria-controls') || '');
        btn.setAttribute('aria-expanded', String(!expanded));
        if (panel) panel.classList.toggle('is-open', !expanded);
      });
    });
  }

  /* ========================================================================
     PRODUCTS PAGE: Family Filtering, Search Pre-Selection & URL Deep-Links
     ======================================================================== */
  async function initProductsPage() {
    const grid = document.getElementById('catalog-products-grid');
    if (!grid) return;

    const useAsyncChunking =
      typeof window !== 'undefined' &&
      typeof window.requestAnimationFrame === 'function' &&
      !cachedFamilies;
    const allFamilies = useAsyncChunking ? await ensureFamiliesLoadedAsync() : ensureFamiliesLoaded();
    const stanleyFams = allFamilies.filter(f => f.brand === 'Stanley');
    const dewaltFams = allFamilies.filter(f => f.brand === 'DeWalt');
    const mirandaFams = allFamilies.filter(f => f.brand === 'Miranda');
    const grozFams = allFamilies.filter(f => f.brand === 'Groz');

    // Update brand switch pill counts to show family counts (with exact SKU count note in hero)
    document.querySelectorAll('#brand-segmented-control .segmented-btn[data-brand]').forEach(btn => {
      const countEl = btn.querySelector('.segmented-count');
      if (!countEl) return;
      if (btn.dataset.brand === 'stanley') countEl.textContent = stanleyFams.length.toLocaleString();
      else if (btn.dataset.brand === 'dewalt') countEl.textContent = dewaltFams.length.toLocaleString();
      else if (btn.dataset.brand === 'miranda') countEl.textContent = mirandaFams.length.toLocaleString();
      else if (btn.dataset.brand === 'groz') countEl.textContent = grozFams.length.toLocaleString();
      else countEl.textContent = allFamilies.length.toLocaleString();
    });

    const state = {
      brand: 'all',
      category: 'all',
      partType: 'all',
      moq: 'all',
      categoriesOpen: false,
      query: '',
      sort: 'featured',
      view: 'grid',
      page: 1,
      extraShown: 0
    };

    const searchInput = document.getElementById('catalog-search');
    const clearBtn = document.getElementById('search-clear-btn');
    const suggestionsBox = document.getElementById('search-suggestions');
    const sortSelect = document.getElementById('catalog-sort');
    const catTrack = document.getElementById('catalog-category-tabs');
    const catViewport = document.getElementById('cat-strip-viewport');

    function getBrandFamilies() {
      if (state.brand === 'stanley') return stanleyFams;
      if (state.brand === 'dewalt') return dewaltFams;
      if (state.brand === 'miranda') return mirandaFams;
      if (state.brand === 'groz') return grozFams;
      return allFamilies;
    }

    function findMatchingVariantIndex(family, q) {
      if (!q) return 0;
      const lower = q.toLowerCase();
      // Exact part number or exact size match first
      let idx = family.variants.findIndex(
        v => v.partNumber.toLowerCase() === lower || v.size.toLowerCase() === lower
      );
      if (idx > -1) return idx;
      // Partial part number or size token match
      idx = family.variants.findIndex(
        v => v.partNumber.toLowerCase().includes(lower) || v.size.toLowerCase().includes(lower)
      );
      return idx > -1 ? idx : 0;
    }

    function getFilteredFamilies() {
      const base = getBrandFamilies();
      const q = state.query.trim().toLowerCase();
      const results = [];

      for (const fam of base) {
        if (state.category !== 'all' && fam.category !== state.category) continue;
        if (state.partType !== 'all' && getPartType(fam.category) !== state.partType) continue;
        if (state.moq !== 'all' && !fam.variants.some(v => getMoqBucket(v.product) === state.moq)) continue;

        let matchedIndex = 0;
        if (q) {
          if (fam._searchBlob) {
            if (!fam._searchBlob.includes(q)) continue;
          } else {
            const hitFam =
              fam.baseName.toLowerCase().includes(q) ||
              fam.category.toLowerCase().includes(q) ||
              fam.variants.some(
                v =>
                  v.partNumber.toLowerCase().includes(q) ||
                  v.size.toLowerCase().includes(q) ||
                  v.product.name.toLowerCase().includes(q) ||
                  (v.product.features && v.product.features.some(f => f.toLowerCase().includes(q))) ||
                  (v.product.specifications && v.product.specifications.some(s => String(s.value).toLowerCase().includes(q)))
              );
            if (!hitFam) continue;
          }
          matchedIndex = findMatchingVariantIndex(fam, q);
        }

        results.push({ family: fam, preselectIdx: matchedIndex });
      }

      if (state.sort === 'name-asc') {
        results.sort((a, b) => a.family.baseName.localeCompare(b.family.baseName));
      } else if (state.sort === 'name-desc') {
        results.sort((a, b) => b.family.baseName.localeCompare(a.family.baseName));
      } else if (state.sort === 'part-asc') {
        results.sort((a, b) =>
          a.family.variants[a.preselectIdx].partNumber.localeCompare(
            b.family.variants[b.preselectIdx].partNumber
          )
        );
      }

      return results;
    }

    function syncUrl() {
      try {
        const url = new URL(window.location.href);
        state.brand === 'all' ? url.searchParams.delete('brand') : url.searchParams.set('brand', state.brand);
        state.category === 'all' ? url.searchParams.delete('category') : url.searchParams.set('category', state.category);
        state.query.trim() ? url.searchParams.set('q', state.query.trim()) : url.searchParams.delete('q');
        window.history.replaceState({}, '', url.toString());
      } catch (e) {}
    }

    function updateBrandHeaders() {
      document.querySelectorAll('.segmented-btn[data-brand]').forEach(btn => {
        const active = btn.dataset.brand === state.brand;
        btn.classList.toggle('is-active', active);
        btn.setAttribute('aria-pressed', String(active));
      });

      const badge = document.getElementById('active-brand-badge-text');
      const heading = document.getElementById('catalog-main-heading');
      const sub = document.getElementById('catalog-sub-heading');

      if (state.brand === 'stanley') {
        if (badge) badge.textContent = `${stanleyFams.length.toLocaleString()} Stanley® Product Families (1,639 SKUs)`;
        if (heading) heading.textContent = 'Stanley® Tools & Hardware';
        if (sub) sub.textContent = 'Select any tool size right on the card to view its exact part number or add it to your quote.';
      } else if (state.brand === 'dewalt') {
        if (badge) badge.textContent = `${dewaltFams.length.toLocaleString()} DeWalt® Product Families (286 SKUs)`;
        if (heading) heading.textContent = 'DeWalt® Guaranteed Tough®';
        if (sub) sub.textContent = 'Heavy-duty mechanics sets, drill bit sizes, lasers, and jobsite accessories grouped by product family.';
      } else if (state.brand === 'miranda') {
        if (badge) badge.textContent = `${mirandaFams.length.toLocaleString()} Miranda® Product Families (7,016 SKUs)`;
        if (heading) heading.textContent = 'Miranda® (Dormer Pramet)';
        if (sub) sub.textContent = 'Precision HSS toolbits, drills, endmills, reamers, taps, TCT tools, rotary burrs, and solid carbide tooling.';
      } else if (state.brand === 'groz') {
        if (badge) badge.textContent = `${grozFams.length.toLocaleString()} Groz® Product Families (4,558 SKUs)`;
        if (heading) heading.textContent = 'Groz® Industrial Tools & Equipment';
        if (sub) sub.textContent = 'Precision engineering tools, lubrication equipment, tool storage, workholding, and workshop hardware.';
      } else {
        if (badge) badge.textContent = `${allFamilies.length.toLocaleString()} Product Families (8,941 SKUs)`;
        if (heading) heading.textContent = 'All Commercial Products';
        if (sub) sub.textContent = 'Select any size variant directly on the card, search by part number or size, or open Quick View.';
      }
    }

    function renderFilterGroupHtml() {
      const brandFams = getBrandFamilies();
      const catCounts = {};

      brandFams.forEach(f => {
        catCounts[f.category] = (catCounts[f.category] || 0) + 1;
      });

      const sortedCats = Object.keys(catCounts).sort();

      return `
        <div class="filter-group">
          <div class="filter-group-title">Brand</div>
          <div class="filter-list">
            <button type="button" class="filter-option ${state.brand === 'all' ? 'is-active' : ''}" data-filter-brand="all">
              <span>All Brands</span><span class="filter-count">${allFamilies.length.toLocaleString()}</span>
            </button>
            <button type="button" class="filter-option ${state.brand === 'stanley' ? 'is-active' : ''}" data-filter-brand="stanley">
              <span>Stanley®</span><span class="filter-count">${stanleyFams.length.toLocaleString()}</span>
            </button>
            <button type="button" class="filter-option ${state.brand === 'dewalt' ? 'is-active' : ''}" data-filter-brand="dewalt">
              <span>DeWalt®</span><span class="filter-count">${dewaltFams.length.toLocaleString()}</span>
            </button>
            <button type="button" class="filter-option ${state.brand === 'miranda' ? 'is-active' : ''}" data-filter-brand="miranda">
              <span>Miranda®</span><span class="filter-count">${mirandaFams.length.toLocaleString()}</span>
            </button>
            <button type="button" class="filter-option ${state.brand === 'groz' ? 'is-active' : ''}" data-filter-brand="groz">
              <span>Groz®</span><span class="filter-count">${grozFams.length.toLocaleString()}</span>
            </button>
          </div>
        </div>

        <div class="filter-group">
          <button type="button" class="filter-collapse-btn" data-toggle-cat-filter aria-expanded="${state.categoriesOpen}">
            <span>Category (${sortedCats.length})</span>
            <svg class="filter-collapse-chevron" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="6 9 12 15 18 9"/></svg>
          </button>
          <div class="filter-list filter-cat-scroll filter-cat-panel ${state.categoriesOpen ? 'is-open' : ''}" data-cat-filter-panel>
            <button type="button" class="filter-option ${state.category === 'all' ? 'is-active' : ''}" data-filter-cat="all">
              <span>All Categories</span><span class="filter-count">${brandFams.length.toLocaleString()}</span>
            </button>
            ${sortedCats
              .map(
                c => `
              <button type="button" class="filter-option ${state.category === c ? 'is-active' : ''}" data-filter-cat="${escapeHtml(c)}">
                <span>${escapeHtml(c)}</span><span class="filter-count">${catCounts[c]}</span>
              </button>`
              )
              .join('')}
          </div>
        </div>
      `;
    }

    // Bind delegated click handlers ONCE per static container (no per-render listener churn)
    ['filter-sidebar-body', 'mobile-filter-body'].forEach(containerId => {
      const container = document.getElementById(containerId);
      if (!container) return;
      container.addEventListener('click', (e) => {
        const toggleBtn = e.target.closest('[data-toggle-cat-filter]');
        if (toggleBtn) {
          state.categoriesOpen = !state.categoriesOpen;
          document.querySelectorAll('[data-toggle-cat-filter]').forEach(b => b.setAttribute('aria-expanded', String(state.categoriesOpen)));
          document.querySelectorAll('[data-cat-filter-panel]').forEach(p => p.classList.toggle('is-open', state.categoriesOpen));
          return;
        }
        const brandBtn = e.target.closest('[data-filter-brand]');
        if (brandBtn) {
          state.brand = brandBtn.dataset.filterBrand;
          state.category = 'all';
          state.page = 1;
          state.extraShown = 0;
          renderAll();
          return;
        }
        const catBtn = e.target.closest('[data-filter-cat]');
        if (catBtn) {
          state.category = catBtn.dataset.filterCat;
          state.page = 1;
          state.extraShown = 0;
          renderAll();
        }
      });
    });

    function bindFilterClickContainers() {
      const html = renderFilterGroupHtml();
      ['filter-sidebar-body', 'mobile-filter-body'].forEach(containerId => {
        const container = document.getElementById(containerId);
        if (container) container.innerHTML = html;
      });
    }

    if (catTrack) {
      catTrack.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-strip-cat]');
        if (!btn) return;
        state.category = btn.dataset.stripCat;
        state.page = 1;
        state.extraShown = 0;
        renderAll();
      });
    }

    function renderCategoryStrip() {
      if (!catTrack) return;
      const brandFams = getBrandFamilies();
      const catCounts = {};
      brandFams.forEach(f => {
        catCounts[f.category] = (catCounts[f.category] || 0) + 1;
      });
      const categories = Object.keys(catCounts).sort();

      catTrack.innerHTML = `
        <button type="button" class="cat-chip ${state.category === 'all' ? 'is-active' : ''}" data-strip-cat="all">
          All Categories (${brandFams.length})
        </button>
        ${categories
          .map(
            c => `
          <button type="button" class="cat-chip ${state.category === c ? 'is-active' : ''}" data-strip-cat="${escapeHtml(c)}">
            ${escapeHtml(c)} (${catCounts[c]})
          </button>`
          )
          .join('')}
      `;

      updateCategoryStripFades();
    }

    let fadeRaf = 0;
    function updateCategoryStripFades() {
      if (!catTrack || !catViewport || fadeRaf) return;
      fadeRaf = requestAnimationFrame(() => {
        fadeRaf = 0;
        const scrollLeft = catTrack.scrollLeft;
        const maxScroll = catTrack.scrollWidth - catTrack.clientWidth;
        catViewport.classList.toggle('has-left-fade', scrollLeft > 8);
        catViewport.classList.toggle('has-right-fade', maxScroll - scrollLeft > 8);
      });
    }

    const activeFiltersBar = document.getElementById('active-filters-bar');
    if (activeFiltersBar) {
      activeFiltersBar.addEventListener('click', (e) => {
        const clearOne = e.target.closest('[data-clear-chip]');
        if (clearOne) {
          const k = clearOne.dataset.clearChip;
          if (k === 'query') {
            state.query = '';
            if (searchInput) searchInput.value = '';
          } else {
            state[k] = 'all';
          }
          state.page = 1;
          state.extraShown = 0;
          renderAll();
          return;
        }
        if (e.target.closest('#chips-clear-all-btn')) {
          resetAllFilters();
        }
      });
    }

    function renderActiveChips() {
      const bar = activeFiltersBar;
      if (!bar) return;

      const chips = [];
      const brandLabelMap = { stanley: 'Stanley®', dewalt: 'DeWalt®', miranda: 'Miranda®', groz: 'Groz®' };
      if (state.brand !== 'all') chips.push({ key: 'brand', label: `Brand: ${brandLabelMap[state.brand] || state.brand}` });
      if (state.category !== 'all') chips.push({ key: 'category', label: `Category: ${state.category}` });
      if (state.partType !== 'all') chips.push({ key: 'partType', label: `Type: ${state.partType}` });
      if (state.moq !== 'all') chips.push({ key: 'moq', label: `MOQ: ${state.moq}` });
      if (state.query.trim()) chips.push({ key: 'query', label: `Search: "${state.query.trim()}"` });

      if (chips.length === 0) {
        bar.classList.remove('has-chips');
        bar.innerHTML = '';
        return;
      }

      bar.classList.add('has-chips');
      bar.innerHTML =
        chips
          .map(
            c => `
          <span class="active-chip">
            <span>${escapeHtml(c.label)}</span>
            <button type="button" data-clear-chip="${c.key}" aria-label="Remove ${escapeHtml(c.label)} filter">${SVG.x}</button>
          </span>`
          )
          .join('') +
        `<button type="button" class="clear-all-link" id="chips-clear-all-btn">Clear all</button>`;
    }

    if (suggestionsBox) {
      suggestionsBox.addEventListener('click', (e) => {
        const btn = e.target.closest('[data-suggest-fam]');
        if (!btn) return;
        const fam = familyById.get(String(btn.dataset.suggestFam));
        const sIdx = Number(btn.dataset.suggestIdx || 0);
        suggestionsBox.classList.remove('is-open');
        if (fam && fam.variants[sIdx]) {
          window.openProductModal(fam.variants[sIdx].product.id, { family: fam, sizeIndex: sIdx });
        }
      });
    }

    function renderSuggestions() {
      if (!suggestionsBox || !searchInput) return;
      const q = searchInput.value.trim().toLowerCase();
      if (!q || q.length < 2) {
        suggestionsBox.classList.remove('is-open');
        suggestionsBox.innerHTML = '';
        return;
      }

      const matches = [];
      for (const fam of getBrandFamilies()) {
        if (fam._searchBlob && !fam._searchBlob.includes(q)) continue;
        for (let i = 0; i < fam.variants.length; i++) {
          const v = fam.variants[i];
          if (
            v.partNumber.toLowerCase().includes(q) ||
            v.size.toLowerCase().includes(q) ||
            fam.baseName.toLowerCase().includes(q) ||
            fam.category.toLowerCase().includes(q)
          ) {
            matches.push({ fam, idx: i, v });
            break; // 1 best variant hit per family for clean suggestions
          }
        }
        if (matches.length >= 6) break;
      }

      if (matches.length === 0) {
        suggestionsBox.classList.remove('is-open');
        suggestionsBox.innerHTML = '';
        return;
      }

      const fallback = window.GT_FALLBACK_IMG || '';
      suggestionsBox.innerHTML = matches
        .map(({ fam, idx, v }) => {
          return `
            <button type="button" class="suggestion-item" data-suggest-fam="${escapeHtml(String(fam.id))}" data-suggest-idx="${idx}">
              <img src="${escapeHtml(v.image || fam.image)}" alt="" width="40" height="40" decoding="async" class="suggestion-thumb" onerror="this.onerror=null;this.src='${fallback}'">
              <div style="min-width:0;flex:1;">
                <div class="suggestion-title">${escapeHtml(fam.baseName)}${fam.variants.length > 1 ? ` — ${escapeHtml(v.size)}` : ''}</div>
                <div class="suggestion-meta">#${escapeHtml(v.partNumber)} &bull; ${escapeHtml(fam.brand)} &bull; ${escapeHtml(fam.category)}</div>
              </div>
            </button>`;
        })
        .join('');

      suggestionsBox.classList.add('is-open');
    }

    const paginationBarEl = document.getElementById('pagination-controls');
    let currentTotalPages = 1;
    if (paginationBarEl) {
      paginationBarEl.addEventListener('click', (e) => {
        const pageBtn = e.target.closest('[data-page]');
        if (pageBtn) {
          const targetPage = Number(pageBtn.dataset.page);
          if (targetPage >= 1 && targetPage <= currentTotalPages) {
            state.page = targetPage;
            state.extraShown = 0;
            renderGridAndPagination();
            document.getElementById('brand-catalog-stage')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
          }
          return;
        }
        if (e.target.closest('#load-more-btn')) {
          state.extraShown += PAGE_STEP;
          renderGridAndPagination();
        }
      });
    }

    function renderGridAndPagination() {
      const filtered = getFilteredFamilies();
      const total = filtered.length;
      const effectiveSize = PAGE_STEP + state.extraShown;
      const totalPages = Math.max(1, Math.ceil(total / PAGE_STEP));
      currentTotalPages = totalPages;
      if (state.page > totalPages) state.page = totalPages;

      const startIdx = (state.page - 1) * PAGE_STEP;
      const endIdx = Math.min(startIdx + effectiveSize, total);
      const pageItems = filtered.slice(startIdx, endIdx);

      const resultsText = document.getElementById('results-count-text');
      const pageIndicator = document.getElementById('pagination-indicator');
      const emptyState = document.getElementById('catalog-empty-state');
      const paginationBar = paginationBarEl;

      grid.classList.toggle('is-list-view', state.view === 'list');
      document.getElementById('view-grid-btn')?.classList.toggle('is-active', state.view === 'grid');
      document.getElementById('view-list-btn')?.classList.toggle('is-active', state.view === 'list');
      if (clearBtn) clearBtn.classList.toggle('hidden', !state.query.trim());

      if (total === 0) {
        batchWriteHtml(grid, '');
        emptyState?.classList.remove('hidden');
        if (resultsText) resultsText.textContent = '0 products found';
        if (pageIndicator) pageIndicator.textContent = '';
        if (paginationBar) paginationBar.innerHTML = '';
        return;
      }

      emptyState?.classList.add('hidden');
      if (resultsText) resultsText.textContent = `Showing ${startIdx + 1}–${endIdx} of ${total.toLocaleString()} products`;
      if (pageIndicator) pageIndicator.textContent = `Page ${state.page} of ${totalPages}`;

      batchWriteHtml(grid, pageItems.map(entry => renderFamilyCardHtml(entry.family, entry.preselectIdx)).join(''));

      if (paginationBar) {
        if (totalPages <= 1 && endIdx >= total) {
          paginationBar.innerHTML = '';
        } else {
          let html = `<div class="page-count-pill">Showing ${startIdx + 1}–${endIdx} of ${total.toLocaleString()} products &bull; Page ${state.page} of ${totalPages}</div>`;
          html += '<div class="pagination-buttons">';
          if (endIdx < total) {
            html += `<button type="button" class="btn btn-secondary-light btn-sm" id="load-more-btn">Load ${Math.min(PAGE_STEP, total - endIdx)} More</button>`;
          }
          html += `<button type="button" class="page-btn" ${state.page <= 1 ? 'disabled' : ''} data-page="${state.page - 1}">Prev</button>`;

          const startP = Math.max(1, state.page - 2);
          const endP = Math.min(totalPages, state.page + 2);
          if (startP > 1) {
            html += `<button type="button" class="page-btn" data-page="1">1</button>`;
            if (startP > 2) html += `<span class="caption" style="padding-inline:4px;">…</span>`;
          }
          for (let p = startP; p <= endP; p++) {
            html += `<button type="button" class="page-btn ${p === state.page ? 'is-active' : ''}" data-page="${p}">${p}</button>`;
          }
          if (endP < totalPages) {
            if (endP < totalPages - 1) html += `<span class="caption" style="padding-inline:4px;">…</span>`;
            html += `<button type="button" class="page-btn" data-page="${totalPages}">${totalPages}</button>`;
          }

          html += `<button type="button" class="page-btn" ${state.page >= totalPages ? 'disabled' : ''} data-page="${state.page + 1}">Next</button>`;
          html += '</div>';
          paginationBar.innerHTML = html;
        }
      }
    }

    function renderAll() {
      updateBrandHeaders();
      bindFilterClickContainers();
      renderCategoryStrip();
      renderActiveChips();
      renderGridAndPagination();
      syncUrl();
    }

    function resetAllFilters() {
      state.brand = 'all';
      state.category = 'all';
      state.partType = 'all';
      state.moq = 'all';
      state.query = '';
      state.sort = 'featured';
      state.page = 1;
      state.extraShown = 0;
      if (searchInput) searchInput.value = '';
      if (sortSelect) sortSelect.value = 'featured';
      suggestionsBox?.classList.remove('is-open');
      renderAll();
    }

    document.querySelectorAll('.segmented-btn[data-brand]').forEach(btn => {
      btn.addEventListener('click', () => {
        state.brand = btn.dataset.brand;
        state.category = 'all';
        state.page = 1;
        state.extraShown = 0;
        renderAll();
      });
    });

    if (searchInput) {
      let searchDebounceTimer = null;
      const runSearchUpdate = () => {
        state.query = searchInput.value;
        state.page = 1;
        state.extraShown = 0;
        renderSuggestions();
        renderActiveChips();
        renderGridAndPagination();
        syncUrl();
      };
      searchInput.addEventListener('input', () => {
        if (clearBtn) clearBtn.classList.toggle('hidden', !searchInput.value.trim());
        const canDebounce =
          typeof window !== 'undefined' &&
          typeof window.requestAnimationFrame === 'function' &&
          searchInput.value.trim().length > 0;
        if (searchDebounceTimer) clearTimeout(searchDebounceTimer);
        if (canDebounce) {
          searchDebounceTimer = setTimeout(runSearchUpdate, 150);
        } else {
          runSearchUpdate();
        }
      });
      searchInput.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') suggestionsBox?.classList.remove('is-open');
      });
    }

    document.addEventListener('click', (e) => {
      if (suggestionsBox && !e.target.closest('.search-wrap')) {
        suggestionsBox.classList.remove('is-open');
      }
    });

    clearBtn?.addEventListener('click', () => {
      state.query = '';
      if (searchInput) searchInput.value = '';
      state.page = 1;
      state.extraShown = 0;
      suggestionsBox?.classList.remove('is-open');
      renderAll();
    });

    sortSelect?.addEventListener('change', () => {
      state.sort = sortSelect.value;
      state.page = 1;
      renderGridAndPagination();
    });
    document.getElementById('view-grid-btn')?.addEventListener('click', () => {
      state.view = 'grid';
      renderGridAndPagination();
    });
    document.getElementById('view-list-btn')?.addEventListener('click', () => {
      state.view = 'list';
      renderGridAndPagination();
    });

    document.getElementById('cat-prev-btn')?.addEventListener('click', () => catTrack?.scrollBy({ left: -240, behavior: 'smooth' }));
    document.getElementById('cat-next-btn')?.addEventListener('click', () => catTrack?.scrollBy({ left: 240, behavior: 'smooth' }));
    catTrack?.addEventListener('scroll', updateCategoryStripFades, { passive: true });
    if (catTrack && 'ResizeObserver' in window) {
      new ResizeObserver(updateCategoryStripFades).observe(catTrack);
    } else if (catTrack) {
      window.addEventListener('resize', updateCategoryStripFades, { passive: true });
    }

    const sheetRoot = document.getElementById('mobile-filter-sheet');
    const openSheetBtn = document.getElementById('mobile-filter-open-btn');
    const closeSheetBtns = document.querySelectorAll('[data-close-filter-sheet]');

    function openFilterSheet() {
      if (!sheetRoot) return;
      sheetRoot.classList.add('is-open');
      document.body.classList.add('scroll-locked');
      sheetRoot.querySelector('button')?.focus();
    }
    function closeFilterSheet() {
      if (!sheetRoot) return;
      sheetRoot.classList.remove('is-open');
      document.body.classList.remove('scroll-locked');
      openSheetBtn?.focus();
    }

    openSheetBtn?.addEventListener('click', openFilterSheet);
    closeSheetBtns.forEach(b => b.addEventListener('click', closeFilterSheet));
    document.getElementById('mobile-filter-reset-btn')?.addEventListener('click', () => {
      resetAllFilters();
      closeFilterSheet();
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && sheetRoot?.classList.contains('is-open')) closeFilterSheet();
    });

    document.getElementById('empty-reset-btn')?.addEventListener('click', resetAllFilters);
    window.resetCatalogFilters = resetAllFilters;
    window.filterByBrand = (brandId) => {
      state.brand = brandId || 'all';
      state.category = 'all';
      state.page = 1;
      state.extraShown = 0;
      renderAll();
    };

    // Hydrate URL parameters (?brand=, ?category=, ?q=, ?product=...&size=...)
    let deepLinkFamily = null;
    let deepLinkSizeIdx = 0;
    try {
      const params = new URLSearchParams(window.location.search);
      const b = params.get('brand');
      const c = params.get('category');
      const q = params.get('q');
      const prodSlug = params.get('product');
      const sizeParam = params.get('size');

      if (b === 'stanley' || b === 'dewalt' || b === 'miranda') state.brand = b;
      if (c) state.category = c;
      if (q) {
        state.query = q;
        if (searchInput) searchInput.value = q;
      }

      if (prodSlug) {
        const normSlug = slugify(prodSlug);
        deepLinkFamily = allFamilies.find(f => f.slug === normSlug || String(f.id) === prodSlug);
        if (deepLinkFamily && sizeParam) {
          const normSize = sizeParam.trim().toLowerCase();
          const idx = deepLinkFamily.variants.findIndex(v => v.size.toLowerCase() === normSize || v.size.toLowerCase().startsWith(normSize));
          if (idx > -1) deepLinkSizeIdx = idx;
        }
      }
    } catch (e) {}

    renderAll();

    if (deepLinkFamily && typeof window.openProductModal === 'function') {
      const targetVar = deepLinkFamily.variants[deepLinkSizeIdx] || deepLinkFamily.variants[0];
      setTimeout(() => {
        window.openProductModal(targetVar.product.id, { family: deepLinkFamily, sizeIndex: deepLinkSizeIdx });
      }, 60);
    }
  }

  function registerServiceWorkerLazy() {
    if (
      typeof navigator !== 'undefined' &&
      'serviceWorker' in navigator &&
      typeof window !== 'undefined' &&
      window.location &&
      (window.location.protocol === 'https:' || window.location.protocol === 'http:')
    ) {
      const register = () => {
        navigator.serviceWorker.register('sw.js').catch(() => {});
      };
      if ('requestIdleCallback' in window) {
        window.requestIdleCallback(register, { timeout: 3000 });
      } else {
        setTimeout(register, 1200);
      }
    }
  }

  function bootstrapApp() {
    initGlobalHeaderAndMotion();
    initHomePage();
    initProductsPage();
    registerServiceWorkerLazy();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', bootstrapApp);
  } else {
    bootstrapApp();
  }
})();
