document.documentElement.classList.add("js");
// Godina u footeru
document.getElementById("year").textContent = new Date().getFullYear();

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

// Kopiranje email adrese
const toast = document.querySelector(".toast");
let toastTimer;
function showToast(msg) {
  toast.textContent = msg;
  toast.classList.add("is-visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("is-visible"), 2000);
}
document.querySelectorAll("[data-copy]").forEach((btn) => {
  btn.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(btn.dataset.copy);
      showToast(t("copy.done"));
    } catch {
      showToast(btn.dataset.copy);
    }
  });
});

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
