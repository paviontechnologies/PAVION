// src/utils/analytics.ts
// Privacy-First Telemetry & Analytics Utility for Pavion Technologies

declare global {
  interface Window {
    dataLayer: any[];
    gtag?: (...args: any[]) => void;
  }
}

const COOKIE_CONSENT_KEY = 'pavion_cookie_consent_v1';
const GA_MEASUREMENT_ID = (import.meta.env.VITE_GA_MEASUREMENT_ID as string) || '';
const SESSION_COUNTED_KEY = 'pavion_session_counted_v1';
const VISITOR_COUNTED_KEY = 'pavion_visitor_counted_v1';
const VIEWED_SLUGS_KEY = 'pavion_viewed_slugs_v1';

const ANALYTICS_TRACK_URL =
  typeof window !== 'undefined' &&
  (window.location.hostname === 'localhost' || window.location.hostname === '127.0.0.1')
    ? 'https://paviontechnologies.com/api/analytics/track'
    : '/api/analytics/track';

let isInitialized = false;
let lastTrackedPath = '';
let lastTrackedAt = 0;

export const hasConsent = (): boolean => {
  try {
    return localStorage.getItem(COOKIE_CONSENT_KEY) === 'accepted';
  } catch (e) {
    return false;
  }
};

export const initAnalytics = (): void => {
  if (isInitialized) return;
  if (!hasConsent()) {
    // Listen for future consent grant
    window.addEventListener('pavion_consent_updated', (event: any) => {
      if (event.detail?.analytics) {
        loadGoogleAnalytics();
      }
    }, { once: true });
    return;
  }

  loadGoogleAnalytics();
};

const loadGoogleAnalytics = (): void => {
  if (!GA_MEASUREMENT_ID || isInitialized) return;

  try {
    // Inject gtag.js script asynchronously
    const script = document.createElement('script');
    script.async = true;
    script.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
    document.head.appendChild(script);

    window.dataLayer = window.dataLayer || [];
    function gtag(...args: any[]) {
      window.dataLayer.push(args);
    }
    window.gtag = gtag;

    gtag('js', new Date());
    gtag('config', GA_MEASUREMENT_ID, {
      anonymize_ip: true,
      send_page_view: false,
    });

    isInitialized = true;
  } catch (e) {
    console.debug('Analytics initialization skipped:', e);
  }
};

function sendFirstPartyPageView(rawPath: string): void {
  if (typeof window === 'undefined') return;

  const cleanPath = rawPath === '/' ? '/' : rawPath.replace(/\/+$/, '') || '/';

  // Skip admin routes so admin usage doesn't inflate traffic counts
  if (cleanPath.startsWith('/admin') || cleanPath.startsWith('/publish-blog')) {
    return;
  }

  // Guard against React StrictMode double-effects within 2 seconds on the same path
  const now = Date.now();
  if (cleanPath === lastTrackedPath && now - lastTrackedAt < 2000) {
    return;
  }
  lastTrackedPath = cleanPath;
  lastTrackedAt = now;

  // Detect blog slug when visiting /blog/:slug
  let slug = '';
  if (cleanPath.startsWith('/blog/')) {
    slug = decodeURIComponent(cleanPath.slice('/blog/'.length).split('/')[0] || '').trim();
  }

  let isNewSession = false;
  let isNewVisitor = false;
  let isNewBlogView = false;

  try {
    if (sessionStorage.getItem(SESSION_COUNTED_KEY) !== '1') {
      sessionStorage.setItem(SESSION_COUNTED_KEY, '1');
      isNewSession = true;
    }
  } catch {
    isNewSession = false;
  }

  try {
    if (localStorage.getItem(VISITOR_COUNTED_KEY) !== '1') {
      localStorage.setItem(VISITOR_COUNTED_KEY, '1');
      isNewVisitor = true;
    }
  } catch {
    isNewVisitor = false;
  }

  if (slug) {
    try {
      const rawSlugs = sessionStorage.getItem(VIEWED_SLUGS_KEY);
      const viewed: string[] = rawSlugs ? JSON.parse(rawSlugs) : [];
      if (!viewed.includes(slug)) {
        sessionStorage.setItem(VIEWED_SLUGS_KEY, JSON.stringify([...viewed, slug].slice(-100)));
        isNewBlogView = true;
      }
    } catch {
      isNewBlogView = true;
    }
  }

  fetch(ANALYTICS_TRACK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      path: cleanPath,
      slug: slug || undefined,
      isNewSession,
      isNewVisitor,
      isNewBlogView,
    }),
    keepalive: true,
  }).catch(() => {
    // Silent fail so tracking never impacts user navigation
  });
}

export const trackPageView = (path: string, title?: string): void => {
  sendFirstPartyPageView(path);

  if (!hasConsent() || !isInitialized || !window.gtag) return;

  try {
    window.gtag('event', 'page_view', {
      page_path: path,
      page_title: title || document.title,
      page_location: window.location.href,
    });
  } catch (e) {
    // Ignore in non-browser or sandbox environments
  }
};

export const trackEvent = (eventName: string, params: Record<string, any> = {}): void => {
  if (!hasConsent() || !isInitialized || !window.gtag) return;

  try {
    window.gtag('event', eventName, params);
  } catch (e) {
    // Ignore error
  }
};
