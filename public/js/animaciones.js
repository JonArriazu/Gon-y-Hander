// Movimiento de la portada (diseño Lumenis): la intro de fotos que se encogen, la palabra «Gon y Hander» que sube,
// los raíles, la barra que cae, los bloques que aparecen al bajar y las frases que se encienden palabra a palabra.
// Con Web Animations (sin librerías). La intro completa solo se ve la primera vez de cada sesión; un toque la salta.
const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const EASE = "cubic-bezier(.65, 0, .35, 1)";        // entra y sale suave
const SALIDA = "cubic-bezier(.16, 1, .3, 1)";       // expo-out
const anims = [];
const a = (el, kf, o) => { const x = el.animate(kf, { fill: "backwards", ...o }); anims.push(x); return x; };

function textos(t0) {
  $$(".logo-hero-text > span").forEach((s, i) => a(s, [{ transform: "translateY(120px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 500, delay: t0 + 50 + i * 300, easing: SALIDA }));
  $$(".hero .animate-on-load").forEach((s, i) => a(s, [{ transform: "translateY(65px)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 800, delay: t0 + 300 + i * 60, easing: SALIDA }));
}

function intro() {
  const barra = document.querySelector(".barra"), cortina = document.querySelector(".cortina");
  const capas = $$(".hero .content_img-wrap");
  document.body.classList.add("intro");
  // barra de carga: 0 → 100 % de ancho; luego la cortina se recoge hacia arriba y la barra se apaga
  a(cortina.firstElementChild, [{ width: "0%" }, { width: "100%" }], { duration: 1210, delay: 300, easing: "cubic-bezier(.77, 0, .175, 1)", fill: "both" });
  a(cortina.firstElementChild, [{ opacity: 1 }, { opacity: 0 }], { duration: 500, delay: 1500, fill: "forwards" });
  const fin = a(cortina, [{ height: "100%" }, { height: "0px" }], { duration: 500, delay: 1500, easing: EASE, fill: "forwards" });
  // las fotos, a pantalla completa, se encogen una tras otra empezando por la de arriba hasta quedar 45 % × 55 %
  const n = capas.length;
  capas.forEach((c, i) => {
    const orden = n - 1 - i;                                       // «stagger from end»
    a(c, [{ width: "104%", height: "104%" }], { duration: 800, delay: 1900 + orden * 110, easing: EASE });
  });
  const t0 = 1900 + n * 110 + 300;
  a(barra, [{ transform: "translateY(-100%)", background: "transparent" }, { transform: "none", background: "#fff" }], { duration: 500, delay: t0 - 600, easing: SALIDA });
  $$(".nav button", barra).forEach((b, i) => a(b, [{ transform: "translateY(-150%)", opacity: 0 }, { transform: "none", opacity: 1 }], { duration: 200, delay: t0 - 380 + i * 120, easing: SALIDA }));
  textos(t0);
  fin.finished.then(() => cortina.remove()).catch(() => {});
  const saltar = () => { for (const x of anims) try { x.finish(); } catch {} document.body.classList.remove("intro"); };
  addEventListener("pointerdown", saltar, { once: true });
  addEventListener("keydown", saltar, { once: true });
  Promise.all(anims.map((x) => x.finished)).then(saltar, saltar);
}

// las fotos del héroe van pasando
function pase() {
  const caja = document.querySelector(".hero .image_wrap");
  setInterval(() => {
    if (document.hidden || document.body.dataset.vista !== "inicio" || document.body.classList.contains("intro")) return;
    const primera = caja.querySelector(".content_img-wrap");
    caja.insertBefore(primera, caja.querySelector(".cortina") || null);
    primera.animate([{ opacity: 0, transform: "scale(1.04)" }, { opacity: 1, transform: "none" }], { duration: 900, easing: SALIDA });
  }, 4500);
}

// bloques que aparecen al bajar y frases que se encienden palabra a palabra (20 % → 100 %, ligadas al scroll)
function alBajar() {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add("visto"); io.unobserve(e.target); } }), { rootMargin: "0px 0px -8% 0px" });
  const observar = () => $$(".fade-in-on-scroll:not(.visto), .juego-tarjeta:not(.visto)").forEach((el) => io.observe(el));
  observar();
  new MutationObserver(observar).observe(document.getElementById("iJuegos"), { childList: true });
  const frases = $$(".palabras").map((el) => {
    const ps = el.textContent.trim().split(/\s+/);
    el.setAttribute("aria-label", el.textContent.trim());
    el.replaceChildren(...ps.flatMap((p, i) => { const s = document.createElement("span"); s.textContent = p; s.setAttribute("aria-hidden", "true"); return i ? [" ", s] : [s]; }));
    return { el, ps: [...el.children] };
  });
  let pend = false;
  const pintar = () => {
    pend = false;
    const vh = innerHeight;
    for (const { el, ps } of frases) {
      const r = el.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (vh * 0.9 - r.top) / (vh * 0.5)));
      ps.forEach((s, i) => { s.style.opacity = String(0.2 + 0.8 * Math.min(1, Math.max(0, p * ps.length - i))); });
    }
  };
  addEventListener("scroll", () => { if (!pend) { pend = true; requestAnimationFrame(pintar); } }, { passive: true });
  addEventListener("resize", pintar);
  pintar();
}

export function arrancar() {
  if (quieto) { $$(".fade-in-on-scroll, .juego-tarjeta").forEach((e) => e.classList.add("visto")); return; }
  document.documentElement.classList.add("con-mov");
  const primera = !sessionStorage.getItem("gyh-intro") && document.body.dataset.vista === "inicio" && !location.hash;
  if (primera) { sessionStorage.setItem("gyh-intro", "1"); intro(); }
  else { document.querySelector(".cortina")?.remove(); if (document.body.dataset.vista === "inicio") textos(0); }
  alBajar();
  pase();
}
