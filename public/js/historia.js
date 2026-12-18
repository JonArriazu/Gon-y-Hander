// Historia: retos de Sucesos (efemérides de Wikipedia) y Fotos (fotografía histórica), 10 preguntas cada uno.
// Seguridad: el jugador fija primero sus respuestas (dias/{reto}/envios/{uid}); solo entonces puede leer la solución,
// y las reglas recalculan los puntos al guardar el resultado, así que no se pueden inflar.
import { $, h, fmt, toast, hoy, fechaLarga, MODOS, ptsAnio, totalReto, cuadro, clasePts, rejilla, ir, compartir } from "./comun.js";
import * as ON from "./online.js";
import * as PR from "./progreso.js";

const fmtAnio = (a) => (a < 0 ? `${-a} a. C.` : String(a));
const rango = { min: 1850, max: 2025, ini: 1938 };
let S = null;       // partida en curso: { modo, fecha, reto, resp[], i, duelo }
let ganchos = { alTerminar: null, retar: null, crearDuelo: null, invitar: null, tablaDuelo: null, desgloseHoy: null, pedirCuenta: null };
export const enganchar = (g) => Object.assign(ganchos, g);
const caja = () => $("hjCuerpo");
const cargando = (t = "Cargando…") => h("div", { class: "cargando" }, h("div", { class: "spin" }), t);

export const enCurso = () => !!(S && !S.enviado && S.resp.some((x) => x != null));

// ---------------------------------------------------------------- entrada
export async function abrir(modo, fecha = hoy(), { duelo = null } = {}) {
  S = null;
  ir("hjuego");
  $("hjModo").textContent = MODOS[modo].n;
  $("hjFecha").textContent = fecha === hoy() ? "Hoy" : fechaLarga(fecha);
  caja().replaceChildren(cargando());
  if (!ON.cuenta()) { caja().replaceChildren(ganchos.pedirCuenta?.() || ""); return; }
  try {
    const { db, F, uid } = await ON.conTiempo(ON.conectar());
    const id = `${modo}_${fecha}`;
    let reto = await F.getDoc(F.doc(db, "retos", id));
    if (!reto.exists()) {
      if (modo !== "his-sucesos" || fecha !== hoy()) return caja().replaceChildren(h("p", { class: "vacio" }, "No hay reto para ese día."));
      caja().replaceChildren(cargando("Preparando el reto de hoy…"));
      await generarSucesos(fecha);
      reto = await F.getDoc(F.doc(db, "retos", id));
    }
    const [res, env] = await Promise.all([F.getDoc(F.doc(db, "resultados", `${id}_${uid}`)), F.getDoc(F.doc(db, "dias", id, "envios", uid))]);
    S = { modo, fecha, id, reto: reto.data(), resp: [], i: 0, duelo };
    if (env.exists()) return finalizar(env.data().respuestas, res.exists() ? res.data() : null);
    jugar();
  } catch (e) { console.error(e); caja().replaceChildren(h("p", { class: "vacio" }, "No se pudo cargar el reto. Revisa la conexión."), h("button", { class: "sec", onclick: () => abrir(modo, fecha, { duelo }) }, "Reintentar")); }
}

// ---------------------------------------------------------------- duelos privados: preguntas propias, no cuentan en la clasificación
const azarId = () => Math.random().toString(36).slice(2, 10);
function cabDuelo(modo) { ir("hjuego"); $("hjModo").textContent = MODOS[modo].n; $("hjFecha").textContent = "Duelo"; }
export async function nuevoDuelo(modo) {
  S = null; cabDuelo(modo);
  caja().replaceChildren(cargando("Preparando el duelo…"));
  try {
    const r = modo === "his-sucesos" ? await sucesosAlAzar() : await fotosPasadas();
    S = { modo, id: "duelo-" + azarId(), reto: { items: r.items }, anios: r.anios, creditos: r.creditos || null, resp: [], i: 0, local: true, nuevo: true };
    jugar();
  } catch (e) { console.warn(e); caja().replaceChildren(h("p", { class: "vacio" }, e.message || "No se pudo preparar el duelo."), h("button", { class: "sec", onclick: () => nuevoDuelo(modo) }, "Reintentar")); }
}
export function abrirReto(D, id) {
  S = null; cabDuelo(D.modo);
  S = { modo: D.modo, id: "duelo-" + id, reto: { items: D.reto.items }, anios: D.reto.anios, creditos: D.reto.creditos || null, resp: [], i: 0, local: true, duelo: id };
  jugar();
}
async function sucesosAlAzar() {
  for (let k = 0; k < 4; k++) {
    const d = new Date(Date.UTC(2001, 0, 1 + Math.floor(Math.random() * 365))).toISOString().slice(0, 10).replace("2001", "2000");
    if (d.slice(5) === hoy().slice(5)) continue;
    try { const el = await elegirSucesos(d, { usados: false, semilla: d + azarId() }); return { items: el.map((c) => c.ev), anios: el.map((c) => c.anio) }; } catch { /* otro día */ }
  }
  throw new Error("No se pudo leer Wikipedia. Prueba otra vez.");
}
// fotos apartadas solo para duelos (nunca salen en el reto diario): 10 al azar, repartidas por épocas
let bancoDuelo = null;
async function fotosPasadas() {
  if (!bancoDuelo) {
    const { db, F } = await ON.conectar();
    const d = await F.getDoc(F.doc(db, "duelos_fotos", "banco"));
    if (!d.exists()) throw new Error("No hay fotos para duelos.");
    bancoDuelo = d.data().fotos;
  }
  const mezcla = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const cubos = [[], [], [], []];
  for (const f of mezcla([...bancoDuelo])) cubos[f.anio < 1900 ? 0 : f.anio < 1945 ? 1 : f.anio < 1980 ? 2 : 3].push(f);
  const el = [];
  [2, 2, 3, 3].forEach((n, k) => { for (let i = 0; i < n; i++) { const c = [k, k + 1, k - 1, k + 2, k - 2, k + 3, k - 3].find((x) => x >= 0 && x < 4 && cubos[x].length); if (c != null) el.push(cubos[c].shift()); } });
  mezcla(el);
  return { items: el.map((f) => ({ url: f.url, ubicacion: f.ubicacion })), anios: el.map((f) => f.anio), creditos: el.map((f) => ({ autor: f.autor, licencia: f.licencia, urlFicha: f.urlFicha, titulo: f.titulo })) };
}

// ---------------------------------------------------------------- jugar: una pregunta en cada pantalla
function jugar() {
  const items = S.reto.items, n = items.length, fotos = S.modo === "his-fotos";
  const borrador = PR.leer("borrador-" + S.id, null);
  S.resp = Array.isArray(borrador) && borrador.length === n ? borrador : Array(n).fill(null);
  const pintar = () => {
    const it = items[S.i], i = S.i, r = S.resp[i];
    const puntos = h("div", { class: "pasos" }, items.map((_, k) => h("button", { class: (k === i ? "on " : "") + (S.resp[k] != null ? "hecho" : ""), "aria-label": `Pregunta ${k + 1}`, onclick: () => { leer(); S.i = k; pintar(); } }, k + 1)));
    let entrada;
    if (fotos) {
      const v = r ?? rango.ini;
      const rg = h("input", { type: "range", min: rango.min, max: rango.max, value: v, "aria-label": "Año" });
      const num = h("input", { class: "anio", type: "number", min: rango.min, max: rango.max, value: v, inputmode: "numeric", "aria-label": "Año exacto" });
      rg.oninput = () => { num.value = rg.value; S.resp[i] = +rg.value; };
      num.oninput = () => { if (num.value.length === 4) rg.value = Math.min(rango.max, Math.max(rango.min, +num.value)); };
      num.onchange = () => { num.value = Math.min(rango.max, Math.max(rango.min, Math.round(+num.value || rango.ini))); rg.value = num.value; S.resp[i] = +num.value; };
      entrada = h("div", { class: "deslizador" }, rg, num);
    } else {
      const ac = h("button", { class: "ac" + (r != null && r < 0 ? " on" : ""), type: "button", title: "Antes de Cristo", onclick: () => ac.classList.toggle("on") }, "a. C.");
      const num = h("input", { class: "anio", type: "text", inputmode: "numeric", maxlength: 4, placeholder: "Año", value: r != null ? Math.abs(r) : "", "aria-label": "Año" });
      num.oninput = () => (num.value = num.value.replace(/\D/g, "").slice(0, 4));
      num.onkeydown = (e) => { if (e.key === "Enter") { e.preventDefault(); sig.click(); } };
      entrada = h("div", { class: "entrada" }, num, ac);
      setTimeout(() => num.focus({ preventScroll: true }), 50);
    }
    const leer = () => {
      if (fotos) return;
      const v = entrada.querySelector(".anio").value.trim();
      S.resp[i] = /^\d{1,4}$/.test(v) ? (entrada.querySelector(".ac").classList.contains("on") ? -1 : 1) * parseInt(v, 10) : null;
    };
    if (fotos && S.resp[i] == null) S.resp[i] = rango.ini;
    const ant = h("button", { class: "sec", disabled: i === 0 ? "" : null, onclick: () => { leer(); S.i--; pintar(); } }, "Anterior");
    const ultima = i === n - 1;
    const sig = h("button", { class: "pri", onclick: () => {
      leer(); PR.guardar("borrador-" + S.id, S.resp);
      if (!ultima) { S.i++; return pintar(); }
      const falta = S.resp.findIndex((x) => x == null);
      if (falta >= 0) { toast(`Falta la pregunta ${falta + 1}`); S.i = falta; return pintar(); }
      if (S.resp.some((x) => x > 2100)) return toast("Año fuera de rango");
      enviar();
    } }, ultima ? "Enviar respuestas" : "Siguiente");
    caja().replaceChildren(puntos, h("article", { class: "tarjeta preg" },
      fotos ? [h("div", { class: "foto" }, h("img", { src: it.url, alt: `Foto ${i + 1}`, decoding: "async" })), lugar(it.ubicacion)]
        : h("div", { class: "suceso" + (it.imagen ? "" : " sin-img") }, it.imagen ? h("img", { src: it.imagen, alt: "", loading: "lazy" }) : null, h("p", {}, cap(it.texto))),
      entrada),
    h("div", { class: "acciones" }, ant, sig));
    const pre = items[i + 1]; if (fotos && pre) new Image().src = pre.url;
  };
  pintar();
}
const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const lugar = (u) => u ? h("div", { class: "ubic" }, h("span", { class: "bandera" }, u.bandera || ""), u.ciudad ? `${u.ciudad}, ${u.pais}` : u.pais) : null;

async function enviar() {
  if (S.local) { PR.guardar("borrador-" + S.id, null); return finalizar(S.resp, null); }
  caja().replaceChildren(cargando("Enviando…"));
  const { db, F, uid } = await ON.conectar();
  const ref = F.doc(db, "dias", S.id, "envios", uid);
  try { await F.setDoc(ref, { respuestas: S.resp, uid, ts: F.serverTimestamp() }); }
  catch (e) {
    const env = await F.getDoc(ref).catch(() => null);      // ya enviado desde otro aparato: vale lo guardado
    if (!env?.exists()) { toast("No se pudo enviar: " + (e.code || e.message)); return jugar(); }
    S.resp = env.data().respuestas;
  }
  PR.guardar("borrador-" + S.id, null);
  finalizar(S.resp, null);
}

// ---------------------------------------------------------------- resultado
async function finalizar(resp, guardado) {
  S.enviado = true;
  if (S.local) return finalizarDuelo(resp);
  const { db, F, uid } = await ON.conectar();
  const sol = (await F.getDoc(F.doc(db, "soluciones", S.id))).data();
  const anios = sol.anios, rondas = resp.map((r, i) => ptsAnio(S.modo, r, anios[i])), puntos = totalReto(rondas);
  let cuenta = !!guardado;
  if (!guardado && S.fecha === hoy()) {
    try {
      await F.setDoc(F.doc(db, "resultados", `${S.id}_${uid}`), { modo: S.modo, fecha: S.fecha, uid, nombre: ON.nombre(), puntos, rondas, ts: F.serverTimestamp() });
      cuenta = true; ON.olvidarResultados();
    } catch (e) { console.warn(e); toast("No se pudo guardar el resultado en la clasificación: " + (e.code || e.message)); }
  }
  if (!cuenta) { const a = PR.leer("archivo", {}); a[S.id] = { puntos, rondas }; PR.guardar("archivo", a); }
  if (S.duelo) await ON.responderDuelo(S.duelo, { puntos, rondas, det: resp.map(fmtAnio) });
  ganchos.alTerminar?.(S.modo, S.fecha);
  resultados({ resp, anios, rondas, puntos, sol, cuenta });
}

async function finalizarDuelo(resp) {
  const anios = S.anios, rondas = resp.map((r, i) => ptsAnio(S.modo, r, anios[i])), puntos = totalReto(rondas), det = resp.map(fmtAnio);
  const sol = { anios, items: S.creditos };
  caja().replaceChildren(cargando("Guardando…"));
  if (S.duelo) await ON.responderDuelo(S.duelo, { puntos, rondas, det });
  else if (S.nuevo) S.duelo = await ganchos.crearDuelo?.({ modo: S.modo, cfg: {}, reto: { items: S.reto.items, anios, ...(S.creditos ? { creditos: S.creditos } : {}) }, puntos, rondas, det });
  resultados({ resp, anios, rondas, puntos, sol, cuenta: false });
}

function resultados({ resp, anios, rondas, puntos, sol, cuenta }) {
  const fotos = S.modo === "his-fotos", items = S.reto.items, { modo, fecha, duelo } = S;
  const emojis = rondas.map(cuadro).join("");
  const local = S.local;
  const cab = h("article", { class: "tarjeta marcador-fin" },
    h("p", { class: "etiqueta" }, local ? "Duelo privado · no cuenta" : cuenta ? "Tu resultado" : "Práctica · no cuenta"),
    h("p", { class: "gran-num" }, fmt.format(puntos), h("small", {}, " / 1000")),
    h("div", { class: "cuadros" }, emojis),
    h("div", { class: "acciones centro envolver" },
      local ? (duelo ? h("button", { class: "pri", onclick: () => ganchos.invitar?.(duelo) }, "Invitar a más gente") : null)
        : h("button", { class: "pri", onclick: () => ganchos.retar?.({ modo }) }, "Retar a alguien"),
      local ? h("button", { class: "sec", onclick: () => ir("retos") }, "Mis duelos") : [
        h("button", { class: "sec", onclick: async () => { const r = await compartir({ titulo: "Gon y Hander", texto: `Gon y Hander · Historia ${MODOS[modo].n} ${fecha}\n${emojis} ${puntos}/1000`, url: location.origin }); if (r === "copiado") toast("Copiado"); } }, "Compartir"),
        h("button", { class: "sec", onclick: () => ir("marcador", modo) }, "Clasificación")]));
  const extra = [];
  if (duelo) extra.push(h("div", { id: "hjDuelo" }));
  if (cuenta) extra.push(h("article", { class: "tarjeta" }, h("h3", {}, "Hoy"), h("div", { id: "hjHoy" }, cargando())));
  const tarjetas = items.map((it, i) => {
    const r = resp[i], a = anios[i], dif = Math.abs(r - a), p = rondas[i], s = sol.items?.[i];
    return h("article", { class: "tarjeta sol" },
      h("div", { class: "sol-cab" }, h("span", { class: "num" }, i + 1), h("b", { class: "pts " + clasePts(p) }, p)),
      fotos ? [h("div", { class: "foto" }, h("img", { src: it.url, alt: s?.titulo || "", loading: "lazy" })), lugar(it.ubicacion)]
        : h("div", { class: "suceso" + (it.imagen ? "" : " sin-img") }, it.imagen ? h("img", { src: it.imagen, alt: "", loading: "lazy" }) : null, h("p", {}, cap(it.texto))),
      h("div", { class: "fila-anios" }, h("div", {}, h("small", {}, "Año"), h("b", {}, fmtAnio(a))), h("div", {}, h("small", {}, "Tú"), h("b", { class: "suave" }, fmtAnio(r))),
        h("div", {}, h("small", {}, "Error"), h("b", {}, dif === 0 ? "0" : (r > a ? "+" : "−") + dif))),
      h("div", { class: "barra-pts" }, h("i", { class: clasePts(p), style: `width:${p}%` })),
      fotos && s ? h("p", { class: "credito" }, s.titulo, " · ", s.autor?.replace(/^(.+?)\s+\1$/, "$1"), " · ", s.licencia, " · ", h("a", { href: s.urlFicha, target: "_blank", rel: "noopener" }, "Commons"))
        : it.url ? h("a", { class: "credito", href: it.url, target: "_blank", rel: "noopener" }, "Wikipedia") : null);
  });
  caja().replaceChildren(cab, ...extra, ...tarjetas);
  if (duelo) ganchos.tablaDuelo?.(duelo).then((t) => t && $("hjDuelo")?.replaceChildren(t));
  if (cuenta) ganchos.desgloseHoy?.(modo, fecha).then((t) => $("hjHoy")?.replaceChildren(t || h("p", { class: "vacio" }, "Sin datos.")));
}

// lo que se preguntaba en cada columna del desglose (el año, para quien ya ha jugado)
export async function etiquetas(modo, fecha) {
  try {
    const { db, F } = await ON.conectar();
    const s = await F.getDoc(F.doc(db, "soluciones", `${modo}_${fecha}`));
    return s.exists() ? s.data().anios.map(fmtAnio) : null;
  } catch { return null; }
}
export const formatoAnio = fmtAnio;

// ---------------------------------------------------------------- reto de Sucesos: lo crea el primer jugador del día
async function sha(t) {
  const b = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(t.toLowerCase().replace(/\s+/g, " ").trim()));
  return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, "0")).join("").slice(0, 32);
}
function azar(semilla) { let s = 0; for (const c of semilla) s = (s * 31 + c.charCodeAt(0)) >>> 0; return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
function delata(t, y) {
  if (new RegExp(`(^|\\D)${Math.abs(y)}(\\D|$)`).test(t)) return true;
  for (const n of t.match(/\b\d{3,4}\b/g) || []) if (Math.abs(+n - y) <= 100) return true;
  return /\b(este año|ese mismo año|años? (cincuenta|sesenta|setenta|ochenta|noventa|veinte|treinta|cuarenta))\b/i.test(t);
}
const recortar = (t, n = 230) => (t.length <= n ? t : t.slice(0, t.lastIndexOf(" ", n - 1)).replace(/[,;:]$/, "") + "…");
async function feed(mm, dd) {
  for (const u of [`https://es.wikipedia.org/api/rest_v1/feed/onthisday/events/${mm}/${dd}`, `https://api.wikimedia.org/feed/v1/wikipedia/es/onthisday/events/${mm}/${dd}`]) {
    try { const r = await fetch(u); if (r.ok) { const j = await r.json(); if (j.events?.length) return j.events; } } catch { /* siguiente */ }
  }
  throw new Error("No se pudo leer Wikipedia");
}
const N = 10, PIDE = [2, 2, 2, 4];     // por épocas: antes de 1500, 1500-1799, 1800-1899, desde 1900
async function elegirSucesos(f, { usados: mirarUsados = true, semilla = f } = {}) {
  const { db, F } = await ON.conectar();
  const [, mm, dd] = f.split("-");
  const cands = [];
  for (const e of await feed(mm, dd)) {
    if (!Number.isInteger(e.year) || !e.text || e.year > 2100 || e.year < -5000 || delata(e.text, e.year)) continue;
    const pag = (e.pages || []).find((p) => !/^\d+$/.test(p.title) && !/^(Anexo|Siglo|Años)/i.test(p.titles?.normalized || p.title) && !/\d{3,4}/.test(p.titles?.normalized || p.title))
      || (e.pages || []).find((p) => !/^\d+$/.test(p.title));
    const t0 = e.text.replace(/\s+/g, " ").trim();
    const ev = { texto: recortar(cap(t0)) };
    if (pag?.thumbnail?.source) ev.imagen = pag.thumbnail.source;
    if (pag?.content_urls?.desktop?.page) ev.url = pag.content_urls.desktop.page;
    cands.push({ ev, anio: e.year, h: await sha(e.text) });
  }
  const usados = mirarUsados ? await Promise.all(cands.map((c) => F.getDoc(F.doc(db, "usados", c.h)).then((d) => d.exists()).catch(() => false))) : cands.map(() => false);
  const rnd = azar(semilla);
  const mezclar = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const epoca = (y) => (y < 1500 ? 0 : y < 1800 ? 1 : y < 1900 ? 2 : 3);
  const frescos = cands.filter((_, i) => !usados[i]), viejos = cands.filter((_, i) => usados[i]);
  const cubos = [[], [], [], []];
  for (const c of mezclar(frescos)) cubos[epoca(c.anio)].push(c);
  const elegidos = [];
  let deuda = 0;
  for (let k = 0; k < 4; k++) { const n = PIDE[k] + deuda; const t = cubos[k].splice(0, n); elegidos.push(...t); deuda = n - t.length; }
  for (let k = 2; k >= 0 && deuda > 0; k--) { const t = cubos[k].splice(0, deuda); elegidos.push(...t); deuda -= t.length; }
  if (deuda > 0) elegidos.push(...mezclar(viejos).slice(0, deuda));
  if (elegidos.length < N) throw new Error("No hay suficientes efemérides para hoy");
  elegidos.sort((a, b) => epoca(a.anio) - epoca(b.anio));
  return elegidos;
}
async function generarSucesos(f) {
  const { db, F } = await ON.conectar();
  const elegidos = await elegirSucesos(f);
  const id = `his-sucesos_${f}`, retoRef = F.doc(db, "retos", id), solRef = F.doc(db, "soluciones", id);
  const creado = await F.runTransaction(db, async (tx) => {
    if ((await tx.get(retoRef)).exists()) return false;
    tx.set(retoRef, { items: elegidos.map((c) => c.ev) });
    tx.set(solRef, { anios: elegidos.map((c) => c.anio) });
    return true;
  });
  // los sucesos usados (para no repetirlos otros días) van aparte: en la transacción pasarían del límite de comprobaciones de las reglas
  if (creado) await Promise.all(elegidos.map((c) => F.getDoc(F.doc(db, "usados", c.h))
    .then((d) => d.exists() || F.setDoc(F.doc(db, "usados", c.h), { fecha: f })).catch(() => {})));
}
