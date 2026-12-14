'use strict';

(() => {
  const measurementId = 'G-4WY2K2L0RN';
  const sitePath = '/gontarenko-site/';
  const consentKey = 'gontarenko.analytics-consent';
  const isLiveSite = location.origin === 'https://dishain.github.io' &&
    location.pathname.startsWith(sitePath);

  const panel = document.querySelector('[data-analytics-consent]');
  const settings = document.querySelectorAll('[data-analytics-settings]');
  if (!panel) return;

  let consent = null;
  let tagLoaded = false;

  try {
    consent = localStorage.getItem(consentKey);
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

  function track(name) {
    if (consent === 'granted' && tagLoaded) {
      window.gtag('event', name, { send_to: measurementId });
    }
  }

  window.addEventListener('booking:sent', () => track('generate_lead'));
  document.addEventListener('click', event => {
    if (event.target.closest('a[href^="https://t.me/"]')) track('telegram_click');
  });

  if (consent === 'granted') startAnalytics();
  else if (consent !== 'denied') panel.hidden = false;
})();
