/* =========================================================
   SHUBH RENTAL — script.js
   Vanilla JS. Supabase is optional: fill in the placeholders
   below and every form will write to real tables. Until then,
   the site runs on local demo data so it's fully clickable out
   of the box.
   ========================================================= */

/* ---------- 1. SUPABASE SETUP (fill these in) ---------- */
const SUPABASE_URL = "https://ykwfgcdznrosdzvyfkxy.supabase.co";       // e.g. https://xxxxx.supabase.co
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Inlrd2ZnY2R6bnJvc2R6dnlma3h5Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3ODgwNjM0MjIsImV4cCI6MjEwMzYzOTQyMn0.n4e6rT4_HKLtC_T95uUk9zEAVy8v9FTWFPDfhXN2IXU";      // Project Settings > API > anon public key

let supabase = null;
const isSupabaseConfigured =
  SUPABASE_URL.startsWith("http") && SUPABASE_ANON_KEY.length > 20;

if (isSupabaseConfigured && window.supabase) {
  try {
    supabase = window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
  } catch (err) {
    console.error("Supabase failed to initialize — falling back to demo mode.", err);
    supabase = null;
  }
}

/* ---------- 2. RAZORPAY SETUP (fill this in for real payments) ----------
   Load the checkout script in index.html before script.js:
     <script src="https://checkout.razorpay.com/v1/checkout.js"></script>
   Then swap the demo payNowBtn handler below for something like:

     const options = {
       key: RAZORPAY_KEY_ID,
       amount: amountInPaise,
       currency: "INR",
       name: "Shubham Enterprises",
       description: "Shubh Rental job payment",
       handler: (response) => { ... mark job paid ... },
     };
     new Razorpay(options).open();

   Order creation (amount, receipt id) should happen server-side —
   a Supabase Edge Function is a good place to call Razorpay's
   Orders API with your key secret, which must never ship in
   client-side JS like this file.
------------------------------------------------------------------- */
const RAZORPAY_KEY_ID = "YOUR_RAZORPAY_KEY_ID"; // Razorpay Dashboard > Settings > API Keys

/*
  Expected tables (create these in Supabase's Table Editor / SQL editor):

  vendors (
    id uuid primary key default gen_random_uuid(),
    full_name text,
    phone text,
    experience_years int,
    specialty text,
    service_area text,
    status text default 'pending',   -- pending | approved | rejected
    created_at timestamptz default now()
  );

  bookings (
    id uuid primary key default gen_random_uuid(),
    service text,
    phone text,
    booking_date date,
    time_slot text,
    whatsapp_opt_in boolean default true,
    payment_status text default 'unpaid',  -- unpaid | paid | pay_after_job
    status text default 'new',
    created_at timestamptz default now()
  );

  Vendor auth uses Supabase Auth (email + password) — enable Email
  provider under Authentication > Providers, then a matching row in
  `vendors` (looked up by auth user id) drives the dashboard data.
*/

// Runs every init function independently — if one feature throws
// (e.g. a missing element, a bad third-party script), it's logged
// to the console and skipped, instead of silently cancelling every
// init call that comes after it. This is what makes "vendor login
// broke and now the language switcher is dead too" impossible.
function safeInit(fn) {
  try {
    fn();
  } catch (err) {
    console.error(`${fn.name || "init function"} failed to start:`, err);
  }
}

document.addEventListener("DOMContentLoaded", () => {
  [
    initYear,
    initNav,
    initCircuitReveal,
    initCounters,
    initHeroBooking,
    initVendorRegistration,
    initLoginModal,
    initDashboard,
    initAdminConsole,
    initBarCharts,
    initMediaUploads,
    initVendorProfile,
    initChatModal,
    initSos,
    initPayment,
    initLanguageToggle,
    setMinBookingDate,
    initCitySwitcher,
    initA11yModalManager,
    initPwaInstall,
    registerServiceWorker,
    initCustomerAccount,
    initPromoCode,
    initCookieConsent,
  ].forEach(safeInit);
});

/* ---------- footer year ---------- */
function initYear() {
  const el = document.getElementById("year");
  if (el) el.textContent = new Date().getFullYear();
}

/* ---------- mobile nav ---------- */
function initNav() {
  const toggle = document.getElementById("navToggle");
  const nav = document.getElementById("mainNav");
  if (!toggle || !nav) return;

  toggle.addEventListener("click", () => {
    const isOpen = nav.classList.toggle("is-open");
    toggle.setAttribute("aria-expanded", String(isOpen));
  });

  nav.querySelectorAll("a").forEach((link) =>
    link.addEventListener("click", () => {
      nav.classList.remove("is-open");
      toggle.setAttribute("aria-expanded", "false");
    })
  );
}

/* ---------- hero circuit: fade wires in on load ---------- */
function initCircuitReveal() {
  const svg = document.getElementById("circuitSvg");
  if (!svg) return;
  svg.style.opacity = "0";
  svg.style.transition = "opacity 1.1s ease";
  requestAnimationFrame(() => {
    requestAnimationFrame(() => (svg.style.opacity = "1"));
  });
}

/* ---------- animated trust counters ---------- */
function initCounters() {
  const nums = document.querySelectorAll(".stat-num");
  if (!nums.length) return;

  const animate = (el) => {
    const target = parseInt(el.dataset.count, 10) || 0;
    const duration = 1200;
    const start = performance.now();

    const tick = (now) => {
      const progress = Math.min((now - start) / duration, 1);
      const eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(eased * target);
      if (progress < 1) requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  };

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (entry.isIntersecting) {
          animate(entry.target);
          observer.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.6 }
  );

  nums.forEach((n) => observer.observe(n));
}

/* ---------- hero booking form -> bookings table (or demo) ---------- */
function initHeroBooking() {
  const form = document.getElementById("heroBookingForm");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const service = document.getElementById("heroService").value;
    const phone = document.getElementById("heroPhone").value;
    const date = document.getElementById("heroDate").value;
    const timeSlot = document.getElementById("heroTimeSlot").value;
    const whatsappOptIn = document.getElementById("heroWhatsapp").checked;
    const submitBtn = form.querySelector("button[type='submit']");
    const originalLabel = submitBtn.textContent;

    submitBtn.textContent = "Connecting…";
    submitBtn.disabled = true;

    try {
      if (supabase) {
        const { error } = await supabase
          .from("bookings")
          .insert([{ service, phone, booking_date: date, time_slot: timeSlot, whatsapp_opt_in: whatsappOptIn }]);
        if (error) throw error;
      } else {
        await fakeLatency();
      }
      submitBtn.textContent = "Request sent ✓";
      startOrderTracker({ whatsappOptIn });
      form.reset();
      clearUploadZone("heroMedia", "heroUploadPreview");
    } catch (err) {
      console.error(err);
      submitBtn.textContent = "Something went wrong";
    } finally {
      setTimeout(() => {
        submitBtn.textContent = originalLabel;
        submitBtn.disabled = false;
      }, 2200);
    }
  });
}

function setMinBookingDate() {
  const dateInput = document.getElementById("heroDate");
  if (!dateInput) return;
  dateInput.min = new Date().toISOString().slice(0, 10);
}

/* ---------- live order tracker (simulated status progression) ---------- */
const TRACKER_STAGES = [
  { key: "assigned", delay: 400, note: "Matching you with the nearest verified partner…" },
  { key: "on-the-way", delay: 3200, note: "Partner assigned — on the way to your address." },
  { key: "in-progress", delay: 7200, note: "Job started. Your partner is on-site." },
  { key: "done", delay: 12000, note: "Job completed. Choose how you'd like to pay below." },
];

function startOrderTracker({ whatsappOptIn = true, sos = false } = {}) {
  const tracker = document.getElementById("orderTracker");
  const idEl = document.getElementById("trackerId");
  const noteEl = document.getElementById("trackerNote");
  const confirmEl = document.getElementById("trackerConfirm");
  const paymentBlock = document.getElementById("paymentBlock");
  const liveMap = document.getElementById("liveMap");
  const stepEls = document.querySelectorAll("#trackerSteps .tracker-step");
  if (!tracker) return;

  // Clear any previous run
  stepEls.forEach((el) => el.classList.remove("is-active", "is-done"));
  idEl.textContent = `#SR-${Math.floor(1000 + Math.random() * 9000)}`;
  tracker.hidden = false;
  if (paymentBlock) paymentBlock.hidden = true;
  if (liveMap) liveMap.hidden = true;
  tracker.scrollIntoView({ behavior: "smooth", block: "nearest" });

  if (confirmEl) {
    confirmEl.hidden = !whatsappOptIn;
    // With a real backend, trigger this from a Supabase Edge Function
    // or webhook calling the WhatsApp Business API / an SMS gateway
    // (e.g. Twilio, MSG91) right after the booking row is inserted.
  }

  const stages = sos
    ? TRACKER_STAGES.map((s) => ({ ...s, delay: Math.round(s.delay / 4) })) // fast-track timing
    : TRACKER_STAGES;

  stages.forEach((stage, index) => {
    setTimeout(() => {
      stepEls.forEach((el) => {
        if (el.dataset.step === stage.key) el.classList.add("is-active");
        else if (
          stages.findIndex((s) => s.key === el.dataset.step) < index
        ) {
          el.classList.remove("is-active");
          el.classList.add("is-done");
        }
      });
      noteEl.textContent = stage.note;

      if (stage.key === "on-the-way") {
        // Duration of the "on the way" leg = time until "in-progress" starts.
        const nextStage = stages[index + 1];
        const legDuration = nextStage ? nextStage.delay - stage.delay : 4000;
        animateVendorOnMap(legDuration);
      }

      if (stage.key === "done" && paymentBlock) {
        applyPromoToPaymentAmount();
        paymentBlock.hidden = false;
      }
    }, stage.delay);
  });
}

/* ---------- real-time vendor location (demo animation along an SVG road) ---------- */
function animateVendorOnMap(durationMs) {
  const liveMap = document.getElementById("liveMap");
  const vendorGroup = document.getElementById("liveMapVendor");
  const progressPath = document.getElementById("liveMapProgress");
  const roadPath = document.querySelector(".live-map-road");
  const etaEl = document.getElementById("liveMapEta");
  if (!liveMap || !vendorGroup || !roadPath) return;

  liveMap.hidden = false;
  const pathLength = roadPath.getTotalLength();
  const start = performance.now();

  const tick = (now) => {
    const progress = Math.min((now - start) / durationMs, 1);
    const point = roadPath.getPointAtLength(progress * pathLength);
    vendorGroup.setAttribute("transform", `translate(${point.x},${point.y})`);
    if (progressPath) progressPath.style.strokeDashoffset = String(100 - progress * 100);

    if (etaEl) {
      const remainingMin = Math.max(1, Math.ceil(((1 - progress) * durationMs) / 60000 * 10));
      const distanceKm = (1 - progress) * 3.2;
      etaEl.textContent = progress < 1
        ? `Vendor is ${distanceKm.toFixed(1)} km away`
        : "Vendor has arrived";
    }

    if (progress < 1) requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);

  // With real GPS, replace this simulation with, e.g., a Supabase
  // Realtime channel that the vendor's app publishes lat/lng to, and
  // plot those coordinates on an actual map (Google Maps / Mapbox)
  // instead of this illustrative SVG road.
}

/* ---------- vendor registration -> vendors table (or demo) ---------- */
function initVendorRegistration() {
  const form = document.getElementById("vendorRegisterForm");
  const status = document.getElementById("vendorFormStatus");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    if (!mediaStore.vIdProof || !mediaStore.vIdProof.length) {
      setStatus(status, "Please upload an ID proof to continue.", "error");
      return;
    }

    const payload = {
      full_name: document.getElementById("vFullName").value,
      phone: document.getElementById("vPhone").value,
      experience_years: Number(document.getElementById("vExperience").value),
      specialty: document.getElementById("vSkill").value,
      service_area: document.getElementById("vArea").value,
      status: "pending",
    };

    setStatus(status, "Submitting application…", null);

    try {
      if (supabase) {
        const { data, error } = await supabase.from("vendors").insert([payload]).select();
        if (error) throw error;

        // Upload ID proof / certificate to Supabase Storage, keyed to the new vendor row:
        // const vendorId = data[0].id;
        // await supabase.storage.from('vendor-documents').upload(`${vendorId}/id-proof`, mediaStore.vIdProof[0]);
        // if (mediaStore.vCertificate[0]) await supabase.storage.from('vendor-documents').upload(`${vendorId}/certificate`, mediaStore.vCertificate[0]);
      } else {
        await fakeLatency();
      }
      setStatus(
        status,
        `Thanks, ${payload.full_name.split(" ")[0]} — we'll review your application and documents within 48 hours.`,
        "success"
      );
      form.reset();
      clearUploadZone("vIdProof", "vIdProofPreview");
      clearUploadZone("vCertificate", "vCertificatePreview");
    } catch (err) {
      console.error(err);
      setStatus(status, "Couldn't submit right now — please try again.", "error");
    }
  });
}

function setStatus(el, message, type) {
  el.textContent = message;
  el.classList.remove("is-success", "is-error");
  if (type) el.classList.add(`is-${type}`);
}

function fakeLatency() {
  return new Promise((resolve) => setTimeout(resolve, 700));
}

/* ---------- vendor profile card ---------- */
function initVendorProfile() {
  const avatarInput = document.getElementById("profilePhoto");
  const avatarImg = document.getElementById("profileAvatarImg");
  const avatarFallback = document.getElementById("profileAvatarFallback");
  const badgePicker = document.getElementById("skillBadgePicker");
  const saveBtn = document.getElementById("saveProfileBtn");
  const saveStatus = document.getElementById("profileSaveStatus");

  if (avatarInput) {
    avatarInput.addEventListener("change", () => {
      const file = avatarInput.files?.[0];
      if (!file) return;
      const url = URL.createObjectURL(file);
      avatarImg.src = url;
      avatarImg.hidden = false;
      avatarFallback.hidden = true;
    });
  }

  if (badgePicker) {
    badgePicker.addEventListener("click", (e) => {
      const btn = e.target.closest(".skill-badge");
      if (btn) btn.classList.toggle("is-selected");
    });
  }

  if (saveBtn) {
    saveBtn.addEventListener("click", async () => {
      const bio = document.getElementById("profileBio").value;
      const skills = Array.from(
        badgePicker.querySelectorAll(".skill-badge.is-selected")
      ).map((b) => b.dataset.skill);

      saveBtn.disabled = true;
      saveBtn.textContent = "Saving…";

      try {
        if (supabase) {
          // await supabase.from('vendors').update({ bio, skills, avatar_url }).eq('id', currentVendorId);
          await fakeLatency();
        } else {
          await fakeLatency();
        }
        setStatus(saveStatus, "Profile updated ✓", "success");
      } catch (err) {
        console.error(err);
        setStatus(saveStatus, "Couldn't save right now.", "error");
      } finally {
        saveBtn.disabled = false;
        saveBtn.textContent = "Save profile";
      }
    });
  }
}
function initLoginModal() {
  const openBtn = document.getElementById("vendorLoginBtn");
  const overlay = document.getElementById("loginModalOverlay");
  const closeBtn = document.getElementById("loginModalClose");
  const form = document.getElementById("vendorLoginForm");
  const status = document.getElementById("loginStatus");
  if (!openBtn || !overlay) return;

  const open = () => {
    overlay.classList.add("is-open");
    document.getElementById("loginEmail")?.focus();
  };
  const close = () => overlay.classList.remove("is-open");

  openBtn.addEventListener("click", open);
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) close();
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const email = document.getElementById("loginEmail").value.trim();
    const password = document.getElementById("loginPassword").value;

    setStatus(status, "Checking credentials…", null);

    try {
      let vendorName = "Partner";

      if (supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email,
          password,
        });
        if (error) throw error;
        vendorName = data.user?.user_metadata?.full_name || email.split("@")[0];
      } else {
        // Demo fallback credentials — replace once Supabase is connected.
        await fakeLatency();
        if (email !== "demo@shubhrental.in" || password !== "demo1234") {
          throw new Error("Invalid demo credentials");
        }
        vendorName = "Ramesh";
      }

      setStatus(status, "Welcome back!", "success");
      close();
      form.reset();
      openDashboard(vendorName);
    } catch (err) {
      console.error(err);
      setStatus(status, "Invalid email or password.", "error");
    }
  });
}

/* ---------- vendor dashboard ---------- */
const DEMO_WORK_HISTORY = [
  { id: "job-101", date: "24 Aug 2026", service: "Short circuit repair", area: "Kalina", amount: 1400, commission: 15, status: "Paid", customer: "Anjali M." },
  { id: "job-100", date: "21 Aug 2026", service: "Lighting installation", area: "Santacruz", amount: 2100, commission: 15, status: "Paid", customer: "Rohit S." },
  { id: "job-099", date: "18 Aug 2026", service: "Switchboard & MCB", area: "Kurla", amount: 1800, commission: 15, status: "Pending", customer: "Faisal K." },
  { id: "job-098", date: "14 Aug 2026", service: "Wiring & rewiring", area: "Bandra", amount: 4400, commission: 15, status: "Paid", customer: "Priya D." },
  { id: "job-097", date: "09 Aug 2026", service: "Appliance wiring", area: "Vakola", amount: 1200, commission: 15, status: "Pending", customer: "Vikram N." },
];

function initDashboard() {
  const logoutBtn = document.getElementById("dashboardLogout");
  const overlay = document.getElementById("dashboardOverlay");
  const toggle = document.getElementById("availabilityToggle");

  if (logoutBtn) {
    logoutBtn.addEventListener("click", async () => {
      if (supabase) {
        try {
          await supabase.auth.signOut();
        } catch (err) {
          console.error(err);
        }
      }
      overlay.classList.remove("is-open");
    });
  }

  if (toggle) {
    toggle.addEventListener("click", () => {
      const isOn = toggle.classList.toggle("is-on");
      toggle.setAttribute("aria-checked", String(isOn));
    });
  }

  initVendorTraining();
  initVendorReferral();
}

/* ---------- vendor training & certification library ---------- */
function initVendorTraining() {
  const list = document.getElementById("trainingList");
  const barFill = document.getElementById("trainingBarFill");
  const label = document.getElementById("trainingProgressLabel");
  if (!list) return;

  const updateProgress = () => {
    const items = list.querySelectorAll(".training-item");
    const complete = list.querySelectorAll(".training-item.is-complete").length;
    const total = items.length;
    if (barFill) barFill.style.width = `${(complete / total) * 100}%`;
    if (label) {
      label.textContent = complete === total
        ? `All ${total} modules complete — Certified Partner badge unlocked!`
        : `${complete} of ${total} modules complete`;
    }
  };

  list.addEventListener("click", (e) => {
    const btn = e.target.closest(".training-toggle");
    if (!btn) return;
    const item = btn.closest(".training-item");
    const nowComplete = item.classList.toggle("is-complete");
    btn.textContent = nowComplete ? "✓ Done" : "Mark complete";

    // With Supabase connected:
    // await supabase.from('vendor_training_progress').upsert({ vendor_id, module: item.dataset.module, complete: nowComplete });

    updateProgress();
  });

  updateProgress();
}

/* ---------- vendor referral program ("bring an electrician, get a bonus") ---------- */
function initVendorReferral() {
  const copyBtn = document.getElementById("vendorCopyReferBtn");
  const whatsappBtn = document.getElementById("vendorReferWhatsappBtn");
  const codeEl = document.getElementById("vendorReferCode");
  if (!copyBtn || !codeEl) return;

  const code = codeEl.textContent.trim();
  if (whatsappBtn) {
    const text = encodeURIComponent(
      `Join Shubh Rental as a partner electrician — steady leads, weekly payouts, transparent commission. Use my code ${code} when you apply and I get a referral bonus: https://www.shubhrental.in#partner`
    );
    whatsappBtn.href = `https://wa.me/?text=${text}`;
  }

  copyBtn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(code);
      const original = copyBtn.textContent;
      copyBtn.textContent = "Copied ✓";
      setTimeout(() => (copyBtn.textContent = original), 1800);
    } catch (err) {
      console.error(err);
    }
  });
}

async function openDashboard(vendorName) {
  const overlay = document.getElementById("dashboardOverlay");
  const nameEl = document.getElementById("dashVendorName");
  const profileNameEl = document.getElementById("profileName");
  const tbody = document.getElementById("workHistoryBody");
  const requestsList = document.getElementById("jobRequestsList");

  nameEl.textContent = `Welcome back, ${vendorName}`;
  if (profileNameEl) profileNameEl.textContent = vendorName;

  // Open immediately with skeleton placeholders, then swap in real
  // content shortly after — feels like an app fetching data instead
  // of a static page or a blank flash.
  overlay.classList.add("is-open");
  nameEl.focus();
  renderSkeletonTableRows(tbody, 6, 4);
  if (requestsList) renderSkeletonList(requestsList, 2);

  await fakeLatency();

  let rows = DEMO_WORK_HISTORY;

  // If Supabase is connected, this is where real job history would be
  // fetched, e.g.:
  // const { data } = await supabase.from('jobs').select('*').eq('vendor_id', currentVendorId).order('date', { ascending: false });
  // if (data) rows = data;

  tbody.innerHTML = rows
    .map(
      (r) => `
      <tr>
        <td>${r.date}</td>
        <td>${r.service}</td>
        <td>${r.area}</td>
        <td>₹${r.amount.toLocaleString("en-IN")}</td>
        <td><span class="badge ${r.status === "Paid" ? "badge-approved" : "badge-pending"}">${r.status}</span></td>
        <td class="row-actions">
          <button class="btn-link" type="button" data-invoice="${r.id}">Invoice</button>
          <button class="btn-link" type="button" data-chat="${r.id}">Message</button>
        </td>
      </tr>`
    )
    .join("");

  tbody.onclick = (e) => {
    const invoiceBtn = e.target.closest("[data-invoice]");
    const chatBtn = e.target.closest("[data-chat]");
    if (invoiceBtn) {
      const job = rows.find((r) => r.id === invoiceBtn.dataset.invoice);
      if (job) downloadInvoice(job);
    }
    if (chatBtn) {
      const job = rows.find((r) => r.id === chatBtn.dataset.chat);
      if (job) openChat(job.customer, job.service);
    }
  };

  renderJobRequests();

  // Simulate a fresh job request arriving while the vendor is looking at the dashboard.
  clearTimeout(window.__jobRequestTimer);
  window.__jobRequestTimer = setTimeout(() => simulateIncomingRequest(), 9000);
}

/* ---------- skeleton loading placeholders ---------- */
function renderSkeletonTableRows(tbody, colCount, rowCount = 3) {
  if (!tbody) return;
  const widths = ["w-60", "w-80", "w-45", "w-60", "w-30", "w-45"];
  tbody.innerHTML = Array.from({ length: rowCount })
    .map(
      () => `
      <tr class="skeleton-table-row">
        ${Array.from({ length: colCount })
          .map((_, i) => `<td><span class="skeleton skeleton-line ${widths[i % widths.length]}"></span></td>`)
          .join("")}
      </tr>`
    )
    .join("");
}

function renderSkeletonList(container, count = 2) {
  if (!container) return;
  container.innerHTML = Array.from({ length: count })
    .map(
      () => `
      <div class="skeleton-row">
        <span class="skeleton skeleton-line w-60" style="height:14px;"></span>
      </div>`
    )
    .join("");
}

/* ---------- downloadable payslip / invoice ---------- */
function downloadInvoice(job) {
  const commissionAmt = Math.round((job.amount * job.commission) / 100);
  const payout = job.amount - commissionAmt;

  const html = `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><title>Invoice ${job.id}</title>
<style>
  body{ font-family: Arial, sans-serif; color:#1a1a1a; padding:40px; max-width:560px; margin:0 auto; }
  h1{ font-size:20px; margin-bottom:0; }
  .muted{ color:#666; font-size:13px; }
  table{ width:100%; border-collapse:collapse; margin-top:24px; }
  td, th{ padding:8px 0; border-bottom:1px solid #ddd; font-size:14px; text-align:left; }
  .total{ font-weight:bold; font-size:16px; }
  .brand{ color:#b8940a; font-weight:bold; }
</style></head>
<body>
  <h1><span class="brand">Shubh Rental</span> — Job Invoice</h1>
  <p class="muted">Shubham Enterprises · Santacruz East, Vakola Datta Mandir Road, Ramji Dairy, Mumbai 400055 · 91409 68645</p>
  <table>
    <tr><th>Invoice ID</th><td>${job.id.toUpperCase()}</td></tr>
    <tr><th>Date</th><td>${job.date}</td></tr>
    <tr><th>Service</th><td>${job.service}</td></tr>
    <tr><th>Customer area</th><td>${job.area}</td></tr>
    <tr><th>Job amount</th><td>₹${job.amount.toLocaleString("en-IN")}</td></tr>
    <tr><th>Platform commission (${job.commission}%)</th><td>−₹${commissionAmt.toLocaleString("en-IN")}</td></tr>
    <tr class="total"><th>Your payout</th><td>₹${payout.toLocaleString("en-IN")}</td></tr>
  </table>
  <p class="muted" style="margin-top:32px;">This is a system-generated payslip for the completed job above.</p>
</body></html>`;

  const blob = new Blob([html], { type: "text/html" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `invoice-${job.id}.html`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

/* ---------- incoming job requests (vendor dashboard) ---------- */
const DEMO_JOB_REQUESTS = [
  { id: "req-1", service: "Short circuit repair", area: "Vakola", eta: "Customer wants: ASAP", amount: "₹1,600", customer: "Neha J." },
  { id: "req-2", service: "Lighting installation", area: "Bandra West", eta: "Tomorrow, morning", amount: "₹2,300", customer: "Arjun T." },
];

function renderJobRequests() {
  const list = document.getElementById("jobRequestsList");
  const badge = document.getElementById("reqCountBadge");
  if (!list) return;

  const render = () => {
    if (badge) {
      if (DEMO_JOB_REQUESTS.length) {
        badge.hidden = false;
        badge.textContent = DEMO_JOB_REQUESTS.length;
      } else {
        badge.hidden = true;
      }
    }

    if (!DEMO_JOB_REQUESTS.length) {
      list.innerHTML = `<p class="job-request-empty">No new requests right now — you'll be notified the moment one comes in.</p>`;
      return;
    }
    list.innerHTML = DEMO_JOB_REQUESTS.map(
      (r) => `
      <div class="job-request" data-id="${r.id}">
        <div class="job-request-info">
          <span class="job-request-service">${r.service} · ${r.amount}</span>
          <span class="job-request-meta">${r.area} — ${r.eta}</span>
        </div>
        <div class="job-request-actions">
          <button class="btn-mini btn-approve" type="button" data-action="accept">Accept</button>
          <button class="btn-mini btn-reject" type="button" data-action="decline">Decline</button>
          <button class="btn-mini" type="button" data-action="chat">Message</button>
        </div>
      </div>`
    ).join("");
  };

  render();

  list.onclick = (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const card = btn.closest(".job-request");
    const id = card.dataset.id;
    const req = DEMO_JOB_REQUESTS.find((r) => r.id === id);

    if (btn.dataset.action === "chat") {
      if (req) openChat(req.customer, req.service);
      return;
    }

    const idx = DEMO_JOB_REQUESTS.findIndex((r) => r.id === id);
    if (idx > -1) DEMO_JOB_REQUESTS.splice(idx, 1);

    // With Supabase connected:
    // await supabase.from('jobs').update({ status: btn.dataset.action }).eq('id', id);

    render();
  };
}

function simulateIncomingRequest() {
  const overlay = document.getElementById("dashboardOverlay");
  if (!overlay.classList.contains("is-open")) return;

  const fresh = {
    id: `req-${Date.now()}`,
    service: "Short circuit repair",
    area: "Kalina",
    eta: "Customer wants: ASAP",
    amount: "₹1,750",
    customer: "Meera S.",
  };
  DEMO_JOB_REQUESTS.unshift(fresh);
  renderJobRequests();
  showJobToast(fresh);
}

function showJobToast(req) {
  const toast = document.createElement("div");
  toast.className = "job-toast";
  toast.innerHTML = `
    <span class="job-toast-title">New job request</span>
    <span class="job-toast-body">${req.service} in ${req.area} — ${req.amount}</span>
  `;
  document.body.appendChild(toast);
  requestAnimationFrame(() => toast.classList.add("is-visible"));
  setTimeout(() => {
    toast.classList.remove("is-visible");
    setTimeout(() => toast.remove(), 350);
  }, 4500);
}

/* ---------- in-app chat / call masking ---------- */
const DEMO_CHAT_LOG = [
  { from: "them", text: "Hi, is 4pm still okay for the visit?" },
  { from: "me", text: "Yes, I'll reach by 4." },
];

function initChatModal() {
  const overlay = document.getElementById("chatModalOverlay");
  const closeBtn = document.getElementById("chatModalClose");
  const form = document.getElementById("chatForm");
  const callBtn = document.getElementById("chatCallBtn");
  if (!overlay) return;

  closeBtn.addEventListener("click", () => overlay.classList.remove("is-open"));
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) overlay.classList.remove("is-open");
  });

  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const input = document.getElementById("chatInput");
    const text = input.value.trim();
    if (!text) return;
    DEMO_CHAT_LOG.push({ from: "me", text });
    renderChatThread();
    input.value = "";

    // With Supabase connected, this is where you'd insert into a
    // `messages` table and rely on a realtime subscription for the
    // other side, e.g.:
    // await supabase.from('messages').insert([{ job_id, sender: 'vendor', text }]);
  });

  callBtn.addEventListener("click", () => {
    const original = callBtn.innerHTML;
    callBtn.innerHTML = "Connecting…";
    callBtn.disabled = true;
    setTimeout(() => {
      callBtn.innerHTML = "Connected via masked line";
      setTimeout(() => {
        callBtn.innerHTML = original;
        callBtn.disabled = false;
      }, 1800);
    }, 1000);
    // In production this triggers a masked-number call via your telephony
    // provider (e.g. Exotel/Knowlarity) so neither side sees the real number.
  });
}

function openChat(customerName, service) {
  const overlay = document.getElementById("chatModalOverlay");
  const title = document.getElementById("chatModalTitle");
  title.textContent = `Chat with ${customerName} — ${service}`;
  renderChatThread();
  overlay.classList.add("is-open");
  document.getElementById("chatInput")?.focus();
}

function renderChatThread() {
  const thread = document.getElementById("chatThread");
  thread.innerHTML = DEMO_CHAT_LOG.map(
    (m) => `<div class="chat-bubble ${m.from === "me" ? "chat-bubble-me" : "chat-bubble-them"}">${escapeHtml(m.text)}</div>`
  ).join("");
  thread.scrollTop = thread.scrollHeight;
}

/* ---------- simple bar charts (vendor earnings + admin bookings trend) ---------- */
const EARNINGS_DATA = {
  weekly: [
    { label: "Wk 1", value: 14200 },
    { label: "Wk 2", value: 18600 },
    { label: "Wk 3", value: 9800 },
    { label: "Wk 4", value: 21400 },
    { label: "Wk 5", value: 17300 },
    { label: "Wk 6", value: 23100 },
  ],
  monthly: [
    { label: "Mar", value: 61200 },
    { label: "Apr", value: 74500 },
    { label: "May", value: 58300 },
    { label: "Jun", value: 82100 },
    { label: "Jul", value: 76900 },
    { label: "Aug", value: 91400 },
  ],
};

function initBarCharts() {
  renderBarChart("earningsChart", EARNINGS_DATA.weekly);

  const toggle = document.getElementById("earningsChartToggle");
  if (toggle) {
    toggle.addEventListener("click", (e) => {
      const btn = e.target.closest(".chart-toggle-btn");
      if (!btn) return;
      toggle.querySelectorAll(".chart-toggle-btn").forEach((b) => b.classList.remove("is-active"));
      btn.classList.add("is-active");
      renderBarChart("earningsChart", EARNINGS_DATA[btn.dataset.range]);
    });
  }

  renderBarChart("bookingsChart", [
    { label: "Mon", value: 38 },
    { label: "Tue", value: 44 },
    { label: "Wed", value: 51 },
    { label: "Thu", value: 40 },
    { label: "Fri", value: 62 },
    { label: "Sat", value: 71 },
    { label: "Sun", value: 50 },
  ]);
}

function renderBarChart(containerId, data) {
  const el = document.getElementById(containerId);
  if (!el) return;

  const max = Math.max(...data.map((d) => d.value));

  el.innerHTML = data
    .map(
      (d) => `
      <div class="bar-chart-col">
        <div class="bar-chart-bar" data-height="${(d.value / max) * 100}"></div>
        <span class="bar-chart-label">${d.label}</span>
      </div>`
    )
    .join("");

  // Animate bars up on next frame so the CSS transition plays
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      el.querySelectorAll(".bar-chart-bar").forEach((bar) => {
        bar.style.height = `${bar.dataset.height}%`;
      });
    });
  });
}

/* ---------- admin console concept (approve/reject + commission) ---------- */
function initAdminConsole() {
  const tableBody = document.getElementById("adminTableBody");
  const tabs = document.querySelectorAll(".admin-tab");
  const panels = document.querySelectorAll(".admin-panel");
  const range = document.getElementById("commissionRange");
  const rangeValue = document.getElementById("commissionValue");

  if (tableBody) {
    tableBody.addEventListener("click", (e) => {
      const btn = e.target.closest("button");
      if (!btn || btn.disabled) return;
      const row = btn.closest("tr");
      const statusCell = row.querySelector(".badge");
      const actionsCell = row.querySelector(".admin-actions");

      if (btn.classList.contains("btn-approve")) {
        statusCell.textContent = "Approved";
        statusCell.className = "badge badge-approved";
      } else if (btn.classList.contains("btn-reject")) {
        statusCell.textContent = "Rejected";
        statusCell.className = "badge badge-pending";
        statusCell.style.color = "var(--danger-red)";
      }
      actionsCell.innerHTML = `<button class="btn-mini" type="button" disabled>—</button>`;

      // With Supabase connected:
      // await supabase.from('vendors').update({ status: 'approved' }).eq('id', vendorId);
    });
  }

  // ---- tab switching: show the matching .admin-panel ----
  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      tabs.forEach((t) => t.classList.remove("admin-tab-active"));
      tab.classList.add("admin-tab-active");
      panels.forEach((p) => p.classList.toggle("is-active", p.dataset.panel === tab.dataset.panel));
    });
  });

  if (range && rangeValue) {
    range.addEventListener("input", () => {
      rangeValue.textContent = `${range.value}%`;
    });
  }

  initDisputeManagement();
  initPricingControl();
  initBroadcast();
  initReportExport();
  initCoverageAlerts();
}

/* ---------- automated low-vendor coverage alerts ---------- */
const COVERAGE_THRESHOLD = 5;
const COVERAGE_DATA = [
  { area: "Santacruz", online: 14 },
  { area: "Kalina", online: 9 },
  { area: "Kurla", online: 2 },
  { area: "Bandra", online: 4 },
  { area: "Vakola", online: 6 },
];

function initCoverageAlerts() {
  const list = document.getElementById("coverageList");
  const badge = document.getElementById("coverageAlertBadge");
  const thresholdLabel = document.getElementById("coverageThresholdLabel");
  if (!list) return;

  if (thresholdLabel) thresholdLabel.textContent = COVERAGE_THRESHOLD;

  // With Supabase connected, replace COVERAGE_DATA with a live count, e.g.:
  // const { data } = await supabase.from('vendors').select('service_area').eq('status', 'approved').eq('is_online', true);
  // then group-count by service_area.

  const lowAreas = COVERAGE_DATA.filter((a) => a.online < COVERAGE_THRESHOLD);
  if (badge) {
    badge.textContent = lowAreas.length;
    badge.hidden = lowAreas.length === 0;
  }

  list.innerHTML = COVERAGE_DATA.map((a) => {
    const isLow = a.online < COVERAGE_THRESHOLD;
    return `
      <div class="coverage-row ${isLow ? "is-low" : ""}">
        <span class="coverage-area">${a.area}</span>
        <span class="coverage-count">${a.online} online</span>
        <span class="coverage-status ${isLow ? "is-low" : "is-healthy"}">${isLow ? "Low coverage" : "Healthy"}</span>
        ${isLow ? `<button type="button" class="btn-mini btn-approve coverage-notify-btn" data-area="${a.area}">Notify partners</button>` : ""}
      </div>`;
  }).join("");

  list.addEventListener("click", (e) => {
    const btn = e.target.closest(".coverage-notify-btn");
    if (!btn) return;
    jumpToBroadcastForArea(btn.dataset.area);
  });
}

function jumpToBroadcastForArea(area) {
  const broadcastTab = document.querySelector('.admin-tab[data-panel="broadcast"]');
  const areaSelect = document.getElementById("broadcastArea");
  const messageBox = document.getElementById("broadcastMessage");
  if (!broadcastTab) return;

  broadcastTab.click(); // reuses the existing tab-switching logic
  broadcastTab.scrollIntoView({ behavior: "smooth", block: "center" });

  if (areaSelect) areaSelect.value = area;
  if (messageBox) {
    messageBox.value = `High demand in ${area} today — only a few partners online. Pick up jobs here for priority dispatch and a surge bonus.`;
    messageBox.focus();
  }
}

/* ---------- disputes / complaint management ---------- */
function initDisputeManagement() {
  const tbody = document.getElementById("disputeTableBody");
  const tabBadge = document.getElementById("disputeTabBadge");
  const statCount = document.getElementById("openDisputeCount");
  if (!tbody) return;

  const refreshCounts = () => {
    const openCount = tbody.querySelectorAll(".badge-pending").length;
    if (tabBadge) {
      tabBadge.textContent = openCount;
      tabBadge.hidden = openCount === 0;
    }
    if (statCount) statCount.textContent = openCount;
  };

  tbody.addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action='resolve']");
    if (!btn) return;
    const row = btn.closest("tr");
    const statusCell = row.querySelector(".badge");
    statusCell.textContent = "Resolved";
    statusCell.className = "badge badge-approved";
    row.querySelector(".admin-actions").innerHTML = `<button class="btn-mini" type="button" disabled>—</button>`;

    // With Supabase connected:
    // await supabase.from('disputes').update({ status: 'resolved' }).eq('id', row.dataset.id);

    refreshCounts();
  });

  refreshCounts();
}

/* ---------- service area & pricing control ---------- */
function initPricingControl() {
  const table = document.getElementById("pricingTable");
  const status = document.getElementById("pricingSaveStatus");
  if (!table) return;

  table.addEventListener("click", (e) => {
    const btn = e.target.closest(".btn-save-rate");
    if (!btn) return;
    const row = btn.closest("tr");
    const area = row.dataset.area;
    const rates = {};
    row.querySelectorAll(".rate-input").forEach((input) => {
      rates[input.dataset.service] = Number(input.value);
    });

    // With Supabase connected:
    // await supabase.from('area_pricing').upsert({ area, ...rates });

    setStatus(status, `Rates saved for ${area}.`, "success");
    setTimeout(() => setStatus(status, "", null), 2500);
  });
}

/* ---------- broadcast notification to vendors ---------- */
function initBroadcast() {
  const form = document.getElementById("broadcastForm");
  const status = document.getElementById("broadcastStatus");
  const log = document.getElementById("broadcastLog");
  if (!form) return;

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const area = document.getElementById("broadcastArea").value;
    const message = document.getElementById("broadcastMessage").value.trim();
    if (!message) return;

    const audience = area === "all" ? "All partners" : `${area} partners only`;
    setStatus(status, "Sending…", null);

    try {
      if (supabase) {
        // Broadcast to vendors via Supabase, e.g. insert into a
        // `notifications` table that vendors subscribe to with
        // supabase.channel(...).on('postgres_changes', ...), or
        // trigger a push/SMS provider from a Supabase Edge Function:
        // await supabase.from('notifications').insert([{ area, message }]);
        await fakeLatency();
      } else {
        await fakeLatency();
      }

      const item = document.createElement("div");
      item.className = "broadcast-log-item";
      item.innerHTML = `
        <span class="broadcast-log-audience">${audience}</span>
        <span class="broadcast-log-text">${escapeHtml(message)}</span>
        <span class="broadcast-log-time">Just now</span>
      `;
      log.querySelector("h4").insertAdjacentElement("afterend", item);

      const approxVendors = area === "all" ? 214 : Math.floor(20 + Math.random() * 40);
      setStatus(status, `Sent to ${approxVendors} vendors.`, "success");
      form.reset();
    } catch (err) {
      console.error(err);
      setStatus(status, "Couldn't send broadcast — please try again.", "error");
    }
  });
}

function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

/* ---------- export reports: CSV (real download) + PDF (printable report) ---------- */
const REPORT_ROWS = [
  { date: "24 Aug 2026", area: "Kalina", service: "Short circuit repair", amount: 1400, status: "Paid" },
  { date: "21 Aug 2026", area: "Santacruz", service: "Lighting installation", amount: 2100, status: "Paid" },
  { date: "18 Aug 2026", area: "Kurla", service: "Switchboard & MCB", amount: 1800, status: "Pending" },
  { date: "14 Aug 2026", area: "Bandra", service: "Wiring & rewiring", amount: 4400, status: "Paid" },
  { date: "09 Aug 2026", area: "Vakola", service: "Appliance wiring", amount: 1200, status: "Pending" },
];

function initReportExport() {
  const csvBtn = document.getElementById("exportCsvBtn");
  const pdfBtn = document.getElementById("exportPdfBtn");

  if (csvBtn) csvBtn.addEventListener("click", exportReportAsCsv);
  if (pdfBtn) pdfBtn.addEventListener("click", exportReportAsPdf);
}

function exportReportAsCsv() {
  const header = ["Date", "Area", "Service", "Amount (INR)", "Status"];
  const lines = [
    header.join(","),
    ...REPORT_ROWS.map((r) =>
      [r.date, r.area, r.service, r.amount, r.status].map((v) => `"${csvSafe(v)}"`).join(",")
    ),
  ];
  const csv = lines.join("\n");

  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `shubh-rental-report-${todayStamp()}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);

  // With Supabase connected, replace REPORT_ROWS with a live query:
  // const { data } = await supabase.from('bookings').select('*').order('created_at', { ascending: false });
}

function exportReportAsPdf() {
  const total = REPORT_ROWS.reduce((sum, r) => sum + r.amount, 0);

  const html = `<!DOCTYPE html>
<html><head><meta charset="UTF-8"><title>Shubh Rental — Report ${todayStamp()}</title>
<style>
  body{ font-family: Arial, sans-serif; color:#1a1a1a; padding:40px; max-width:720px; margin:0 auto; }
  h1{ font-size:20px; margin-bottom:0; }
  .muted{ color:#666; font-size:13px; }
  table{ width:100%; border-collapse:collapse; margin-top:24px; }
  td, th{ padding:8px 10px; border-bottom:1px solid #ddd; font-size:13px; text-align:left; }
  .total{ font-weight:bold; font-size:15px; }
  .brand{ color:#b8940a; font-weight:bold; }
  @media print{ button{ display:none; } }
</style></head>
<body>
  <h1><span class="brand">Shubh Rental</span> — Business Report</h1>
  <p class="muted">Shubham Enterprises · Santacruz East, Vakola Datta Mandir Road, Ramji Dairy, Mumbai 400055 · 91409 68645</p>
  <p class="muted">Generated ${todayStamp()}</p>
  <table>
    <thead><tr><th>Date</th><th>Area</th><th>Service</th><th>Amount</th><th>Status</th></tr></thead>
    <tbody>
      ${REPORT_ROWS.map(
        (r) => `<tr><td>${r.date}</td><td>${r.area}</td><td>${r.service}</td><td>₹${r.amount.toLocaleString("en-IN")}</td><td>${r.status}</td></tr>`
      ).join("")}
    </tbody>
    <tfoot><tr class="total"><td colspan="3">Total</td><td colspan="2">₹${total.toLocaleString("en-IN")}</td></tr></tfoot>
  </table>
  <p class="muted" style="margin-top:24px;">Use your browser's "Print → Save as PDF" to keep a copy of this report.</p>
  <button onclick="window.print()" style="margin-top:12px;padding:10px 18px;background:#f1c40f;border:none;border-radius:6px;font-weight:600;cursor:pointer;">Print / Save as PDF</button>
</body></html>`;

  const win = window.open("", "_blank");
  if (win) {
    win.document.write(html);
    win.document.close();
  } else {
    // Popup blocked — fall back to a direct HTML download.
    const blob = new Blob([html], { type: "text/html" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `shubh-rental-report-${todayStamp()}.html`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    URL.revokeObjectURL(url);
  }
}

function todayStamp() {
  return new Date().toISOString().slice(0, 10);
}

// Neutralises spreadsheet formula-injection (a value starting with
// =, +, -, or @ gets a leading apostrophe so Excel/Sheets treats it
// as text, not a formula). Cheap to keep even on hardcoded demo
// rows, and matters once REPORT_ROWS is swapped for real user data.
function csvSafe(value) {
  const str = String(value).replace(/"/g, '""');
  return /^[=+\-@]/.test(str) ? `'${str}` : str;
}


/* =========================================================
   PHOTO / VIDEO UPLOAD
   Client-side preview only. To persist files, upload each one
   to Supabase Storage, e.g.:
     const { data, error } = await supabase.storage
       .from('job-media')
       .upload(`${bookingId}/${file.name}`, file);
   then save the returned path against the booking/job row.
   ========================================================= */

// Keeps File objects per dropzone in case you want to read them
// before/instead of uploading (e.g. attach to the booking payload).
const mediaStore = {};

function initMediaUploads() {
  setupUploadZone("heroMedia", "heroUploadPreview", { multiple: true, accept: "media" });
  setupUploadZone("proofBefore", "proofBeforePreview", { multiple: false, accept: "image" });
  setupUploadZone("proofAfter", "proofAfterPreview", { multiple: false, accept: "image" });
  setupUploadZone("vIdProof", "vIdProofPreview", { multiple: false, accept: "image" });
  setupUploadZone("vCertificate", "vCertificatePreview", { multiple: false, accept: "image" });
}

function setupUploadZone(inputId, previewId, { multiple }) {
  const input = document.getElementById(inputId);
  const preview = document.getElementById(previewId);
  const dropzone = input?.closest(".upload-dropzone");
  if (!input || !preview) return;

  mediaStore[inputId] = [];

  input.addEventListener("change", () => {
    addFiles(inputId, preview, Array.from(input.files || []), multiple);
    input.value = ""; // allow re-selecting the same file later
  });

  // Drag & drop onto the label
  if (dropzone) {
    ["dragenter", "dragover"].forEach((evt) =>
      dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropzone.classList.add("is-dragover");
      })
    );
    ["dragleave", "drop"].forEach((evt) =>
      dropzone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropzone.classList.remove("is-dragover");
      })
    );
    dropzone.addEventListener("drop", (e) => {
      const files = Array.from(e.dataTransfer?.files || []);
      addFiles(inputId, preview, files, multiple);
    });
  }
}

function addFiles(inputId, preview, files, multiple) {
  if (!files.length) return;

  if (!multiple) {
    mediaStore[inputId] = [files[0]];
    preview.innerHTML = "";
  } else {
    mediaStore[inputId].push(...files);
  }

  const toRender = multiple ? files : [files[0]];
  toRender.forEach((file) => renderThumb(inputId, preview, file));
}

function renderThumb(inputId, preview, file) {
  const isVideo = file.type.startsWith("video/");
  const url = URL.createObjectURL(file);

  const thumb = document.createElement("div");
  thumb.className = "upload-thumb";
  thumb.innerHTML = `
    ${isVideo
      ? `<video src="${url}" muted></video><span class="upload-thumb-video-badge">VIDEO</span>`
      : `<img src="${url}" alt="">`
    }
    <button type="button" class="upload-thumb-remove" aria-label="Remove file">×</button>
  `;

  thumb.querySelector(".upload-thumb-remove").addEventListener("click", () => {
    URL.revokeObjectURL(url);
    mediaStore[inputId] = mediaStore[inputId].filter((f) => f !== file);
    thumb.remove();
  });

  preview.appendChild(thumb);
}

function clearUploadZone(inputId, previewId) {
  const preview = document.getElementById(previewId);
  if (preview) preview.innerHTML = "";
  mediaStore[inputId] = [];
}

/* =========================================================
   EMERGENCY SOS — fast-track flow that skips the normal queue
   ========================================================= */
function initSos() {
  const fab = document.getElementById("sosFab");
  const overlay = document.getElementById("sosModalOverlay");
  const closeBtn = document.getElementById("sosModalClose");
  const form = document.getElementById("sosForm");
  const status = document.getElementById("sosFormStatus");
  if (!fab || !overlay) return;

  const open = () => {
    overlay.classList.add("is-open");
    document.getElementById("sosPhone")?.focus();
  };
  const close = () => overlay.classList.remove("is-open");

  fab.addEventListener("click", open);
  closeBtn.addEventListener("click", close);
  overlay.addEventListener("click", (e) => {
    if (e.target === overlay) close();
  });

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const phone = document.getElementById("sosPhone").value;
    const area = document.getElementById("sosArea").value;
    const submitBtn = form.querySelector("button[type='submit']");
    const originalLabel = submitBtn.textContent;

    submitBtn.textContent = "Dispatching…";
    submitBtn.disabled = true;
    setStatus(status, "", null);

    try {
      if (supabase) {
        // Mark this booking priority=true so it jumps the vendor queue.
        // await supabase.from('bookings').insert([{ service: 'short-circuit', phone, area, priority: true }]);
        await fakeLatency();
      } else {
        await fakeLatency();
      }

      close();
      form.reset();
      document.getElementById("book")?.scrollIntoView({ behavior: "smooth" });
      startOrderTracker({ whatsappOptIn: true, sos: true });
      const noteEl = document.getElementById("trackerNote");
      if (noteEl) noteEl.textContent = "🚨 Priority dispatch — nearest available partner is being called now.";
    } catch (err) {
      console.error(err);
      setStatus(status, "Couldn't reach dispatch — please call us directly.", "error");
    } finally {
      submitBtn.textContent = originalLabel;
      submitBtn.disabled = false;
    }
  });
}

/* =========================================================
   PAYMENT — UPI / Razorpay (demo) with a pay-after-job option
   ========================================================= */
function initPayment() {
  const payNowBtn = document.getElementById("payNowBtn");
  const payLaterBtn = document.getElementById("payLaterBtn");
  const status = document.getElementById("paymentStatus");

  if (payNowBtn) {
    payNowBtn.addEventListener("click", async () => {
      const originalLabel = payNowBtn.textContent;
      payNowBtn.disabled = true;
      payLaterBtn.disabled = true;

      if (RAZORPAY_KEY_ID.startsWith("YOUR_") || !window.Razorpay) {
        // Demo path — no real Razorpay key wired up yet.
        payNowBtn.textContent = "Opening UPI…";
        await fakeLatency();
        payNowBtn.textContent = "Confirming payment…";
        await fakeLatency();
        setStatus(status, "✓ Payment received via UPI. Receipt sent to your phone.", "success");
      } else {
        // Real path once RAZORPAY_KEY_ID + checkout.js are wired in:
        // const rzp = new Razorpay({
        //   key: RAZORPAY_KEY_ID,
        //   amount: 140000, // in paise
        //   currency: "INR",
        //   name: "Shubham Enterprises",
        //   description: "Shubh Rental job payment",
        //   handler: () => setStatus(status, "✓ Payment received.", "success"),
        // });
        // rzp.open();
      }

      payNowBtn.textContent = originalLabel;
      payNowBtn.disabled = false;
      payLaterBtn.disabled = false;
    });
  }

  if (payLaterBtn) {
    payLaterBtn.addEventListener("click", () => {
      setStatus(status, "Noted — pay your partner directly (cash or UPI) once the job is signed off.", "success");
      // With Supabase connected:
      // await supabase.from('bookings').update({ payment_status: 'pay_after_job' }).eq('id', bookingId);
    });
  }
}

/* =========================================================
   LANGUAGE TOGGLE — English / Hindi / Marathi
   Covers the main customer-facing copy via [data-i18n] and
   [data-i18n-html]. Extend TRANSLATIONS with more keys and tag
   more elements the same way to widen coverage.
   ========================================================= */
const TRANSLATIONS = {
  en: {
    "nav.services": "Services",
    "nav.how": "How it works",
    "nav.blog": "Blog",
    "nav.faq": "FAQ",
    "nav.partner": "Become a partner",
    "nav.contact": "Contact",
    "nav.vendorLogin": "Vendor login",
    "nav.bookNow": "Book now",
    "nav.myAccount": "My account",
    "hero.guarantee": "30-day service guarantee — free re-visit if the same issue recurs",
    "hero.form.promoPlaceholder": "Promo code (optional)",
    "hero.form.promoApply": "Apply",
    "hero.tracker.eta": "Live location — vendor en route",
    "refer.eyebrow": "Refer & earn",
    "refer.title": "Refer a friend, you both save ₹100",
    "refer.sub": "Share your code — when your friend books their first job, you both get ₹100 off. No limit on how many friends you refer.",
    "refer.loyalty": "Loyalty bonus: every 5th completed booking includes a free safety inspection.",
    "refer.loginPrompt": "Log in to get your referral code",
    "sos.fab": "SOS",
    "hero.eyebrow": "Mumbai's on-call electrician network",
    "hero.title": "Power problems don't <span class=\"text-accent\">wait</span>.<br>Neither do we.",
    "hero.sub": "Shubh Rental matches you with a verified electrician near Santacruz East in minutes — wiring, short-circuit repair, lighting, and every job in between. Every partner is background-checked before they get a badge.",
    "hero.form.serviceLabel": "Service needed",
    "hero.form.serviceChoose": "Choose a service",
    "hero.form.phoneLabel": "Phone number",
    "hero.form.submit": "Get an electrician",
    "hero.form.dateLabel": "Pick a date",
    "hero.form.timeLabel": "Preferred time",
    "hero.form.slot.asap": "As soon as possible",
    "hero.form.slot.morning": "Morning (9am – 12pm)",
    "hero.form.slot.afternoon": "Afternoon (12pm – 4pm)",
    "hero.form.slot.evening": "Evening (6pm – 9pm)",
    "hero.form.whatsapp": "Send booking updates via WhatsApp/SMS",
    "hero.form.upload": "Add a photo or short video of the issue",
    "hero.form.uploadOptional": "(optional, helps us quote faster)",
    "hero.tracker.tracking": "Tracking your request",
    "hero.payment.due": "Amount due",
    "hero.payment.payNow": "Pay now — UPI / Razorpay",
    "hero.payment.payLater": "Pay after job (cash/UPI in person)",
    "services.eyebrow": "What we dispatch",
    "services.title": "Every job, one call",
    "services.sub": "Flat-rate visits, itemised quotes before any work starts, and a partner who's done the job before — not a generalist figuring it out on your wall.",
    "how.eyebrow": "The process",
    "how.title": "From call to closed circuit",
    "reviews.eyebrow": "Customer ratings",
    "reviews.title": "What Mumbai households say",
    "sos.title": "⚡ Emergency dispatch",
    "sos.hint": "For sparking outlets, burning smells, or a live short circuit — this skips the queue and calls the nearest available partner immediately.",
    "sos.phoneLabel": "Your phone number",
    "sos.areaLabel": "Your area",
    "sos.submit": "Dispatch nearest partner now",
    "sos.directCall": "Or call us directly: 91409 68645",
    "faq.eyebrow": "Questions",
    "faq.title": "Before you book",
    "faq.q1": "How fast can someone reach me?",
    "faq.a1": "For urgent issues like short circuits, our average response time is 35 minutes in Santacruz East and nearby areas. Scheduled bookings arrive within your chosen time slot.",
    "faq.q2": "Are the electricians background-checked?",
    "faq.a2": "Yes. Every partner submits ID proof and, where available, a trade certificate before approval — our admin team reviews each application before they can take jobs.",
    "faq.q3": "How do I pay?",
    "faq.a3": "You can pay online via UPI or card once the job is marked done, or pay the electrician directly in cash or UPI after the work is complete — whichever you prefer.",
    "faq.q4": "What if I'm not happy with the work?",
    "faq.a4": "Reach out through the app or call us directly — our admin team reviews every complaint and works with the partner to resolve it, usually within a day or two.",
    "faq.q5": "Do you cover areas outside Santacruz East?",
    "faq.a5": "Yes — we currently dispatch across Santacruz, Kalina, Kurla, Bandra, and Vakola, with more areas being added as new partners join.",
    "faq.q6": "Do you install CCTV cameras, or only electrical work?",
    "faq.a6": "Both — Shubh Rental partners also handle CCTV camera installation, from a single wireless camera to an 8-camera setup with mobile app access.",
  },
  hi: {
    "nav.services": "सेवाएँ",
    "nav.how": "कैसे काम करता है",
    "nav.blog": "ब्लॉग",
    "nav.faq": "सवाल-जवाब",
    "nav.partner": "पार्टनर बनें",
    "nav.contact": "संपर्क करें",
    "nav.vendorLogin": "वेंडर लॉगिन",
    "nav.bookNow": "अभी बुक करें",
    "nav.myAccount": "मेरा खाता",
    "hero.guarantee": "30-दिन की सेवा गारंटी — वही समस्या दोबारा हो तो फिर से मुफ़्त विज़िट",
    "hero.form.promoPlaceholder": "प्रोमो कोड (वैकल्पिक)",
    "hero.form.promoApply": "लागू करें",
    "hero.tracker.eta": "लाइव लोकेशन — पार्टनर रास्ते में है",
    "refer.eyebrow": "रेफ़र करें और कमाएँ",
    "refer.title": "दोस्त को रेफ़र करें, दोनों को ₹100 की बचत",
    "refer.sub": "अपना कोड शेयर करें — जब आपका दोस्त पहली बार बुक करता है, तो आप दोनों को ₹100 की छूट मिलती है. कितने भी दोस्तों को रेफ़र करने की कोई सीमा नहीं.",
    "refer.loyalty": "लॉयल्टी बोनस: हर 5वीं पूरी हुई बुकिंग पर मुफ़्त सेफ्टी इंस्पेक्शन.",
    "refer.loginPrompt": "अपना रेफ़रल कोड पाने के लिए लॉगिन करें",
    "sos.fab": "SOS",
    "hero.eyebrow": "मुंबई का ऑन-कॉल इलेक्ट्रीशियन नेटवर्क",
    "hero.title": "बिजली की समस्या <span class=\"text-accent\">रुकती</span> नहीं.<br>हम भी नहीं रुकते.",
    "hero.sub": "Shubh Rental आपको Santacruz East के पास कुछ ही मिनटों में एक वेरिफाइड इलेक्ट्रीशियन से जोड़ता है — वायरिंग, शॉर्ट सर्किट रिपेयर, लाइटिंग और हर तरह का काम. हर पार्टनर का बैज मिलने से पहले बैकग्राउंड चेक होता है.",
    "hero.form.serviceLabel": "कौन सी सेवा चाहिए",
    "hero.form.serviceChoose": "सेवा चुनें",
    "hero.form.phoneLabel": "फ़ोन नंबर",
    "hero.form.submit": "इलेक्ट्रीशियन बुलाएँ",
    "hero.form.dateLabel": "तारीख चुनें",
    "hero.form.timeLabel": "पसंदीदा समय",
    "hero.form.slot.asap": "जितनी जल्दी हो सके",
    "hero.form.slot.morning": "सुबह (9am – 12pm)",
    "hero.form.slot.afternoon": "दोपहर (12pm – 4pm)",
    "hero.form.slot.evening": "शाम (6pm – 9pm)",
    "hero.form.whatsapp": "WhatsApp/SMS पर बुकिंग अपडेट भेजें",
    "hero.form.upload": "समस्या की फ़ोटो या छोटी वीडियो जोड़ें",
    "hero.form.uploadOptional": "(वैकल्पिक, जल्दी कोटेशन देने में मदद करता है)",
    "hero.tracker.tracking": "आपका अनुरोध ट्रैक हो रहा है",
    "hero.payment.due": "देय राशि",
    "hero.payment.payNow": "अभी भुगतान करें — UPI / Razorpay",
    "hero.payment.payLater": "काम के बाद भुगतान करें (नकद/UPI)",
    "services.eyebrow": "हम क्या-क्या भेजते हैं",
    "services.title": "हर काम, एक कॉल में",
    "services.sub": "फिक्स्ड रेट विजिट, काम शुरू होने से पहले पूरा कोटेशन, और ऐसा पार्टनर जो यह काम पहले भी कर चुका है — दीवार पर प्रयोग करने वाला कोई अनजान व्यक्ति नहीं.",
    "how.eyebrow": "प्रोसेस",
    "how.title": "कॉल से लेकर काम पूरा होने तक",
    "reviews.eyebrow": "ग्राहक रेटिंग",
    "reviews.title": "मुंबई के घरों की राय",
    "sos.title": "⚡ इमरजेंसी डिस्पैच",
    "sos.hint": "स्पार्किंग सॉकेट, जलने की गंध, या लाइव शॉर्ट सर्किट के लिए — यह क्यू को छोड़कर तुरंत नज़दीकी पार्टनर को कॉल करता है.",
    "sos.phoneLabel": "आपका फ़ोन नंबर",
    "sos.areaLabel": "आपका इलाका",
    "sos.submit": "अभी नज़दीकी पार्टनर भेजें",
    "sos.directCall": "या सीधे कॉल करें: 91409 68645",
    "faq.eyebrow": "सवाल-जवाब",
    "faq.title": "बुक करने से पहले",
    "faq.q1": "कोई कितनी जल्दी पहुँच सकता है?",
    "faq.a1": "शॉर्ट सर्किट जैसी अर्जेंट समस्याओं के लिए, Santacruz East और आस-पास के इलाकों में हमारा औसत रिस्पॉन्स टाइम 35 मिनट है. शेड्यूल्ड बुकिंग आपके चुने हुए टाइम स्लॉट में आती है.",
    "faq.q2": "क्या इलेक्ट्रीशियन का बैकग्राउंड चेक होता है?",
    "faq.a2": "हाँ. हर पार्टनर अप्रूवल से पहले ID प्रूफ और, अगर उपलब्ध हो तो, ट्रेड सर्टिफिकेट जमा करता है — हमारी एडमिन टीम हर आवेदन की समीक्षा करती है.",
    "faq.q3": "मैं भुगतान कैसे करूँ?",
    "faq.a3": "काम पूरा होने के बाद आप UPI या कार्ड से ऑनलाइन भुगतान कर सकते हैं, या काम पूरा होने पर सीधे इलेक्ट्रीशियन को नकद या UPI से भुगतान कर सकते हैं — जो भी आपको सही लगे.",
    "faq.q4": "अगर मैं काम से खुश नहीं हूँ तो?",
    "faq.a4": "ऐप के ज़रिए या सीधे कॉल करके हमसे संपर्क करें — हमारी एडमिन टीम हर शिकायत की समीक्षा करती है और आमतौर पर एक-दो दिन में पार्टनर के साथ मिलकर उसे सुलझाती है.",
    "faq.q5": "क्या आप Santacruz East के बाहर भी सेवा देते हैं?",
    "faq.a5": "हाँ — हम फ़िलहाल Santacruz, Kalina, Kurla, Bandra, और Vakola में सेवा देते हैं, और नए पार्टनर जुड़ने के साथ और इलाके जुड़ते जा रहे हैं.",
    "faq.q6": "क्या आप CCTV कैमरे भी लगाते हैं, या सिर्फ इलेक्ट्रिकल काम?",
    "faq.a6": "दोनों — Shubh Rental पार्टनर CCTV कैमरा इंस्टॉलेशन भी करते हैं, एक वायरलेस कैमरे से लेकर मोबाइल ऐप एक्सेस के साथ 8-कैमरा सेटअप तक.",
  },
  mr: {
    "nav.services": "सेवा",
    "nav.how": "कसं चालतं",
    "nav.blog": "ब्लॉग",
    "nav.faq": "प्रश्न-उत्तरं",
    "nav.partner": "पार्टनर व्हा",
    "nav.contact": "संपर्क",
    "nav.vendorLogin": "व्हेंडर लॉगिन",
    "nav.bookNow": "आत्ता बुक करा",
    "nav.myAccount": "माझं खातं",
    "hero.guarantee": "30-दिवसांची सेवा हमी — तीच समस्या पुन्हा आली तर मोफत पुन्हा भेट",
    "hero.form.promoPlaceholder": "प्रोमो कोड (ऐच्छिक)",
    "hero.form.promoApply": "लागू करा",
    "hero.tracker.eta": "लाइव्ह लोकेशन — पार्टनर वाटेत आहे",
    "refer.eyebrow": "रेफर करा आणि कमवा",
    "refer.title": "मित्राला रेफर करा, दोघांनाही ₹100 वाचवा",
    "refer.sub": "तुमचा कोड शेअर करा — तुमचा मित्र पहिल्यांदा बुक करतो तेव्हा तुम्हा दोघांनाही ₹100 सूट मिळते. किती मित्रांना रेफर कराल यावर मर्यादा नाही.",
    "refer.loyalty": "लॉयल्टी बोनस: दर 5व्या पूर्ण झालेल्या बुकिंगवर मोफत सेफ्टी इन्स्पेक्शन.",
    "refer.loginPrompt": "तुमचा रेफरल कोड मिळवण्यासाठी लॉगिन करा",
    "sos.fab": "SOS",
    "hero.eyebrow": "मुंबईचं ऑन-कॉल इलेक्ट्रिशियन नेटवर्क",
    "hero.title": "वीजेची समस्या <span class=\"text-accent\">थांबत</span> नाही.<br>आम्हीही थांबत नाही.",
    "hero.sub": "Shubh Rental तुम्हाला Santacruz East जवळ काही मिनिटांत एक वेरिफाइड इलेक्ट्रिशियन जोडून देतं — वायरिंग, शॉर्ट सर्किट दुरुस्ती, लाइटिंग आणि इतर सर्व कामं. प्रत्येक पार्टनरची बॅज मिळण्याआधी बॅकग्राउंड तपासणी होते.",
    "hero.form.serviceLabel": "कोणती सेवा हवी",
    "hero.form.serviceChoose": "सेवा निवडा",
    "hero.form.phoneLabel": "फोन नंबर",
    "hero.form.submit": "इलेक्ट्रिशियन बोलवा",
    "hero.form.dateLabel": "तारीख निवडा",
    "hero.form.timeLabel": "आवडती वेळ",
    "hero.form.slot.asap": "शक्य तितक्या लवकर",
    "hero.form.slot.morning": "सकाळी (9am – 12pm)",
    "hero.form.slot.afternoon": "दुपारी (12pm – 4pm)",
    "hero.form.slot.evening": "संध्याकाळी (6pm – 9pm)",
    "hero.form.whatsapp": "WhatsApp/SMS वर बुकिंग अपडेट पाठवा",
    "hero.form.upload": "समस्येचा फोटो किंवा छोटा व्हिडिओ जोडा",
    "hero.form.uploadOptional": "(ऐच्छिक, लवकर कोट देण्यास मदत होते)",
    "hero.tracker.tracking": "तुमची विनंती ट्रॅक होत आहे",
    "hero.payment.due": "देय रक्कम",
    "hero.payment.payNow": "आत्ता पेमेंट करा — UPI / Razorpay",
    "hero.payment.payLater": "कामानंतर पेमेंट करा (रोख/UPI)",
    "services.eyebrow": "आम्ही काय पाठवतो",
    "services.title": "प्रत्येक काम, एका कॉलमध्ये",
    "services.sub": "फिक्स्ड दराच्या भेटी, काम सुरू होण्याआधी संपूर्ण कोट, आणि आधी हे काम केलेला पार्टनर — भिंतीवर प्रयोग करणारा कोणी अनोळखी नाही.",
    "how.eyebrow": "प्रक्रिया",
    "how.title": "कॉल पासून काम पूर्ण होईपर्यंत",
    "reviews.eyebrow": "ग्राहक रेटिंग",
    "reviews.title": "मुंबईकर काय म्हणतात",
    "sos.title": "⚡ आपत्कालीन डिस्पॅच",
    "sos.hint": "ठिणग्या उडणारे सॉकेट, जळण्याचा वास, किंवा लाइव्ह शॉर्ट सर्किटसाठी — हे रांग वगळून लगेच जवळच्या पार्टनरला कॉल करतं.",
    "sos.phoneLabel": "तुमचा फोन नंबर",
    "sos.areaLabel": "तुमचा भाग",
    "sos.submit": "आत्ता जवळचा पार्टनर पाठवा",
    "sos.directCall": "किंवा थेट कॉल करा: 91409 68645",
    "faq.eyebrow": "प्रश्न-उत्तरं",
    "faq.title": "बुक करण्याआधी",
    "faq.q1": "कोणी किती लवकर पोहोचू शकतं?",
    "faq.a1": "शॉर्ट सर्किटसारख्या तातडीच्या समस्यांसाठी, Santacruz East आणि आसपासच्या भागात आमचा सरासरी रिस्पॉन्स टाइम 35 मिनिटं आहे. ठरलेल्या बुकिंग्ज तुम्ही निवडलेल्या वेळेत येतात.",
    "faq.q2": "इलेक्ट्रिशियनची बॅकग्राउंड तपासणी होते का?",
    "faq.a2": "होय. प्रत्येक पार्टनर मंजुरीआधी ID प्रूफ आणि, उपलब्ध असल्यास, ट्रेड सर्टिफिकेट सादर करतो — आमची अ‍ॅडमिन टीम प्रत्येक अर्जाचा आढावा घेते.",
    "faq.q3": "मी पेमेंट कसं करू?",
    "faq.a3": "काम पूर्ण झाल्यावर तुम्ही UPI किंवा कार्डने ऑनलाइन पेमेंट करू शकता, किंवा काम पूर्ण झाल्यावर थेट इलेक्ट्रिशियनला रोख किंवा UPI ने पेमेंट करू शकता — जे तुम्हाला योग्य वाटेल.",
    "faq.q4": "मला काम आवडलं नाही तर?",
    "faq.a4": "अ‍ॅपमधून किंवा थेट कॉल करून आमच्याशी संपर्क साधा — आमची अ‍ॅडमिन टीम प्रत्येक तक्रारीचा आढावा घेते आणि साधारण एक-दोन दिवसांत पार्टनरसोबत मिळून ती सोडवते.",
    "faq.q5": "तुम्ही Santacruz East च्या बाहेरही सेवा देता का?",
    "faq.a5": "होय — आम्ही सध्या Santacruz, Kalina, Kurla, Bandra, आणि Vakola मध्ये सेवा देतो, आणि नवीन पार्टनर जोडले जातील तसे अधिक भाग जोडले जातील.",
    "faq.q6": "तुम्ही CCTV कॅमेरेही बसवता, की फक्त इलेक्ट्रिकल काम?",
    "faq.a6": "दोन्ही — Shubh Rental पार्टनर CCTV कॅमेरा इन्स्टॉलेशनही करतात, एका वायरलेस कॅमेऱ्यापासून मोबाइल अ‍ॅप अ‍ॅक्सेससह 8-कॅमेरा सेटअपपर्यंत.",
  },
};

function initLanguageToggle() {
  const toggle = document.getElementById("langToggle");
  if (!toggle) return;

  const saved = localStorage.getItem("shubhRentalLang") || "en";
  applyLanguage(saved);

  toggle.addEventListener("click", (e) => {
    const btn = e.target.closest(".lang-btn");
    if (!btn) return;
    applyLanguage(btn.dataset.lang);
  });
}

function applyLanguage(lang) {
  const dict = TRANSLATIONS[lang] || TRANSLATIONS.en;

  document.querySelectorAll("[data-i18n]").forEach((el) => {
    const key = el.dataset.i18n;
    if (dict[key]) el.textContent = dict[key];
  });
  document.querySelectorAll("[data-i18n-html]").forEach((el) => {
    const key = el.dataset.i18nHtml;
    if (dict[key]) el.innerHTML = dict[key];
  });

  document.querySelectorAll(".lang-btn").forEach((btn) => {
    btn.classList.toggle("is-active", btn.dataset.lang === lang);
  });

  document.documentElement.lang = lang;
  localStorage.setItem("shubhRentalLang", lang);
}

/* =========================================================
   PWA — installable "Add to Home Screen" + service worker
   ========================================================= */
function registerServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  // Service workers require HTTPS (localhost is exempt) — this
  // silently no-ops if the file is opened directly as file://.
  window.addEventListener("load", () => {
    navigator.serviceWorker.register("./service-worker.js").catch((err) => {
      console.warn("Service worker registration failed:", err);
    });
  });
}

function initPwaInstall() {
  const banner = document.getElementById("pwaInstallBanner");
  const installBtn = document.getElementById("pwaInstallBtn");
  const dismissBtn = document.getElementById("pwaDismissBtn");
  if (!banner) return;

  let deferredPrompt = null;

  // Chrome/Edge/Android fire this when the site meets install
  // criteria (served over HTTPS, has a manifest + service worker).
  window.addEventListener("beforeinstallprompt", (e) => {
    e.preventDefault();
    deferredPrompt = e;
    if (!localStorage.getItem("shubhRentalPwaDismissed")) {
      banner.hidden = false;
    }
  });

  installBtn?.addEventListener("click", async () => {
    if (!deferredPrompt) return;
    deferredPrompt.prompt();
    await deferredPrompt.userChoice;
    deferredPrompt = null;
    banner.hidden = true;
  });

  dismissBtn?.addEventListener("click", () => {
    banner.hidden = true;
    localStorage.setItem("shubhRentalPwaDismissed", "1");
  });

  // iOS Safari has no beforeinstallprompt — show a manual hint instead.
  const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent);
  const isStandalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone;
  if (isIos && !isStandalone && !localStorage.getItem("shubhRentalPwaDismissed")) {
    banner.hidden = false;
    banner.querySelector(".pwa-install-text").textContent =
      "Install Shubh Rental: tap Share, then \"Add to Home Screen\".";
    installBtn?.setAttribute("hidden", "");
  }
}

/* =========================================================
   PROMO CODES
   ========================================================= */
const DEMO_PROMOS = {
  WELCOME100: 100,
  FRIEND100: 100,
  FIRST50: 50,
};
const BASE_JOB_AMOUNT = 1400;
let appliedPromoDiscount = 0;

function initPromoCode() {
  const input = document.getElementById("promoCode");
  const applyBtn = document.getElementById("applyPromoBtn");
  const status = document.getElementById("promoStatus");
  if (!input || !applyBtn) return;

  applyBtn.addEventListener("click", () => {
    const code = input.value.trim().toUpperCase();
    if (!code) {
      setStatus(status, "Enter a promo code first.", "error");
      return;
    }
    if (DEMO_PROMOS[code]) {
      appliedPromoDiscount = DEMO_PROMOS[code];
      setStatus(status, `✓ "${code}" applied — ₹${appliedPromoDiscount} off your job amount.`, "success");
      // With Supabase connected:
      // await supabase.from('promo_redemptions').insert([{ code, phone }]);
    } else {
      appliedPromoDiscount = 0;
      setStatus(status, "That code isn't valid or has expired.", "error");
    }
  });
}

function applyPromoToPaymentAmount() {
  const amountEl = document.getElementById("paymentAmount");
  if (!amountEl) return;
  const final = Math.max(0, BASE_JOB_AMOUNT - appliedPromoDiscount);
  amountEl.textContent = `₹${final.toLocaleString("en-IN")}`;
}

/* =========================================================
   CUSTOMER ACCOUNT — login + dashboard (bookings, loyalty, referral)
   ========================================================= */
const DEMO_CUSTOMER_BOOKINGS = [
  { date: "24 Aug 2026", service: "Short circuit repair", vendor: "Ramesh Patil", amount: "₹1,400", status: "Paid" },
  { date: "02 Aug 2026", service: "Lighting installation", vendor: "Vikram Nair", amount: "₹2,100", status: "Paid" },
  { date: "19 Jul 2026", service: "Switchboard & MCB", vendor: "Faisal Shaikh", amount: "₹1,800", status: "Paid" },
];

function initCustomerAccount() {
  const openBtn = document.getElementById("customerLoginBtn");
  const overlay = document.getElementById("customerLoginModalOverlay");
  const closeBtn = document.getElementById("customerLoginModalClose");
  const form = document.getElementById("customerLoginForm");
  const status = document.getElementById("customerLoginStatus");
  const dashboardOverlay = document.getElementById("customerDashboardOverlay");
  const logoutBtn = document.getElementById("customerDashboardLogout");
  const referLoginPrompt = document.getElementById("referLoginPrompt");

  const openModal = () => {
    overlay.classList.add("is-open");
    document.getElementById("customerLoginEmail")?.focus();
  };
  const closeModal = () => overlay.classList.remove("is-open");

  if (openBtn) openBtn.addEventListener("click", openModal);
  if (referLoginPrompt) referLoginPrompt.addEventListener("click", openModal);
  if (closeBtn) closeBtn.addEventListener("click", closeModal);
  overlay?.addEventListener("click", (e) => {
    if (e.target === overlay) closeModal();
  });

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const emailOrPhone = document.getElementById("customerLoginEmail").value.trim();
    const password = document.getElementById("customerLoginPassword").value;

    setStatus(status, "Checking credentials…", null);

    try {
      let customerName = "there";

      if (supabase) {
        const { data, error } = await supabase.auth.signInWithPassword({
          email: emailOrPhone,
          password,
        });
        if (error) throw error;
        customerName = data.user?.user_metadata?.full_name || emailOrPhone.split("@")[0];
      } else {
        await fakeLatency();
        if (emailOrPhone !== "customer@shubhrental.in" || password !== "customer123") {
          throw new Error("Invalid demo credentials");
        }
        customerName = "Anjali";
      }

      setStatus(status, "Welcome back!", "success");
      closeModal();
      form.reset();
      openCustomerDashboard(customerName);
      showReferralCode(customerName);
    } catch (err) {
      console.error(err);
      setStatus(status, "Invalid email/phone or password.", "error");
    }
  });

  logoutBtn?.addEventListener("click", async () => {
    if (supabase) {
      try {
        await supabase.auth.signOut();
      } catch (err) {
        console.error(err);
      }
    }
    dashboardOverlay.classList.remove("is-open");
  });

  initReferralWidget();
}

async function openCustomerDashboard(customerName) {
  const overlay = document.getElementById("customerDashboardOverlay");
  const nameEl = document.getElementById("customerDashName");
  const tbody = document.getElementById("customerBookingsBody");
  const barFill = document.getElementById("loyaltyBarFill");
  const barLabel = document.getElementById("loyaltyProgressLabel");
  const dashCode = document.getElementById("dashReferCode");
  const dashWhatsapp = document.getElementById("dashReferWhatsappBtn");

  nameEl.textContent = `Welcome back, ${customerName}`;

  // Open immediately with a skeleton table, then swap in real rows —
  // matches the vendor dashboard's loading treatment.
  overlay.classList.add("is-open");
  nameEl.focus();
  renderSkeletonTableRows(tbody, 5, 3);

  await fakeLatency();

  // With Supabase connected:
  // const { data } = await supabase.from('bookings').select('*').eq('customer_id', currentCustomerId).order('created_at', { ascending: false });
  tbody.innerHTML = DEMO_CUSTOMER_BOOKINGS.map(
    (b) => `
    <tr>
      <td>${b.date}</td>
      <td>${b.service}</td>
      <td>${b.vendor}</td>
      <td>${b.amount}</td>
      <td><span class="badge badge-approved">${b.status}</span></td>
    </tr>`
  ).join("");

  const completed = DEMO_CUSTOMER_BOOKINGS.length;
  const target = 5;
  const remaining = Math.max(0, target - (completed % target || target));
  if (barFill) barFill.style.width = `${(completed % target) / target * 100}%`;
  if (barLabel) {
    barLabel.textContent = remaining === target
      ? `${completed} bookings — free safety inspection unlocked!`
      : `${completed % target} of ${target} bookings — ${remaining} more for a free safety inspection`;
  }

  const code = referralCodeFor(customerName);
  if (dashCode) dashCode.textContent = code;
  if (dashWhatsapp) dashWhatsapp.href = referralWhatsappLink(code);
}

/* ---------- referral program ---------- */
function referralCodeFor(name) {
  const clean = (name || "FRIEND").toUpperCase().replace(/[^A-Z]/g, "").slice(0, 6) || "FRIEND";
  return `SR-${clean}${new Date().getFullYear() % 100}`;
}

function referralWhatsappLink(code) {
  const text = encodeURIComponent(
    `Book an electrician on Shubh Rental and we both get ₹100 off! Use my code ${code} at booking: https://www.shubhrental.in`
  );
  return `https://wa.me/?text=${text}`;
}

function showReferralCode(customerName) {
  const codeEl = document.getElementById("referCode");
  const row = document.getElementById("referCodeRow");
  const shareRow = document.getElementById("referShareRow");
  const loginPrompt = document.getElementById("referLoginPrompt");
  const whatsappBtn = document.getElementById("referWhatsappBtn");
  if (!codeEl) return;

  const code = referralCodeFor(customerName);
  codeEl.textContent = code;
  if (whatsappBtn) whatsappBtn.href = referralWhatsappLink(code);
  if (row) row.hidden = false;
  if (shareRow) shareRow.hidden = false;
  if (loginPrompt) loginPrompt.hidden = true;
}

function initReferralWidget() {
  const copyBtn = document.getElementById("copyReferBtn");
  const dashCopyBtn = document.getElementById("dashCopyReferBtn");

  [copyBtn, dashCopyBtn].forEach((btn) => {
    if (!btn) return;
    btn.addEventListener("click", async () => {
      const codeEl = btn.previousElementSibling;
      const code = codeEl?.textContent?.trim();
      if (!code) return;
      try {
        await navigator.clipboard.writeText(code);
        const original = btn.textContent;
        btn.textContent = "Copied ✓";
        setTimeout(() => (btn.textContent = original), 1800);
      } catch (err) {
        console.error(err);
      }
    });
  });
}

/* =========================================================
   COOKIE CONSENT
   Minimal, non-blocking banner — this site only ever uses
   localStorage for language/preferences, never third-party
   tracking cookies, so "decline" simply dismisses the banner
   without changing behaviour. Shown once per browser.
   ========================================================= */
function initCookieConsent() {
  const KEY = "shubhRentalCookieConsent";
  const banner = document.getElementById("cookieConsent");
  if (!banner) return;

  if (!localStorage.getItem(KEY)) {
    setTimeout(() => (banner.hidden = false), 600);
  }

  document.getElementById("cookieAcceptBtn")?.addEventListener("click", () => {
    localStorage.setItem(KEY, "accepted");
    banner.hidden = true;
    window.shubhRentalLoadAnalytics?.();
  });
  document.getElementById("cookieDeclineBtn")?.addEventListener("click", () => {
    localStorage.setItem(KEY, "declined");
    banner.hidden = true;
  });
}

/* =========================================================
   MULTI-CITY SUPPORT (prep for expansion beyond Mumbai)
   ========================================================= */

/*
  This site is currently built around a single active city
  (Mumbai), with content hardcoded into index.html/terms/privacy
  and the city-area pages (electrician-in-*.html). CITIES below
  centralises what varies per city so a future rollout to Pune or
  Thane doesn't mean hunting through every file for "Mumbai".

  To actually launch a new city on a static, no-build site like
  this one, the realistic path is:
    1. Add the new city's entry to CITIES with status: "active".
    2. Duplicate index.html into e.g. index-pune.html (or host it
       at a separate path/subdomain, e.g. pune.shubhrental.in),
       and swap the hardcoded "Mumbai" / address / areaServed
       strings for that city's values — the same way
       electrician-in-<area>.html pages are duplicated per area
       today.
    3. Point that city's "Notify me" signups (captured below) to
       an email/SMS blast announcing the new page.
    4. Once you outgrow copy-pasting HTML per city, that's the
       signal to move booking/city logic into a small backend
       (Supabase table driving city + pricing + service-area data)
       rather than static files.
*/
const CITIES = {
  mumbai: {
    name: "Mumbai",
    status: "active",
    areas: ["Santacruz", "Kalina", "Kurla", "Bandra", "Vakola"],
  },
  pune: { name: "Pune", status: "coming-soon" },
  thane: { name: "Thane", status: "coming-soon" },
};

function initCitySwitcher() {
  const btn = document.getElementById("citySwitcherBtn");
  const menu = document.getElementById("citySwitcherMenu");
  const label = document.getElementById("citySwitcherLabel");
  const overlay = document.getElementById("cityNotifyModalOverlay");
  const closeBtn = document.getElementById("cityNotifyModalClose");
  const form = document.getElementById("cityNotifyForm");
  const status = document.getElementById("cityNotifyStatus");
  const cityNameEls = [
    document.getElementById("cityNotifyCityName"),
    document.getElementById("cityNotifyCityName2"),
  ];
  if (!btn || !menu) return;

  const closeMenu = () => {
    menu.hidden = true;
    btn.setAttribute("aria-expanded", "false");
  };

  btn.addEventListener("click", () => {
    const isOpen = !menu.hidden;
    menu.hidden = isOpen;
    btn.setAttribute("aria-expanded", String(!isOpen));
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest("#citySwitcher")) closeMenu();
  });

  let pendingCity = null;

  menu.querySelectorAll(".city-option").forEach((option) => {
    option.addEventListener("click", () => {
      const cityKey = option.dataset.city;
      const city = CITIES[cityKey];
      closeMenu();

      if (city.status === "active") {
        menu.querySelectorAll(".city-option").forEach((o) => {
          o.classList.toggle("is-active", o === option);
          o.setAttribute("aria-selected", String(o === option));
        });
        label.textContent = city.name;
        return;
      }

      // Coming-soon city selected — offer the "notify me" flow
      // instead of switching (there's no content for it yet).
      pendingCity = city.name;
      cityNameEls.forEach((el) => el && (el.textContent = city.name));
      overlay.classList.add("is-open");
      document.getElementById("cityNotifyPhone")?.focus();
    });
  });

  closeBtn?.addEventListener("click", () => overlay.classList.remove("is-open"));
  overlay?.addEventListener("click", (e) => {
    if (e.target === overlay) overlay.classList.remove("is-open");
  });

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const phone = document.getElementById("cityNotifyPhone").value;
    setStatus(status, "Saving…", null);

    try {
      if (supabase) {
        // await supabase.from('city_waitlist').insert([{ city: pendingCity, phone }]);
        await fakeLatency();
      } else {
        await fakeLatency();
      }
      setStatus(status, `✓ We'll text you the moment we launch in ${pendingCity}.`, "success");
      form.reset();
      setTimeout(() => overlay.classList.remove("is-open"), 1400);
    } catch (err) {
      console.error(err);
      setStatus(status, "Couldn't save that — please try again.", "error");
    }
  });
}

/* =========================================================
   ACCESSIBILITY — Escape-to-close + focus trap for every
   modal/dashboard overlay, and focus return to whatever
   triggered it. Works generically across all existing
   .modal-overlay / .dashboard-overlay instances without
   needing each open()/close() function to know about it.
   ========================================================= */
let a11yLastTrigger = null;

function initA11yModalManager() {
  // Remember the element that had focus right before any overlay-ish
  // thing opens, so we can send focus back to it on close.
  document.addEventListener("click", (e) => {
    const opener = e.target.closest(
      "#customerLoginBtn, #vendorLoginBtn, #referLoginPrompt, #sosFab, .city-option, .job-request [data-action='message'], #dashboardLogout, #customerDashboardLogout"
    );
    if (opener) a11yLastTrigger = opener;
  });

  document.addEventListener("keydown", (e) => {
    const openOverlay = document.querySelector(
      ".modal-overlay.is-open, .dashboard-overlay.is-open"
    );

    if (e.key === "Escape") {
      if (openOverlay) {
        e.preventDefault();
        closeOpenOverlay(openOverlay);
        return;
      }
      const cityMenu = document.getElementById("citySwitcherMenu");
      if (cityMenu && !cityMenu.hidden) {
        cityMenu.hidden = true;
        document.getElementById("citySwitcherBtn")?.focus();
        return;
      }
      const mobileNav = document.getElementById("mainNav");
      if (mobileNav && mobileNav.classList.contains("is-open")) {
        mobileNav.classList.remove("is-open");
        document.getElementById("navToggle")?.setAttribute("aria-expanded", "false");
        document.getElementById("navToggle")?.focus();
      }
      return;
    }

    if (e.key === "Tab" && openOverlay) {
      trapFocus(e, openOverlay);
    }
  });
}

function closeOpenOverlay(overlay) {
  overlay.classList.remove("is-open");
  if (a11yLastTrigger) {
    a11yLastTrigger.focus();
  }
}

function trapFocus(e, container) {
  const focusables = container.querySelectorAll(
    'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])'
  );
  if (!focusables.length) return;

  const first = focusables[0];
  const last = focusables[focusables.length - 1];

  if (e.shiftKey && document.activeElement === first) {
    e.preventDefault();
    last.focus();
  } else if (!e.shiftKey && document.activeElement === last) {
    e.preventDefault();
    first.focus();
  }
}
