// Piezas comunes a todo Gon y Hander: DOM, fechas, modos de juego, puntuación única, rejilla de desglose y navegación.

export const $ = (id) => document.getElementById(id);
export const h = (tag, attrs = {}, ...hijos) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (k === "class") e.className = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (v != null && v !== false) e.setAttribute(k, v);
  }
  for (const x of hijos.flat(Infinity)) if (x != null && x !== false) e.append(x.nodeType ? x : String(x));
  return e;
};
export const fmt = new Intl.NumberFormat("es-ES");

let toastT = 0;
export function toast(txt, ms = 2400) { const t = $("toast"); t.textContent = txt; t.classList.add("ver"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("ver"), ms); }

// ---------------------------------------------------------------- fechas (Europe/Madrid)
export const hoy = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date());
export const masDias = (f, n) => { const [y, m, d] = f.split("-").map(Number); return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10); };
export const fmtDia = (f, o = { day: "numeric", month: "short" }) => new Date(f + "T12:00:00").toLocaleDateString("es-ES", o);
export const fechaLarga = (f) => fmtDia(f, { weekday: "long", day: "numeric", month: "long" });

// ---------------------------------------------------------------- juegos y modos
export const JUEGOS = {
  geo: { id: "geo", n: "Geografía", letra: "G" },
  his: { id: "his", n: "Historia", letra: "H" },
};
// los cuatro retos diarios: 10 preguntas de 0 a 100 puntos cada una (máximo 1000)
export const MODOS = {
  "geo-mapa": { id: "geo-mapa", juego: "geo", n: "Mapa", ico: "📍" },
  "geo-fotos": { id: "geo-fotos", juego: "geo", n: "Fotos", ico: "📷" },
  "his-sucesos": { id: "his-sucesos", juego: "his", n: "Sucesos", ico: "📜" },
  "his-fotos": { id: "his-fotos", juego: "his", n: "Fotos", ico: "🎞️" },
};
export const modosDe = (j) => Object.values(MODOS).filter((m) => m.juego === j);
export const nombreModo = (m) => (MODOS[m] ? `${JUEGOS[MODOS[m].juego].n} · ${MODOS[m].n}` : m);

// ---------------------------------------------------------------- sistema de puntuación único
// Cada pregunta: 100 puntos si el error cae dentro de la tolerancia; fuera, decae como 100·e^(−exceso/escala).
// Geografía: error en km (tolerancia según el tipo de lugar; escala según la zona).
// Historia: error en años (tolerancia ±5; escala según la época).
export const curva = (exceso, escala) => (exceso <= 0 ? 100 : Math.max(0, Math.round(100 * Math.exp(-exceso / escala))));
export const escalaSuceso = (a) => (a >= 1900 ? 5 : a >= 1800 ? 15 : a >= 1500 ? 40 : 100);
export const escalaFotoHist = (a) => (a >= 1950 ? 8 : a >= 1900 ? 12 : 20);
export const ptsAnio = (modo, r, a) => curva(Math.abs(r - a) - 5, modo === "his-fotos" ? escalaFotoHist(a) : escalaSuceso(a));
// total del reto sobre 1000 (los retos antiguos de historia tenían 5 preguntas: se escalan)
export const totalReto = (rondas) => Math.round((rondas.reduce((a, b) => a + b, 0) * 10) / Math.max(1, rondas.length));

// ---------------------------------------------------------------- clasificación: puntos por puesto y temporadas
// Cada reto diario reparte tantos puntos como jugadores haya ese día menos los que te ganan (con 5: 5, 4, 3, 2, 1).
export function puntosDelDia(res) {
  const out = new Map();
  for (const r of res) out.set(r.uid, res.length - res.filter((x) => x.puntos > r.puntos).length);
  return out;
}
// temporadas de 14 días, de lunes a domingo; la primera empieza el 7-12-2026 (antes, pretemporada)
const ANCLA = Date.UTC(2026, 11, 7), DIA_MS = 86400000;
const iso = (ms) => new Date(ms).toISOString().slice(0, 10);
export function temporada(f = hoy()) {
  const k = Math.floor((Date.UTC(+f.slice(0, 4), +f.slice(5, 7) - 1, +f.slice(8, 10)) - ANCLA) / (14 * DIA_MS));
  const ini = ANCLA + k * 14 * DIA_MS;
  return { n: k + 1, nombre: k < 0 ? "Pretemporada" : `Temporada ${k + 1}`, inicio: iso(ini), fin: iso(ini + 13 * DIA_MS),
    dias: Array.from({ length: 14 }, (_, i) => iso(ini + i * DIA_MS)) };
}

// ---------------------------------------------------------------- casillas de puntos y rejilla de desglose
export const tono = (p) => (p >= 90 ? "n4" : p >= 60 ? "n3" : p >= 30 ? "n2" : "n1");
export const cuadro = (p) => (p >= 90 ? "🟩" : p >= 60 ? "🟨" : p >= 30 ? "🟧" : "🟥");
export const clasePts = (p) => (p >= 80 ? "bien" : p >= 40 ? "medio" : "mal");
export function casilla(p, test = false, at = {}) {
  p = Math.round(Number(p)) || 0;
  const [txt, cls, v] = test ? (p > 0 ? ["✓", "n4", 100] : p < 0 ? ["✗", "n1", 100] : ["–", "", 0]) : [p, tono(p), Math.max(0, Math.min(100, p))];
  return h("td", { ...at, class: "nt " + cls, style: `--v:${v}%` }, txt);
}
// filas: [{ nombre, yo, rondas, total?, det? }] · una fila por persona y una columna por pregunta.
// nombres: lista (o promesa) con lo que se preguntaba en cada columna. det: respuesta de cada uno (se ve bajo los puntos).
// mejor: resalta en cada columna la mejor casilla, para comparar de un vistazo.
export function rejilla(filas, { test = false, nombres = null, total = false, mejor = true } = {}) {
  filas = filas.filter((f) => Array.isArray(f.rondas) && f.rondas.length);
  if (!filas.length) return null;
  const n = Math.max(...filas.map((f) => f.rondas.length)), conNombre = filas.some((f) => f.nombre);
  const top = Array.from({ length: n }, (_, i) => Math.max(...filas.map((f) => Number(f.rondas[i]) || 0)));
  const caja = h("div", { class: "pregs" });
  for (let a = 0; a < n; a += 10) {
    const cols = Array.from({ length: Math.min(10, n - a) }, (_, k) => a + k), hueco = Array.from({ length: a ? 10 - cols.length : 0 }, () => h("td"));
    caja.append(h("table", {},
      h("thead", {}, h("tr", {}, conNombre ? h("td", { class: "quien" }) : null,
        cols.map((i) => h("th", { scope: "col", "data-i": i }, i + 1)), hueco.map((x) => x.cloneNode()), total ? h("th", { class: "tot" }, "Total") : null)),
      h("tbody", {}, filas.map((f) => h("tr", { class: f.yo ? "yo" : "" }, conNombre ? h("th", { scope: "row", class: "quien", title: f.nombre }, f.nombre) : null,
        cols.map((i) => {
          if (f.rondas[i] == null) return h("td", { class: "nt", "data-i": i }, "");
          const c = casilla(f.rondas[i], test, { "data-i": i });
          if (mejor && filas.length > 1 && !test && Number(f.rondas[i]) === top[i] && top[i] > 0) c.classList.add("top");
          if (f.det?.[i] != null) { c.textContent = f.det[i]; c.title = `${f.rondas[i]} puntos`; c.classList.add("con-det"); }
          return c;
        }), hueco.map((x) => x.cloneNode()), total ? h("td", { class: "tot" }, fmt.format(f.total ?? totalReto(f.rondas))) : null)))));
  }
  const rotular = (l) => {
    if (!Array.isArray(l) || !l.length) return;
    caja.classList.add("rotulada");
    for (const c of caja.querySelectorAll("thead th[data-i]")) { const t = l[c.dataset.i]; if (t) { c.title = t; c.replaceChildren(h("span", {}, t)); } }
  };
  if (Array.isArray(nombres)) rotular(nombres); else nombres?.then?.(rotular).catch(() => {});
  return caja;
}

// ---------------------------------------------------------------- navegación
// Una sola barra (Inicio, Clasificación, Retos, Perfil) y vistas que se activan por id: vInicio, vGeo, vHis…
const alEntrar = {};
const PESTANA = { inicio: "inicio", geo: "inicio", his: "inicio", extra: "inicio", estudio: "inicio", hjuego: "inicio", juego: "inicio", test: "inicio", resumen: "inicio", marcador: "marcador", retos: "retos", perfil: "perfil" };
export let vistaActual = "inicio";
let guardia = () => true;            // devuelve false si no se puede salir (partida a medias)
export const ponerGuardia = (f) => { guardia = f; };
export const registrar = (v, f) => { alEntrar[v] = f; };
export function ir(v, ...args) {
  vistaActual = v;
  for (const s of document.querySelectorAll(".vista")) s.classList.toggle("activa", s.id === "v" + v[0].toUpperCase() + v.slice(1));
  const p = PESTANA[v] || "inicio";
  for (const b of document.querySelectorAll(".nav button")) b.classList.toggle("activo", b.dataset.ir === p);
  document.body.dataset.vista = v;
  alEntrar[v]?.(...args);
  scrollTo(0, 0);
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-ir]");
  if (!b || b.disabled) return;
  if (!guardia(b.dataset.ir)) return;
  ir(b.dataset.ir);
});

// ---------------------------------------------------------------- diálogos <dialog> con formulario
export function abrirDialogo(d) {
  return new Promise((res) => {
    const f = d.querySelector("form");
    const fin = (v) => { f.removeEventListener("submit", enviar); d.removeEventListener("cancel", cancelar); if (d.open) d.close(v); res(v); };
    const enviar = (e) => { e.preventDefault(); fin(e.submitter?.value || "ok"); };
    const cancelar = (e) => { e.preventDefault(); fin("cancelar"); };
    f.addEventListener("submit", enviar);
    d.addEventListener("cancel", cancelar);
    d.showModal();
  });
}

export async function compartir({ titulo, texto, url }) {
  const datos = { title: titulo, text: texto + (url ? "\n" + url : "") };
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try { await navigator.share(url ? { title: titulo, text: texto, url } : datos); return "compartido"; } catch (e) { if (e.name === "AbortError") return "cancelado"; }
  }
  await navigator.clipboard.writeText(datos.text);
  return "copiado";
}
