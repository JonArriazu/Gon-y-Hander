// Progreso guardado en el navegador: dominio por elemento (repaso espaciado tipo Leitner), historial,
// récords, racha del reto diario, logros y la liga de amigos.
import { PORID, OBJ, temasZona, catsZona } from "./datos.js";

export const PREFIJO = "gyh:";
const P = PREFIJO;
export function leer(k, def) { try { const v = JSON.parse(localStorage.getItem(P + k)); return v ?? def; } catch { return def; } }
export function guardar(k, v) {
  try { localStorage.setItem(P + k, JSON.stringify(v)); } catch { /* sin almacenamiento */ }
  if (alGuardar && SINCRONIZADAS.includes(k)) alGuardar(k);
}
// lo que viaja con la cuenta (el resto son preferencias de este aparato)
export const SINCRONIZADAS = ["st", "hist", "rec", "diario", "diario-irunerria", "diario-aldezaharra", "diario-fotos", "perfil", "rivales", "logros", "mejorRacha", "dianas", "ligas", "desafios", "archivo"];
let alGuardar = null;
export const alCambiar = (f) => { alGuardar = f; };

export const hoy = () => new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Madrid" }).format(new Date()); // AAAA-MM-DD
const DIA = 86400000;
const INTERVALOS = [0, 1, 3, 7, 16, 35];     // días hasta el siguiente repaso según la caja

// ---------------------------------------------------------------- elementos
const ST = leer("st", {});    // id -> { n, ok, u: últimos puntos, c: caja 0-5, prox: timestamp }
export function anotar(id, pts) {             // pts 0-100 (en el test: 100 acierto, 0 fallo)
  const s = ST[id] || { n: 0, ok: 0, c: 0, prox: 0 };
  s.n++; if (pts >= 70) s.ok++;
  s.u = pts;
  s.c = pts >= 85 ? Math.min(5, s.c + 1) : pts >= 50 ? Math.max(1, s.c) : 0;
  s.prox = Date.now() + INTERVALOS[s.c] * DIA;
  ST[id] = s;
  guardar("st", ST);
}
export const estado = (id) => ST[id];
export function pendientes(cats) {             // elementos ya vistos cuyo repaso toca, peor dominados primero
  const ahora = Date.now();
  return Object.entries(ST).filter(([id, s]) => s.prox <= ahora && PORID.has(id) && (!cats || cats.includes(PORID.get(id).cat)))
    .sort((a, b) => a[1].c - b[1].c || a[1].u - b[1].u).map(([id]) => PORID.get(id));
}
export function dominio(cats) {               // { vistos, total, pct } ; pct pondera lo no visto como 0
  let total = 0, vistos = 0, suma = 0;
  for (const c of cats) for (const o of OBJ[c] || []) {
    total++;
    const s = ST[o.id];
    if (s) { vistos++; suma += Math.min(100, (s.c / 4) * 70 + (s.u || 0) * 0.3); }
  }
  return { total, vistos, pct: total ? Math.round(suma / total) : 0 };
}
export const dominioTemas = (z = "nafarroa") => temasZona(z).map((t) => ({ ...t, ...dominio(t.cats) }));
export function peores(n = 12, z = "nafarroa") {
  return Object.entries(ST).filter(([id, s]) => PORID.has(id) && PORID.get(id).zona === z && s.n >= 1 && s.u < 70)
    .sort((a, b) => a[1].c - b[1].c || a[1].u - b[1].u).slice(0, n).map(([id, s]) => ({ o: PORID.get(id), s }));
}

// ---------------------------------------------------------------- partidas, récords y racha
const HIST = leer("hist", []);
export const historial = () => HIST;
export function registrarPartida(p) {        // p: { modo, total, max, cats, semilla, rondas, fecha, z }
  HIST.unshift({ ...p, ts: Date.now() });
  if (HIST.length > 300) HIST.length = 300;
  guardar("hist", HIST);
  const rec = leer("rec", {});
  const clave = claveRecord(p.modo, p.z);
  const mejor = !rec[clave] || p.total > rec[clave].total;
  if (mejor) { rec[clave] = { total: p.total, ts: Date.now() }; guardar("rec", rec); }
  return mejor;
}
export const records = () => leer("rec", {});
// cada zona tiene sus récords (los de Navarra conservan la clave de siempre)
export const claveRecord = (modo, z) => (!z || z === "nafarroa" ? modo : modo + "@" + z);

// reto del día de cada zona: fecha -> { total, rondas } (el de Navarra conserva la clave de siempre)
const claveDiario = (z) => (!z || z === "nafarroa" ? "diario" : "diario-" + z);
export function diario(z) { return leer(claveDiario(z), {}); }
export function guardarDiario(fecha, r, z) { const d = diario(z); d[fecha] = r; guardar(claveDiario(z), d); }
export function racha(z) {
  const d = diario(z);
  let n = 0, f = new Date(hoy() + "T12:00:00");
  if (!d[hoy()]) f = new Date(f.getTime() - DIA);           // si hoy aún no ha jugado, cuenta hasta ayer
  while (d[f.toISOString().slice(0, 10)]) { n++; f = new Date(f.getTime() - DIA); }
  return n;
}

// ---------------------------------------------------------------- perfil y liga de amigos
export const perfil = () => leer("perfil", { nombre: "" });
export const guardarPerfil = (p) => guardar("perfil", { ...p, ts: Date.now() });

const RIV = leer("rivales", {});   // nombre -> { g, p, e, ult: [{ fecha, modo, yo, el }] }
export const rivales = () => Object.entries(RIV).map(([n, r]) => ({ n, ...r })).sort((a, b) => b.g - b.p - (a.g - a.p) || b.g - a.g);
// rondas: { py, pe, pn } = puntos de cada pregunta, míos y del rival, y qué se preguntaba (para enseñarlos en «Últimos duelos»)
export function anotarDuelo(rival, modo, yo, el, clave, rondas = {}) {
  const r = RIV[rival] || { g: 0, p: 0, e: 0, ult: [], claves: [] };
  r.claves = r.claves || [];
  if (clave && r.claves.includes(clave)) return;        // el mismo enlace no suma dos veces
  if (yo > el) r.g++; else if (yo < el) r.p++; else r.e++;
  r.ult.unshift({ fecha: hoy(), ts: Date.now(), modo, yo, el, ...(modo !== "crono" && rondas.py && rondas.pe ? { py: rondas.py, pe: rondas.pe, ...(rondas.pn ? { pn: rondas.pn } : {}) } : {}) });
  r.ult = r.ult.slice(0, 10);
  if (clave) r.claves = [clave, ...r.claves].slice(0, 200);
  RIV[rival] = r;
  guardar("rivales", RIV);
}

// ---------------------------------------------------------------- logros
export const LOGROS = [
  { id: "primera", n: "Primera salida", d: "Termina tu primera partida", ok: (c) => c.partidas >= 1 },
  { id: "diana", n: "Diana", d: "Consigue 100 puntos en una ronda del mapa", ok: (c) => c.dianas >= 1 },
  { id: "pleno", n: "Pleno", d: "Todas las rondas de una partida con 90 o más", ok: (c) => c.plenos >= 1 },
  { id: "racha3", n: "Retén de guardia", d: "Racha de 3 días en el reto diario", ok: (c) => c.racha >= 3 },
  { id: "racha7", n: "Semana completa", d: "Racha de 7 días en el reto diario", ok: (c) => c.racha >= 7 },
  { id: "racha30", n: "Turno de 30 días", d: "Racha de 30 días en el reto diario", ok: (c) => c.racha >= 30 },
  { id: "parques", n: "Toda la red", d: "Localiza con acierto los 19 parques de bomberos", ok: () => OBJ.bomberos.every((o) => (ST[o.id]?.ok || 0) >= 1) },
  { id: "merindades", n: "Cinco merindades", d: "Acierta las 5 merindades", ok: () => OBJ.merindad.every((o) => (ST[o.id]?.ok || 0) >= 1) },
  { id: "test18", n: "Aprobado holgado", d: "Saca 8 o más en un test de 20 preguntas", ok: (c) => c.mejorTest >= 8 },
  { id: "test10", n: "Matrícula", d: "Saca un 10 en un test", ok: (c) => c.mejorTest >= 10 },
  { id: "crono20", n: "Sirena", d: "Acierta 20 en una contrarreloj", ok: (c) => c.mejorCrono >= 20 },
  { id: "duelo", n: "Pique", d: "Gana un duelo a un amigo", ok: (c) => c.duelosGanados >= 1 },
  { id: "duelo10", n: "Jefe de parque", d: "Gana 10 duelos", ok: (c) => c.duelosGanados >= 10 },
  { id: "dominio50", n: "Medio temario", d: "Llega al 50 % de dominio global", ok: (c) => c.dominio >= 50 },
  { id: "dominio80", n: "Listo para el examen", d: "Llega al 80 % de dominio global", ok: (c) => c.dominio >= 80 },
  { id: "municipios", n: "Navarra entera", d: "Acierta al menos una vez los 272 municipios", ok: () => OBJ.municipio.every((o) => (ST[o.id]?.ok || 0) >= 1) },
];
export function contexto() {
  const h = HIST;
  return {
    partidas: h.length,
    dianas: h.reduce((a, p) => a + (p.rondas || []).filter((x) => x === 100).length, 0) + (leer("dianas", 0)),
    plenos: h.filter((p) => p.modo !== "test" && p.modo !== "crono" && p.rondas?.length >= 5 && p.rondas.every((x) => x >= 90)).length,
    racha: Math.max(racha(), leer("mejorRacha", 0)),
    mejorTest: Math.max(0, ...h.filter((p) => p.modo === "test" && p.max >= 20).map((p) => p.nota ?? 0)),
    mejorCrono: Math.max(0, ...h.filter((p) => p.modo === "crono").map((p) => p.aciertos ?? 0)),
    duelosGanados: Object.values(RIV).reduce((a, r) => a + r.g, 0),
    dominio: dominio(catsZona("nafarroa")).pct,
  };
}
export function logrosNuevos() {              // devuelve los recién conseguidos y los marca
  guardar("mejorRacha", Math.max(racha(), leer("mejorRacha", 0)));
  const c = contexto(), hechos = leer("logros", {}), nuevos = [];
  for (const l of LOGROS) if (!hechos[l.id] && l.ok(c)) { hechos[l.id] = Date.now(); nuevos.push(l); }
  if (nuevos.length) guardar("logros", hechos);
  return nuevos;
}
export const logros = () => { const h = leer("logros", {}); return LOGROS.map((l) => ({ ...l, hecho: h[l.id] || 0 })); };

// vuelve a leer lo guardado (tras sincronizar con la cuenta)
export function recargar() {
  for (const k of Object.keys(ST)) delete ST[k];
  Object.assign(ST, leer("st", {}));
  HIST.length = 0; HIST.push(...leer("hist", []));
  for (const k of Object.keys(RIV)) delete RIV[k];
  Object.assign(RIV, leer("rivales", {}));
}

// ---------------------------------------------------------------- copia de seguridad
export function exportar() {
  const o = {};
  for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(P)) o[k] = localStorage.getItem(k); }
  return JSON.stringify(o);
}
export function importar(txt) {
  const o = JSON.parse(txt);
  for (const [k, v] of Object.entries(o)) if (k.startsWith(P)) localStorage.setItem(k, v);
}
