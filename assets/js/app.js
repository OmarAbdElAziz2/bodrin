/* BODRIN — front-end runtime (part 1: state, i18n, catalog rendering, motion) */
(function () {
  'use strict';

  var CFG = window.BODRIN_CONFIG || {};
  var CAT = window.BODRIN_CATALOG || { drinks: [], beans: [], recipes: [], quiz: [] };
  var DICT = window.BODRIN_I18N || { ar: {}, en: {} };
  var API = String(CFG.apiBase || '').replace(/\/+$/, '');

  var CART_KEY = 'bodrin.cart.v1';
  var LANG_KEY = 'bodrin.lang.v1';
  var PENDING_KEY = 'bodrin.pending.v1';

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };
  var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var state = {
    lang: 'ar',
    cart: [],
    drinks: CAT.drinks.slice(),
    beans: CAT.beans.slice(),
    recipes: CAT.recipes.slice(),
    quiz: { step: 0, answers: {}, done: false },
    brew: { method: 'v60', dose: 15 },
    fulfilment: 'delivery',
    sizeChoice: {},
    apiOk: null,
    sending: false
  };

  /* ------------------------------- helpers ------------------------------- */
  function t(key, vars) {
    var table = DICT[state.lang] || DICT.ar;
    var s = table[key] || (DICT.ar && DICT.ar[key]) || key;
    if (vars) {
      Object.keys(vars).forEach(function (k) { s = s.replace(new RegExp('\\{' + k + '\\}', 'g'), vars[k]); });
    }
    return s;
  }
  function hasString(key) {
    return Boolean((DICT[state.lang] || {})[key] || (DICT.ar || {})[key]);
  }
  function tx(obj) {
    if (!obj) return '';
    if (typeof obj === 'string') return obj;
    return obj[state.lang] || obj.ar || obj.en || '';
  }
  // Western digits in both languages: mixing Arabic-Indic and Latin numerals in one
  // page (prices, doses, timers) reads as sloppy, and Egyptian sites use Latin digits.
  function fmt(n) {
    return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(n);
  }
  function price(n) { return fmt(n) + ' ' + (CFG.currency ? CFG.currency[state.lang] : 'EGP'); }
  function el(html) {
    var d = document.createElement('div');
    d.innerHTML = html.trim();
    return d.firstElementChild;
  }
  function store(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* private mode */ }
  }
  function read(key, fallback) {
    try {
      var raw = localStorage.getItem(key);
      return raw ? JSON.parse(raw) : fallback;
    } catch (e) { return fallback; }
  }
  function allProducts() { return state.drinks.concat(state.beans); }
  function findProduct(slug) {
    return allProducts().filter(function (p) { return p.slug === slug; })[0] || null;
  }
  function sizeOf(product, key) {
    var sizes = product.sizes || [];
    return sizes.filter(function (s) { return s.key === key; })[0] || sizes[0];
  }
  function chosenSize(product) {
    var key = state.sizeChoice[product.slug];
    return sizeOf(product, key).key;
  }

  /* -------------------------------- i18n -------------------------------- */
  function applyI18n() {
    document.documentElement.lang = state.lang;
    document.documentElement.dir = state.lang === 'ar' ? 'rtl' : 'ltr';
    document.title = t('meta.title');
    var desc = $('meta[name="description"]');
    if (desc) desc.setAttribute('content', t('meta.desc'));

    $$('[data-i18n]').forEach(function (node) { node.textContent = t(node.getAttribute('data-i18n')); });
    $$('[data-i18n-html]').forEach(function (node) { node.innerHTML = t(node.getAttribute('data-i18n-html')); });
    $$('[data-i18n-alt]').forEach(function (node) { node.setAttribute('alt', t(node.getAttribute('data-i18n-alt'))); });

    var langBtn = $('#langToggle');
    if (langBtn) {
      langBtn.setAttribute('aria-label', t('a11y.lang'));
      var label = $('#langLabel');
      if (label) label.textContent = state.lang === 'ar' ? 'EN' : 'ع';
    }
    var menuBtn = $('#menuBtn');
    if (menuBtn) menuBtn.setAttribute('aria-label', t('a11y.menu'));
    var cartOpen = $('#cartOpen');
    if (cartOpen) cartOpen.setAttribute('aria-label', t('a11y.cart'));
    $$('.icon-btn').forEach(function (b) { b.setAttribute('aria-label', t('a11y.close')); });
  }

  function setLang(lang) {
    state.lang = lang === 'en' ? 'en' : 'ar';
    store(LANG_KEY, state.lang);
    applyI18n();
    renderTicker();
    renderDrinks();
    renderBeans();
    renderQuiz();
    renderBrew();
    renderCart();
    if ($('#checkoutBody').dataset.mode === 'form') renderCheckoutForm();
    if ($('#checkoutBody').dataset.mode === 'done') renderDone($('#checkoutBody').dataset.code, $('#checkoutBody').dataset.local === '1');
  }

  /* ------------------------------ photography ---------------------------- */
  function photoHTML(p, variant) {
    var base = 'assets/img/photos/' + (p.photo || 'd-espresso');
    var alt = (p.alt && (p.alt[state.lang] || p.alt.ar)) || tx(p.name);
    if (variant === 'thumb') {
      return '<img src="' + base + '-480.jpg" alt="" width="96" height="96" loading="lazy" decoding="async">';
    }
    return '<picture>' +
      '<source media="(max-width: 640px)" type="image/webp" srcset="' + base + '-480.webp">' +
      '<source type="image/webp" sizes="(max-width: 960px) 30vw, 250px" ' +
      'srcset="' + base + '-480.webp 480w, ' + base + '-800.webp 800w">' +
      '<img src="' + base + '-480.jpg" alt="' + String(alt).replace(/"/g, '&quot;') + '" width="480" height="480" loading="lazy" decoding="async">' +
      '</picture>';
  }

  /* --------------------------------- art --------------------------------- */
  function markIn(scale, x, y, color) {
    return '<g transform="translate(' + x + ' ' + y + ') scale(' + scale + ')" style="color:' + color + '">' +
      '<use href="#bodrin-mark" width="48" height="48"/></g>';
  }

  function cupSVG(p, iced) {
    var g = 'c' + p.slug.replace(/[^a-z0-9]/gi, '');
    var body = '<svg viewBox="0 0 120 152" role="img" aria-hidden="true">' +
      '<defs>' +
      '<linearGradient id="' + g + 'b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e6d8c4"/><stop offset=".45" stop-color="#fdf6ec"/><stop offset="1" stop-color="#d9c7b0"/></linearGradient>' +
      '<linearGradient id="' + g + 's" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="' + p.art.tone + '"/><stop offset=".55" stop-color="' + p.art.accent + '"/><stop offset="1" stop-color="' + p.art.tone + '"/></linearGradient>' +
      '</defs>' +
      '<ellipse cx="60" cy="143" rx="33" ry="6" fill="#000" opacity=".34"/>' +
      '<path d="M32 30h56l-8.4 103a6 6 0 0 1-6 5.6H46.4a6 6 0 0 1-6-5.6Z" fill="url(#' + g + 'b)"/>' +
      '<path d="M32 30h56l-1.6 20H33.6Z" fill="#000" opacity=".08"/>';
    if (iced) {
      body += '<path d="M44 30h32l-2 60H46Z" fill="' + p.art.tone + '" opacity=".55"/>' +
        '<g fill="#fff" opacity=".45"><rect x="48" y="58" width="14" height="13" rx="3" transform="rotate(-12 55 64)"/>' +
        '<rect x="62" y="72" width="12" height="12" rx="3" transform="rotate(18 68 78)"/></g>' +
        '<rect x="66" y="6" width="7" height="34" rx="3.5" fill="' + p.art.accent + '" transform="rotate(9 69 23)"/>';
    } else {
      body += '<rect x="28" y="20" width="64" height="13" rx="5.5" fill="#33200f"/>' +
        '<rect x="32" y="16" width="56" height="7" rx="3.5" fill="#472c19"/>';
    }
    body += '<path d="M38 74h44l-4.2 44H42.2Z" fill="url(#' + g + 's)"/>' +
      markIn(0.3, 50, 83, '#fbe9cf') +
      '</svg>';
    return body;
  }

  function pourSVG(p) {
    var g = 'p' + p.slug.replace(/[^a-z0-9]/gi, '');
    return '<svg viewBox="0 0 120 152" role="img" aria-hidden="true">' +
      '<defs><linearGradient id="' + g + 'b" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#e6d8c4"/><stop offset=".45" stop-color="#fdf6ec"/><stop offset="1" stop-color="#d9c7b0"/></linearGradient></defs>' +
      '<ellipse cx="60" cy="143" rx="33" ry="6" fill="#000" opacity=".34"/>' +
      '<path d="M26 44 L60 12 L94 44 Z" fill="' + p.art.accent + '"/>' +
      '<path d="M34 44 L60 20 L86 44 Z" fill="#f6e6cf" opacity=".9"/>' +
      '<path d="M60 44 v10" stroke="#3a2213" stroke-width="2.6" stroke-linecap="round"/>' +
      '<path d="M38 56h44l-6.6 74a6 6 0 0 1-6 5.4H50.6a6 6 0 0 1-6-5.4Z" fill="url(#' + g + 'b)"/>' +
      '<path d="M38 56h44l-1.4 15H39.4Z" fill="#000" opacity=".07"/>' +
      '<path d="M42 84h36l-3 40H45Z" fill="' + p.art.tone + '"/>' +
      markIn(0.26, 51, 92, '#fbe9cf') +
      '</svg>';
  }

  function bagSVG(p) {
    var g = 'g' + p.slug.replace(/[^a-z0-9]/gi, '');
    return '<svg viewBox="0 0 100 140" role="img" aria-hidden="true">' +
      '<defs><linearGradient id="' + g + 'b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="' + p.art.accent + '"/><stop offset=".6" stop-color="' + p.art.tone + '"/><stop offset="1" stop-color="#2c1a10"/></linearGradient></defs>' +
      '<ellipse cx="50" cy="133" rx="26" ry="5" fill="#000" opacity=".3"/>' +
      '<path d="M18 20h64v104a7 7 0 0 1-7 7H25a7 7 0 0 1-7-7Z" fill="url(#' + g + 'b)"/>' +
      '<path d="M18 20h64v12H18Z" fill="#20120a" opacity=".55"/>' +
      '<path d="M22 34h56" stroke="#20120a" stroke-width="2" opacity=".4"/>' +
      '<circle cx="72" cy="60" r="7" fill="#20120a" opacity=".5"/>' +
      '<circle cx="72" cy="60" r="3.4" fill="#f6b45c" opacity=".5"/>' +
      '<rect x="26" y="82" width="48" height="30" rx="4" fill="#1c110a" opacity=".55"/>' +
      markIn(0.34, 33, 86, '#ffd9a8') +
      '</svg>';
  }

  function artFor(p) {
    if (p.art && p.art.style === 'bag') return bagSVG(p);
    if (p.art && p.art.style === 'iced') return cupSVG(p, true);
    if (p.art && p.art.style === 'pour') return pourSVG(p);
    return cupSVG(p, false);
  }

  var ROAST_STEPS = { light: 2, medium: 3, 'medium-dark': 4, dark: 5 };

  function sizeButtons(p) {
    var chosen = chosenSize(p);
    return (p.sizes || []).map(function (s) {
      return '<button class="size-opt" type="button" data-size="' + s.key + '" aria-pressed="' + (s.key === chosen) + '">' +
        tx(s.label) + '</button>';
    }).join('');
  }

  function addIcon() {
    return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><path d="M12 5v14M5 12h14"/></svg>';
  }

  /* ----------------------------- rendering ------------------------------ */
  function renderDrinks() {
    var grid = $('#drinksGrid');
    if (!grid) return;
    grid.innerHTML = state.drinks.map(function (p, i) {
      var s = sizeOf(p, chosenSize(p));
      return '<article class="card reveal" data-slug="' + p.slug + '" style="--d:' + (i % 4) * 60 + 'ms">' +
        '<div class="card-media">' + photoHTML(p) + '</div>' +
        '<div class="card-body">' +
        '<div class="card-title"><h3>' + tx(p.name) + '</h3></div>' +
        '<p class="card-note">' + tx(p.tagline) + '</p>' +
        '<div class="chips">' + (p.notes ? p.notes[state.lang] || p.notes.ar : []).map(function (n) { return '<span class="chip">' + n + '</span>'; }).join('') + '</div>' +
        '<div class="sizes" role="group" aria-label="' + t('card.sizes') + '">' + sizeButtons(p) + '</div>' +
        '<div class="card-foot">' +
        '<span class="price" data-price>' + fmt(s.price) + '<small>' + (CFG.currency ? CFG.currency[state.lang] : 'EGP') + '</small></span>' +
        '<button class="add-btn" type="button" data-add="' + p.slug + '" aria-label="' + t('card.add', { name: tx(p.name) }) + '">' + addIcon() + '</button>' +
        '</div></div></article>';
    }).join('');
    observeReveals(grid);
  }

  function renderBeans() {
    var grid = $('#beansGrid');
    if (!grid) return;
    grid.innerHTML = state.beans.map(function (p, i) {
      var s = sizeOf(p, chosenSize(p));
      return '<article class="card bean-card reveal" data-slug="' + p.slug + '" style="--d:' + (i % 3) * 70 + 'ms">' +
        '<div class="card-media">' + photoHTML(p) + '</div>' +
        '<div class="card-body">' +
        '<div class="card-title"><h3>' + tx(p.name) + '</h3></div>' +
        '<p class="card-note">' + tx(p.tagline) + '</p>' +
        '<div class="chips"><span class="chip">' + tx(p.roastLabel) + '</span>' +
        (p.origin ? '<span class="chip">' + tx(p.origin) + '</span>' : '') + '</div>' +

        '<div class="sizes" role="group" aria-label="' + t('card.sizes') + '">' + sizeButtons(p) + '</div>' +
        '<div class="card-foot">' +
        '<span class="price" data-price>' + fmt(s.price) + '<small>' + (CFG.currency ? CFG.currency[state.lang] : 'EGP') + '</small></span>' +
        '<button class="add-btn" type="button" data-add="' + p.slug + '" aria-label="' + t('card.add', { name: tx(p.name) }) + '">' + addIcon() + '</button>' +
        '</div></div></article>';
    }).join('');
    observeReveals(grid);
  }

  function renderTicker() {
    var track = $('#tickerTrack');
    if (!track) return;
    var items = ['ticker.1', 'ticker.2', 'ticker.3', 'ticker.4', 'ticker.5'].map(function (k) { return '<span>' + t(k) + '</span>'; }).join('');
    track.innerHTML = items + items;
  }

  /* -------------------------------- motion ------------------------------- */
  var io = null;
  function observeReveals(root) {
    if (!('IntersectionObserver' in window) || reduced) {
      $$('.reveal', root || document).forEach(function (n) { n.classList.add('in'); });
      return;
    }
    if (!io) {
      io = new IntersectionObserver(function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add('in');
            io.unobserve(entry.target);
          }
        });
      }, { rootMargin: '0px 0px -12% 0px', threshold: 0.12 });
    }
    $$('.reveal', root || document).forEach(function (n) { if (!n.classList.contains('in')) io.observe(n); });
  }

  function initMotion() {
    observeReveals(document);

    var header = $('#siteHeader');
    var onScroll = function () {
      if (header) header.classList.toggle('stuck', window.scrollY > 12);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();

    if ('requestIdleCallback' in window) {
      requestIdleCallback(function () { initDepth(); }, { timeout: 1500 });
    } else {
      setTimeout(initDepth, 300);
    }
  }

  /* Depth layer. The photograph is the first paint and the only paint on a
     weak device; motion is attached after idle, only while the visual is on
     screen, and never for reduced motion or save-data. */
  function initDepth() {
    var vis = $('#heroVisual');
    var depth = $('#heroDepth');
    if (!vis || !depth) return;

    var conn = navigator.connection || {};
    var lowPower = !!conn.saveData || (navigator.deviceMemory && navigator.deviceMemory < 2);
    if (reduced || lowPower || !('IntersectionObserver' in window)) {
      vis.classList.add('is-still');
      return;
    }

    var active = false, raf = null, tx = 0, ty = 0, cx = 0, cy = 0;

    var paint = function () {
      raf = null;
      if (!active) return;
      cx += (tx - cx) * 0.12;
      cy += (ty - cy) * 0.12;
      depth.style.setProperty('--mx', cx.toFixed(2) + 'px');
      depth.style.setProperty('--my', cy.toFixed(2) + 'px');
      if (Math.abs(tx - cx) > 0.4 || Math.abs(ty - cy) > 0.4) raf = requestAnimationFrame(paint);
    };
    var kick = function () { if (!raf && active) raf = requestAnimationFrame(paint); };

    var onScroll = function () {
      if (!active) return;
      vis.style.setProperty('--sy', Math.min(window.scrollY, 700).toFixed(1) + 'px');
    };

    window.addEventListener('pointermove', function (e) {
      if (!active || e.pointerType === 'touch') return;
      var r = vis.getBoundingClientRect();
      tx = Math.max(-14, Math.min(14, (e.clientX - (r.left + r.width / 2)) / r.width * 22));
      ty = Math.max(-12, Math.min(12, (e.clientY - (r.top + r.height / 2)) / r.height * 18));
      kick();
    }, { passive: true });
    window.addEventListener('scroll', onScroll, { passive: true });

    new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        active = entry.isIntersecting;
        vis.classList.toggle('is-on', active);
        if (!active) {
          vis.style.removeProperty('--sy');
          depth.style.setProperty('--mx', '0px');
          depth.style.setProperty('--my', '0px');
          tx = ty = cx = cy = 0;
        } else {
          onScroll();
        }
      });
    }, { threshold: 0.08 }).observe(vis);
  }

  /* --------------------------------- cart -------------------------------- */
  function cartQty() { return state.cart.reduce(function (n, i) { return n + i.qty; }, 0); }
  function cartSubtotal() { return state.cart.reduce(function (n, i) { return n + i.price * i.qty; }, 0); }
  function deliveryFee() {
    if (state.fulfilment === 'pickup') return 0;
    var free = Number(CFG.freeDeliveryOver || 0);
    if (free && cartSubtotal() >= free) return 0;
    return Number(CFG.deliveryFee || 0);
  }
  function cartTotal() { return cartSubtotal() + deliveryFee(); }

  function saveCart() { store(CART_KEY, state.cart); }
  function loadCart() {
    var saved = read(CART_KEY, []);
    if (!Array.isArray(saved)) return;
    state.cart = saved.filter(function (i) { return findProduct(i.slug); }).map(function (i) {
      var p = findProduct(i.slug);
      var s = sizeOf(p, i.sizeKey);
      return {
        slug: p.slug, kind: p.kind, sizeKey: s.key,
        name: p.name, sizeLabel: s.label, price: s.price, qty: Math.max(1, Math.min(20, i.qty || 1)),
        art: p.art
      };
    });
  }

  function addToCart(slug, sizeKey) {
    var p = findProduct(slug);
    if (!p) return;
    var s = sizeOf(p, sizeKey || chosenSize(p));
    var key = slug + '|' + s.key;
    var line = state.cart.filter(function (i) { return i.slug + '|' + i.sizeKey === key; })[0];
    if (line) line.qty = Math.min(20, line.qty + 1);
    else {
      state.cart.push({
        slug: p.slug, kind: p.kind, sizeKey: s.key, name: p.name,
        sizeLabel: s.label, price: s.price, qty: 1, art: p.art, photo: p.photo, alt: p.alt
      });
    }
    saveCart();
    updateBadge();
    renderCart();
    toast(t('toast.added') + ' · ' + tx(p.name));
  }

  function changeQty(key, delta) {
    var line = state.cart.filter(function (i) { return i.slug + '|' + i.sizeKey === key; })[0];
    if (!line) return;
    line.qty += delta;
    if (line.qty < 1) state.cart = state.cart.filter(function (i) { return i !== line; });
    saveCart();
    updateBadge();
    renderCart();
  }

  function removeLine(key) {
    state.cart = state.cart.filter(function (i) { return i.slug + '|' + i.sizeKey !== key; });
    saveCart();
    updateBadge();
    renderCart();
    toast(t('toast.removed'));
  }

  function updateBadge() {
    var badge = $('#cartCount');
    if (!badge) return;
    var n = cartQty();
    badge.textContent = fmt(n);
    badge.dataset.empty = n === 0 ? 'true' : 'false';
  }

  function renderCart() {
    var body = $('#cartBody');
    var totals = $('#cartTotals');
    if (!body) return;

    if (!state.cart.length) {
      body.innerHTML = '<div class="cart-empty">' +
        '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M6 8h12l-1.2 11.2A2 2 0 0 1 14.8 21H9.2a2 2 0 0 1-2-1.8L6 8Z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>' +
        '<strong>' + t('cart.empty') + '</strong><span>' + t('cart.emptyHint') + '</span></div>';
      totals.innerHTML = '';
      $('#goCheckout').disabled = true;
      return;
    }
    $('#goCheckout').disabled = false;

    body.innerHTML = state.cart.map(function (i) {
      var key = i.slug + '|' + i.sizeKey;
      var fake = { slug: i.slug, art: i.art, name: i.name, photo: i.photo, alt: i.alt };
      return '<div class="cart-line" data-key="' + key + '">' +
        '<div class="cart-thumb">' + (i.photo ? photoHTML(fake, 'thumb') : artFor(fake)) + '</div>' +
        '<div><h4>' + tx(i.name) + '</h4><span class="meta">' + tx(i.sizeLabel) + ' · ' + price(i.price) + '</span></div>' +
        '<div style="display:grid;gap:6px;justify-items:end">' +
        '<div class="qty"><button type="button" data-qty="-1" aria-label="−">−</button><span>' + fmt(i.qty) + '</span><button type="button" data-qty="1" aria-label="+">+</button></div>' +
        '<button type="button" data-remove class="order-note" style="color:#bda894;font-size:11.5px">' + t('cart.remove') + '</button>' +
        '</div></div>';
    }).join('');

    var free = Number(CFG.freeDeliveryOver || 0);
    var remaining = free ? Math.max(0, free - cartSubtotal()) : 0;
    totals.innerHTML =
      '<div><span>' + t('cart.subtotal') + '</span><span>' + price(cartSubtotal()) + '</span></div>' +
      '<div><span>' + t('cart.delivery') + '</span><span>' + (deliveryFee() === 0 ? t('cart.free') : price(deliveryFee())) + '</span></div>' +
      (state.fulfilment === 'delivery' && remaining > 0 ? '<div class="free-hint"><span>' + t('cart.freeHint', { n: fmt(remaining) }) + '</span></div>' : '') +
      '<div class="grand"><span>' + t('cart.total') + '</span><span>' + price(cartTotal()) + '</span></div>';
  }

  /* ------------------------------ overlays ------------------------------- */
  function lockBody(on) { document.body.classList.toggle('is-locked', on); }

  function openCart() {
    $('#cartDrawer').classList.add('open');
    $('#cartDrawer').setAttribute('aria-hidden', 'false');
    $('#scrim').classList.add('on');
    lockBody(true);
    $('#cartClose').focus();
  }
  function closeCart() {
    $('#cartDrawer').classList.remove('open');
    $('#cartDrawer').setAttribute('aria-hidden', 'true');
    if (!$('#checkoutSheet').classList.contains('open')) {
      $('#scrim').classList.remove('on');
      lockBody(false);
    }
  }
  function openCheckout() {
    if (!state.cart.length) { toast(t('err.empty')); return; }
    closeCart();
    var sheet = $('#checkoutSheet');
    sheet.classList.add('open');
    sheet.setAttribute('aria-hidden', 'false');
    $('#scrim').classList.add('on');
    lockBody(true);
    renderCheckoutForm();
    var first = $('#coName');
    if (first) setTimeout(function () { first.focus(); }, 220);
  }
  function closeCheckout() {
    var sheet = $('#checkoutSheet');
    sheet.classList.remove('open');
    sheet.setAttribute('aria-hidden', 'true');
    $('#checkoutBody').dataset.mode = '';
    if (!$('#cartDrawer').classList.contains('open')) {
      $('#scrim').classList.remove('on');
      lockBody(false);
    }
  }

  var toastTimer = null;
  function toast(msg) {
    var node = $('#toast');
    if (!node) return;
    node.textContent = msg;
    node.classList.add('on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { node.classList.remove('on'); }, 2600);
  }

  /* ------------------------------ checkout ------------------------------- */
  var form = { name: '', phone: '', area: '', line: '', note: '', payment: 'cash' };

  function renderCheckoutForm() {
    var body = $('#checkoutBody');
    /* Re-rendering must never lose what the visitor typed: read the fields
       first, then put the caret back where it was. */
    readForm();
    var focused = document.activeElement && document.activeElement.id;
    body.dataset.mode = 'form';
    body.innerHTML =
      '<form id="orderForm" novalidate>' +
      '<div class="field" data-f="name"><label for="coName">' + t('checkout.name') + '</label>' +
      '<input id="coName" name="name" autocomplete="name" value="' + esc(form.name) + '" placeholder="' + t('checkout.namePh') + '"><span class="err"></span></div>' +
      '<div class="field" data-f="phone"><label for="coPhone">' + t('checkout.phone') + '</label>' +
      '<input id="coPhone" name="phone" inputmode="tel" autocomplete="tel" dir="ltr" value="' + esc(form.phone) + '" placeholder="' + t('checkout.phonePh') + '"><span class="err"></span></div>' +
      '<div class="field"><label>' + t('checkout.mode') + '</label>' +
      '<div class="segmented" id="modeSeg" role="group">' +
      '<button type="button" data-mode="delivery" aria-pressed="' + (state.fulfilment === 'delivery') + '">' + t('checkout.delivery') + '</button>' +
      '<button type="button" data-mode="pickup" aria-pressed="' + (state.fulfilment === 'pickup') + '">' + t('checkout.pickup') + '</button>' +
      '</div></div>' +
      '<div id="addrFields"' + (state.fulfilment === 'pickup' ? ' hidden' : '') + '>' +
      '<div class="two-col">' +
      '<div class="field" data-f="area"><label for="coArea">' + t('checkout.area') + '</label>' +
      '<input id="coArea" name="area" autocomplete="address-level2" value="' + esc(form.area) + '" placeholder="' + t('checkout.areaPh') + '"><span class="err"></span></div>' +
      '<div class="field" data-f="line"><label for="coLine">' + t('checkout.address') + '</label>' +
      '<input id="coLine" name="line" autocomplete="street-address" value="' + esc(form.line) + '" placeholder="' + t('checkout.addressPh') + '"><span class="err"></span></div>' +
      '</div></div>' +
      '<div class="field"><label for="coNote">' + t('checkout.note') + '</label>' +
      '<textarea id="coNote" name="note" placeholder="' + t('checkout.notePh') + '">' + esc(form.note) + '</textarea></div>' +
      '<div class="field"><label>' + t('checkout.payment') + '</label>' +
      '<div class="segmented" id="paySeg" role="group">' +
      '<button type="button" data-pay="cash" aria-pressed="' + (form.payment === 'cash') + '">' + t('checkout.cash') + '</button>' +
      '<button type="button" data-pay="instapay" aria-pressed="' + (form.payment === 'instapay') + '">' + t('checkout.instapay') + '</button>' +
      '</div></div>' +
      '<div class="totals" style="margin-block:14px 10px">' +
      '<div><span>' + t('cart.subtotal') + '</span><span>' + price(cartSubtotal()) + '</span></div>' +
      '<div><span>' + t('cart.delivery') + '</span><span>' + (deliveryFee() === 0 ? t('cart.free') : price(deliveryFee())) + '</span></div>' +
      '<div class="grand"><span>' + t('cart.total') + '</span><span>' + price(cartTotal()) + '</span></div></div>' +
      '<p class="order-note" style="margin-block-end:14px">' + t('checkout.payNote') + '</p>' +
      '<div id="orderError"></div>' +
      '<button class="btn btn-primary btn-block" type="submit" id="submitOrder">' + t('checkout.submit') + '</button>' +
      '</form>';

    $('#modeSeg').addEventListener('click', function (e) {
      var b = e.target.closest('[data-mode]');
      if (!b) return;
      readForm();
      state.fulfilment = b.dataset.mode;
      $$('#modeSeg button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      $('#addrFields').hidden = state.fulfilment === 'pickup';
      renderCart();
      renderCheckoutForm();
    });
    $('#paySeg').addEventListener('click', function (e) {
      var b = e.target.closest('[data-pay]');
      if (!b) return;
      form.payment = b.dataset.pay;
      $$('#paySeg button').forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
    });
    $('#orderForm').addEventListener('input', function (e) {
      var f = e.target.closest('.field');
      if (f) f.classList.remove('invalid');
      readForm();
    });
    $('#orderForm').addEventListener('submit', onSubmit);
    if (focused) {
      var back = document.getElementById(focused);
      if (back && back.focus) { try { back.focus({ preventScroll: true }); } catch (err) { back.focus(); } }
    }
  }

  function esc(v) {
    return String(v == null ? '' : v).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  function setError(name, msg) {
    var field = $('.field[data-f="' + name + '"]');
    if (!field) return;
    field.classList.toggle('invalid', Boolean(msg));
    var err = $('.err', field);
    if (err) err.textContent = msg || '';
  }

  /* Reads whatever is on screen into `form`. Fields that are not rendered
     (address when the visitor chose pickup, or the first render before the
     markup exists) keep their stored value instead of being blanked. */
  function readForm() {
    var map = { coName: 'name', coPhone: 'phone', coArea: 'area', coLine: 'line', coNote: 'note' };
    Object.keys(map).forEach(function (id) {
      var el = document.getElementById(id);
      if (el) form[map[id]] = el.value;
    });
  }

  function normalizePhone(raw) {
    var digits = String(raw == null ? '' : raw).replace(/[^\d]/g, '');
    if (digits.indexOf('0020') === 0) digits = digits.slice(4);
    if (digits.length === 12 && digits.indexOf('20') === 0) digits = digits.slice(2);
    if (digits.length === 10 && /^1[0125]/.test(digits)) digits = '0' + digits;
    return digits;
  }
  function validPhone(raw) {
    return /^01[0125]\d{8}$/.test(normalizePhone(raw));
  }

  function onSubmit(e) {
    e.preventDefault();
    if (state.sending) return;
    readForm();
    var ok = true;
    setError('name', form.name.trim().length >= 2 ? '' : t('checkout.errName'));
    if (form.name.trim().length < 2) ok = false;
    var phoneOk = validPhone(form.phone);
    setError('phone', phoneOk ? '' : t('checkout.errPhone'));
    if (!phoneOk) ok = false;
    if (state.fulfilment === 'delivery') {
      var addrOk = form.line.trim().length >= 4 && form.area.trim().length >= 2;
      setError('area', addrOk ? '' : t('checkout.errAddress'));
      setError('line', addrOk ? '' : t('checkout.errAddress'));
      if (!addrOk) ok = false;
    }
    if (!ok) return;
    submitOrder();
  }

  function payload() {
    return {
      customer: { name: form.name.trim(), phone: normalizePhone(form.phone), note: form.note.trim() },
      fulfilment: state.fulfilment,
      address: state.fulfilment === 'delivery' ? { area: form.area.trim(), line: form.line.trim() } : null,
      payment: form.payment,
      locale: state.lang,
      items: state.cart.map(function (i) { return { slug: i.slug, size: i.sizeKey, qty: i.qty }; })
    };
  }

  function submitOrder() {
    var btn = $('#submitOrder');
    var box = $('#orderError');
    state.sending = true;
    if (btn) { btn.disabled = true; btn.textContent = t('checkout.sending'); }
    if (box) box.innerHTML = '';

    var done = function () { state.sending = false; if (btn) { btn.disabled = false; btn.textContent = t('checkout.submit'); } };

    fetch(API + (CFG.orderEndpoint || '/orders'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload()),
      signal: timeoutSignal(Number(CFG.requestTimeoutMs || 9000))
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        return { ok: res.ok, status: res.status, data: data };
      });
    }).then(function (r) {
      if (r.ok && (r.data.order || r.data.code)) {
        var order = r.data.order || r.data;
        state.apiOk = true;
        finishOrder(order.code, false, order);
        done();
        return;
      }
      state.apiOk = true;
      /* A 400 or 422 is the server telling us what is wrong with this order, not
         a delivery problem: say what it is, in the page's own language, and only
         fall back to the server's own wording when we have no string for the code. */
      var code = r.data && r.data.error;
      var known = code ? ('err.' + code) : '';
      var msg = (known && hasString(known)) ? t(known)
        : ((r.data && (r.data.message || r.data.error)) || t('err.generic'));
      if (box) {
        box.innerHTML = '<div class="order-error"><span>' + esc(msg) + '</span>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-retry>' + t('err.retry') + '</button></div>';
        var retry = $('[data-retry]', box);
        if (retry) retry.addEventListener('click', submitOrder);
      }
      done();
    }).catch(function () {
      state.apiOk = false;
      if (box) {
        box.innerHTML = '<div class="order-error"><strong>' + t('err.network') + '</strong>' +
          '<span>' + t('err.networkBody') + '</span>' +
          '<div style="display:flex;gap:8px;flex-wrap:wrap">' +
          '<button type="button" class="btn btn-ghost btn-sm" data-retry>' + t('err.retry') + '</button>' +
          '<button type="button" class="btn btn-ghost btn-sm" data-offline>' + t('err.offline') + '</button>' +
          '</div></div>';
        var retry = $('[data-retry]', box);
        if (retry) retry.addEventListener('click', submitOrder);
        var offline = $('[data-offline]', box);
        if (offline) offline.addEventListener('click', function () {
          var code = 'LOCAL-' + Math.random().toString(36).slice(2, 6).toUpperCase();
          store(PENDING_KEY, { code: code, payload: payload(), at: new Date().toISOString() });
          finishOrder(code, true);
        });
      }
      done();
    });
  }

  function timeoutSignal(ms) {
    if (typeof AbortController === 'undefined') return undefined;
    var ctrl = new AbortController();
    setTimeout(function () { ctrl.abort(); }, ms);
    return ctrl.signal;
  }

  function finishOrder(code, local, order) {
    var body = $('#checkoutBody');
    body.dataset.mode = 'done';
    body.dataset.code = code;
    body.dataset.local = local ? '1' : '0';
    var total = order && order.total != null ? order.total : cartTotal();
    /* If the server told us how long it will take, show that number rather than
       the page's own estimate. */
    var eta = order && order.etaMinutes ? t('done.etaMinutes', { n: fmt(order.etaMinutes) }) : t('done.etaValue');
    body.innerHTML = '<div class="done-card">' +
      '<div class="done-mark"><svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M4 12.5l5 5L20 6.5"/></svg></div>' +
      '<h3 style="font-size:22px">' + (local ? t('err.network') : t('done.title')) + '</h3>' +
      '<p class="order-note">' + (local ? t('done.localNote') : t('done.sub')) + '</p>' +
      '<div><div class="order-note">' + t('done.code') + '</div><div class="done-code">' + esc(code) + '</div></div>' +
      '<div class="totals" style="text-align:start">' +
      '<div><span>' + t('done.eta') + '</span><span>' + eta + '</span></div>' +
      '<div class="grand"><span>' + t('cart.total') + '</span><span>' + price(total) + '</span></div></div>' +
      '<button type="button" class="btn btn-primary btn-block" id="newOrder">' + t('done.newOrder') + '</button>' +
      '</div>';
    $('#newOrder').addEventListener('click', function () {
      state.cart = [];
      saveCart();
      updateBadge();
      renderCart();
      closeCheckout();
      closeCart();
      document.getElementById('coffee').scrollIntoView({ behavior: reduced ? 'auto' : 'smooth', block: 'start' });
    });
    if (!local) {
      state.cart = [];
      saveCart();
      updateBadge();
      renderCart();
    }
  }

  /* --------------------------------- quiz -------------------------------- */
  function scoreBean(bean, answers) {
    var tags = bean.tags || [];
    var score = 0;
    CAT.quiz.forEach(function (q) {
      var picked = q.opts.filter(function (o) { return o.id === answers[q.id]; })[0];
      if (!picked || !picked.w) return;
      Object.keys(picked.w).forEach(function (tag) {
        if (tags.indexOf(tag) !== -1) score += picked.w[tag];
      });
    });
    return score;
  }

  function quizResult() {
    var answers = state.quiz.answers;
    var best = null, bestScore = -1;
    state.beans.forEach(function (b) {
      var s = scoreBean(b, answers);
      if (s > bestScore) { bestScore = s; best = b; }
    });
    var gearQ = CAT.quiz.filter(function (q) { return q.id === 'gear'; })[0];
    var picked = gearQ ? gearQ.opts.filter(function (o) { return o.id === answers.gear; })[0] : null;
    var method = picked && picked.method ? picked.method : 'v60';
    var recipe = method === 'none' ? null : state.recipes.filter(function (r) { return r.method === method; })[0];
    var drinkSlug = (CAT.drinkFor && CAT.drinkFor[answers.taste]) || 'flat-white';
    return { bean: best, recipe: recipe || null, drink: findProduct(drinkSlug), method: method };
  }

  function renderQuiz() {
    var body = $('#quizBody');
    var bar = $('#quizBar');
    if (!body) return;
    var total = CAT.quiz.length;

    if (state.quiz.done) {
      var res = quizResult();
      if (bar) bar.style.width = '100%';
      var bean = res.bean;
      var recipe = res.recipe;
      body.innerHTML = '<div class="quiz-result">' +
        '<span class="eyebrow">' + t('quiz.resultKicker') + '</span>' +
        '<div class="result-top">' +
        '<div>' + (bean ? photoHTML(bean, 'thumb') : '') + '</div>' +
        '<div><h3 style="font-size:22px">' + (bean ? tx(bean.name) : '') + '</h3>' +
        '<p class="order-note">' + (bean ? tx(bean.description) : '') + '</p>' +
        '<div class="result-meta">' + (bean ? '<span class="chip">' + tx(bean.roastLabel) + '</span>' +
          (bean.notes ? (bean.notes[state.lang] || bean.notes.ar).map(function (n) { return '<span class="chip">' + n + '</span>'; }).join('') : '') : '') +
        '</div></div></div>' +
        (recipe
          ? '<div class="recipe-box"><h4 style="font-size:15px">' + t('quiz.method') + ' · ' + tx(recipe.name) + '</h4>' +
            '<dl class="recipe-nums">' +
            '<div><dt>' + t('brew.dose') + '</dt><dd>' + fmt(recipe.dose) + ' g</dd></div>' +
            '<div><dt>' + (recipe.method === 'espresso' ? t('brew.yield') : t('brew.water')) + '</dt><dd>' + fmt(recipe.water) + ' g</dd></div>' +
            '<div><dt>' + t('brew.ratio') + '</dt><dd class="ltr">1:' + recipe.ratio + '</dd></div>' +
            '<div><dt>' + t('brew.temp') + '</dt><dd>' + fmt(recipe.tempC) + '°</dd></div>' +
            '<div><dt>' + t('brew.time') + '</dt><dd class="ltr">' + clock(recipe.timeSeconds) + '</dd></div>' +
            '</dl>' +
            '<div class="order-note">' + t('brew.grind') + ': ' + tx(recipe.grind) + '</div>' +
            '<ol class="recipe-steps">' + (recipe.steps[state.lang] || recipe.steps.ar).map(function (s) { return '<li><span>' + s + '</span></li>'; }).join('') + '</ol></div>'
          : '<div class="recipe-box"><h4 style="font-size:15px">' + t('quiz.noGear') + '</h4><p class="order-note">' + t('quiz.noGearBody') + '</p></div>') +
        '<div class="result-actions">' +
        (bean ? '<button type="button" class="btn btn-primary" data-quiz-add="' + bean.slug + '">' + t('quiz.addBean') + '</button>' : '') +
        (res.drink ? '<button type="button" class="btn btn-ghost" data-quiz-drink="' + res.drink.slug + '">' + t('quiz.orderDrink') + '</button>' : '') +
        '<button type="button" class="btn btn-ghost" data-quiz-restart>' + t('quiz.restart') + '</button>' +
        '</div></div>';
      return;
    }

    var step = state.quiz.step;
    var q = CAT.quiz[step];
    if (bar) bar.style.width = Math.round(((step + 1) / total) * 100) + '%';
    body.innerHTML = '<div class="quiz-step-count">' + t('quiz.step', { n: fmt(step + 1), total: fmt(total) }) + '</div>' +
      '<h3 class="quiz-q">' + tx(q.q) + '</h3>' +
      '<div class="quiz-opts" role="group">' + q.opts.map(function (o) {
        return '<button type="button" class="opt" data-opt="' + o.id + '" aria-pressed="' + (state.quiz.answers[q.id] === o.id) + '"><i></i><span>' + tx(o.label) + '</span></button>';
      }).join('') + '</div>' +
      (step > 0 ? '<div class="quiz-nav"><button type="button" class="btn btn-ghost btn-sm" data-quiz-back>' + t('quiz.back') + '</button></div>' : '');
  }

  function answerQuiz(optId) {
    var q = CAT.quiz[state.quiz.step];
    state.quiz.answers[q.id] = optId;
    $$('#quizBody .opt').forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.opt === optId)); });
    setTimeout(function () {
      if (state.quiz.step < CAT.quiz.length - 1) {
        state.quiz.step += 1;
        renderQuiz();
      } else {
        state.quiz.done = true;
        renderQuiz();
      }
    }, reduced ? 0 : 220);
  }

  function clock(seconds) {
    if (seconds >= 3600) return fmt(Math.round(seconds / 3600)) + ' ' + (state.lang === 'ar' ? 'ساعة' : 'h');
    var m = Math.floor(seconds / 60), s = seconds % 60;
    return m + ':' + (s < 10 ? '0' + s : s);
  }

  /* --------------------------------- brew -------------------------------- */
  var BREW_RANGE = { v60: [8, 30], espresso: [12, 24], press: [12, 40], coldbrew: [30, 120] };

  function renderBrew() {
    var tabs = $('#brewTabs');
    if (!tabs) return;
    tabs.innerHTML = state.recipes.map(function (r) {
      return '<button type="button" class="tab" role="tab" data-method="' + r.method + '" aria-selected="' + (r.method === state.brew.method) + '">' + tx(r.name) + '</button>';
    }).join('');
    calcBrew();
  }

  function calcBrew() {
    var recipe = state.recipes.filter(function (r) { return r.method === state.brew.method; })[0] || state.recipes[0];
    if (!recipe) return;
    var range = BREW_RANGE[recipe.method] || [8, 40];
    var input = $('#doseRange');
    input.min = range[0];
    input.max = range[1];
    if (state.brew.dose < range[0] || state.brew.dose > range[1]) state.brew.dose = recipe.dose;
    input.value = state.brew.dose;
    var pct = ((state.brew.dose - range[0]) / (range[1] - range[0])) * 100;
    input.style.setProperty('--fill', pct.toFixed(1) + '%');
    $('#doseOut').textContent = fmt(state.brew.dose) + ' g';

    var water = Math.round(state.brew.dose * recipe.ratio);
    $('#brewOut').innerHTML =
      '<div><dt>' + (recipe.method === 'espresso' ? t('brew.yield') : t('brew.water')) + '</dt><dd>' + fmt(water) + ' g</dd></div>' +
      '<div><dt>' + t('brew.ratio') + '</dt><dd class="ltr">1:' + recipe.ratio + '</dd></div>' +
      '<div><dt>' + t('brew.temp') + '</dt><dd>' + fmt(recipe.tempC) + '°C</dd></div>' +
      '<div><dt>' + t('brew.time') + '</dt><dd class="ltr">' + clock(recipe.timeSeconds) + '</dd></div>';
    $('#brewGrind').textContent = t('brew.grind') + ': ' + tx(recipe.grind);
    $('#brewSteps').innerHTML = (recipe.steps[state.lang] || recipe.steps.ar).map(function (s) {
      return '<li><span>' + s + '</span></li>';
    }).join('');
  }

  /* ------------------------------ remote API ------------------------------ */
  function normalize(p) {
    var art = p.art || {};
    var kind = p.kind === 'bean' ? 'bean' : 'drink';
    // The server catalogue is the source for name, price and stock; the bundled
    // catalogue is the source for the photograph, its alt text and the roast
    // label, which the API does not carry. Without this every card falls back to
    // one default photograph.
    var local = findProduct(p.slug) || {};
    var keepText = function (remote, fallback) {
      var ok = remote && ((remote.ar && String(remote.ar).trim()) || (remote.en && String(remote.en).trim()));
      return ok ? remote : (fallback || remote);
    };
    var keepList = function (remote, fallback) {
      var ok = remote && remote.ar && remote.ar.length;
      return ok ? remote : (fallback || remote);
    };
    return {
      slug: p.slug,
      kind: kind,
      name: p.name,
      tagline: p.tagline,
      description: p.description,
      notes: keepList(p.notes, local.notes),
      origin: keepText(p.origin, local.origin),
      process: keepText(p.process, local.process),
      roast: p.roast,
      roastLabel: keepText(p.roastLabel, local.roastLabel),
      photo: p.photo || local.photo || null,
      alt: (p.alt && (p.alt.ar || p.alt.en)) ? p.alt : (local.alt || null),
      tags: p.tags || [],
      art: {
        style: art.style || (kind === 'bean' ? 'bag' : 'cup'),
        tone: art.tone || (kind === 'bean' ? '#6b3a1c' : '#3b2418'),
        accent: art.accent || '#e08a2c'
      },
      sizes: (p.sizes || []).map(function (s) {
        var localSize = (local.sizes || []).filter(function (x) { return x.key === s.key; })[0];
        var label = s.label && (s.label.ar || s.label.en) ? s.label : (localSize ? localSize.label : { ar: s.key, en: s.key });
        return { key: s.key, label: label, price: s.price };
      }),
      position: p.position || 0
    };
  }

  function loadRemoteCatalog() {
    if (!API || typeof fetch === 'undefined') return;
    fetch(API + '/products', { signal: timeoutSignal(6000) })
      .then(function (r) { return r.ok ? r.json() : null; })
      .then(function (data) {
        var list = data && (data.products || data.items);
        if (!Array.isArray(list) || !list.length) return;
        var drinks = [], beans = [];
        list.forEach(function (p) {
          if (!p || !p.slug || !p.sizes || !p.sizes.length) return;
          (p.kind === 'bean' ? beans : drinks).push(normalize(p));
        });
        if (drinks.length) state.drinks = drinks.sort(function (a, b) { return a.position - b.position; });
        if (beans.length) state.beans = beans.sort(function (a, b) { return a.position - b.position; });
        state.apiOk = true;
        renderDrinks();
        renderBeans();
        renderCart();
      })
      .catch(function () { state.apiOk = false; });
  }

  /* -------------------------------- events -------------------------------- */
  function trap(container) {
    return function (e) {
      if (e.key !== 'Tab') return;
      var nodes = $$('button:not([disabled]), a[href], input, select, textarea', container).filter(function (n) { return n.offsetParent !== null; });
      if (!nodes.length) return;
      var first = nodes[0], last = nodes[nodes.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
  }

  function wire() {
    var langBtn = $('#langToggle');
    if (langBtn) langBtn.addEventListener('click', function () { setLang(state.lang === 'ar' ? 'en' : 'ar'); });

    var menuBtn = $('#menuBtn');
    var nav = $('#primaryNav');
    if (menuBtn && nav) {
      menuBtn.addEventListener('click', function () {
        var open = nav.classList.toggle('open');
        menuBtn.setAttribute('aria-expanded', String(open));
      });
      nav.addEventListener('click', function (e) {
        if (e.target.closest('a')) {
          nav.classList.remove('open');
          menuBtn.setAttribute('aria-expanded', 'false');
        }
      });
    }

    $('#cartOpen').addEventListener('click', openCart);
    $('#cartClose').addEventListener('click', closeCart);
    $('#scrim').addEventListener('click', function () { closeCheckout(); closeCart(); });
    $('#goCheckout').addEventListener('click', openCheckout);
    $('#checkoutClose').addEventListener('click', closeCheckout);

    $('#cartBody').addEventListener('click', function (e) {
      var line = e.target.closest('.cart-line');
      if (!line) return;
      var key = line.dataset.key;
      var qty = e.target.closest('[data-qty]');
      if (qty) { changeQty(key, Number(qty.dataset.qty)); return; }
      if (e.target.closest('[data-remove]')) removeLine(key);
    });

    var grids = [$('#drinksGrid'), $('#beansGrid')];
    grids.forEach(function (grid) {
      if (!grid) return;
      grid.addEventListener('click', function (e) {
        var card = e.target.closest('.card');
        if (!card) return;
        var slug = card.dataset.slug;
        var sizeBtn = e.target.closest('[data-size]');
        if (sizeBtn) {
          state.sizeChoice[slug] = sizeBtn.dataset.size;
          var p = findProduct(slug);
          $$('[data-size]', card).forEach(function (b) { b.setAttribute('aria-pressed', String(b === sizeBtn)); });
          var priceNode = $('[data-price]', card);
          if (priceNode) {
            priceNode.innerHTML = fmt(sizeOf(p, sizeBtn.dataset.size).price) + '<small>' + (CFG.currency ? CFG.currency[state.lang] : 'EGP') + '</small>';
          }
          return;
        }
        var add = e.target.closest('[data-add]');
        if (add) {
          addToCart(slug, chosenSize(findProduct(slug)));
          add.classList.add('added');
          setTimeout(function () { add.classList.remove('added'); }, 700);
        }
      });
    });

    $('#quizBody').addEventListener('click', function (e) {
      var opt = e.target.closest('[data-opt]');
      if (opt) { answerQuiz(opt.dataset.opt); return; }
      if (e.target.closest('[data-quiz-back]')) {
        state.quiz.step = Math.max(0, state.quiz.step - 1);
        renderQuiz();
        return;
      }
      if (e.target.closest('[data-quiz-restart]')) {
        state.quiz = { step: 0, answers: {}, done: false };
        renderQuiz();
        return;
      }
      var add = e.target.closest('[data-quiz-add]');
      if (add) { addToCart(add.dataset.quizAdd, '250g'); openCart(); return; }
      var drink = e.target.closest('[data-quiz-drink]');
      if (drink) { addToCart(drink.dataset.quizDrink, chosenSize(findProduct(drink.dataset.quizDrink))); openCart(); }
    });

    $('#brewTabs').addEventListener('click', function (e) {
      var tab = e.target.closest('[data-method]');
      if (!tab) return;
      state.brew.method = tab.dataset.method;
      $$('#brewTabs .tab').forEach(function (b) { b.setAttribute('aria-selected', String(b === tab)); });
      calcBrew();
    });
    $('#doseRange').addEventListener('input', function (e) {
      state.brew.dose = Number(e.target.value);
      calcBrew();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Escape') return;
      if ($('#checkoutSheet').classList.contains('open')) { closeCheckout(); return; }
      if ($('#cartDrawer').classList.contains('open')) closeCart();
    });
    document.addEventListener('keydown', function (e) {
      if (e.key !== 'Tab') return;
      if ($('#checkoutSheet').classList.contains('open')) trap($('#checkoutSheet'))(e);
      else if ($('#cartDrawer').classList.contains('open')) trap($('#cartDrawer'))(e);
    });
  }

  /* --------------------------------- boot -------------------------------- */
  function boot() {
    state.lang = read(LANG_KEY, 'ar') === 'en' ? 'en' : 'ar';
    loadCart();
    applyI18n();
    renderTicker();
    renderDrinks();
    renderBeans();
    renderQuiz();
    renderBrew();
    renderCart();
    updateBadge();
    initMotion();
    wire();
    loadRemoteCatalog();
    var pending = read(PENDING_KEY, null);
    if (pending) { /* an offline order is waiting; keep it until the API answers */ }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
  else boot();
})();
