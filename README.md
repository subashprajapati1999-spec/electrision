# Shubh Rental — Electrician Marketplace

A dark-themed, multi-vendor electrician marketplace for **Shubham Enterprises** (Mumbai). Static HTML/CSS/vanilla JS — no build step, no framework. Every dynamic feature (bookings, vendor dashboard, payments, analytics) is wired to run on demo data out of the box, and switches to real behaviour once you fill in the config values listed below.

---

## 1. Quick start

No build tools needed. Either:

- **Open directly**: double-click `index.html` (some features like the service worker/PWA install and Supabase calls need a real server — see note in §4).
- **Local server** (recommended): from this folder, run `python3 -m http.server 8080` and open `http://localhost:8080`.
- **Deploy**: drag the whole folder into [Netlify Drop](https://app.netlify.com/drop), or push it to Vercel/GitHub Pages/any static host. No environment variables or build command required.

---

## 2. File map

| File | What it is |
|---|---|
| `index.html` | The main site — hero, services, booking, vendor dashboard, admin panel, customer dashboard, all modals |
| `style.css` | Entire design system (dark theme, electric-yellow accent) — shared by every page |
| `script.js` | All interactive logic for `index.html` |
| `analytics.js` | Google Analytics 4 + Meta Pixel loader, shared by **every** page, gated behind cookie consent |
| `service-worker.js` | Basic offline caching + what makes the site "installable" (PWA) |
| `manifest.json` | PWA metadata (name, icons, theme colour) |
| `icons/` | App icons + favicons (already generated) |
| `terms.html`, `privacy.html` | Legal pages |
| `blog.html` + `blog-*.html` | Blog listing + 3 articles (electrical safety, MCB replacement, short-circuit causes) |
| `electrician-in-*.html` | 4 local-SEO landing pages (Santacruz, Kalina, Kurla, Bandra) |
| `404.html` | Custom not-found page (needs a host-level redirect — see §6) |
| `robots.txt`, `sitemap.xml` | SEO crawl files |

Every page shares `style.css`, and every page except `index.html` loads only `analytics.js` (lightweight) rather than the full `script.js` app bundle.

---

## 3. Everything you need to configure, in one place

Search for these exact strings across the project and replace with your real values:

| Placeholder | Where | What it's for |
|---|---|---|
| `YOUR_SUPABASE_PROJECT_URL` | `script.js` (top) | Supabase project URL |
| `YOUR_SUPABASE_ANON_KEY` | `script.js` (top) | Supabase anon/public API key |
| `YOUR_RAZORPAY_KEY_ID` | `script.js` (top) | Razorpay checkout key (public key only — secret key must stay server-side) |
| `G-XXXXXXXXXX` | `analytics.js` | Google Analytics 4 Measurement ID |
| `YOUR_META_PIXEL_ID` | `analytics.js` | Meta (Facebook) Pixel ID |
| `www.shubhrental.in` | `index.html`, `terms.html`, `privacy.html`, `sitemap.xml`, `robots.txt`, `404.html`, all blog/city pages | Replace with your real domain once you have one (canonical URLs, Open Graph tags, sitemap) |

Until these are filled in, the site runs entirely on realistic demo data — nothing is broken, nothing calls out to a real backend, and no analytics scripts load.

### Demo login credentials (for testing before Supabase is connected)
- **Vendor dashboard**: `demo@shubhrental.in` / `demo1234`
- **Customer account**: `customer@shubhrental.in` / `customer123`

---

## 4. Connecting Supabase (optional, for real data)

1. Create a project at [supabase.com](https://supabase.com), then paste your URL + anon key into `script.js` (§3 above).
2. In the Supabase SQL editor, create the tables referenced throughout `script.js` — each table's expected shape is documented as a comment right above the code that uses it. Search `script.js` for `Expected tables` and `With Supabase connected:` to find every insert/update/select call site and the exact table it expects.
3. Enable **Email** auth under Authentication → Providers for vendor/customer login.
4. Enable **Storage** if you want real photo/video uploads (job photos, ID proof, before/after shots) — create a bucket (e.g. `job-media`) and swap the `URL.createObjectURL(file)` preview calls for real `supabase.storage.from(...).upload(...)` calls (also commented at each upload call site).
5. The service worker and "Install app" prompt only work over **HTTPS** (or `localhost`) — they silently no-op on `file://`.

## 5. Connecting Razorpay (optional, for real payments)

1. Get your Key ID from the Razorpay dashboard, paste into `script.js`.
2. Add `<script src="https://checkout.razorpay.com/v1/checkout.js"></script>` to `index.html`.
3. Replace the demo `payNowBtn` handler in `script.js` (already has the real Razorpay options object commented in place) — but create the actual order (amount + receipt ID) from a server or Supabase Edge Function, never from client-side JS, since that's where your **secret** key would need to live.

## 6. Deploy checklist

- [ ] Fill in the config table in §3
- [ ] Point your host's **custom 404 page** setting at `404.html` (this is a per-host setting — Netlify: `_redirects` file with `/* /404.html 404`; Vercel: `vercel.json` rewrites; Apache: `ErrorDocument 404 /404.html`)
- [ ] Update `sitemap.xml`, `robots.txt`, and every page's canonical/OG URL with your real domain
- [ ] Submit `sitemap.xml` to Google Search Console
- [ ] Test the cookie-consent → analytics flow: accept the banner, confirm GA/Pixel network requests fire (only after both the banner is accepted *and* real IDs are set)

---

## 7. A note on security

- Every place user-typed text gets rendered back into the page (chat messages, broadcast log) is HTML-escaped before insertion — see `escapeHtml()` in `script.js`.
- CSV export sanitises cells against spreadsheet formula-injection (`csvSafe()` in `script.js`).
- The Razorpay/Supabase **secret** keys must never be pasted into `script.js` or any client-side file — only publishable/anon keys belong here. Order creation, webhook verification, and anything requiring a secret key belongs in a server or Supabase Edge Function.
- If you wire up real Supabase tables that display one user's data to another (chat, reviews, job history), re-run the same escaping treatment on that data — the demo data here is trusted, but real user input never is.

---

## 8. What's demo-only vs. real today

Nearly everything is demo-only until you connect Supabase/Razorpay/GA — this is intentional so the whole site is fully clickable without any backend. That includes: bookings, the order tracker, vendor/customer dashboards, admin approvals, disputes, broadcast, pricing, the leaderboard, training-module progress, referral codes, and the vendor/customer login itself (hardcoded demo credentials above). The real Google Maps embed, the downloadable CSV/PDF reports, and the downloadable invoice HTML are the only things that produce genuinely real output right now without any configuration.
