(function () {
  var GA_ID = 'G-GX291MMNNT';
  var STORE_KEY = 'dh_utm_v1';
  var STORE_ORIGIN_BASE = 'https://smartstore.naver.com/dhlabs-official';
  window.DH_GA4_MEASUREMENT_ID = GA_ID;

  // Idempotent GA4 initialization: avoid duplicate config/page_view if page already initialized gtag.
  function hasGaConfigEntry(id) {
    if (!window.dataLayer || !window.dataLayer.length) return false;
    for (var i = 0; i < window.dataLayer.length; i++) {
      var entry = window.dataLayer[i];
      if (entry && entry[0] === 'config' && entry[1] === id) return true;
    }
    return false;
  }

  var hasGaScript = Boolean(
    document.querySelector &&
    document.querySelector('script[src*="googletagmanager.com/gtag/js?id=' + GA_ID + '"]')
  );
  var alreadyConfigured = hasGaScript || hasGaConfigEntry(GA_ID);

  window.dataLayer = window.dataLayer || [];
  if (typeof window.gtag !== 'function') {
    window.gtag = function () { window.dataLayer.push(arguments); };
  }
  if (!alreadyConfigured && !window.__DH_GA4_INIT__) {
    window.__DH_GA4_INIT__ = true;
    window.gtag('js', new Date());
    window.gtag('config', GA_ID, { anonymize_ip: true });
    if (document.createElement && (document.head || document.documentElement)) {
      var s = document.createElement('script');
      s.async = true;
      s.src = 'https://www.googletagmanager.com/gtag/js?id=' + GA_ID;
      (document.head || document.documentElement).appendChild(s);
    }
  } else {
    window.__DH_GA4_INIT__ = true;
  }

  if (window.__DH_TELEMETRY_BOUND__) return;
  window.__DH_TELEMETRY_BOUND__ = true;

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
      var qsSrc = sanitizeNt(params.get('utm_source') || params.get('src'));
      if (qsSrc) {
        var qsObj = {
          source: qsSrc,
          medium: sanitizeNt(params.get('utm_medium') || params.get('med')) || 'referral',
          campaign: sanitizeNt(params.get('utm_campaign') || params.get('det')) || defaultCampaign,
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

  function trackEvent(eventName, payload) {
    if (typeof window.gtag !== 'function') return;
    var body = payload || {};
    body.transport_type = 'beacon';
    window.gtag('event', eventName, body);
  }

  function detectEnv(rawUa) {
    var ua = String(rawUa !== undefined ? rawUa : ((window.navigator && window.navigator.userAgent) || ''));
    var isNaverApp = /NAVER\(inapp|NAVER\//i.test(ua);
    var isAndroid = /Android/i.test(ua);
    var isIOS = /iPhone|iPad|iPod/i.test(ua);
    var inAppName = '';

    if (/Instagram/i.test(ua)) inAppName = 'instagram';
    else if (/Barcelona|Threads/i.test(ua)) inAppName = 'threads';
    else if (/KAKAOTALK/i.test(ua)) inAppName = 'kakaotalk';
    else if (/FBAN|FBAV|FB_IAB/i.test(ua)) inAppName = 'facebook';
    else if (/Line\//i.test(ua)) inAppName = 'line';
    else if (/Twitter/i.test(ua)) inAppName = 'x';
    else if (/TikTok|BytedanceWebview|musical_ly/i.test(ua)) inAppName = 'tiktok';
    else if (/Pinterest/i.test(ua)) inAppName = 'pinterest';
    else if (/Snapchat/i.test(ua)) inAppName = 'snapchat';

    var inApp = Boolean(!isNaverApp && inAppName);
    return {
      isNaverApp: isNaverApp,
      isAndroid: isAndroid,
      isIOS: isIOS,
      inAppName: isNaverApp ? '' : inAppName,
      inApp: inApp,
      shouldIntercept: Boolean(!isNaverApp && (isAndroid || isIOS) && inAppName)
    };
  }

  function inAppLabel(name) {
    var labels = {
      instagram: 'INSTAGRAM',
      threads: 'THREADS',
      kakaotalk: 'KAKAOTALK',
      facebook: 'FACEBOOK',
      line: 'LINE',
      x: 'X',
      tiktok: 'TIKTOK',
      pinterest: 'PINTEREST',
      snapchat: 'SNAPCHAT'
    };
    return labels[name] || 'IN-APP';
  }

  function buildSmartStoreUrl(rawUrl, opts) {
    var options = opts || {};
    var parsed;
    try {
      parsed = new URL(rawUrl, window.location.href);
    } catch (e) {
      parsed = new URL(STORE_ORIGIN_BASE);
    }
    var host = (parsed.hostname || '').toLowerCase();
    if (parsed.protocol !== 'https:' || !/(^|\.)smartstore\.naver\.com$/.test(host)) {
      parsed = new URL(STORE_ORIGIN_BASE);
    }

    var storedNow = readStored();
    var attr = (storedNow && sanitizeNt(storedNow.source)) ? storedNow : initialAttr;
    var curSrc = sanitizeNt(parsed.searchParams.get('nt_source'));
    var curMed = sanitizeNt(parsed.searchParams.get('nt_medium'));
    var curDet = sanitizeNt(parsed.searchParams.get('nt_detail'));
    var optSrc = sanitizeNt(options.source);
    var optMed = sanitizeNt(options.medium);
    var optDet = sanitizeNt(options.detail);
    var attrSrc = attr ? sanitizeNt(attr.source) : '';
    var attrMed = attr ? sanitizeNt(attr.medium) : '';

    var ntSource;
    var ntMedium;
    if (optSrc) {
      ntSource = optSrc;
      ntMedium = optMed || curMed || attrMed || 'referral';
    } else if (attr && attr.explicit && attrSrc) {
      ntSource = attrSrc;
      ntMedium = attrMed || 'referral';
    } else {
      ntSource = curSrc || attrSrc || 'dhlabs_hub';
      ntMedium = curMed || attrMed || 'referral';
    }
    var ntDetail = optDet || curDet || getPageSlug();

    parsed.searchParams.set('nt_source', ntSource);
    parsed.searchParams.set('nt_medium', ntMedium);
    parsed.searchParams.set('nt_detail', ntDetail);

    return {
      url: parsed.toString(),
      nt_source: ntSource,
      nt_medium: ntMedium,
      nt_detail: ntDetail
    };
  }

  function buildNaverAppUrls(finalSmartStoreUrl) {
    var encoded = encodeURIComponent(finalSmartStoreUrl);
    var stripped = finalSmartStoreUrl.replace(/^https?:\/\//i, '');
    return {
      finalUrl: finalSmartStoreUrl,
      naverScheme: 'naversearchapp://inappbrowser?url=' + encoded + '&target=new&version=6',
      androidNaverIntent:
        'intent://inappbrowser?url=' +
        encoded +
        '&target=new&version=6#Intent;scheme=naversearchapp;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;package=com.nhn.android.search;S.browser_fallback_url=' +
        encoded +
        ';end',
      androidChromeIntent:
        'intent://' +
        stripped +
        '#Intent;scheme=https;action=android.intent.action.VIEW;category=android.intent.category.BROWSABLE;package=com.android.chrome;S.browser_fallback_url=' +
        encoded +
        ';end'
    };
  }

  function copyText(text, done) {
    if (window.navigator && window.navigator.clipboard && window.navigator.clipboard.writeText) {
      window.navigator.clipboard.writeText(text).then(
        function () { done(true); },
        function () { fallbackCopy(text, done); }
      );
      return;
    }
    fallbackCopy(text, done);
  }

  function fallbackCopy(text, done) {
    try {
      var ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', 'readonly');
      ta.style.position = 'fixed';
      ta.style.top = '-9999px';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      if (ta.setSelectionRange) ta.setSelectionRange(0, text.length);
      var ok = document.execCommand('copy');
      document.body.removeChild(ta);
      done(Boolean(ok));
    } catch (e) {
      done(false);
    }
  }

  function ensureSheetStyles() {
    if (!document.getElementById || document.getElementById('dh-handoff-style')) return;
    var style = document.createElement('style');
    style.id = 'dh-handoff-style';
    style.textContent = [
      '.dh-ho-overlay{position:fixed;inset:0;z-index:2147483000;background:rgba(11,27,22,0.68);backdrop-filter:blur(6px);-webkit-backdrop-filter:blur(6px);display:flex;align-items:flex-end;justify-content:center;padding:12px;box-sizing:border-box;font-family:-apple-system,BlinkMacSystemFont,"Pretendard","Apple SD Gothic Neo","Noto Sans KR",sans-serif;animation:dhHoFade .18s ease-out;}',
      '.dh-ho-sheet{width:100%;max-width:460px;background:#F7F4EE;color:#0F241D;border-radius:24px;overflow:hidden;border:1px solid rgba(15,36,29,0.14);box-shadow:0 24px 60px rgba(11,27,22,0.38);padding-bottom:env(safe-area-inset-bottom,0px);animation:dhHoUp .22s cubic-bezier(.22,1,.36,1);box-sizing:border-box;}',
      '.dh-ho-hero{position:relative;background:radial-gradient(circle at 88% 15%,rgba(234,88,12,0.28) 0%,rgba(234,88,12,0) 52%),linear-gradient(155deg,#16342B 0%,#0F241D 64%,#0B1B16 100%);color:#F7F4EE;padding:18px 18px 16px;border-bottom:1px solid rgba(255,255,255,0.12);}',
      '.dh-ho-top{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-bottom:10px;}',
      '.dh-ho-badge{display:inline-flex;align-items:center;gap:6px;font-size:10px;font-weight:800;letter-spacing:.05em;text-transform:uppercase;color:#F7F4EE;background:rgba(255,255,255,0.1);border:1px solid rgba(255,255,255,0.16);border-radius:999px;padding:4px 10px;white-space:nowrap;}',
      '.dh-ho-dot{width:6px;height:6px;border-radius:50%;background:#34D399;box-shadow:0 0 0 3px rgba(52,211,153,0.22);}',
      '.dh-ho-close{appearance:none;border:1px solid rgba(255,255,255,0.22);background:rgba(255,255,255,0.08);color:#F7F4EE;width:32px;height:32px;border-radius:999px;font-size:18px;line-height:1;cursor:pointer;display:flex;align-items:center;justify-content:center;}',
      '.dh-ho-title{margin:0 0 6px;font-size:18px;line-height:1.32;font-weight:800;letter-spacing:-0.025em;word-break:keep-all;}',
      '.dh-ho-sub{margin:0;font-size:13px;line-height:1.48;color:rgba(247,244,238,0.84);word-break:keep-all;}',
      '.dh-ho-body{padding:16px 16px 18px;display:grid;gap:9px;box-sizing:border-box;}',
      '.dh-ho-btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;box-sizing:border-box;border-radius:14px;padding:13px 14px;font-size:14.5px;font-weight:800;text-decoration:none;border:1px solid rgba(15,36,29,0.15);cursor:pointer;background:#FFFFFF;color:#0F241D;font-family:inherit;line-height:1.2;transition:transform .12s ease,opacity .12s ease;}',
      '.dh-ho-btn:active{transform:scale(0.97);}',
      '.dh-ho-btn--primary{background:linear-gradient(135deg,#F97316 0%,#EA580C 100%);color:#FFFFFF;border-color:rgba(194,65,12,0.5);box-shadow:0 10px 22px rgba(234,88,12,0.28);}',
      '.dh-ho-btn--secondary{background:#EFEAE0;color:#0F241D;border-color:rgba(15,36,29,0.14);}',
      '.dh-ho-btn--ghost{background:transparent;color:#4B5563;border-color:transparent;font-size:13px;font-weight:700;padding:8px 10px;text-decoration:underline;text-underline-offset:3px;}',
      '.dh-ho-hint{display:none;background:#FFF7ED;border:1px solid rgba(234,88,12,0.38);color:#9A3412;border-radius:12px;padding:10px 12px;font-size:12.5px;line-height:1.45;word-break:keep-all;}',
      '.dh-ho-hint.is-open{display:block;}',
      '.dh-ho-tip{margin:2px 0 0;text-align:center;font-size:11.8px;color:#4B5563;line-height:1.45;word-break:keep-all;}',
      '@keyframes dhHoFade{from{opacity:0}to{opacity:1}}',
      '@keyframes dhHoUp{from{transform:translateY(22px);opacity:.7}to{transform:translateY(0);opacity:1}}',
      '@media (prefers-reduced-motion:reduce){.dh-ho-overlay,.dh-ho-sheet,.dh-ho-btn{animation:none!important;transition:none!important;}.dh-ho-btn:active{transform:none!important;}}'
    ].join('\n');
    (document.head || document.documentElement).appendChild(style);
  }

  var activeOverlayCleanup = null;

  function closeSmartStoreSheet() {
    if (typeof activeOverlayCleanup === 'function') {
      activeOverlayCleanup();
      activeOverlayCleanup = null;
    }
  }

  function showSmartStoreSheet(finalUrl, meta, env) {
    if (!document.body || !document.createElement) return;
    closeSmartStoreSheet();
    ensureSheetStyles();

    var resolvedEnv = env || detectEnv();
    var urls = buildNaverAppUrls(finalUrl);
    var detailMeta = meta || {};
    var baseEventPayload = {
      source_page: getPageSlug(),
      inapp_env: resolvedEnv.inAppName || 'unknown',
      os_family: resolvedEnv.isAndroid ? 'android' : (resolvedEnv.isIOS ? 'ios' : 'other'),
      nt_source: detailMeta.nt_source || '',
      nt_medium: detailMeta.nt_medium || '',
      nt_detail: detailMeta.nt_detail || ''
    };

    var overlay = document.createElement('div');
    overlay.id = 'dh-handoff-overlay';
    overlay.className = 'dh-ho-overlay';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.setAttribute('aria-labelledby', 'dh-ho-title');

    var sheet = document.createElement('div');
    sheet.className = 'dh-ho-sheet';

    var hero = document.createElement('div');
    hero.className = 'dh-ho-hero';

    var top = document.createElement('div');
    top.className = 'dh-ho-top';

    var badge = document.createElement('span');
    badge.className = 'dh-ho-badge';
    var dot = document.createElement('span');
    dot.className = 'dh-ho-dot';
    var badgeTxt = document.createElement('span');
    badgeTxt.textContent = 'FAST CHECKOUT · ' + inAppLabel(resolvedEnv.inAppName);
    badge.appendChild(dot);
    badge.appendChild(badgeTxt);

    var closeBtn = document.createElement('button');
    closeBtn.type = 'button';
    closeBtn.className = 'dh-ho-close';
    closeBtn.setAttribute('aria-label', '닫기');
    closeBtn.textContent = '×';

    top.appendChild(badge);
    top.appendChild(closeBtn);

    var title = document.createElement('h2');
    title.id = 'dh-ho-title';
    title.className = 'dh-ho-title';
    title.textContent = '네이버 앱으로 열면 로그인 없이 바로 결제돼요';

    var sub = document.createElement('p');
    sub.className = 'dh-ho-sub';
    sub.textContent = '인앱 브라우저에서는 네이버 로그인이 풀려 구매 단계에서 막힐 수 있습니다.';

    hero.appendChild(top);
    hero.appendChild(title);
    hero.appendChild(sub);

    var body = document.createElement('div');
    body.className = 'dh-ho-body';

    var hintBox = document.createElement('div');
    hintBox.className = 'dh-ho-hint';
    hintBox.textContent = "앱이 바로 열리지 않으면 우측 상단 [⋯] → '외부 브라우저(Safari)에서 열기' 또는 아래 링크 복사를 이용하세요.";

    var primaryBtn = document.createElement('a');
    primaryBtn.className = 'dh-ho-btn dh-ho-btn--primary';
    primaryBtn.href = resolvedEnv.isAndroid ? urls.androidNaverIntent : urls.naverScheme;
    primaryBtn.textContent = '네이버 앱으로 바로 열기';
    primaryBtn.setAttribute('data-dh-bypass-handoff', '1');

    var fallbackTimer = null;
    function clearFallbackTimer() {
      if (fallbackTimer) {
        clearTimeout(fallbackTimer);
        fallbackTimer = null;
      }
    }

    primaryBtn.addEventListener('click', function () {
      trackEvent('inapp_naver_app_tap', baseEventPayload);
      if (resolvedEnv.isIOS) {
        clearFallbackTimer();
        fallbackTimer = setTimeout(function () {
          if (document.visibilityState === 'visible') {
            hintBox.classList.add('is-open');
          }
        }, 1200);
      }
    });

    body.appendChild(primaryBtn);

    if (resolvedEnv.isAndroid) {
      var chromeBtn = document.createElement('a');
      chromeBtn.className = 'dh-ho-btn dh-ho-btn--secondary';
      chromeBtn.href = urls.androidChromeIntent;
      chromeBtn.textContent = 'Chrome 브라우저로 열기';
      chromeBtn.setAttribute('data-dh-bypass-handoff', '1');
      chromeBtn.addEventListener('click', function () {
        trackEvent('inapp_chrome_tap', baseEventPayload);
      });
      body.appendChild(chromeBtn);
    }

    var copyBtn = document.createElement('button');
    copyBtn.type = 'button';
    copyBtn.className = 'dh-ho-btn';
    copyBtn.textContent = '스토어 주소 복사하기';
    copyBtn.addEventListener('click', function () {
      copyText(finalUrl, function (ok) {
        copyBtn.textContent = ok ? '주소 복사 완료 ✓' : '복사 실패 — 직접 길게 눌러 복사';
        trackEvent('inapp_copy_url', {
          source_page: baseEventPayload.source_page,
          inapp_env: baseEventPayload.inapp_env,
          os_family: baseEventPayload.os_family,
          nt_source: baseEventPayload.nt_source,
          nt_medium: baseEventPayload.nt_medium,
          nt_detail: baseEventPayload.nt_detail,
          copy_ok: ok ? 1 : 0
        });
      });
    });
    body.appendChild(copyBtn);
    body.appendChild(hintBox);

    var contBtn = document.createElement('a');
    contBtn.className = 'dh-ho-btn dh-ho-btn--ghost';
    contBtn.href = finalUrl;
    contBtn.setAttribute('data-dh-bypass-handoff', '1');
    contBtn.textContent = '그냥 현재 화면으로 계속 보기';
    contBtn.addEventListener('click', function () {
      trackEvent('inapp_web_continue', baseEventPayload);
    });
    body.appendChild(contBtn);

    var tip = document.createElement('p');
    tip.className = 'dh-ho-tip';
    tip.textContent = resolvedEnv.isAndroid
      ? "Android 팁: 오른쪽 위 [⋮] → '브라우저에서 열기'"
      : "iPhone 팁: 오른쪽 위 [⋯] → '외부 브라우저에서 열기'";
    body.appendChild(tip);

    sheet.appendChild(hero);
    sheet.appendChild(body);
    overlay.appendChild(sheet);

    function onVisibilityChange() {
      if (document.visibilityState === 'hidden') clearFallbackTimer();
    }
    function onKeyDown(e) {
      if (e.key === 'Escape') closeSmartStoreSheet();
    }

    closeBtn.addEventListener('click', closeSmartStoreSheet);
    overlay.addEventListener('click', function (e) {
      if (e.target === overlay) closeSmartStoreSheet();
    });
    document.addEventListener('visibilitychange', onVisibilityChange);
    window.addEventListener('pagehide', clearFallbackTimer);
    document.addEventListener('keydown', onKeyDown);

    activeOverlayCleanup = function () {
      clearFallbackTimer();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('pagehide', clearFallbackTimer);
      document.removeEventListener('keydown', onKeyDown);
      if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
    };

    document.body.appendChild(overlay);
    closeBtn.focus();
  }

  function openSmartStore(rawUrl, opts) {
    var options = opts || {};
    var built = buildSmartStoreUrl(rawUrl, options);
    var env = options.env || detectEnv();
    var urls = buildNaverAppUrls(built.url);

    if (options.track !== false) {
      var promoPayload = {
        promotion_name: 'smartstore_outbound',
        link_url: built.url.slice(0, 180),
        source_page: getPageSlug(),
        nt_source: built.nt_source,
        nt_medium: built.nt_medium,
        nt_detail: built.nt_detail
      };
      if (options.ctaId) promoPayload.cta_id = sanitizeNt(options.ctaId);
      trackEvent('select_promotion', promoPayload);
    }

    if (env.shouldIntercept && !options.bypassHandoff) {
      trackEvent('inapp_handoff_shown', {
        source_page: getPageSlug(),
        inapp_env: env.inAppName || 'unknown',
        os_family: env.isAndroid ? 'android' : (env.isIOS ? 'ios' : 'other'),
        nt_source: built.nt_source,
        nt_medium: built.nt_medium,
        nt_detail: built.nt_detail
      });

      if (env.isAndroid) {
        var androidTimer = null;
        var cancelAndroid = function () {
          if (androidTimer) {
            clearTimeout(androidTimer);
            androidTimer = null;
          }
          document.removeEventListener('visibilitychange', onAndroidVis);
          window.removeEventListener('pagehide', cancelAndroid);
        };
        var onAndroidVis = function () {
          if (document.visibilityState === 'hidden') cancelAndroid();
        };
        document.addEventListener('visibilitychange', onAndroidVis);
        window.addEventListener('pagehide', cancelAndroid);
        androidTimer = setTimeout(function () {
          if (document.visibilityState === 'visible') {
            showSmartStoreSheet(built.url, built, env);
          }
          cancelAndroid();
        }, 650);
        try {
          window.location.href = urls.androidNaverIntent;
        } catch (e) {
          cancelAndroid();
          showSmartStoreSheet(built.url, built, env);
        }
        return true;
      }

      // iOS in-app: never silent-redirect via custom scheme; present user-tap rescue sheet.
      showSmartStoreSheet(built.url, built, env);
      return true;
    }

    if (options.replace) {
      window.location.replace(built.url);
    } else if (options.newTab) {
      window.open(built.url, '_blank', 'noopener');
    } else {
      window.location.href = built.url;
    }
    return false;
  }

  window.DHSmartHandoff = {
    detectEnv: detectEnv,
    buildSmartStoreUrl: buildSmartStoreUrl,
    buildNaverAppUrls: buildNaverAppUrls,
    openSmartStore: openSmartStore,
    showSmartStoreSheet: showSmartStoreSheet,
    closeSmartStoreSheet: closeSmartStoreSheet,
    sanitizeNt: sanitizeNt
  };

  document.addEventListener('click', function (ev) {
    var a = ev.target && ev.target.closest ? ev.target.closest('a[href]') : null;
    if (!a) return;
    var rawHref = (a.getAttribute('href') || '').trim();
    if (!rawHref || rawHref.charAt(0) === '#' || /^(javascript|mailto|tel|intent|naversearchapp):/i.test(rawHref)) return;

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
    var built = null;

    if (isSmartStore) {
      built = buildSmartStoreUrl(parsed.toString(), {
        detail: a.getAttribute('data-nt-detail') || ''
      });
      if (a.setAttribute) a.setAttribute('href', built.url);
      a.href = built.url;
    }

    var shouldTrackPromo = !a.hasAttribute('data-track-cta') && typeof window.gtag === 'function';
    if (shouldTrackPromo) {
      var pathname = (window.location && window.location.pathname) ? window.location.pathname : '';
      var isLinkHubItem = pathname.indexOf('/links/') !== -1 && a.classList && a.classList.contains('item');
      var promoName = isGumroad
        ? 'gumroad_outbound'
        : (isSmartStore
          ? 'smartstore_outbound'
          : (isKmong
            ? 'kmong_outbound'
            : (isLinkHubItem ? 'link_hub_click' : '')));

      if (promoName) {
        var payload = {
          promotion_name: promoName,
          link_url: (built ? built.url : parsed.toString()).slice(0, 180),
          source_page: getPageSlug()
        };
        var ctaId = sanitizeNt(a.getAttribute('data-nt-detail') || a.getAttribute('data-cta-id'));
        if (ctaId) payload.cta_id = ctaId;
        if (built) {
          payload.nt_source = built.nt_source;
          payload.nt_medium = built.nt_medium;
          payload.nt_detail = built.nt_detail;
        }
        trackEvent('select_promotion', payload);
      }
    }

    if (isSmartStore && !a.hasAttribute('data-dh-bypass-handoff')) {
      var env = detectEnv();
      if (env.shouldIntercept) {
        ev.preventDefault();
        openSmartStore(built ? built.url : parsed.toString(), {
          track: false,
          env: env,
          source: built ? built.nt_source : '',
          medium: built ? built.nt_medium : '',
          detail: built ? built.nt_detail : ''
        });
      }
    }
  }, true);
})();
