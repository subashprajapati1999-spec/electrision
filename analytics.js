/* =========================================================
   SHUBH RENTAL — analytics.js
   Loads Google Analytics (GA4) and Meta Pixel — but only after
   the visitor has accepted the cookie-consent banner, and only
   once you've filled in real IDs below. Include this file on
   EVERY page, after style.css:
     <script src="analytics.js" defer></script>

   This file is intentionally separate from script.js so the
   lightweight content pages (blog, city pages, terms, privacy,
   404) can include it without loading the full app bundle.
   ========================================================= */

const GA_MEASUREMENT_ID = "G-XXXXXXXXXX";   // Google Analytics 4 → Admin → Data Streams → Measurement ID
const META_PIXEL_ID = "YOUR_META_PIXEL_ID"; // Meta Events Manager → Data Sources → Pixel ID

function shubhRentalLoadAnalytics() {
  if (window.__shubhAnalyticsLoaded) return;

  const consent = localStorage.getItem("shubhRentalCookieConsent");
  if (consent !== "accepted") return; // respect "Decline" and "not yet answered"

  const gaConfigured = GA_MEASUREMENT_ID && !GA_MEASUREMENT_ID.startsWith("G-XXXX");
  const pixelConfigured = META_PIXEL_ID && !META_PIXEL_ID.startsWith("YOUR_");

  if (gaConfigured) {
    const gaScript = document.createElement("script");
    gaScript.async = true;
    gaScript.src = `https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`;
    document.head.appendChild(gaScript);

    window.dataLayer = window.dataLayer || [];
    window.gtag = function gtag() { window.dataLayer.push(arguments); };
    window.gtag("js", new Date());
    // anonymize_ip keeps this closer to what the cookie-consent banner promises
    window.gtag("config", GA_MEASUREMENT_ID, { anonymize_ip: true });
  }

  if (pixelConfigured) {
    /* eslint-disable */
    (function (f, b, e, v, n, t, s) {
      if (f.fbq) return; n = f.fbq = function () {
        n.callMethod ? n.callMethod.apply(n, arguments) : n.queue.push(arguments);
      };
      if (!f._fbq) f._fbq = n;
      n.push = n; n.loaded = true; n.version = "2.0"; n.queue = [];
      t = b.createElement(e); t.async = true; t.src = v;
      s = b.getElementsByTagName(e)[0]; s.parentNode.insertBefore(t, s);
    })(window, document, "script", "https://connect.facebook.net/en_US/fbevents.js");
    /* eslint-enable */
    window.fbq("init", META_PIXEL_ID);
    window.fbq("track", "PageView");
  }

  window.__shubhAnalyticsLoaded = true;
}

// Fire once on load, in case consent was already given on a previous visit.
document.addEventListener("DOMContentLoaded", shubhRentalLoadAnalytics);

/*
  Track your own events once GA/Pixel are configured, e.g. after a
  booking is submitted or a vendor registers:

    if (window.gtag) gtag('event', 'booking_submitted', { service });
    if (window.fbq)  fbq('track', 'Lead');

  Good events to wire up: booking_submitted, vendor_registered,
  promo_applied, referral_shared, sos_dispatched.
*/
