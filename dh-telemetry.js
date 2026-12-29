(function () {
  var GA_ID = 'G-GX291MMNNT';
  var STORE_KEY = 'dh_utm_v1';
  window.DH_GA4_MEASUREMENT_ID = GA_ID;
  if (window.__DH_GA4_INIT__) return;
  window.__DH_GA4_INIT__ = true;
  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function () { window.dataLayer.push(arguments); };
  }
  window.gtag('js', new Date());
  window.gtag('config', GA_ID, { anonymize_ip: true });
  if (!document.querySelector('script[src*="googletagmanager.com/gtag/js?id=' + GA_ID + '"]')) {
    var s = document.createElement('script');
    s.async = true;
    s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
    (document.head || document.documentElement).appendChild(s);
  }

  function sanitizeNt(raw) {
    if (!raw) return '';
    return String(raw)
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9_-]+/g, '_')
      .replace(/^_+|_+$/g, '')
      .slice(0, 48);
  }

  function readStored() {
    try {
      var raw = window.sessionStorage.getItem(STORE_KEY);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      return parsed && typeof parsed === 'object' ? parsed : null;
    } catch (e) {
      return null;
    }
  }

  function writeStored(obj) {
    try {
      window.sessionStorage.setItem(STORE_KEY, JSON.stringify(obj));
    } catch (e) {
      /* ignore private-mode storage errors */
    }
  }

  function readMeta(name) {
    if (!document.querySelector) return '';
    var el = document.querySelector('meta[name="' + name + '"]');
    return el && el.getAttribute ? (el.getAttribute('content') || '') : '';
  }

  function readBodyAttr(name) {
    return document.body && document.body.getAttribute ? (document.body.getAttribute(name) || '') : '';
  }

  function getPageSlug() {
    var pathname = (window.location && window.location.pathname) ? window.location.pathname : '';
    var leaf = pathname.split('/').pop() || '';
    leaf = leaf.replace(/\.html?$/i, '');
    return sanitizeNt(leaf) || 'hub';
  }

  function captureAttribution() {
    var params;
    try {
      params = new URLSearchParams((window.location && window.location.search) || '');
    } catch (e) {
      params = null;
    }

    var defaultCampaign = sanitizeNt(readMeta('dh-default-campaign') || readBodyAttr('data-dh-campaign'));

    if (params) {
      var qsSrc = sanitizeNt(params.get('utm_source'));
      if (qsSrc) {
        var qsObj = {
          source: qsSrc,
          medium: sanitizeNt(params.get('utm_medium')) || 'referral',
          campaign: sanitizeNt(params.get('utm_campaign')) || defaultCampaign,
          content: sanitizeNt(params.get('utm_content')),
          explicit: true
        };
        writeStored(qsObj);
        return qsObj;
      }
    }

    var stored = readStored();
    if (stored && sanitizeNt(stored.source)) {
      return {
        source: sanitizeNt(stored.source),
        medium: sanitizeNt(stored.medium) || 'referral',
        campaign: sanitizeNt(stored.campaign),
        content: sanitizeNt(stored.content),
        explicit: Boolean(stored.explicit)
      };
    }

    var ref = (document.referrer || '').trim();
    if (ref) {
      try {
        var refHost = new URL(ref).hostname.toLowerCase();
        var refSource = '';
        if (/(^|\.)instagram\.com$/.test(refHost)) {
          refSource = 'instagram';
        } else if (/(^|\.)threads\.(net|com)$/.test(refHost)) {
          refSource = 'threads';
        }
        if (refSource) {
          var refObj = {
            source: refSource,
            medium: 'bio',
            campaign: defaultCampaign,
            content: '',
            explicit: false
          };
          writeStored(refObj);
          return refObj;
        }
      } catch (e) {
        /* ignore malformed referrer */
      }
    }

    var defSrc = sanitizeNt(readMeta('dh-default-source') || readBodyAttr('data-dh-source'));
    if (defSrc) {
      var defObj = {
        source: defSrc,
        medium: sanitizeNt(readMeta('dh-default-medium') || readBodyAttr('data-dh-medium')) || 'bio',
        campaign: defaultCampaign,
        content: '',
        explicit: false
      };
      writeStored(defObj);
      return defObj;
    }

    return null;
  }

  var initialAttr = captureAttribution();

  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
    if (!a) return;
    var rawHref = (a.getAttribute('href') || '').trim();
    if (!rawHref || rawHref.charAt(0) === '#' || /^(javascript|mailto|tel):/i.test(rawHref)) return;

    var parsed;
    try {
      parsed = new URL(a.href || rawHref, window.location.href);
    } catch (e) {
      return;
    }

    var host = (parsed.hostname || '').toLowerCase();
    var isSmartStore = /(^|\.)smartstore\.naver\.com$/.test(host);
    var isGumroad = /(^|\.)gumroad\.com$/.test(host);
    var isKmong = /(^|\.)kmong\.com$/.test(host);
    var ntSource = '';
    var ntMedium = '';
    var ntDetail = '';

    if (isSmartStore) {
      var storedNow = readStored();
      var attr = (storedNow && sanitizeNt(storedNow.source)) ? storedNow : initialAttr;
      var curSrc = sanitizeNt(parsed.searchParams.get('nt_source'));
      var curMed = sanitizeNt(parsed.searchParams.get('nt_medium'));
      var curDet = sanitizeNt(parsed.searchParams.get('nt_detail'));
      var attrSrc = attr ? sanitizeNt(attr.source) : '';
      var attrMed = attr ? sanitizeNt(attr.medium) : '';

      if (attr && attr.explicit && attrSrc) {
        ntSource = attrSrc;
        ntMedium = attrMed || 'referral';
      } else {
        ntSource = curSrc || attrSrc || 'dhlabs_hub';
        ntMedium = curMed || attrMed || 'referral';
      }
      ntDetail = curDet || sanitizeNt(a.getAttribute('data-nt-detail')) || getPageSlug();

      parsed.searchParams.set('nt_source', ntSource);
      parsed.searchParams.set('nt_medium', ntMedium);
      parsed.searchParams.set('nt_detail', ntDetail);

      var nextHref = parsed.toString();
      if (a.setAttribute) a.setAttribute('href', nextHref);
      a.href = nextHref;
    }

    if (a.hasAttribute('data-track-cta') || typeof window.gtag !== 'function') return;

    var pathname = (window.location && window.location.pathname) ? window.location.pathname : '';
    var isLinkHubItem = pathname.indexOf('/links/') !== -1 && a.classList && a.classList.contains('item');
    var promoName = isGumroad
      ? 'gumroad_outbound'
      : (isSmartStore
        ? 'smartstore_outbound'
        : (isKmong
          ? 'kmong_outbound'
          : (isLinkHubItem ? 'link_hub_click' : '')));

    if (!promoName) return;

    var payload = {
      promotion_name: promoName,
      link_url: parsed.toString().slice(0, 180),
      source_page: getPageSlug(),
      transport_type: 'beacon'
    };
    var ctaId = sanitizeNt(a.getAttribute('data-nt-detail') || a.getAttribute('data-cta-id'));
    if (ctaId) payload.cta_id = ctaId;
    if (isSmartStore) {
      payload.nt_source = ntSource;
      payload.nt_medium = ntMedium;
      payload.nt_detail = ntDetail;
    }
    window.gtag('event', 'select_promotion', payload);
  }, true);
})();
