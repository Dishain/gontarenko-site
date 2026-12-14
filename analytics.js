'use strict';

(() => {
  const measurementId = 'G-4WY2K2L0RN';
  const sitePath = '/gontarenko-site/';
  const consentKey = 'gontarenko.analytics-consent.v2';
  const isLiveSite = location.origin === 'https://dishain.github.io' &&
    location.pathname.startsWith(sitePath);

  const panel = document.querySelector('[data-analytics-consent]');
  const settings = document.querySelectorAll('[data-analytics-settings]');
  if (!panel) return;

  let consent = null;
  let tagLoaded = false;

  try {
    consent = localStorage.getItem(consentKey);
    if (consent === null && localStorage.getItem('gontarenko.analytics-consent') === 'denied') {
      consent = 'denied';
    }
  } catch {
    // The choice can still be used for the current page if storage is unavailable.
  }

  function startAnalytics() {
    if (!isLiveSite) return;
    window['ga-disable-' + measurementId] = false;

    if (tagLoaded) {
      window.gtag('consent', 'update', { analytics_storage: 'granted' });
      return;
    }

    tagLoaded = true;
    window.dataLayer = window.dataLayer || [];
    window.gtag = function () { window.dataLayer.push(arguments); };
    window.gtag('consent', 'default', {
      analytics_storage: 'denied',
      ad_storage: 'denied',
      ad_user_data: 'denied',
      ad_personalization: 'denied',
    });
    window.gtag('consent', 'update', { analytics_storage: 'granted' });
    window.gtag('js', new Date());
    window.gtag('config', measurementId, {
      allow_google_signals: false,
      allow_ad_personalization_signals: false,
      cookie_domain: 'none',
      cookie_path: sitePath,
      page_location: document.querySelector('link[rel="canonical"]').href,
      page_referrer: document.referrer ? new URL(document.referrer).origin + '/' : '',
    });

    const tag = document.createElement('script');
    tag.async = true;
    tag.src = 'https://www.googletagmanager.com/gtag/js?id=' + measurementId;
    document.head.append(tag);
  }

  function stopAnalytics() {
    window['ga-disable-' + measurementId] = true;
    if (tagLoaded) window.gtag('consent', 'update', { analytics_storage: 'denied' });

    for (const name of ['_ga', '_ga_' + measurementId.slice(2)]) {
      document.cookie = name + '=; Path=' + sitePath + '; Max-Age=0; Secure; SameSite=Lax';
    }
  }

  for (const button of settings) {
    button.hidden = false;
    button.addEventListener('click', () => {
      panel.hidden = false;
      panel.querySelector('button').focus();
    });
  }

  for (const button of panel.querySelectorAll('[data-analytics-choice]')) {
    button.addEventListener('click', () => {
      const wasKeyboardFocused = document.activeElement === button &&
        button.matches(':focus-visible');
      consent = button.dataset.analyticsChoice;
      try {
        localStorage.setItem(consentKey, consent);
      } catch {
        // Keep the choice in memory for the current page.
      }
      panel.hidden = true;
      if (consent === 'granted') startAnalytics();
      else stopAnalytics();
      if (wasKeyboardFocused && settings.length) settings[0].focus({preventScroll:true});
    });
  }

  function canTrack() {
    return consent === 'granted' && tagLoaded;
  }

  function track(name, parameters = {}) {
    if (canTrack()) {
      window.gtag('event', name, { ...parameters, send_to: measurementId });
    }
  }

  window.addEventListener('booking:sent', () => track('generate_lead'));

  const publicBlocks = document.querySelectorAll('main > [data-click-map-block]');
  const booking = document.getElementById('booking');
  const depthThresholds = [25, 50, 75, 90, 100];
  let nextDepth = 0;
  let scrollPending = false;

  function trackScrollDepth() {
    scrollPending = false;
    if (!canTrack()) return;

    const firstBlockTop = publicBlocks[0].getBoundingClientRect().top;
    const bookingTop = booking.getBoundingClientRect().top;
    const publicHeight = bookingTop - firstBlockTop;
    if (publicHeight <= 0) return;

    const reached = Math.min(100, 100 * (window.innerHeight - firstBlockTop) / publicHeight);
    while (nextDepth < depthThresholds.length && reached >= depthThresholds[nextDepth]) {
      track('public_scroll_depth', { scroll_stage: depthThresholds[nextDepth] + '%' });
      nextDepth++;
    }
  }

  if (publicBlocks.length && booking) {
    window.addEventListener('scroll', () => {
      if (!canTrack() || scrollPending || nextDepth === depthThresholds.length) return;
      scrollPending = true;
      requestAnimationFrame(trackScrollDepth);
    }, { passive: true });
  }

  document.addEventListener('click', event => {
    if (!canTrack() || !(event.target instanceof Element)) return;
    if (event.target.closest('a[href^="https://t.me/"]')) track('telegram_click');
    if (event.detail === 0 || event.target.closest('form, input, textarea, select, [contenteditable]')) return;

    const block = event.target.closest('main > [data-click-map-block]');
    if (!block) return;
    const bounds = block.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    if (!(x >= 0 && x <= 1 && y >= 0 && y <= 1)) return;

    // Send a coarse grid cell instead of a coordinate, element label, or selector.
    track('public_block_click', {
      click_block: block.dataset.clickMapBlock,
      click_column: 'X' + Math.min(5, Math.floor(x * 5) + 1),
      click_row: 'Y' + Math.min(5, Math.floor(y * 5) + 1),
    });
  });

  if (consent === 'granted') startAnalytics();
  else if (consent !== 'denied') panel.hidden = false;
})();
