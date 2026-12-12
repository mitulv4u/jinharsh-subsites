/**
 * Lazy Multi-Brand Catalog Loader
 * Defers downloading and parsing 10.7 MB of full SKU bundles on pages that only
 * display the lightweight featured showcase (index.html, brands.html, contact.html).
 * Loads immediately on user interaction or safely during browser idle time.
 */
(function () {
  var loadedPromise = null;
  var scripts = [
    'js/products-data.js',
    'js/stanley-data.js',
    'js/dewalt-data.js',
    'js/miranda-data.js',
    'js/groz-data.js'
  ];

  function loadScriptOnce(src) {
    return new Promise(function (resolve) {
      var existing = document.querySelector('script[src="' + src + '"]');
      if (existing) {
        resolve();
        return;
      }
      var s = document.createElement('script');
      s.src = src;
      s.async = false;
      s.onload = resolve;
      s.onerror = resolve;
      document.head.appendChild(s);
    });
  }

  window.ensureCatalogScriptsLoaded = function (callback) {
    if (window.STANLEY_PRODUCTS && window.DEWALT_PRODUCTS && window.MIRANDA_PRODUCTS && window.GROZ_PRODUCTS) {
      if (typeof callback === 'function') callback();
      return Promise.resolve();
    }
    if (!loadedPromise) {
      loadedPromise = scripts.reduce(function (p, src) {
        return p.then(function () {
          return loadScriptOnce(src);
        });
      }, Promise.resolve()).then(function () {
        if (typeof window.invalidateCatalogFamilies === 'function') {
          window.invalidateCatalogFamilies();
        }
      });
    }
    if (typeof callback === 'function') {
      loadedPromise.then(callback);
    }
    return loadedPromise;
  };

  function scheduleIdlePrefetch() {
    var triggerOnce = function () {
      window.removeEventListener('pointerdown', triggerOnce);
      window.removeEventListener('keydown', triggerOnce);
      if ('requestIdleCallback' in window) {
        window.requestIdleCallback(function () {
          window.ensureCatalogScriptsLoaded();
        }, { timeout: 4500 });
      } else {
        setTimeout(function () {
          window.ensureCatalogScriptsLoaded();
        }, 2200);
      }
    };
    window.addEventListener('pointerdown', triggerOnce, { once: true, passive: true });
    window.addEventListener('keydown', triggerOnce, { once: true, passive: true });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', scheduleIdlePrefetch);
  } else {
    scheduleIdlePrefetch();
  }
})();
