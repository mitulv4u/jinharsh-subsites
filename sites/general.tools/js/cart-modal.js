/**
 * General Tools & Commercial Supply — Modal, Quote Cart & Contact Drawer Engine
 * Accessible Dialogs, Keyboard Focus Trap, Inline Validation & Zero-Price Quote Flow
 */
(function () {
  const CART_STORAGE_KEY = 'gt_shopping_cart_v1';
  const FALLBACK_IMG_SVG =
    'data:image/svg+xml,' +
    encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 180" fill="none">' +
      '<rect width="240" height="180" fill="#F4F6F9"/>' +
      '<rect x="76" y="48" width="88" height="64" rx="10" stroke="#94A3B8" stroke-width="2.5"/>' +
      '<path d="M92 94l18-20 15 15 12-11 11 16H92z" fill="#CBD5E1"/>' +
      '<text x="120" y="138" text-anchor="middle" font-family="sans-serif" font-size="12" font-weight="700" fill="#475569">IMAGE UNAVAILABLE</text>' +
      '</svg>'
    );

  const ICONS = {
    x: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>',
    check: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="20 6 9 17 4 12"/></svg>',
    fileText: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>',
    send: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="22" y1="2" x2="11" y2="13"/><polygon points="22 2 15 22 11 13 2 9 22 2"/></svg>',
    trash: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2"/></svg>',
    headphones: '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 18v-6a9 9 0 0 1 18 0v6"/><path d="M21 19a2 2 0 0 1-2 2h-1a2 2 0 0 1-2-2v-3a2 2 0 0 1 2-2h3zM3 19a2 2 0 0 0 2 2h1a2 2 0 0 0 2-2v-3a2 2 0 0 0-2-2H3z"/></svg>',
    mail: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="4" width="20" height="16" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>',
    link: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71"/><path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71"/></svg>',
    shield: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/><polyline points="9 12 11 14 15 10"/></svg>'
  };

  let lastTriggerEl = null;
  let originalPageTitle = document.title;
  let originalUrlBeforeModal = null;

  function escapeHtml(str) {
    return String(str == null ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function getAllProducts() {
    const base = [
      ...(window.STANLEY_PRODUCTS || []),
      ...(window.DEWALT_PRODUCTS || []),
      ...(window.MIRANDA_PRODUCTS || []),
      ...(window.GROZ_PRODUCTS || []),
      ...(window.allProductsList || [])
    ];
    return base.length ? base : [...(window.GT_FEATURED_PRODUCTS || [])];
  }

  function getProductById(productId) {
    if (!productId) return null;
    if (typeof productId === 'object') return productId;

    const all = getAllProducts();
    const pId = Number(productId);
    if (!isNaN(pId) && pId > 0) {
      const found = all.find(p => p.id === pId);
      if (found) return found;
    }

    if (Number(productId) === 14 || String(productId).toUpperCase() === 'IRT215') {
      return {
        id: 14,
        brand: 'General Tools',
        model: 'IRT215',
        name: '10:1 INFRARED THERMOMETER (-20 TO 400 °C)',
        category: 'Measuring & Layout Tools',
        image: 'images/homepage-banner-768.webp',
        specifications: [
          { label: 'Part Number', value: 'IRT215' },
          { label: 'Temperature Range', value: '-20 to 400 °C (-4 to 752 °F)' },
          { label: 'Distance-to-Spot', value: '10:1 Optical Ratio' },
          { label: 'Traceability', value: 'NIST Traceable Standard' },
          { label: 'Minimum Order Qty', value: '1 Unit(s)' },
          { label: 'Response Time', value: '< 500 ms' }
        ],
        features: [
          'Laser-targeted non-contact surface temperature measurement from -20 to 400 °C.',
          'Backlit LCD display with °C/°F switch and NIST traceable commercial compliance.'
        ]
      };
    }

    const q = String(productId).trim().toLowerCase();
    const found = all.find(
      p =>
        (p.model && p.model.toLowerCase() === q) ||
        (p.id && String(p.id).toLowerCase() === q) ||
        (p.name && p.name.toLowerCase() === q)
    );
    if (found) return found;

    if (window.stanleyParts) {
      const partKey = Object.keys(window.stanleyParts).find(k => k.toLowerCase() === q);
      if (partKey) {
        const sp = window.stanleyParts[partKey];
        return {
          id: 'sp-' + (sp.partNo || partKey),
          name: sp.name || sp.desc || ('Part ' + partKey),
          model: sp.partNo || partKey,
          brand: sp.brand || 'Stanley',
          category: sp.division || 'Industrial Tools',
          image: sp.image || 'catalog_images/p006_g01.png',
          specifications: [
            { label: 'Part Number', value: sp.partNo || partKey },
            { label: 'Category', value: sp.division || 'Tools' },
            { label: 'Range / Size', value: sp.range || 'Standard Metric/Imperial' },
            { label: 'Accuracy / Class', value: sp.accuracy || 'Industrial Commercial Class' },
            { label: 'Specification', value: sp.resolution || 'Standard Certified' },
            { label: 'Warranty', value: sp.warranty || 'Lifetime / Commercial Warranty' }
          ],
          features: [
            'Precision-engineered for professional industrial use',
            'Verified commercial supply and direct B2B quote dispatch'
          ]
        };
      }
    }

    return null;
  }

  /* --- Focus Trap & Scroll Lock --- */
  function getActiveOverlayContainer() {
    const ids = ['gt-contact-drawer', 'gt-cart-drawer', 'gt-product-modal'];
    for (const id of ids) {
      const el = document.getElementById(id);
      if (el && !el.classList.contains('hidden')) return el;
    }
    return null;
  }

  function syncBodyScrollLock() {
    const anyOpen = !!getActiveOverlayContainer();
    document.body.classList.toggle('scroll-locked', anyOpen);
    document.body.classList.toggle('overflow-hidden', anyOpen);
  }

  function focusFirstIn(container) {
    if (!container) return;
    const focusable = container.querySelectorAll(
      'button:not([disabled]), [href], input:not([disabled]):not([readonly]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
    );
    if (focusable.length) {
      setTimeout(() => focusable[0].focus(), 40);
    }
  }

  function restoreTriggerFocus() {
    if (!getActiveOverlayContainer() && lastTriggerEl && typeof lastTriggerEl.focus === 'function') {
      try { lastTriggerEl.focus(); } catch (e) {}
      lastTriggerEl = null;
    }
  }

  document.addEventListener('keydown', (e) => {
    const active = getActiveOverlayContainer();
    if (!active) return;

    if (e.key === 'Escape') {
      closeProductModal();
      closeCartDrawer();
      closeContactDrawer();
      return;
    }

    if (e.key === 'Tab') {
      const focusable = Array.from(
        active.querySelectorAll(
          'button:not([disabled]), [href], input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
        )
      ).filter(el => el.offsetParent !== null);

      if (focusable.length === 0) return;
      const first = focusable[0];
      const last = focusable[focusable.length - 1];

      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }
  });

  /* --- Quote List / Cart Persistence --- */
  function getCart() {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      return raw ? JSON.parse(raw) : [];
    } catch (e) {
      return [];
    }
  }

  function saveCart(cart) {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(cart));
      updateCartBadge();
    } catch (e) {
      console.error('Error saving quote cart:', e);
    }
  }

  function addToCart(productId, qty = 1, options = {}) {
    const product = getProductById(productId);
    if (!product) {
      if (typeof window.ensureCatalogScriptsLoaded === 'function' && !modalOpts._retriedLazy) {
        window.ensureCatalogScriptsLoaded(() => openProductModal(productId, { ...modalOpts, _retriedLazy: true }));
      }
      return;
    }

    const cart = getCart();
    const existingIndex = cart.findIndex(
      item => item.id === product.id || (product.model && item.model === product.model)
    );

    if (existingIndex > -1) {
      cart[existingIndex].qty += Number(qty);
    } else {
      cart.push({
        id: product.id,
        brand: product.brand || 'General Tools',
        name: options.displayName || product.name,
        model: product.model || product.id,
        size: options.size || product.size || '',
        image: product.image,
        qty: Number(qty)
      });
    }

    saveCart(cart);
    const toastName = options.toastLabel || options.displayName || product.name;
    showCartToast(toastName, qty);

    const drawer = document.getElementById('gt-cart-drawer');
    if (drawer && !drawer.classList.contains('hidden')) renderCartDrawer();
  }

  function updateCartQuantity(productId, delta) {
    let cart = getCart();
    const index = cart.findIndex(item => item.id === productId || String(item.id) === String(productId));
    if (index > -1) {
      cart[index].qty += delta;
      if (cart[index].qty <= 0) cart.splice(index, 1);
      saveCart(cart);
      renderCartDrawer();
    }
  }

  function removeCartItem(productId) {
    const cart = getCart().filter(item => item.id !== productId && String(item.id) !== String(productId));
    saveCart(cart);
    renderCartDrawer();
  }

  function clearCart() {
    saveCart([]);
    renderCartDrawer();
  }

  function getCartCount() {
    return getCart().reduce((sum, item) => sum + item.qty, 0);
  }

  function updateCartBadge() {
    const count = getCartCount();
    document.querySelectorAll('.cart-count-badge').forEach(badge => {
      if (count > 0) {
        badge.textContent = count > 99 ? '99+' : String(count);
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    });
  }

  /* --- Toasts --- */
  function showToast(titleText, subtitleText, actionHtml) {
    let toast = document.getElementById('gt-cart-toast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'gt-cart-toast';
      toast.className = 'gt-toast-wrap';
      toast.setAttribute('role', 'status');
      toast.setAttribute('aria-live', 'polite');
      document.body.appendChild(toast);
    }

    toast.innerHTML = `
      <div class="gt-toast-card">
        <div class="gt-drawer-icon" style="width:36px;height:36px;">${ICONS.check}</div>
        <div style="flex:1;min-width:0;">
          <div style="font-size:12px;font-weight:800;color:#FFE000;text-transform:uppercase;letter-spacing:0.04em;">${escapeHtml(titleText)}</div>
          <div style="font-size:13px;font-weight:600;color:#F8FAFC;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;">${escapeHtml(subtitleText)}</div>
        </div>
        ${actionHtml || ''}
      </div>
    `;

    requestAnimationFrame(() => toast.classList.add('is-open'));
    clearTimeout(toast._timer);
    toast._timer = setTimeout(() => toast.classList.remove('is-open'), 3500);
  }

  function showCartToast(productName, qty) {
    const label = `${productName} added`;
    showToast(
      `Quote Updated (${qty} ${qty === 1 ? 'Unit' : 'Units'})`,
      label,
      `<button type="button" onclick="window.openCartDrawer()" class="btn btn-primary btn-sm" style="min-height:34px;padding:6px 12px;font-size:12px;">View Quote</button>`
    );
  }

  /* --- Quote Request Cart Slide-Over Drawer --- */
  function injectCartDrawer() {
    if (document.getElementById('gt-cart-drawer')) return;
    const drawer = document.createElement('div');
    drawer.id = 'gt-cart-drawer';
    drawer.className = 'gt-overlay-root hidden';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    drawer.setAttribute('aria-labelledby', 'cart-drawer-heading');
    drawer.innerHTML = `
      <div id="cart-drawer-backdrop" class="gt-backdrop" onclick="window.closeCartDrawer()"></div>
      <div id="cart-drawer-panel" class="gt-drawer-panel">
        <div class="gt-drawer-header">
          <div class="gt-drawer-title-group">
            <div class="gt-drawer-icon">${ICONS.fileText}</div>
            <div>
              <h3 id="cart-drawer-heading" class="gt-drawer-title">Quote Request List</h3>
              <p class="gt-drawer-sub" id="cart-item-count-text">0 items selected</p>
            </div>
          </div>
          <button type="button" class="gt-close-btn" onclick="window.closeCartDrawer()" aria-label="Close quote list drawer">${ICONS.x}</button>
        </div>

        <div class="gt-drawer-body" id="cart-items-container"></div>

        <div class="gt-drawer-sticky-footer">
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span class="caption" style="font-weight:700;color:var(--text-secondary);text-transform:uppercase;">Total Units in Quote</span>
            <span style="font-size:16px;font-weight:800;color:var(--text-on-light);" id="cart-subtotal-price">0 Units</span>
          </div>
          <div style="padding:10px 12px;border-radius:12px;background:#FEF9C3;border:1px solid rgba(11,15,26,0.12);font-size:12px;color:#0B0F1A;font-weight:600;display:flex;gap:8px;align-items:flex-start;">
            ${ICONS.shield}
            <span>Direct B2B procurement. Volume tiers, delivery lead-times, and GST invoicing confirmed on quote.</span>
          </div>
          <button type="button" onclick="window.proceedToCheckout()" class="btn btn-primary btn-lg" style="width:100%;">
            ${ICONS.send}
            <span>Submit Quote Request</span>
          </button>
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <button type="button" onclick="window.clearCart()" class="clear-all-link">Clear List</button>
            <button type="button" onclick="window.closeCartDrawer()" class="clear-all-link" style="color:var(--text-on-light);">Continue Browsing</button>
          </div>
        </div>
      </div>
    `;
    document.body.appendChild(drawer);
  }

  function renderCartDrawer() {
    const container = document.getElementById('cart-items-container');
    const countText = document.getElementById('cart-item-count-text');
    const subtotalText = document.getElementById('cart-subtotal-price');
    if (!container) return;

    const cart = getCart();
    const count = getCartCount();

    countText.textContent = `${count} ${count === 1 ? 'unit' : 'units'} selected for quote`;
    subtotalText.textContent = `${count} ${count === 1 ? 'Unit' : 'Units'}`;

    if (cart.length === 0) {
      container.innerHTML = `
        <div class="empty-state" style="margin-block:auto;">
          <div class="empty-state-icon">${ICONS.fileText}</div>
          <h4 style="margin:0 0 6px;font-size:16px;font-weight:800;">Your Quote List Is Empty</h4>
          <p class="caption" style="color:var(--text-secondary);max-width:280px;margin:0 auto 16px;">Add Stanley® or DeWalt® tools from the catalog to build a formal commercial quotation.</p>
          <a href="products.html" onclick="window.closeCartDrawer()" class="btn btn-secondary-light btn-sm">Browse All Products</a>
        </div>
      `;
      return;
    }

    container.innerHTML = cart
      .map(
        item => `
      <div class="cart-item-row">
        <img src="${escapeHtml(item.image)}" alt="${escapeHtml(item.name)}" class="cart-item-img" onerror="this.onerror=null;this.src='${FALLBACK_IMG_SVG}'">
        <div class="cart-item-info">
          <div style="display:flex;align-items:center;gap:6px;margin-bottom:4px;">
            <span class="part-tag" style="padding:2px 6px;">#${escapeHtml(item.model || item.id)}</span>
            <span class="caption" style="color:var(--text-secondary);font-weight:700;">${escapeHtml(item.brand)}</span>
          </div>
          <div class="cart-item-title" title="${escapeHtml(item.name)}">${escapeHtml(item.name)}</div>
          <div class="caption" style="color:var(--text-secondary);margin-top:2px;">Qty: ${item.qty}</div>
        </div>
        <div style="display:flex;flex-direction:column;align-items:flex-end;gap:6px;flex-shrink:0;">
          <button type="button" onclick="window.removeCartItem(${typeof item.id === 'number' ? item.id : `'${escapeHtml(item.id)}'`})" aria-label="Remove ${escapeHtml(item.name)}" style="border:0;background:transparent;color:var(--text-secondary);cursor:pointer;padding:4px;">${ICONS.trash}</button>
          <div class="cart-qty-box">
            <button type="button" onclick="window.updateCartQuantity(${typeof item.id === 'number' ? item.id : `'${escapeHtml(item.id)}'`}, -1)" aria-label="Decrease quantity">-</button>
            <span>${item.qty}</span>
            <button type="button" onclick="window.updateCartQuantity(${typeof item.id === 'number' ? item.id : `'${escapeHtml(item.id)}'`}, 1)" aria-label="Increase quantity">+</button>
          </div>
        </div>
      </div>`
      )
      .join('');
  }

  function openCartDrawer() {
    lastTriggerEl = document.activeElement;
    injectCartDrawer();
    renderCartDrawer();
    closeContactDrawer(true);
    closeProductModal(true);

    const drawer = document.getElementById('gt-cart-drawer');
    const backdrop = document.getElementById('cart-drawer-backdrop');
    const panel = document.getElementById('cart-drawer-panel');
    drawer.classList.remove('hidden');

    requestAnimationFrame(() => {
      backdrop.classList.add('is-open');
      panel.classList.add('is-open');
    });
    syncBodyScrollLock();
    focusFirstIn(panel);
  }

  function closeCartDrawer(immediate) {
    const drawer = document.getElementById('gt-cart-drawer');
    const backdrop = document.getElementById('cart-drawer-backdrop');
    const panel = document.getElementById('cart-drawer-panel');
    if (!drawer || drawer.classList.contains('hidden')) return;

    backdrop.classList.remove('is-open');
    panel.classList.remove('is-open');

    if (immediate) {
      drawer.classList.add('hidden');
      syncBodyScrollLock();
      return;
    }

    setTimeout(() => {
      drawer.classList.add('hidden');
      syncBodyScrollLock();
      restoreTriggerFocus();
    }, 230);
  }

  function proceedToCheckout() {
    const cart = getCart();
    if (cart.length === 0) {
      showToast('Quote List Empty', 'Add at least one tool before submitting a quote request.');
      return;
    }
    const summary = cart.map(i => `${i.qty}x ${i.name} (${i.brand} #${i.model || i.id})`).join('; ');
    closeCartDrawer(true);
    openContactDrawer({ order: summary });
  }

  /* --- Contact / Quote Request Slide-Over Drawer --- */
  function injectContactDrawer() {
    if (document.getElementById('gt-contact-drawer')) return;

    const drawer = document.createElement('div');
    drawer.id = 'gt-contact-drawer';
    drawer.className = 'gt-overlay-root hidden';
    drawer.setAttribute('role', 'dialog');
    drawer.setAttribute('aria-modal', 'true');
    drawer.setAttribute('aria-labelledby', 'contact-drawer-heading');
    drawer.innerHTML = `
      <div id="contact-drawer-backdrop" class="gt-backdrop" onclick="window.closeContactDrawer()"></div>
      <div id="contact-drawer-panel" class="gt-drawer-panel gt-contact-popup">
        <div class="gt-drawer-header">
          <div class="gt-drawer-title-group">
            <div class="gt-drawer-icon">${ICONS.headphones}</div>
            <div>
              <h3 id="contact-drawer-heading" class="gt-drawer-title">Contact &amp; Quote Desk</h3>
              <p class="gt-drawer-sub">Direct Application Engineering Support</p>
            </div>
          </div>
          <button type="button" class="gt-close-btn" onclick="window.closeContactDrawer()" aria-label="Close contact drawer">${ICONS.x}</button>
        </div>

        <div class="gt-drawer-body">
          <div class="drawer-info-card" style="display:flex;align-items:center;justify-content:space-between;gap:12px;">
            <span class="drawer-info-label">Direct Email</span>
            <a href="mailto:crm@jinharsh.com" class="drawer-info-val" style="margin-top:0;text-decoration:underline;">enquiry@general.tools</a>
          </div>

          <div id="drawer-contact-success" class="drawer-success-card hidden" role="status" aria-live="polite">
            <svg class="success-check-svg" viewBox="0 0 56 56" aria-hidden="true">
              <circle class="success-check-circle" cx="28" cy="28" r="24"/>
              <path class="success-check-mark" d="M17 29l7 7 15-16"/>
            </svg>
            <h4 style="margin:0;font-size:18px;font-weight:800;color:var(--text-on-light);">Inquiry Successfully Received</h4>
            <p class="caption" style="color:var(--text-secondary);max-width:340px;">
              Thank you! An application specialist will review your request and reply with specifications or formal B2B pricing within 4 business hours.
            </p>
            <div style="display:flex;gap:10px;margin-top:6px;">
              <button type="button" onclick="window.resetContactDrawerForm()" class="btn btn-secondary-light btn-sm">Send Another</button>
              <button type="button" onclick="window.closeContactDrawer()" class="btn btn-dark btn-sm">Done</button>
            </div>
          </div>

          <form id="drawer-contact-form" class="drawer-form" novalidate onsubmit="window.handleContactDrawerSubmit(event)">
            <div class="form-row-2">
              <div class="field-wrap" id="field-name-wrap">
                <label class="field-label" for="drawer-contact-name">Full Name *</label>
                <input id="drawer-contact-name" type="text" required autocomplete="name" class="field-input">
                <span class="field-error-msg">Please enter your full name.</span>
              </div>
              <div class="field-wrap" id="field-email-wrap">
                <label class="field-label" for="drawer-contact-email">Work Email *</label>
                <input id="drawer-contact-email" type="email" required autocomplete="email" class="field-input">
                <span class="field-error-msg">Please enter a valid work email address.</span>
              </div>
            </div>

            <div class="form-row-2">
              <div class="field-wrap">
                <label class="field-label" for="drawer-contact-phone">Phone Number</label>
                <input id="drawer-contact-phone" type="tel" autocomplete="tel" class="field-input">
              </div>
              <div class="field-wrap">
                <label class="field-label" for="drawer-contact-part">Part Number (Optional)</label>
                <input id="drawer-contact-part" type="text" class="field-input field-input-mono">
              </div>
            </div>

            <div class="field-wrap">
              <label class="field-label" for="drawer-contact-type">Inquiry Type</label>
              <select id="drawer-contact-type" class="field-select">
                <option value="commercial">Commercial / Volume B2B Quote</option>
                <option value="specs">Technical Tool Specifications</option>
                <option value="calibration">NIST Calibration Certificate Request</option>
                <option value="parts">Replacement Parts &amp; Accessories</option>
                <option value="distributor">Commercial Distributor Inquiry</option>
              </select>
            </div>

            <div class="field-wrap" id="field-message-wrap">
              <label class="field-label" for="drawer-contact-message">Message Details *</label>
              <textarea id="drawer-contact-message" required rows="3" class="field-textarea"></textarea>
              <span class="field-error-msg">Please provide brief details about your inquiry.</span>
            </div>
          </form>
        </div>

        <div class="gt-drawer-sticky-footer" id="drawer-contact-footer">
          <button type="submit" form="drawer-contact-form" id="drawer-contact-submit-btn" class="btn btn-primary btn-lg" style="width:100%;">
            <span id="drawer-submit-label">Submit Inquiry</span>
            <span id="drawer-submit-icon">${ICONS.send}</span>
          </button>
          <div style="display:flex;justify-content:space-between;align-items:center;">
            <span class="caption" style="color:var(--text-secondary);">256-bit SSL encrypted submission</span>
            <a href="contact.html" data-direct-contact-page="true" class="caption" style="font-weight:700;text-decoration:underline;color:var(--text-on-light);">Open Full Page</a>
          </div>
        </div>
      </div>
    `;

    document.body.appendChild(drawer);
  }

  function clearContactValidation() {
    ['field-name-wrap', 'field-email-wrap', 'field-message-wrap'].forEach(id => {
      const wrap = document.getElementById(id);
      if (wrap) wrap.classList.remove('has-error');
      const ctrl = wrap ? wrap.querySelector('input, textarea') : null;
      if (ctrl) ctrl.removeAttribute('aria-invalid');
    });
  }

  function resetContactDrawerForm() {
    const form = document.getElementById('drawer-contact-form');
    const success = document.getElementById('drawer-contact-success');
    const footer = document.getElementById('drawer-contact-footer');
    if (form) {
      form.reset();
      form.style.display = '';
    }
    if (footer) footer.style.display = '';
    if (success) success.classList.add('hidden');
    clearContactValidation();
  }

  function openContactDrawer(prefill) {
    lastTriggerEl = document.activeElement;
    injectContactDrawer();
    closeCartDrawer(true);
    closeProductModal(true);

    const mobileMenu = document.getElementById('mobile-menu');
    if (mobileMenu) {
      mobileMenu.classList.remove('is-open');
      mobileMenu.classList.add('hidden');
    }

    const form = document.getElementById('drawer-contact-form');
    const success = document.getElementById('drawer-contact-success');
    const footer = document.getElementById('drawer-contact-footer');
    if (form) form.style.display = '';
    if (footer) footer.style.display = '';
    if (success) success.classList.add('hidden');
    clearContactValidation();

    const partInput = document.getElementById('drawer-contact-part');
    const msgInput = document.getElementById('drawer-contact-message');
    const typeSelect = document.getElementById('drawer-contact-type');

    if (prefill && typeof prefill === 'object') {
      if (prefill.order) {
        if (partInput) partInput.value = '';
        if (typeSelect) typeSelect.value = 'commercial';
        if (msgInput) {
          msgInput.value = `Commercial Quote Request for Selected Products:\n${prefill.order}\n\nPlease provide formal quotation, wholesale volume tiers, and delivery schedule.`;
        }
      } else if (prefill.part) {
        if (partInput) partInput.value = prefill.part;
        if (typeSelect) typeSelect.value = 'specs';
        if (msgInput) {
          const itemLabel = prefill.name ? `${prefill.name} (Part #${prefill.part})` : `Part #${prefill.part}`;
          msgInput.value = `Requesting commercial pricing, dimensional specifications, and lead-time for ${itemLabel}.`;
        }
      }
    }

    const drawer = document.getElementById('gt-contact-drawer');
    const backdrop = document.getElementById('contact-drawer-backdrop');
    const panel = document.getElementById('contact-drawer-panel');
    drawer.classList.remove('hidden');

    requestAnimationFrame(() => {
      backdrop.classList.add('is-open');
      panel.classList.add('is-open');
    });
    syncBodyScrollLock();
    focusFirstIn(panel);
  }

  function closeContactDrawer(immediate) {
    const drawer = document.getElementById('gt-contact-drawer');
    const backdrop = document.getElementById('contact-drawer-backdrop');
    const panel = document.getElementById('contact-drawer-panel');
    if (!drawer || drawer.classList.contains('hidden')) return;

    backdrop.classList.remove('is-open');
    panel.classList.remove('is-open');

    if (immediate) {
      drawer.classList.add('hidden');
      syncBodyScrollLock();
      return;
    }

    setTimeout(() => {
      drawer.classList.add('hidden');
      syncBodyScrollLock();
      restoreTriggerFocus();
    }, 230);
  }

  function handleContactDrawerSubmit(e) {
    e.preventDefault();
    clearContactValidation();

    const nameInput = document.getElementById('drawer-contact-name');
    const emailInput = document.getElementById('drawer-contact-email');
    const msgInput = document.getElementById('drawer-contact-message');
    const submitBtn = document.getElementById('drawer-contact-submit-btn');
    const submitLabel = document.getElementById('drawer-submit-label');
    const submitIcon = document.getElementById('drawer-submit-icon');
    const form = document.getElementById('drawer-contact-form');
    const success = document.getElementById('drawer-contact-success');
    const footer = document.getElementById('drawer-contact-footer');

    let firstInvalid = null;
    if (!nameInput || !nameInput.value.trim()) {
      document.getElementById('field-name-wrap')?.classList.add('has-error');
      if (nameInput) nameInput.setAttribute('aria-invalid', 'true');
      firstInvalid = firstInvalid || nameInput;
    }
    const emailVal = emailInput ? emailInput.value.trim() : '';
    if (!emailVal || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(emailVal)) {
      document.getElementById('field-email-wrap')?.classList.add('has-error');
      if (emailInput) emailInput.setAttribute('aria-invalid', 'true');
      firstInvalid = firstInvalid || emailInput;
    }
    if (!msgInput || msgInput.value.trim().length < 5) {
      document.getElementById('field-message-wrap')?.classList.add('has-error');
      if (msgInput) msgInput.setAttribute('aria-invalid', 'true');
      firstInvalid = firstInvalid || msgInput;
    }

    if (firstInvalid) {
      firstInvalid.focus();
      return;
    }

    const phoneInput = document.getElementById('drawer-contact-phone');
    const partInput = document.getElementById('drawer-contact-part');
    const typeSelect = document.getElementById('drawer-contact-type');
    const typeVal = typeSelect ? typeSelect.options[typeSelect.selectedIndex].text : 'Commercial Inquiry';
    const partVal = partInput ? partInput.value.trim() : '';
    const phoneVal = phoneInput ? phoneInput.value.trim() : '';
    const nameVal = nameInput.value.trim();
    const subject = `General Tools ${typeVal}${partVal ? ' - Part #' + partVal : ''} (${nameVal})`;
    const bodyLines = [
      `Name: ${nameVal}`,
      `Work Email: ${emailVal}`,
      phoneVal ? `Phone: ${phoneVal}` : null,
      partVal ? `Part Number: ${partVal}` : null,
      `Inquiry Type: ${typeVal}`,
      '',
      'Details:',
      msgInput.value.trim()
    ].filter(v => v !== null);
    const mailtoUrl = `mailto:crm@jinharsh.com?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(bodyLines.join('\n'))}`;

    if (submitBtn) submitBtn.disabled = true;
    if (submitLabel) submitLabel.textContent = 'Submitting Inquiry...';
    if (submitIcon) submitIcon.innerHTML = '<span class="btn-spinner" aria-hidden="true"></span>';

    try {
      window.location.href = mailtoUrl;
    } catch (_) {}

    setTimeout(() => {
      if (submitBtn) submitBtn.disabled = false;
      if (submitLabel) submitLabel.textContent = 'Submit Inquiry';
      if (submitIcon) submitIcon.innerHTML = ICONS.send;
      if (form) form.style.display = 'none';
      if (footer) footer.style.display = 'none';
      if (success) {
        success.classList.remove('hidden');
        // Restart SVG draw animation cleanly
        const path = success.querySelector('.success-check-mark');
        if (path) {
          path.style.animation = 'none';
          void path.offsetWidth;
          path.style.animation = '';
        }
      }
    }, 550);
  }

  /* --- Product Quick-View Modal --- */
  function injectProductModal() {
    if (document.getElementById('gt-product-modal')) return;
    const modal = document.createElement('div');
    modal.id = 'gt-product-modal';
    modal.className = 'gt-overlay-root hidden';
    modal.setAttribute('role', 'dialog');
    modal.setAttribute('aria-modal', 'true');
    modal.setAttribute('aria-labelledby', 'modal-product-title');
    modal.innerHTML = `
      <div id="product-modal-backdrop" class="gt-backdrop" onclick="window.closeProductModal()"></div>
      <div class="gt-modal-center">
        <div id="product-modal-panel" class="gt-modal-panel">
          <button type="button" class="gt-close-btn gt-modal-close" onclick="window.closeProductModal()" aria-label="Close product quick-view">${ICONS.x}</button>
          <div id="product-modal-content" class="gt-modal-grid"></div>
        </div>
      </div>
    `;
    document.body.appendChild(modal);
  }

  function copyProductDirectLink(partNo, brand) {
    const brandSlug = (brand || 'Stanley').toLowerCase().replace(/\s+/g, '-');
    const cleanPart = String(partNo).trim().replace(/\s+/g, '-');
    const cleanSlug = `${cleanPart}-${brandSlug}`;
    const basePath = window.location.pathname.substring(0, window.location.pathname.lastIndexOf('/') + 1);
    const shareUrl = `${window.location.origin}${basePath}#${cleanSlug}`;

    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(shareUrl).then(() => {
        showToast('Direct Link Copied', `#${cleanSlug}`);
      }).catch(() => prompt('Copy Direct Link:', shareUrl));
    } else {
      prompt('Copy Direct Link:', shareUrl);
    }
  }

  let activeModalState = { productId: null, toastLabel: '', partNo: '', brand: '' };

  function syncModalUrl(product, family, variant) {
    try {
      const partNo = (variant && variant.partNumber) || product.model || product.id;
      const url = new URL(window.location.href);
      if (family && family.variants && family.variants.length > 1 && variant) {
        url.searchParams.set('product', family.slug);
        url.searchParams.set('size', variant.size.toLowerCase());
        url.hash = '';
        window.history.replaceState({ modalPart: partNo }, '', url.toString());
        document.title = `${family.baseName} ${variant.size} (${partNo}) - ${family.brand} | General Tools`;
      } else {
        const brandSlug = (product.brand || 'Stanley').toLowerCase().replace(/\s+/g, '-');
        const cleanSlug = `${String(partNo).trim().replace(/\s+/g, '-')}-${brandSlug}`;
        const basePath = window.location.pathname.substring(0, window.location.pathname.lastIndexOf('/') + 1);
        window.history.replaceState({ modalPart: partNo, brand: brandSlug }, '', `${basePath}#${cleanSlug}`);
        document.title = `${product.name} (${partNo}) - ${product.brand} | General Tools`;
      }
    } catch (e) {}
  }

  function renderModalVariantChips(family, selectedIndex) {
    if (!family || !family.variants || family.variants.length <= 1) return '';
    const maxVisible = 6;
    const total = family.variants.length;
    const visibleChips = family.variants
      .map((v, idx) => {
        const extraCls = idx >= maxVisible ? ' variant-chip-extra' : '';
        const checked = idx === selectedIndex;
        return `<button type="button" role="radio" aria-checked="${checked}" tabindex="${checked ? 0 : -1}" class="variant-chip${extraCls}" data-modal-variant-idx="${idx}">${escapeHtml(v.size)}</button>`;
      })
      .join('');
    const hiddenCount = total - maxVisible;
    const moreBtn =
      hiddenCount > 0
        ? `<button type="button" class="variant-more-btn" id="modal-variant-more-btn" aria-expanded="false" aria-haspopup="true">+${hiddenCount} more &#9662;</button>`
        : '';
    const popoverChips =
      hiddenCount > 0
        ? `<div class="variant-popover" id="modal-variant-popover" role="region" aria-label="More sizes">
             <div class="variant-popover-title">All ${total} Sizes</div>
             <div class="variant-popover-grid">
               ${family.variants
                 .map((v, idx) => {
                   const checked = idx === selectedIndex;
                   return `<button type="button" role="radio" aria-checked="${checked}" tabindex="-1" class="variant-chip" data-modal-variant-idx="${idx}">${escapeHtml(v.size)}</button>`;
                 })
                 .join('')}
             </div>
           </div>`
        : '';

    return `
      <div class="variant-selector-wrap" id="modal-variant-wrap">
        <div style="display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:6px;">
          <span class="caption" style="font-weight:800;color:var(--text-label);">Select Size (${total} variants)</span>
          <span id="modal-variant-live" class="caption" aria-live="polite" style="font-family:var(--font-mono);color:var(--text-secondary);"></span>
        </div>
        <div class="variant-radiogroup" role="radiogroup" aria-label="Select product size" id="modal-variant-radiogroup">
          ${visibleChips}
          ${moreBtn}
        </div>
        ${popoverChips}
      </div>
    `;
  }

  function openProductModal(productId, modalOpts = {}) {
    lastTriggerEl = document.activeElement;
    closeContactDrawer(true);
    closeCartDrawer(true);
    injectProductModal();

    const product = getProductById(productId);
    if (!product) {
      if (typeof window.ensureCatalogScriptsLoaded === 'function' && !modalOpts._retriedLazy) {
        window.ensureCatalogScriptsLoaded(() => openProductModal(productId, { ...modalOpts, _retriedLazy: true }));
      }
      return;
    }

    const family =
      modalOpts.family ||
      (typeof window.getFamilyForProduct === 'function' ? window.getFamilyForProduct(product) : null);

    let selectedIdx = 0;
    if (family && family.variants && family.variants.length > 1) {
      if (typeof modalOpts.sizeIndex === 'number' && family.variants[modalOpts.sizeIndex]) {
        selectedIdx = modalOpts.sizeIndex;
      } else {
        const foundIdx = family.variants.findIndex(v => v.product.id === product.id || v.partNumber === product.model);
        selectedIdx = foundIdx > -1 ? foundIdx : 0;
      }
    }

    const activeVariant = family && family.variants ? family.variants[selectedIdx] : null;
    const activeProduct = activeVariant ? activeVariant.product : product;
    const partNo = activeProduct.model || activeProduct.id;
    const brandSlug = (activeProduct.brand || 'Stanley').toLowerCase().replace(/\s+/g, '-');
    const cleanPart = String(partNo).trim().replace(/\s+/g, '-');
    const cleanSlug = `${cleanPart}-${brandSlug}`;

    activeModalState = {
      productId: activeProduct.id,
      partNo,
      brand: activeProduct.brand || 'Stanley',
      toastLabel: family && activeVariant ? `${family.baseName} ${activeVariant.size}` : activeProduct.name
    };

    if (!originalUrlBeforeModal) {
      originalUrlBeforeModal = window.location.pathname + window.location.search;
      originalPageTitle = document.title;
    }

    syncModalUrl(activeProduct, family, activeVariant);

    const warrantyDisplay =
      activeProduct.brand === 'DeWalt'
        ? '3-Year Limited Commercial Warranty'
        : activeProduct.brand === 'Stanley'
        ? 'Lifetime / Limited Commercial Warranty'
        : activeProduct.brand === 'Miranda'
        ? 'Dormer Pramet Industrial Quality Assurance'
        : '1-Year Limited Warranty';

    const content = document.getElementById('product-modal-content');
    const displayTitle = family && family.variants.length > 1 ? family.baseName : activeProduct.name;

    content.innerHTML = `
      <div class="gt-modal-media-col">
        <div>
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;margin-bottom:12px;">
            <div style="display:flex;flex-wrap:wrap;gap:6px;">
              <span id="modal-part-badge" class="brand-badge brand-badge-stanley variant-fade-target">Part: ${escapeHtml(partNo)}</span>
              <span class="part-tag">${escapeHtml(activeProduct.category || 'Tools')}</span>
            </div>
            <button type="button" id="modal-copy-link-btn" onclick="window.copyProductDirectLink('${escapeHtml(partNo)}', '${escapeHtml(activeProduct.brand)}')" class="part-tag" style="cursor:pointer;display:inline-flex;align-items:center;gap:4px;" title="Copy direct link #${escapeHtml(cleanSlug)}">
              ${ICONS.link}
              <span id="modal-copy-slug">#${escapeHtml(cleanSlug)}</span>
            </button>
          </div>
          <div class="gt-modal-stage">
            <img id="modal-product-img" class="variant-fade-target" src="${escapeHtml(activeProduct.image)}" alt="${escapeHtml(activeProduct.name)}" width="280" height="210" decoding="async" onerror="this.onerror=null;this.src='${FALLBACK_IMG_SVG}'">
          </div>
        </div>

        <div class="gt-modal-meta-list" style="display:grid;gap:8px;padding-top:12px;border-top:1px solid var(--border-light);font-size:13px;">
          <div style="display:flex;justify-content:space-between;">
            <span style="color:var(--text-secondary);font-weight:600;">Manufacturer</span>
            <strong style="color:var(--text-on-light);">${escapeHtml(activeProduct.brand)}&reg;</strong>
          </div>
          <div style="display:flex;justify-content:space-between;">
            <span style="color:var(--text-secondary);font-weight:600;">Availability</span>
            <strong style="color:var(--text-success);">Commercial Stock &bull; Dispatch Ready</strong>
          </div>
          <div style="display:flex;justify-content:space-between;">
            <span style="color:var(--text-secondary);font-weight:600;">Warranty</span>
            <strong style="color:var(--text-on-light);text-align:right;">${escapeHtml(warrantyDisplay)}</strong>
          </div>
        </div>
      </div>

      <div class="gt-modal-info-col">
        <div style="display:grid;gap:12px;">
          <div>
            <div class="product-cat-label" style="margin-bottom:4px;">${escapeHtml(activeProduct.category || 'Precision Hardware')}</div>
            <h2 id="modal-product-title" class="h3" style="font-size:22px;font-weight:800;padding-right:36px;">${escapeHtml(displayTitle)}</h2>
            ${renderModalVariantChips(family, selectedIdx)}
          </div>

          <div class="gt-modal-b2b-row" style="display:flex;flex-wrap:wrap;align-items:center;gap:8px;">
            <span class="eyebrow-pill eyebrow-pill-light">Commercial B2B Supply</span>
            <span class="caption" style="color:var(--text-secondary);">Volume pricing &amp; lead-times confirmed upon quote request</span>
          </div>

          ${
            activeProduct.features && activeProduct.features.length > 0
              ? `<div id="modal-features-list" style="display:grid;gap:6px;font-size:13px;color:var(--text-label);">
                  ${activeProduct.features
                    .slice(0, 2)
                    .map(f => `<div>&bull; ${escapeHtml(f.replace(/^[•\s-]+/, '').replace(/&#174;/g, '®'))}</div>`)
                    .join('')}
                </div>`
              : ''
          }

          <div>
            <div class="caption" style="font-weight:800;text-transform:uppercase;color:var(--text-secondary);margin-bottom:8px;">Technical Specifications</div>
            <div id="modal-spec-grid" class="gt-spec-grid variant-fade-target">
              ${(activeProduct.specifications || [])
                .slice(0, 6)
                .map(
                  s => `
                <div class="gt-spec-cell">
                  <div class="gt-spec-label">${escapeHtml(s.label)}</div>
                  <div class="gt-spec-val">${escapeHtml(s.value)}</div>
                </div>`
                )
                .join('')}
            </div>
          </div>
        </div>

        <div class="gt-modal-actions">
          <div class="gt-modal-stepper">
            <button type="button" onclick="window.decrementModalQty()" aria-label="Decrease quantity">-</button>
            <input type="number" id="modal-qty-input" value="1" min="1" max="99" readonly aria-label="Quantity">
            <button type="button" onclick="window.incrementModalQty()" aria-label="Increase quantity">+</button>
          </div>

          <button type="button" id="modal-add-quote-btn" onclick="window.addModalItemToCart()" class="btn btn-primary" style="flex:1;min-width:160px;">
            ${ICONS.fileText}
            <span>Add to Quote</span>
          </button>

          <a id="modal-inquire-link" href="contact.html?part=${encodeURIComponent(partNo)}&name=${encodeURIComponent(activeProduct.name)}&brand=${encodeURIComponent(activeProduct.brand)}" class="btn btn-secondary-light">
            ${ICONS.mail}
            <span>Inquire</span>
          </a>
        </div>
      </div>
    `;

    // Bind variant switching inside modal
    if (family && family.variants && family.variants.length > 1) {
      const wrap = document.getElementById('modal-variant-wrap');
      const moreBtn = document.getElementById('modal-variant-more-btn');
      const popover = document.getElementById('modal-variant-popover');

      function applyModalVariant(idx) {
        const v = family.variants[idx];
        if (!v) return;
        const vp = v.product;
        const vpNo = vp.model || vp.id;
        const vpSlug = `${String(vpNo).trim().replace(/\s+/g, '-')}-${(vp.brand || 'Stanley').toLowerCase().replace(/\s+/g, '-')}`;

        activeModalState = {
          productId: vp.id,
          partNo: vpNo,
          brand: vp.brand || 'Stanley',
          toastLabel: `${family.baseName} ${v.size}`
        };

        wrap.querySelectorAll('[data-modal-variant-idx]').forEach(btn => {
          const isMatch = Number(btn.getAttribute('data-modal-variant-idx')) === idx;
          btn.setAttribute('aria-checked', String(isMatch));
          btn.setAttribute('tabindex', isMatch ? '0' : '-1');
        });
        if (popover) popover.classList.remove('is-open');
        if (moreBtn) moreBtn.setAttribute('aria-expanded', 'false');

        const targets = [
          document.getElementById('modal-part-badge'),
          document.getElementById('modal-product-img'),
          document.getElementById('modal-spec-grid')
        ].filter(Boolean);
        targets.forEach(t => t.classList.add('is-fading'));

        setTimeout(() => {
          const badgeEl = document.getElementById('modal-part-badge');
          if (badgeEl) badgeEl.textContent = `Part: ${vpNo}`;
          const imgEl = document.getElementById('modal-product-img');
          if (imgEl && vp.image) {
            imgEl.src = vp.image;
            imgEl.alt = vp.name;
          }
          const slugEl = document.getElementById('modal-copy-slug');
          if (slugEl) slugEl.textContent = `#${vpSlug}`;
          const copyBtn = document.getElementById('modal-copy-link-btn');
          if (copyBtn) copyBtn.setAttribute('onclick', `window.copyProductDirectLink('${escapeHtml(vpNo)}', '${escapeHtml(vp.brand)}')`);
          const specEl = document.getElementById('modal-spec-grid');
          if (specEl) {
            specEl.innerHTML = (vp.specifications || [])
              .slice(0, 6)
              .map(
                s => `<div class="gt-spec-cell"><div class="gt-spec-label">${escapeHtml(s.label)}</div><div class="gt-spec-val">${escapeHtml(s.value)}</div></div>`
              )
              .join('');
          }
          const inqEl = document.getElementById('modal-inquire-link');
          if (inqEl) {
            inqEl.href = `contact.html?part=${encodeURIComponent(vpNo)}&name=${encodeURIComponent(vp.name)}&brand=${encodeURIComponent(vp.brand)}`;
          }
          const liveEl = document.getElementById('modal-variant-live');
          if (liveEl) liveEl.textContent = `Part ${vpNo}`;
          syncModalUrl(vp, family, v);
          targets.forEach(t => t.classList.remove('is-fading'));
        }, 150);
      }

      wrap.querySelectorAll('[data-modal-variant-idx]').forEach(btn => {
        btn.addEventListener('click', () => applyModalVariant(Number(btn.getAttribute('data-modal-variant-idx'))));
      });

      const rg = document.getElementById('modal-variant-radiogroup');
      rg?.addEventListener('keydown', (e) => {
        const chips = Array.from(rg.querySelectorAll('[data-modal-variant-idx]'));
        const currIdx = chips.findIndex(c => c.getAttribute('aria-checked') === 'true');
        let next = -1;
        if (e.key === 'ArrowRight' || e.key === 'ArrowDown') next = (currIdx + 1) % chips.length;
        else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') next = (currIdx - 1 + chips.length) % chips.length;
        if (next > -1) {
          e.preventDefault();
          const targetIdx = Number(chips[next].getAttribute('data-modal-variant-idx'));
          applyModalVariant(targetIdx);
          chips[next].focus();
        }
      });

      moreBtn?.addEventListener('click', (e) => {
        e.stopPropagation();
        const open = popover?.classList.toggle('is-open');
        moreBtn.setAttribute('aria-expanded', String(!!open));
      });
    }

    const modal = document.getElementById('gt-product-modal');
    const backdrop = document.getElementById('product-modal-backdrop');
    const panel = document.getElementById('product-modal-panel');
    modal.classList.remove('hidden');

    requestAnimationFrame(() => {
      backdrop.classList.add('is-open');
      panel.classList.add('is-open');
    });
    syncBodyScrollLock();
    focusFirstIn(panel);
  }

  function closeProductModal(immediate) {
    const modal = document.getElementById('gt-product-modal');
    const backdrop = document.getElementById('product-modal-backdrop');
    const panel = document.getElementById('product-modal-panel');
    if (!modal || modal.classList.contains('hidden')) return;

    backdrop.classList.remove('is-open');
    panel.classList.remove('is-open');

    try {
      const basePath = window.location.pathname.substring(0, window.location.pathname.lastIndexOf('/') + 1);
      window.history.replaceState({}, '', originalUrlBeforeModal || basePath);
      if (originalPageTitle) document.title = originalPageTitle;
      originalUrlBeforeModal = null;
    } catch (e) {}

    if (immediate) {
      modal.classList.add('hidden');
      syncBodyScrollLock();
      return;
    }

    setTimeout(() => {
      modal.classList.add('hidden');
      syncBodyScrollLock();
      restoreTriggerFocus();
    }, 230);
  }

  function incrementModalQty() {
    const input = document.getElementById('modal-qty-input');
    if (input) input.value = Math.min(99, Number(input.value || 1) + 1);
  }

  function decrementModalQty() {
    const input = document.getElementById('modal-qty-input');
    if (input) input.value = Math.max(1, Number(input.value || 1) - 1);
  }

  function addModalItemToCart(productId) {
    const input = document.getElementById('modal-qty-input');
    const qty = input ? Number(input.value || 1) : 1;
    const targetId = productId != null ? productId : activeModalState.productId;
    addToCart(targetId, qty, { toastLabel: activeModalState.toastLabel });
    closeProductModal();
  }

  /* --- Global Contact Link Interceptor --- */
  document.addEventListener('click', (e) => {
    if (e.defaultPrevented || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return;
    const anchor = e.target && e.target.closest ? e.target.closest('a[href]') : null;
    if (!anchor || anchor.hasAttribute('data-direct-contact-page')) return;

    const rawHref = anchor.getAttribute('href') || '';
    if (!/(^|\/)contact\.html(\?|#|$)/i.test(rawHref)) return;

    e.preventDefault();
    const prefill = {};
    const qIndex = rawHref.indexOf('?');
    if (qIndex > -1) {
      const params = new URLSearchParams(rawHref.slice(qIndex + 1).split('#')[0]);
      if (params.get('order')) prefill.order = params.get('order');
      if (params.get('part')) prefill.part = params.get('part');
      if (params.get('name')) prefill.name = params.get('name');
      if (params.get('brand')) prefill.brand = params.get('brand');
    }
    openContactDrawer(prefill);
  });

  function extractPartFromLocation() {
    try {
      let hash = window.location.hash ? window.location.hash.substring(1) : '';
      if (hash) {
        hash = decodeURIComponent(hash).trim();
        const cleaned = hash.replace(/[\s-]+(stanley|dewalt|general[\s-]*tools)\b.*$/i, '').trim();
        if (cleaned) return cleaned;
      }
      if (window.location.search) {
        const urlParams = new URLSearchParams(window.location.search);
        const partParam = urlParams.get('part') || urlParams.get('model') || urlParams.get('product') || urlParams.get('modal');
        if (partParam) return partParam;
      }
    } catch (e) {}
    return null;
  }

  window.addEventListener('popstate', () => {
    const partParam = extractPartFromLocation();
    if (partParam) openProductModal(partParam);
    else closeProductModal();
  });

  window.GT_FALLBACK_IMG = FALLBACK_IMG_SVG;
  window.getAllProducts = getAllProducts;
  window.getProductById = getProductById;
  window.addToCart = addToCart;
  window.updateCartQuantity = updateCartQuantity;
  window.removeCartItem = removeCartItem;
  window.clearCart = clearCart;
  window.openCartDrawer = openCartDrawer;
  window.closeCartDrawer = closeCartDrawer;
  window.openContactDrawer = openContactDrawer;
  window.closeContactDrawer = closeContactDrawer;
  window.handleContactDrawerSubmit = handleContactDrawerSubmit;
  window.resetContactDrawerForm = resetContactDrawerForm;
  window.openProductModal = openProductModal;
  window.closeProductModal = closeProductModal;
  window.copyProductDirectLink = copyProductDirectLink;
  window.incrementModalQty = incrementModalQty;
  window.decrementModalQty = decrementModalQty;
  window.addModalItemToCart = addModalItemToCart;
  window.proceedToCheckout = proceedToCheckout;

  document.addEventListener('DOMContentLoaded', () => {
    updateCartBadge();
    const modalParam = extractPartFromLocation();
    if (modalParam) {
      if (typeof window.ensureCatalogScriptsLoaded === 'function') {
        window.ensureCatalogScriptsLoaded();
      }
      let attempts = 0;
      const interval = setInterval(() => {
        attempts++;
        const p = getProductById(modalParam);
        if (p) {
          clearInterval(interval);
          openProductModal(p);
        } else if (attempts > 30) {
          clearInterval(interval);
        }
      }, 80);
    }
  });
})();
