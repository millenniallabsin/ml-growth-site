/* Yield tracking bootstrap. Runs first, on every page.
 * - Consent Mode v2 defaults (denied in the EEA/UK/CH, where this site has no banner; granted elsewhere)
 * - Keeps ad click IDs and UTMs for 90 days so a lead can be matched to the click that paid for it
 * - Loads GTM / GA4 / Meta only when an ID is set in site.config.json. Nothing loads with empty IDs.
 * - window.yieldTrack(event, params): one door for every event (dataLayer first).
 * Conversions: only `generate_lead` (thank-you page, once per lead) and `phone_click` are meant to be
 * conversions. Everything else is for analysis only. */
(function () {
  var C = (window.YIELD_CONFIG && window.YIELD_CONFIG.tracking) || {};
  var dl = window.dataLayer = window.dataLayer || [];
  function gtag() { dl.push(arguments); }
  window.gtag = window.gtag || gtag;

  var EEA = ['AT','BE','BG','HR','CY','CZ','DK','EE','FI','FR','DE','GR','HU','IE','IT','LV','LT','LU','MT','NL','PL','PT','RO','SK','SI','ES','SE','IS','LI','NO','GB','CH'];
  var DENY = { ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', analytics_storage: 'denied', wait_for_update: 500 };
  var d = {}; for (var k in DENY) d[k] = DENY[k]; d.region = EEA;
  gtag('consent', 'default', d);
  gtag('consent', 'default', { ad_storage: 'granted', ad_user_data: 'granted', ad_personalization: 'granted', analytics_storage: 'granted' });
  gtag('set', 'url_passthrough', true);

  /* ---- attribution: click IDs + UTMs, kept 90 days (last non-empty touch wins) ---- */
  var KEYS = ['gclid','gbraid','wbraid','fbclid','msclkid','ttclid','li_fat_id','utm_source','utm_medium','utm_campaign','utm_term','utm_content'];
  var DAY = 864e5, store = null;
  try { store = window.localStorage; store.setItem('yld_t', '1'); store.removeItem('yld_t'); } catch (e) { store = null; }
  function read(k) { try { var v = JSON.parse(store.getItem(k) || 'null'); return v && v.exp > Date.now() ? v.data : null; } catch (e) { return null; } }
  function write(k, data, days) { try { store.setItem(k, JSON.stringify({ exp: Date.now() + days * DAY, data: data })); } catch (e) {} }
  var mem = {};
  var q = {}; try { new URLSearchParams(location.search).forEach(function (v, k) { q[k] = v; }); } catch (e) {}
  var here = (location.pathname + location.search).slice(0, 300);
  var ref = document.referrer && document.referrer.indexOf(location.host) === -1 ? document.referrer.slice(0, 300) : '';
  var touch = null;
  for (var i = 0; i < KEYS.length; i++) if (q[KEYS[i]]) { touch = touch || {}; touch[KEYS[i]] = String(q[KEYS[i]]).slice(0, 300); }
  if (touch) {
    touch.landing_page = here; touch.referrer = ref; touch.ts = Date.now();
    if (touch.fbclid) touch.fbc = 'fb.1.' + Date.now() + '.' + touch.fbclid;
    if (store) write('yld_attr', touch, 90); else mem.attr = touch;
  }
  if (store && !read('yld_first')) write('yld_first', { page: here, referrer: ref, ts: Date.now() }, 365);

  function cookie(n) { var m = document.cookie.match('(?:^|; )' + n + '=([^;]*)'); return m ? decodeURIComponent(m[1]) : ''; }
  window.yieldAttribution = function () {
    var a = (store ? read('yld_attr') : mem.attr) || {}, f = (store && read('yld_first')) || {}, out = {};
    for (var i = 0; i < KEYS.length; i++) out[KEYS[i]] = a[KEYS[i]] || '';
    out.fbp = cookie('_fbp'); out.fbc = cookie('_fbc') || a.fbc || '';
    out.landing_page = a.landing_page || ''; out.referrer = a.referrer || f.referrer || ref;
    out.first_landing_page = f.page || here;
    return out;
  };

  /* ---- tags: loaded only when an ID is configured ---- */
  function load(src) { var s = document.createElement('script'); s.async = true; s.src = src; document.head.appendChild(s); }
  if (C.gtmId) {
    dl.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
    load('https://www.googletagmanager.com/gtm.js?id=' + encodeURIComponent(C.gtmId));
  } else if (C.ga4Id) {
    // GA4 straight to Google: no server container in the path, so nothing can silently break it
    load('https://www.googletagmanager.com/gtag/js?id=' + encodeURIComponent(C.ga4Id));
    gtag('js', new Date()); gtag('config', C.ga4Id);
  }
  if (C.metaPixelId) {
    (function (f, b, e, v, n, t, s) { if (f.fbq) return; n = f.fbq = function () { n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments); };
      if (!f._fbq) f._fbq = n; n.push = n; n.loaded = !0; n.version = '2.0'; n.queue = []; t = b.createElement(e); t.async = !0; t.src = v;
      s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s); })(window, document, 'script', 'https://connect.facebook.net/en_US/fbevents.js');
    window.fbq('init', C.metaPixelId); window.fbq('track', 'PageView');
  }

  /* ---- one door for events ---- */
  window.yieldTrack = function (event, params) {
    params = params || {};
    var o = { event: event }; for (var k in params) o[k] = params[k];
    dl.push(o);
    if (!C.gtmId && C.ga4Id) { var g = {}; for (var j in params) if (j !== 'user_data') g[j] = params[j]; gtag('event', event, g); }
    if (C.metaPixelId && window.fbq && event === 'generate_lead') {
      var m = {}; if (params.value != null) { m.value = params.value; m.currency = params.currency; }
      window.fbq('track', 'Lead', m, { eventID: params.lead_id });  // eventID lets the Conversions API de-duplicate
    }
  };

  /* ---- clicks on contact links (tel: is a conversion; the rest are analysis only) ---- */
  document.addEventListener('click', function (e) {
    var a = e.target && e.target.closest ? e.target.closest('a[href]') : null; if (!a) return;
    var h = a.getAttribute('href') || '', where = a.getAttribute('data-where') || '';
    if (h.indexOf('tel:') === 0) window.yieldTrack('phone_click', { phone_number: h.slice(4), link_location: where });
    else if (h.indexOf('mailto:') === 0) window.yieldTrack('email_click', { link_location: where });
    else if (h.indexOf('https://wa.me/') === 0) window.yieldTrack('whatsapp_click', { link_location: where });
    else if (a.hasAttribute('data-cta')) window.yieldTrack('cta_click', { cta: a.getAttribute('data-cta'), link_location: where });
  }, true);
})();
