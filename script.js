document.documentElement.classList.add("js");

// ===== Jezik (SR / EN) =====
const T = window.TRANSLATIONS || {};
const LANGS = ["sr", "en"];
let currentLang = "sr";
const t = (key) => (T[currentLang] && T[currentLang][key]) || (T.sr && T.sr[key]) || "";

function getInitialLang() {
  const fromUrl = new URLSearchParams(location.search).get("lang");
  if (LANGS.includes(fromUrl)) return fromUrl;
  try {
    const saved = localStorage.getItem("lang");
    if (LANGS.includes(saved)) return saved;
  } catch {}
  return (navigator.language || "").toLowerCase().match(/^(sr|hr|bs|me|sh)/) ? "sr" : "en";
}

function setLang(lang, save = true) {
  if (!LANGS.includes(lang)) return;
  currentLang = lang;
  document.documentElement.lang = lang;
  document.title = t("meta.title");
  const desc = document.querySelector('meta[name="description"]');
  if (desc) desc.setAttribute("content", t("meta.description"));

  document.querySelectorAll("[data-i18n]").forEach((el) => { el.innerHTML = t(el.dataset.i18n); });
  document.querySelectorAll("[data-i18n-alt]").forEach((el) => { el.alt = t(el.dataset.i18nAlt); });
  document.querySelectorAll("[data-i18n-aria-label]").forEach((el) => { el.setAttribute("aria-label", t(el.dataset.i18nAriaLabel)); });
  document.querySelectorAll("[data-i18n-href]").forEach((el) => { el.href = t(el.dataset.i18nHref); });

  document.querySelectorAll(".lang-switch__btn").forEach((b) => {
    b.setAttribute("aria-pressed", String(b.dataset.lang === lang));
  });

  if (save) {
    try { localStorage.setItem("lang", lang); } catch {}
    const url = new URL(location.href);
    url.searchParams.set("lang", lang);
    history.replaceState(null, "", url);
  }
}

document.querySelectorAll(".lang-switch__btn").forEach((b) => {
  b.addEventListener("click", () => setLang(b.dataset.lang));
});
setLang(getInitialLang(), false);

// Animacija pojavljivanja pri skrolovanju
const items = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver(
    (entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) {
          e.target.classList.add("is-in");
          io.unobserve(e.target);
        }
      });
    },
    { threshold: 0.12, rootMargin: "0px 0px -40px 0px" }
  );
  items.forEach((el, i) => {
    el.style.transitionDelay = `${Math.min(i % 4, 3) * 80}ms`;
    io.observe(el);
  });
} else {
  items.forEach((el) => el.classList.add("is-in"));
}

// Linija ispod navigacije kad se skroluje
const header = document.querySelector(".header");
const onScroll = () => header.classList.toggle("is-scrolled", window.scrollY > 8);
window.addEventListener("scroll", onScroll, { passive: true });
onScroll();

// ===== CV pregled (PDF.js — radi i na telefonima gdje iframe ne prikazuje PDF) =====
const CV_URL = "assets/cv.pdf";
const PDFJS = "https://cdn.jsdelivr.net/npm/pdfjs-dist@4.10.38/legacy/build/";
const cvModal = document.querySelector(".cv-modal");
const cvBody = cvModal && cvModal.querySelector(".cv-modal__body");
let cvDoc = null;
let cvRenderedWidth = 0;
let cvZoom = 1;
const CV_ZOOMS = [1, 1.5, 2, 3];
const CV_MAX_PIXELS = 12e6; // ispod iOS limita za canvas (~16,7 MP)
let cvLoading = null;

function cvStatus(key) {
  cvBody.innerHTML = `<p class="cv-modal__status">${t(key)}</p>`;
}

async function cvLoad() {
  if (cvDoc) return cvDoc;
  if (!cvLoading) {
    cvLoading = (async () => {
      const pdfjs = await import(PDFJS + "pdf.min.mjs");
      pdfjs.GlobalWorkerOptions.workerSrc = PDFJS + "pdf.worker.min.mjs";
      cvDoc = await pdfjs.getDocument(CV_URL).promise;
      return cvDoc;
    })();
    cvLoading.catch(() => { cvLoading = null; });
  }
  return cvLoading;
}

async function cvRender() {
  const fit = cvBody.clientWidth - 2 * parseFloat(getComputedStyle(cvBody).paddingLeft || 0);
  const width = fit * cvZoom;
  if (!cvDoc || fit <= 0 || Math.abs(width - cvRenderedWidth) < 2) return;
  cvRenderedWidth = width;
  const dpr = Math.min(window.devicePixelRatio || 1, 3);
  const frag = document.createDocumentFragment();
  for (let i = 1; i <= cvDoc.numPages; i++) {
    const page = await cvDoc.getPage(i);
    const base = page.getViewport({ scale: 1 });
    const scale = width / base.width;
    let px = scale * dpr;
    const area = base.width * base.height * px * px;
    if (area > CV_MAX_PIXELS) px *= Math.sqrt(CV_MAX_PIXELS / area);
    const vp = page.getViewport({ scale: px });
    const pageEl = document.createElement("div");
    pageEl.className = "cv-modal__page";
    pageEl.style.width = Math.floor(base.width * scale) + "px";
    const canvas = document.createElement("canvas");
    canvas.width = Math.floor(vp.width);
    canvas.height = Math.floor(vp.height);
    canvas.setAttribute("role", "img");
    canvas.setAttribute("aria-label", `CV — ${i}/${cvDoc.numPages}`);
    await page.render({ canvasContext: canvas.getContext("2d"), viewport: vp }).promise;
    pageEl.appendChild(canvas);
    // Canvas nema linkove — preko njega stavljamo prave <a> elemente iz PDF anotacija
    const cssVp = page.getViewport({ scale });
    const annots = await page.getAnnotations({ intent: "display" });
    for (const an of annots) {
      if (an.subtype !== "Link" || !an.url) continue;
      const [x1, y1, x2, y2] = cssVp.convertToViewportRectangle(an.rect);
      const a = document.createElement("a");
      a.className = "cv-modal__link";
      a.href = an.url;
      a.target = "_blank";
      a.rel = "noopener noreferrer";
      a.setAttribute("aria-label", an.url.replace(/^mailto:/, ""));
      a.style.left = Math.min(x1, x2) + "px";
      a.style.top = Math.min(y1, y2) + "px";
      a.style.width = Math.abs(x2 - x1) + "px";
      a.style.height = Math.abs(y2 - y1) + "px";
      pageEl.appendChild(a);
    }
    frag.appendChild(pageEl);
  }
  cvBody.innerHTML = "";
  cvBody.appendChild(frag);
}

async function cvOpen() {
  if (typeof cvModal.showModal !== "function") { location.href = CV_URL; return; }
  cvModal.showModal();
  document.documentElement.classList.add("modal-open");
  cvZoom = 1;
  cvRenderedWidth = 0;
  if (!cvDoc) cvStatus("cv.loading");
  try {
    await cvLoad();
    await cvRender();
  } catch (err) {
    cvRenderedWidth = 0;
    cvStatus("cv.error");
  }
}

if (cvModal) {
  document.querySelectorAll("[data-cv-open]").forEach((a) => {
    a.addEventListener("click", (e) => { e.preventDefault(); cvOpen(); });
  });
  cvModal.querySelectorAll("[data-cv-zoom]").forEach((b) => {
    b.addEventListener("click", () => {
      const i = CV_ZOOMS.indexOf(cvZoom) + Number(b.dataset.cvZoom);
      if (i < 0 || i >= CV_ZOOMS.length || !cvDoc) return;
      cvZoom = CV_ZOOMS[i];
      cvRender();
    });
  });
  cvModal.querySelector("[data-cv-close]").addEventListener("click", () => cvModal.close());
  // Klik van dokumenta (na zatamnjenu pozadinu) zatvara prozor
  cvModal.addEventListener("click", (e) => { if (e.target === cvModal) cvModal.close(); });
  cvModal.addEventListener("close", () => document.documentElement.classList.remove("modal-open"));
  let cvResizeTimer;
  window.addEventListener("resize", () => {
    clearTimeout(cvResizeTimer);
    cvResizeTimer = setTimeout(() => { if (cvModal.open) cvRender(); }, 200);
  });
}

/* ===== Hover video preview projekata =====
   Na hover se pušta snimak živog sajta (sa njegovim animacijama) koji se polako skroluje. */
// Samo na uređajima s mišem (hover); na telefonima se video ne učitava uopšte.
if (window.matchMedia("(hover: hover) and (pointer: fine)").matches &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  document.querySelectorAll(".card").forEach((card) => {
    const video = card.querySelector(".card__video");
    if (!video) return;
    let leaveTimer;
    const start = () => {
      clearTimeout(leaveTimer);
      if (!video.paused && video.classList.contains("is-playing")) return;
      video.currentTime = 0;
      video.play().catch(() => {});
    };
    const stop = () => {
      video.classList.remove("is-playing");
      leaveTimer = setTimeout(() => { video.pause(); video.currentTime = 0; }, 400);
    };
    video.addEventListener("playing", () => video.classList.add("is-playing"));
    // Učitaj video unaprijed kad se kartica približi ekranu, da hover krene odmah
    new IntersectionObserver((entries, obs) => {
      if (entries[0].isIntersecting) { video.preload = "auto"; video.load(); obs.disconnect(); }
    }, { rootMargin: "300px" }).observe(card);
    card.addEventListener("mouseenter", start);
    card.addEventListener("mouseleave", stop);
    card.addEventListener("focus", start);
    card.addEventListener("blur", stop);
  });
}
