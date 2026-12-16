import { cargar, cargarZona, zonaCargada, D, ZD, ZONAS, OBJ, PORID, CATS, temasZona, catsZona, temaDe, objetivosDe, fmt, fmt1, nombreMun, cargarFotos, fotosCargadas } from "./datos.js";
import { crearMapa, CAPAS, capasPorDefecto } from "./mapa.js";
import { puntuar, caja, cercano, dentro } from "./geometria.js";
import { sembrado, nuevaSemilla, ponderado, barajar, elegir } from "./azar.js";
import { crearTest } from "./preguntas.js";
import * as PR from "./progreso.js";
import { crearEnlace, leerEnlace, claveReto } from "./reto.js";
import { ir as irC, registrar, vistaActual, compartir, hoy as hoyC } from "./comun.js";
import * as ON from "./online.js";
import { pulla } from "./pullas.js";

const $ = (id) => document.getElementById(id);
const h = (tag, attrs = {}, ...hijos) => {
  const e = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === "class") e.className = v; else if (k.startsWith("on")) e.addEventListener(k.slice(2), v); else if (v != null && v !== false) e.setAttribute(k, v);
  }
  for (const x of hijos.flat()) if (x != null && x !== false) e.append(x.nodeType ? x : String(x));
  return e;
};
const NOMBRE_MODO = { localiza: "Kokatu", test: "Test tipo examen", crono: "Contrarreloj", repaso: "Repaso inteligente", diario: "Reto del día", fotos: "Fotos" };
// reto de fotos: es un «reto del día» (m: "diario") con fo: 1; se guarda y se sube aparte, como si fuera otra zona («fotos»)
const zReto = (cfg) => (cfg.fo ? "fotos" : cfg.z || "nafarroa");
const nombreModo = (cfg) => (cfg.fo ? "Reto de fotos" : NOMBRE_MODO[cfg.m]);
async function prepararFotos() {
  if (fotosCargadas()) return true;
  toast("Cargando las fotos…", 5000);
  try { await cargarFotos(); toast("Listo", 600); return true; } catch { toast("No se pudieron cargar las fotos. Revisa la conexión."); return false; }
}
const cuadro = (p) => (p >= 90 ? "🟩" : p >= 60 ? "🟨" : p >= 30 ? "🟧" : "🟥");
const clasePts = (p) => (p >= 80 ? "bien" : p >= 40 ? "medio" : "mal");
const fmtKm = (km) => (km < 0.1 ? `${fmt.format(Math.round(km * 1000))} m` : km < 1 ? `${fmt.format(Math.round(km * 1000 / 10) * 10)} m` : `${fmt1.format(km)} km`);

let toastT = 0;
function toast(txt, ms = 2400) { const t = $("toast"); t.textContent = txt; t.classList.add("ver"); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove("ver"), ms); }

// ====================================================================== arranque
// Zona de juego (Nafarroa, Iruñerria o Alde Zaharra): cada una con su mapa, sus temas y sus puntuaciones
let zona = ZONAS[PR.leer("zona", "nafarroa")] ? PR.leer("zona", "nafarroa") : "nafarroa";
const todas = (z = zona) => catsZona(z);
// niveles de dificultad (acumulativos: cada uno incluye los anteriores)
const NIVELES = { facil: "Fácil", inter: "Intermedio", dificil: "Difícil", experto: "Experto" };
const ORDEN_NIVEL = Object.keys(NIVELES);
// nivel del reto del día según el día de la semana (getDay: 0 = domingo)
const NIVEL_DIA = ["inter", "facil", "inter", "experto", "dificil", "dificil", "inter"];
const nivelDelDia = (f) => NIVEL_DIA[new Date(f + "T12:00:00").getDay()];
const versionZona = (z) => (z === "nafarroa" ? D.version : ZD[z]?.version);
const sufijo = (base, z) => (z === "nafarroa" ? base : base + "-" + z);      // claves guardadas por zona
const ayudasDe = (z) => PR.leer(sufijo("capas", z), capasPorDefecto(z));
const temasGuardados = (z) => new Set(PR.leer(sufijo("temas", z), temasZona(z).map((t) => t.id)).filter((id) => temasZona(z).some((t) => t.id === id)));
const estudioGuardado = (z) => new Set(PR.leer(sufijo("estudioTemas", z), [z === "nafarroa" ? "t24" : temasZona(z)[0].id]));
const nombreZona = (z) => (z && z !== "nafarroa" ? ZONAS[z].n : "");

let mapa;
const mapas = {};
let ayudas = ayudasDe(zona);

// con cuenta de Google, trae lo de otros aparatos mientras cargan los datos del mapa
const sincInicial = ON.cuenta() ? ON.sincronizar().catch(() => false) : null;
try {
  await cargar();
  if (zona !== "nafarroa") await cargarZona(zona).catch(() => { zona = "nafarroa"; ayudas = ayudasDe(zona); });
  if (sincInicial) await Promise.race([sincInicial, new Promise((r) => setTimeout(r, 2500))]);
}
catch (e) { document.querySelector("main").innerHTML = `<p class="tarjeta">No se pudieron cargar los datos del mapa: ${e.message}</p>`; throw e; }

function mapaDe(z) {
  return (mapas[z] ||= crearMapa($("cajaJuego"), { alTocar: (x, y) => tocar(x, y), zona: z }));
}
mapa = mapaDe(zona);
mapa.capas(ayudas);

// cambia de zona: carga sus datos si hace falta y pone su mapa donde estaba el anterior
async function cambiarZona(z, repintar = true, ver = true) {
  if (z === zona && mapa.zona === z) return true;
  if (!zonaCargada(z)) {
    toast(`Cargando ${ZONAS[z].n}…`, 5000);
    try { await cargarZona(z); } catch { toast("No se pudo cargar la zona. Revisa la conexión."); return false; }
    toast(ZONAS[z].n, 800);
  }
  zona = z; PR.guardar("zona", z);
  const padre = mapa.svg.parentElement;
  mapa.svg.remove();
  mapa = mapaDe(z);
  if (padre) { padre.prepend(mapa.svg); if (ver) requestAnimationFrame(() => mapa.verTodo(false)); }
  ayudas = ayudasDe(z);
  mapa.capas(ayudas);
  for (const p of document.querySelectorAll(".capas-pop")) p.hidden = true;
  cfgTemas = temasGuardados(z);
  estudioTemas = estudioGuardado(z); estudioSel = null; $("eFicha").hidden = true; $("eBuscar").value = "";
  pintarZonas();
  if (repintar && vistaActual === "extra") pintarInicio();
  if (repintar && vistaActual === "estudio") entrarEstudio();
  return true;
}
function pintarZonas() {
  for (const caja of [$("zonasInicio"), $("zonasEstudio")]) {
    caja.replaceChildren(...Object.values(ZONAS).map((Z) => h("button", { type: "button", class: Z.id === zona ? "on" : "", "aria-pressed": Z.id === zona ? "true" : "false", onclick: () => cambiarZona(Z.id) },
      h("b", {}, Z.n))));
  }
  document.body.dataset.zona = zona;
  document.querySelector('[data-modo="test"]').hidden = zona !== "nafarroa";       // el test es del temario de Navarra
  $("tituloDominio").textContent = zona === "nafarroa" ? "Tu dominio del temario" : `Tu dominio de ${ZONAS[zona].n}`;
  $("eBuscar").placeholder = { nafarroa: "Buscar río, parque, municipio…", irunerria: "Buscar barrio, pueblo, sitio…", aldezaharra: "Buscar calle, plaza, bar…" }[zona];
}
if ("serviceWorker" in navigator && location.protocol === "https:") {
  // si había una versión anterior y llega una nueva, recarga para usarla (salvo en mitad de una partida)
  const habia = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (habia && !(J && !J.fin) && !T) location.reload();
  });
  navigator.serviceWorker.register("sw.js").catch(() => {});
}

// ====================================================================== navegación
let pestana = "geo";          // de dónde viene la partida: ficha de Geografía o modos extra
function ir(v, ...a) { salirPantallaCompleta(); irC(v, ...a); }
registrar("extra", () => { pestana = "extra"; pintarInicio(); });
registrar("estudio", () => entrarEstudio());
export function guardia() {
  if (J && !J.fin && vistaActual === "juego" && !confirm("¿Abandonar la partida en curso?")) return false;
  if (T && vistaActual === "test" && T.resp.length && !confirm("¿Abandonar el test?")) return false;
  volverZona(); J = null; T = null; pararCrono(); return true;
}
function moverMapa(destino, ver = true) {
  $(destino).prepend(mapa.svg);       // primero, para que controles y textos queden por encima
  if (ver) requestAnimationFrame(() => mapa.verTodo(false));
}

// controles del mapa (zoom y capas) — hay uno en cada vista con mapa
for (const ctrl of document.querySelectorAll(".mapa-ctrl")) {
  ctrl.addEventListener("click", (e) => {
    const b = e.target.closest("button"); if (!b) return;
    const z = b.dataset.z;
    if (z === "in") mapa.zoom(1 / 1.5); else if (z === "out") mapa.zoom(1.5); else if (z === "todo") mapa.verTodo();
    else if (z === "capas") { const pop = ctrl.parentElement.querySelector(".capas-pop"); pop.hidden = !pop.hidden; if (!pop.hidden) pintarCapas(pop); }
  });
}
function pintarCapas(pop) {
  const fijas = J && (J.cfg.m === "diario" || J.rival);
  pop.replaceChildren(...Object.entries(CAPAS[zona]).map(([k, v]) => h("label", {},
    h("input", { type: "checkbox", checked: ayudas[k] ? "" : null, disabled: fijas ? "" : null, onchange: (e) => { ayudas[k] = e.target.checked; PR.guardar(sufijo("capas", zona), ayudas); aplicarCapas(); } }), v.n)),
  h("p", {}, fijas ? "En el reto del día y en los duelos las ayudas son iguales para todos." : "Las capas que darían la respuesta se ocultan solas."));
}
// modo Fotos: mapa sencillo, igual para todos (sin relieve; ríos, embalses, carreteras, límites y ciudades).
// En las rondas de ríos no se dibujan los ríos, que serían la respuesta.
const CAPAS_FOTO = { relieve: false, municipios: true, merindades: false, rios: true, carreteras: true, tren: false, referencias: true };
function aplicarCapas() {
  const o = J && !J.revelado ? J.objetivos[J.i] : null;
  if (J?.cfg.c?.includes("foto")) {
    mapa.capas(CAPAS_FOTO, o?.k === "rio" ? ["rio"] : []);
    return mapa.ocultarReferencia(null);
  }
  const estado = J && (J.cfg.m === "diario" || J.rival) ? capasPorDefecto(zona) : ayudas;
  mapa.capas(estado, o ? [o.cat] : []);
  mapa.ocultarReferencia(o && o.cat === "municipio" ? o.m : null);
}

// ====================================================================== pantalla completa
// Botones [data-pc]: ponen a pantalla completa la tarjeta o la vista que los contiene (en el juego, mapa + pregunta + botones).
// Donde el navegador no deja (iPhone), la vista ocupa toda la ventana con CSS.
const ICO_PC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5"/></svg>';
const ICO_PC_SALIR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 4v5H4M20 9h-5V4M15 20v-5h5M4 15h5v5"/></svg>';
let pcEl = null;
const pcNativa = () => document.fullscreenElement || document.webkitFullscreenElement || null;
function pantallaCompleta(el) {
  if (pcEl) salirPantallaCompleta();
  pcEl = el;
  el.classList.add("pc-activa"); document.body.classList.add("pc-abierta");
  el.append($("toast"));                 // si no, los avisos quedarían fuera de la pantalla completa
  const pedir = el.requestFullscreen || el.webkitRequestFullscreen;
  if (pedir && (document.fullscreenEnabled || document.webkitFullscreenEnabled)) {
    try { pedir.call(el, { navigationUI: "hide" })?.catch?.(() => {}); } catch {}
  }
  marcarPc();
}
function salirPantallaCompleta() {
  if (!pcEl) return;
  const el = pcEl; pcEl = null;
  el.classList.remove("pc-activa"); document.body.classList.remove("pc-abierta");
  document.body.append($("toast"));
  if (pcNativa()) { try { (document.exitFullscreen || document.webkitExitFullscreen).call(document)?.catch?.(() => {}); } catch {} }
  marcarPc();
}
function marcarPc(repintar = true) {
  for (const b of document.querySelectorAll("[data-pc]")) {
    const on = !!pcEl && pcEl.contains(b);
    b.innerHTML = on ? ICO_PC_SALIR : ICO_PC;
    b.setAttribute("aria-pressed", on ? "true" : "false");
    b.title = on ? "Salir de pantalla completa" : "Pantalla completa";
    b.setAttribute("aria-label", b.title);
  }
  // la gráfica de la temporada se dibuja con el ancho que tiene: se repinta al cambiar de tamaño
}
marcarPc(false);
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-pc]"); if (!b) return;
  if (pcEl && pcEl.contains(b)) salirPantallaCompleta(); else pantallaCompleta(b.closest(".tarjeta, .vista"));
});
for (const ev of ["fullscreenchange", "webkitfullscreenchange"]) document.addEventListener(ev, () => { if (!pcNativa() && pcEl) salirPantallaCompleta(); });
document.addEventListener("keydown", (e) => { if (e.key === "Escape" && pcEl && !pcNativa() && !document.querySelector("dialog[open]")) salirPantallaCompleta(); });

// ====================================================================== diálogos
// Se atiende el envío del formulario (síncrono) en lugar del evento "close", que algunos navegadores retrasan.
function abrirDialogo(d) {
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

// ====================================================================== perfil
async function pedirNombre() {
  const p = PR.perfil();
  if (p.nombre) return p.nombre;
  const d = $("dlgNombre"); $("nNombre").value = "";
  const r = await abrirDialogo(d);
  const n = $("nNombre").value.trim();
  if (r !== "ok" || !n) return null;
  PR.guardarPerfil({ ...p, nombre: n });
  return n;
}

// ====================================================================== PUNTUACIONES PREGUNTA A PREGUNTA
// Una fila por persona y una columna por pregunta: cada casilla lleva su puntuación y se rellena en proporción.
// filas: [{ nombre, yo, rondas }]; test: las rondas valen 1 (acierto), 0 (en blanco) o -1 (fallo).
// nombres: lista (o promesa de ella) con lo que había que ubicar en cada pregunta: es la cabecera de su columna.
// Sin nombres (test, o reto que aún no has jugado) las columnas van numeradas.
const tono = (p) => (p >= 90 ? "n4" : p >= 60 ? "n3" : p >= 30 ? "n2" : "n1");
function casilla(p, test = false, at = {}) {
  p = Math.round(Number(p)) || 0;
  const [txt, cls, v] = test ? (p > 0 ? ["✓", "n4", 100] : p < 0 ? ["✗", "n1", 100] : ["–", "", 0]) : [p, tono(p), Math.max(0, Math.min(100, p))];
  return h("td", { ...at, class: "nt " + cls, style: `--v:${v}%` }, txt);
}
function rejilla(filas, { test = false, nombres = null } = {}) {
  filas = filas.filter((f) => Array.isArray(f.rondas) && f.rondas.length);
  if (!filas.length) return null;
  const n = Math.max(...filas.map((f) => f.rondas.length)), conNombre = filas.some((f) => f.nombre);
  const caja = h("div", { class: "pregs" });
  for (let a = 0; a < n; a += 10) {       // de diez en diez, para que quepa en el móvil
    const cols = Array.from({ length: Math.min(10, n - a) }, (_, k) => a + k), hueco = Array.from({ length: a ? 10 - cols.length : 0 }, () => h("td"));
    caja.append(h("table", {},
      h("thead", {}, h("tr", {}, conNombre ? h("td", { class: "quien" }) : null,
        cols.map((i) => h("th", { scope: "col", "data-i": i }, i + 1)), hueco.map((x) => x.cloneNode()))),
      h("tbody", {}, filas.map((f) => h("tr", { class: f.yo ? "yo" : "" }, conNombre ? h("th", { scope: "row", class: "quien", title: f.nombre }, f.nombre) : null,
        cols.map((i) => (f.rondas[i] == null ? h("td", { class: "nt", "data-i": i }, "") : casilla(f.rondas[i], test, { "data-i": i }))), hueco.map((x) => x.cloneNode()))))));
  }
  const rotular = (l) => {
    if (!Array.isArray(l) || !l.length) return;
    caja.classList.add("rotulada");
    for (const c of caja.querySelectorAll("thead th")) { const t = l[c.dataset.i]; if (t) { c.title = t; c.replaceChildren(h("span", {}, t)); } }
  };
  if (Array.isArray(nombres)) rotular(nombres); else nombres?.then(rotular).catch(() => {});
  return caja;
}
// qué se preguntaba en el reto del día (solo se enseña a quien ya lo ha jugado)
async function nombresDiario(f = PR.hoy(), tipo = "mapa") {
  const clave = tipo === "fotos" ? "nombresFotos" : "nombresDia";
  const g = PR.leer(clave, null);          // se guardan para no volver a cargar los tres mapas
  if (g?.f === f) return g.l;
  const l = await nombresDe(tipo === "fotos" ? cfgFotos(f) : cfgDiario(f));
  if (l && f === PR.hoy()) PR.guardar(clave, { f, l });
  return l;
}
// qué se preguntaba en una partida de mapa, a partir de su semilla
async function nombresDe(cfg) {
  if (cfg.m === "test" || cfg.m === "crono") return null;
  if (cfg.c?.includes("foto")) { try { await cargarFotos(); } catch { return null; } return elegirObjetivos(cfg, cfg.n).map((o) => o.n); }
  try { await Promise.all((cfg.x ? Object.keys(ZONAS) : [cfg.z || "nafarroa"]).filter((z) => !zonaCargada(z)).map(cargarZona)); } catch { return null; }
  return elegirObjetivos(cfg, cfg.n).map((o) => o.n);
}
// duelo ya jugado: mis puntos y los del rival, pregunta a pregunta (la contrarreloj no tiene preguntas emparejadas)
const rejillaDuelo = (m, rival, mias, suyas, nombres = null) => (m === "crono" || !mias?.length || !suyas?.length ? null
  : rejilla([{ nombre: "Tú", yo: true, rondas: mias }, { nombre: rival, rondas: suyas }], { test: m === "test", nombres }));

// ====================================================================== PRACTICAR
function pintarInicio() {
  const pend = PR.pendientes(todas()).length;
  $("repasoTxt").textContent = pend ? `Tienes ${pend} elementos pendientes de repaso hoy.` : "Lo que fallas vuelve hasta que lo domines.";

  $("resumenTemas").replaceChildren(...PR.dominioTemas(zona).map((t) => barraTema(t)));
  ON.subir();
}
function barraTema(t, grande = false) {
  const pista = h("div", { class: "pista" }, h("i", { style: `width:${t.pct}%;background-position:${100 - t.pct}% 0` }));
  if (!grande) return h("div", { class: "barra-tema", title: `${t.t}: ${t.vistos}/${t.total} vistos` }, h("span", {}, t.corto), pista, h("b", {}, t.pct + "%"));
  return h("div", { class: "barra-tema" },
    h("div", { class: "fila-tema" }, h("span", {}, h("b", {}, t.n), " ", h("small", { class: "suave" }, `${t.t} · ${t.vistos}/${t.total} vistos`)), h("b", {}, t.pct + "%")),
    pista,
    h("div", { class: "mini-acc" },
      h("button", { class: "enlace", onclick: () => empezar({ m: "localiza", c: t.cats, s: nuevaSemilla(), n: 10, nv: "experto", z: t.z }) }, "Mapa"),
      t.z === "nafarroa" ? h("button", { class: "enlace", onclick: () => empezar({ m: "test", c: t.cats, s: nuevaSemilla(), n: 20 }) }, "Test") : null,
      h("button", { class: "enlace", onclick: async () => { if (!(await cambiarZona(t.z, false))) return; ir("estudio"); estudioTemas = new Set([t.id]); pintarEstudio(); } }, "Estudiar")));
}
for (const b of document.querySelectorAll("[data-modo]")) b.onclick = () => b.dataset.modo === "repaso" ? empezarRepaso() : abrirConfig(b.dataset.modo);

// ====================================================================== configuración de partida
let cfgTemas = temasGuardados(zona);
function abrirConfig(modo) {
  const TEMAS = temasZona(zona), nav = zona === "nafarroa";
  const d = $("dlgConfig");
  $("cTitulo").textContent = NOMBRE_MODO[modo] + (nav || modo === "fotos" ? "" : " · " + ZONAS[zona].n);
  $("cDesc").textContent = { localiza: "Te damos un nombre y lo sitúas en el mapa. Puntos según la distancia.", test: "Preguntas generadas con los datos oficiales. Acierto +1, fallo −⅓, en blanco 0.", crono: "Tienes 90 segundos. Cada toque cuenta: 70 puntos o más es acierto.", fotos: "Te enseñamos una foto de un lugar de Navarra y lo sitúas en el mapa. Puntos según la distancia." }[modo];
  $("cRondasCaja").hidden = modo !== "localiza" && modo !== "fotos";
  $("cTemasCaja").hidden = modo === "fotos";
  $("cPregCaja").hidden = modo !== "test";
  $("cRelojCaja").hidden = modo !== "test";
  $("cNivelCaja").hidden = modo === "test";
  $("cNivel").value = NIVELES[PR.leer("nivel", "inter")] ? PR.leer("nivel", "inter") : "inter";
  const pintar = () => $("cTemas").replaceChildren(...TEMAS.map((t) => h("button", { type: "button", class: "chip" + (cfgTemas.has(t.id) ? " on" : ""), onclick: () => { cfgTemas.has(t.id) ? cfgTemas.delete(t.id) : cfgTemas.add(t.id); pintar(); } }, t.corto, nav ? h("small", {}, t.t.replace("Tema ", "T")) : null)));
  pintar();
  $("cTodos").onclick = () => { cfgTemas = new Set(TEMAS.map((t) => t.id)); pintar(); };
  $("cNinguno").onclick = () => { cfgTemas = new Set(); pintar(); };
  abrirDialogo(d).then((v) => {
    if (v !== "ok") return;
    if (modo === "fotos") { PR.guardar("nivel", $("cNivel").value); return empezar({ m: "fotos", c: ["foto"], s: nuevaSemilla(), n: +$("cRondas").value, nv: $("cNivel").value, z: "nafarroa" }); }
    if (!cfgTemas.size) return toast("Elige al menos un tema");
    PR.guardar(sufijo("temas", zona), [...cfgTemas]);
    const cats = TEMAS.filter((t) => cfgTemas.has(t.id)).flatMap((t) => t.cats);
    const base = { m: modo, c: cats, s: nuevaSemilla(), v: versionZona(zona), z: zona };
    if (modo !== "test") PR.guardar("nivel", $("cNivel").value);
    if (modo === "localiza") empezar({ ...base, n: +$("cRondas").value, nv: $("cNivel").value });
    else if (modo === "test") empezar({ ...base, n: +$("cPreg").value, reloj: $("cReloj").checked ? 1 : 0 });
    else empezar({ ...base, n: 0, nv: $("cNivel").value });
  });
}
// reto del día: uno solo para todos, con rondas de las tres zonas (x: 1 = partida mezclada).
// Se guarda y se sube como el de siempre (claves y liga de Navarra), así que hay un único reto y una única liga.
const cfgDiario = (f = PR.hoy()) => ({ m: "diario", c: ["*"], s: "dia-" + f, n: 10, nv: nivelDelDia(f), v: versionZona("nafarroa"), f, z: "nafarroa", x: 1 });
// reto de fotos: 10 fotos de toda Navarra, del mismo nivel que el reto del día
const cfgFotos = (f = PR.hoy()) => ({ m: "diario", fo: 1, c: ["foto"], s: "fotos-" + f, n: 10, nv: nivelDelDia(f), f, z: "nafarroa" });
// rondas de cada zona en una partida mezclada (en este orden: de lo grande a lo pequeño)
const REPARTO_MIX = { nafarroa: 0.4, irunerria: 0.3, aldezaharra: 0.3 };
async function cargarTodas() {
  const faltan = Object.keys(ZONAS).filter((z) => !zonaCargada(z));
  if (!faltan.length) return true;
  toast("Cargando los mapas…", 5000);
  try { await Promise.all(faltan.map(cargarZona)); toast("Listo", 600); return true; }
  catch { toast("No se pudieron cargar los mapas. Revisa la conexión."); return false; }
}

// ====================================================================== niveles (acumulativos: cada uno incluye los anteriores)
// Nivel de cada ubicación (1 fácil … 4 experto) según lo conocida que es dentro de su categoría:
// se ordena por fama (y, a igual fama, por población, tamaño o altitud) y se reparte por percentiles
// (15 % fácil, hasta 40 % intermedio, hasta 70 % difícil, el resto experto). Lo muy famoso nunca baja de cierto nivel.
function nivelDe(o) {
  if (o.nivel) return o.nivel;
  const lista = OBJ[o.cat], n = lista.length;
  const sec = (x) => x.p ?? x.ha ?? x.km ?? x.mw ?? (typeof x.z === "number" ? x.z : 0);
  const orden = [...lista].sort((a, b) => (b.fama ?? 1) - (a.fama ?? 1) || sec(b) - sec(a));
  for (let i = 0; i < n; ) {
    let j = i;   // grupo de empatados: todos reciben el puesto medio
    while (j + 1 < n && (orden[j + 1].fama ?? 1) === (orden[i].fama ?? 1) && sec(orden[j + 1]) === sec(orden[i])) j++;
    const p = ((i + j) / 2 + 1) / n;
    for (let k = i; k <= j; k++) {
      const x = orden[k], f = x.fama ?? 1;
      let nv = p <= 0.15 ? 1 : p <= 0.4 ? 2 : p <= 0.7 ? 3 : 4;
      if (n <= 5 || f >= 4) nv = 1; else if (f >= 2.5) nv = Math.min(nv, 2); else if (f >= 1.5) nv = Math.min(nv, 3);
      x.nivel = nv;
    }
    i = j + 1;
  }
  return o.nivel;
}

// ====================================================================== selección de objetivos (determinista con semilla)
function elegirObjetivos(cfg, cuantos) {
  if (cfg.x) {        // mezclada: cada zona aporta su parte, con su propia semilla
    const zs = Object.keys(REPARTO_MIX), out = [];
    let resto = cuantos;
    zs.forEach((z, i) => {
      const k = i === zs.length - 1 ? resto : Math.round(cuantos * REPARTO_MIX[z]);
      resto -= k;
      out.push(...elegirObjetivos({ ...cfg, x: 0, z, c: todas(z), s: cfg.s + "|" + z }, k));
    });
    return out;
  }
  const r = sembrado(cfg.s + "|" + cfg.m);
  const tope = ORDEN_NIVEL.indexOf(cfg.nv) + 1;       // 0 = partida antigua («normal» u «opositor»)
  const exp = tope ? 0.5 : cfg.nv === "opositor" ? 0.45 : 1.35;
  // ubicaciones de una categoría que entran en el nivel (si ninguna llega, las más fáciles que haya)
  const delNivel = (cat) => {
    if (!tope) return OBJ[cat];
    const min = Math.min(...OBJ[cat].map(nivelDe));
    return OBJ[cat].filter((o) => nivelDe(o) <= Math.max(tope, min));
  };
  const usados = new Set(), munis = new Set(), out = [];
  // reparte las rondas entre temas para que haya variedad
  // fotos: se van alternando pueblos, monumentos, lugares emblemáticos, montes y ríos
  const temas = cfg.c.includes("foto") ? ["pueblo", "monumento", "lugar", "monte", "rio"].map((k) => ({ cats: ["foto"], k })) : temasZona(cfg.z || "nafarroa").map((t) => ({ ...t, cats: t.cats.filter((c) => cfg.c.includes(c) && OBJ[c]?.length) })).filter((t) => t.cats.length);
  let orden = barajar(r, temas);
  for (let k = 0; out.length < cuantos && k < cuantos * 30; k++) {
    if (k % orden.length === 0 && k) orden = barajar(r, temas);
    const t = orden[k % orden.length];
    const cat = elegir(r, t.cats);
    let pool = delNivel(cat).filter((o) => !usados.has(o.id) && (!t.k || o.k === t.k));
    if (cat === "foto") { const otros = pool.filter((o) => !munis.has(o.mun)); if (otros.length) pool = otros; }   // fotos de sitios distintos
    if (!pool.length) continue;
    const o = ponderado(r, pool, (x) => Math.pow(x.fama || 1, exp));
    usados.add(o.id); munis.add(o.mun); out.push(o);
  }
  return out;
}

// ====================================================================== PARTIDA EN EL MAPA (localiza, diario, repaso, contrarreloj)
let J = null;   // { cfg, objetivos, i, pts:[], res:[], pin, xy, revelado, fin, rival }
let T = null;   // estado del test

async function empezar(cfg, rival = null, duelo = null) {
  if (cfg.m === "diario" && !ON.cuenta()) { toast("Entra con tu cuenta para jugar el reto del día", 3500); return ir("perfil"); }
  // la partida se juega en el mapa de su zona (el test, siempre en el de Navarra)
  cfg = { ...cfg, z: cfg.m === "test" ? "nafarroa" : cfg.z || "nafarroa" };
  if (cfg.x && cfg.m !== "test") { if (!(await cargarTodas())) return; }
  else if ((cfg.z !== zona || mapa.zona !== zona) && !(await cambiarZona(cfg.z, false))) return;
  if (cfg.m === "test") return empezarTest(cfg, rival, duelo);
  if (cfg.c?.includes("foto") && !(await prepararFotos())) return;
  if (cfg.m === "diario" && cfg.f === PR.hoy() && PR.diario(zReto(cfg))[cfg.f] && !rival) return toast("Ya has jugado el reto de hoy");
  pestana = cfg.m === "diario" ? "geo" : "extra";
  const crono = cfg.m === "crono";
  J = { cfg, objetivos: cfg.objetivos || elegirObjetivos(cfg, crono ? 150 : cfg.n), i: 0, pts: [], res: [], pin: null, xy: null, revelado: false, fin: false, rival, duelo, zonaPrevia: zona };
  if (cfg.x) cambiarZona(J.objetivos[0].zona, false, false);
  ir("juego");
  moverMapa("cajaJuego", crono);      // la vista de cada ronda la pone ronda()
  $("jMax").textContent = crono ? "pts" : `/ ${fmt.format(J.objetivos.length * 100)}`;
  $("jCrono").hidden = !crono;
  $("jAccion").hidden = crono;
  $("jAyuda").textContent = crono ? "¡Rápido! Un toque = una respuesta." : "Toca el mapa para poner la chincheta. Arrastra para moverte; rueda o pellizca para hacer zoom.";
  for (const p of document.querySelectorAll(".capas-pop")) p.hidden = true;
  $("cajaJuego").classList.toggle("mapa-sencillo", !!cfg.c?.includes("foto"));
  ronda();
  if (crono) iniciarCrono(90);
}
function ronda() {
  const o = J.objetivos[J.i];
  J.pin = null; J.xy = null; J.revelado = false;
  if (J.cfg.x && o.zona !== zona) cambiarZona(o.zona, false, false);    // ya cargada: cambia en el acto
  mapa.limpiar();
  aplicarCapas();
  if (J.cfg.m !== "crono") verInicio(o.cat);
  const crono = J.cfg.m === "crono";
  $("jRonda").textContent = crono ? `Acertadas: ${J.res.filter((x) => x.pts >= 70).length}` : `${nombreModo(J.cfg)} · ronda ${J.i + 1} de ${J.objetivos.length}` + (J.cfg.x ? " · " + ZONAS[o.zona].n : "");
  const esFoto = o.cat === "foto";
  $("jObjetivo").textContent = esFoto ? "¿Dónde se hizo esta foto?" : o.n;
  mostrarFoto(esFoto ? o : null);
  const sig = J.objetivos[J.i + 1];
  if (sig?.foto) new Image().src = sig.foto.u;      // la siguiente foto se va cargando
  const cat = $("jCat"); cat.textContent = CATS[o.cat].n + (o.sub && o.cat !== "municipio" && o.cat !== "poligono" ? "" : "");
  cat.style.setProperty("--c", CATS[o.cat].c);
  $("jPuntos").textContent = fmt.format(J.pts.reduce((a, b) => a + b, 0));
  $("jResultado").hidden = true;
  $("jAccion").textContent = "Confirmar"; $("jAccion").disabled = true;
}
// foto de la ronda (modo Fotos): pequeña en una esquina del mapa; al tocarla se amplía
function mostrarFoto(o) {
  const fig = $("jFoto"), img = $("jFotoImg");
  fig.hidden = !o; fig.classList.remove("grande", "mini");
  if (!$("visor").hidden) cerrarVisor();
  $("jFotoBtn").setAttribute("aria-label", "Ampliar la foto");
  if (!o) return;
  fig.classList.add("cargando");
  img.onload = () => fig.classList.remove("cargando");
  img.onerror = () => { fig.classList.remove("cargando"); $("jFotoPie").textContent = "No se pudo cargar la foto. Revisa la conexión."; };
  img.src = o.foto.u;
  $("jFotoPie").textContent = `Foto: ${o.foto.a}${o.foto.l ? " · " + o.foto.l : ""}`;
}
$("jFotoBtn").onclick = () => {
  const fig = $("jFoto"), grande = fig.classList.toggle("grande");
  $("jFotoBtn").setAttribute("aria-label", grande ? "Reducir la foto" : "Ampliar la foto");
};
// ----- visor de la foto a pantalla completa: rueda, pellizco o doble toque para el zoom; arrastrar para moverse
const VS = { s: 1, x: 0, y: 0, min: 1, punteros: new Map(), pell: null, arr: null, o: null };
function abrirVisor() {
  const o = J?.objetivos[J.i]; if (!o?.foto) return;
  const v = $("visor"), img = $("visorImg");
  VS.o = o;
  v.hidden = false;
  $("visorPie").textContent = `Foto: ${o.foto.a}${o.foto.l ? " · " + o.foto.l : ""} · rueda o pellizca para acercar, arrastra para moverte`;
  // más resolución que la de la ronda: Commons solo sirve anchos estándar (1920, 1280…); si la original es más pequeña, la de 960
  const tallas = o.foto.u.includes("/960px-") ? ["1920", "1280"].map((w) => o.foto.u.replace("/960px-", `/${w}px-`)).concat(o.foto.u) : [o.foto.u];
  img.onerror = () => { const i = tallas.indexOf(img.src); if (i >= 0 && i < tallas.length - 1) img.src = tallas[i + 1]; };
  img.onload = () => encajarVisor();
  img.src = tallas[0];
  if (img.complete && img.naturalWidth) encajarVisor();
  $("visorCerrar").focus({ preventScroll: true });
}
function cerrarVisor() { $("visor").hidden = true; VS.punteros.clear(); VS.pell = VS.arr = null; }
function encajarVisor() {           // la foto entera, centrada
  const v = $("visor"), img = $("visorImg"), W = v.clientWidth, H = v.clientHeight;
  const iw = img.naturalWidth || 1, ih = img.naturalHeight || 1;
  VS.min = Math.min(W / iw, H / ih); VS.s = VS.min;
  VS.x = (W - iw * VS.s) / 2; VS.y = (H - ih * VS.s) / 2;
  pintarVisor();
}
function pintarVisor() {
  const v = $("visor"), img = $("visorImg"), W = v.clientWidth, H = v.clientHeight;
  const w = img.naturalWidth * VS.s, h = img.naturalHeight * VS.s;
  // que no se escape: si cabe, centrada; si no, sin dejar huecos
  VS.x = w <= W ? (W - w) / 2 : Math.min(0, Math.max(W - w, VS.x));
  VS.y = h <= H ? (H - h) / 2 : Math.min(0, Math.max(H - h, VS.y));
  img.style.transform = `translate(${VS.x}px, ${VS.y}px) scale(${VS.s})`;
}
function zoomVisor(f, cx, cy) {
  const s = Math.min(VS.min * 8, Math.max(VS.min, VS.s * f));
  VS.x = cx - ((cx - VS.x) * s) / VS.s; VS.y = cy - ((cy - VS.y) * s) / VS.s; VS.s = s;
  pintarVisor();
}
{
  const v = $("visor"), centro = () => [v.clientWidth / 2, v.clientHeight / 2];
  $("jFotoLupa").onclick = (e) => { e.stopPropagation(); abrirVisor(); };
  $("visorCerrar").onclick = cerrarVisor;
  $("visorMas").onclick = () => zoomVisor(1.6, ...centro());
  $("visorMenos").onclick = () => zoomVisor(1 / 1.6, ...centro());
  v.addEventListener("wheel", (e) => { e.preventDefault(); zoomVisor(Math.pow(1.0018, -Math.max(-300, Math.min(300, e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY))), e.clientX, e.clientY); }, { passive: false });
  v.addEventListener("dblclick", (e) => { if (e.target.closest("button")) return; VS.s > VS.min * 1.05 ? encajarVisor() : zoomVisor(2.5, e.clientX, e.clientY); });
  v.addEventListener("pointerdown", (e) => {
    if (e.target.closest("button")) return;
    try { v.setPointerCapture(e.pointerId); } catch { /* sin captura */ }
    VS.punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (VS.punteros.size === 1) VS.arr = { x: e.clientX, y: e.clientY, ox: VS.x, oy: VS.y };
    if (VS.punteros.size === 2) { const [a, b] = [...VS.punteros.values()]; VS.pell = { d: Math.hypot(a.x - b.x, a.y - b.y), s: VS.s }; VS.arr = null; }
  });
  v.addEventListener("pointermove", (e) => {
    if (!VS.punteros.has(e.pointerId)) return;
    VS.punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (VS.pell && VS.punteros.size === 2) {
      const [a, b] = [...VS.punteros.values()];
      zoomVisor((VS.pell.s * Math.hypot(a.x - b.x, a.y - b.y)) / Math.max(1, VS.pell.d) / VS.s, (a.x + b.x) / 2, (a.y + b.y) / 2);
    } else if (VS.arr) { VS.x = VS.arr.ox + e.clientX - VS.arr.x; VS.y = VS.arr.oy + e.clientY - VS.arr.y; pintarVisor(); }
  });
  const soltar = (e) => {
    VS.punteros.delete(e.pointerId);
    if (VS.punteros.size < 2) VS.pell = null;
    if (VS.punteros.size === 1) { const p = [...VS.punteros.values()][0]; VS.arr = { x: p.x, y: p.y, ox: VS.x, oy: VS.y }; }
    if (!VS.punteros.size) VS.arr = null;
  };
  for (const t of ["pointerup", "pointercancel", "lostpointercapture"]) v.addEventListener(t, soltar);
  addEventListener("resize", () => { if (!v.hidden) encajarVisor(); });
  document.addEventListener("keydown", (e) => { if (e.key === "Escape" && !v.hidden) { e.stopImmediatePropagation(); cerrarVisor(); } }, true);
}

// vista de partida de cada ronda: en Iruñerria y el Casco, lo que ocupan los de esa categoría (los barrios,
// en la ciudad; los pueblos, en toda la comarca); en Navarra, todo el mapa como siempre
const cajasCat = {};
function verInicio(cat) {
  if (zona === "nafarroa") return mapa.verTodo();
  const k = zona + ":" + cat;
  if (!cajasCat[k]) {
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (const o of OBJ[cat] || []) { const c = caja(o); x0 = Math.min(x0, c[0]); y0 = Math.min(y0, c[1]); x1 = Math.max(x1, c[2]); y1 = Math.max(y1, c[3]); }
    const m = Math.max(x1 - x0, y1 - y0) * 0.08;
    cajasCat[k] = { x: x0 - m, y: y0 - m, w: x1 - x0 + 2 * m, h: y1 - y0 + 2 * m };
  }
  mapa.irA(cajasCat[k]);
}
function tocar(x, y) {
  if (vistaActual === "estudio") return tocarEstudio(x, y);
  if (!J || J.revelado || J.fin) return;
  if (J.cfg.m === "crono") { J.xy = [x, y]; return confirmar(); }
  mapa.g.marcas.replaceChildren();
  J.pin = mapa.pin(x, y); J.xy = [x, y];
  $("jAccion").disabled = false;
}
$("jAccion").onclick = () => {
  if (!J) return;
  if (!J.revelado) return confirmar();
  siguiente();
};
document.addEventListener("keydown", (e) => {
  if (vistaActual === "juego" && J && e.key === "Enter" && !$("jAccion").disabled && !$("jAccion").hidden) { e.preventDefault(); $("jAccion").click(); }
  if (vistaActual === "test" && T) {
    const k = "abcd".indexOf(e.key.toLowerCase());
    if (k >= 0 && !T.respondida) responder(k);
    else if ((e.key === "Enter" || e.key === " ") && T.respondida) { e.preventDefault(); $("tSiguiente").click(); }
  }
});
function confirmar() {
  const o = J.objetivos[J.i], [x, y] = J.xy;
  const r = puntuar(o, x, y);
  J.revelado = true;
  J.pts.push(r.pts); J.res.push({ id: o.id, ...r });
  if (o.cat !== "foto") PR.anotar(o.id, r.pts);       // las fotos no entran en el repaso del temario
  $("jFoto").classList.remove("grande"); $("jFoto").classList.add("mini");     // que no tape la respuesta
  aplicarCapas();
  const gr = mapa.dibujarObjetivo(o, mapa.g.resalte, { clase: "sel objetivo", etiqueta: true });
  if (J.cfg.m === "crono") {
    if (!J.pin) J.pin = mapa.pin(x, y);
    $("jPuntos").textContent = fmt.format(J.pts.reduce((a, b) => a + b, 0));
    $("jRonda").textContent = `Acertadas: ${J.res.filter((q) => q.pts >= 70).length}`;
    toast(`${r.pts >= 70 ? "✓" : "✗"} ${o.n}: ${r.pts}%`, 700);
    setTimeout(() => { if (J && !J.fin) { J.i++; if (J.i >= J.objetivos.length) return terminar(); ronda(); } }, 650);
    return;
  }
  if (!r.exacto || r.km > 0) mapa.union(x, y, r.nx, r.ny);
  const [x0, y0, x1, y1] = caja(o);
  mapa.encuadrar([Math.min(x0, x), Math.min(y0, y), Math.max(x1, x), Math.max(y1, y)], 0.2, 150);
  $("jPuntos").textContent = fmt.format(J.pts.reduce((a, b) => a + b, 0));
  const fallo = r.exacto ? "¡Exacto!" : `A ${fmtKm(r.km)}`;
  const tocado = r.exacto ? null : municipioEnLeyenda(x, y);
  $("jResultado").replaceChildren(
    h("div", { class: "res-cab" }, h("span", { class: "res-pts " + clasePts(r.pts) }, `${r.pts}%`), h("b", {}, fallo), tocado ? h("span", { class: "suave" }, `· tocaste en ${tocado}`) : null),
    o.foto ? h("p", { class: "foto-nombre" }, h("b", {}, o.n)) : null,
    h("p", { class: "pulla" }, pulla(r.pts)),
    h("ul", {}, (o.ficha || []).map((l) => h("li", {}, l))),
    o.foto ? h("p", { class: "foto-credito" }, `Foto: ${o.foto.a}${o.foto.l ? " · " + o.foto.l : ""} · `, h("a", { href: o.foto.p, target: "_blank", rel: "noopener" }, "Wikimedia Commons")) : null);
  $("jResultado").hidden = false;
  $("jAccion").textContent = J.i + 1 >= J.objetivos.length ? "Ver resultado" : "Siguiente";
  $("jAccion").disabled = false;
  $("jAccion").focus({ preventScroll: true });
}
// dónde ha caído un toque: municipio (Navarra), barrio o municipio (Iruñerria), calle o plaza (Casco Viejo)
function municipioEnLeyenda(x, y) {
  if (zona === "nafarroa") {
    for (const m of D.territorios) if (dentro(x, y, m.r)) return m.n;
    return null;
  }
  if (zona === "irunerria") {
    for (const o of OBJ.barrio || []) if (o.g.t === "area" && dentro(x, y, o.g.r)) return o.n;
    for (const o of OBJ.muni || []) if (dentro(x, y, o.g.r)) return o.n;
    return null;
  }
  let mejor = null, md = 0.25;              // a menos de 25 m
  for (const o of [...(OBJ.plaza || []), ...(OBJ.calle || [])]) {
    const G = o.g;
    const d = G.t === "area" ? (dentro(x, y, G.r) ? 0 : cercano(x, y, G.r, true).d) : G.t === "linea" ? cercano(x, y, G.l).d : Math.hypot(x - G.x, y - G.y);
    if (d < md) { md = d; mejor = o; }
  }
  return mejor?.n ?? null;
}
function siguiente() {
  J.i++;
  if (J.i >= J.objetivos.length) return terminar();
  ronda();
}
$("jSalir").onclick = () => { if (J && !J.fin && J.pts.length && !confirm("¿Abandonar la partida?")) return; volverZona(); J = null; pararCrono(); ir(pestana); };
// tras una partida mezclada, el mapa vuelve a la zona que tenía elegida el jugador
function volverZona() { if (J?.cfg.x && J.zonaPrevia && J.zonaPrevia !== zona) cambiarZona(J.zonaPrevia, false); }

// ----- contrarreloj
let cronoT = 0;
function iniciarCrono(seg) {
  const fin = performance.now() + seg * 1000, barra = $("jCrono").firstElementChild;
  const paso = () => {
    const quedan = Math.max(0, fin - performance.now());
    barra.style.transform = `scaleX(${quedan / (seg * 1000)})`;
    barra.style.background = quedan < 10000 ? "var(--rojo)" : "var(--ambar)";
    if (quedan <= 0) return terminar();
    cronoT = requestAnimationFrame(paso);
  };
  cronoT = requestAnimationFrame(paso);
}
function pararCrono() { cancelAnimationFrame(cronoT); }

// ====================================================================== REPASO
function empezarRepaso() {
  let pend = PR.pendientes(todas());
  const vistos = new Set(pend.map((o) => o.id));
  if (pend.length < 10) {    // completa con elementos importantes aún no vistos
    const nuevos = barajar(Math.random, objetivosDe(todas()).filter((o) => !PR.estado(o.id) && !vistos.has(o.id) && o.fama >= 2));
    pend = pend.concat(nuevos.slice(0, 10 - pend.length));
  }
  if (!pend.length) return toast("¡No tienes nada pendiente! Juega para descubrir más.");
  const objetivos = pend.slice(0, 10);
  // los que tienen área o punto se juegan en el mapa
  empezar({ m: "repaso", c: todas(), s: nuevaSemilla(), n: objetivos.length, objetivos, z: zona });
}

// ====================================================================== TEST
function empezarTest(cfg, rival = null, duelo = null) {
  const r = sembrado(cfg.s + "|test");
  const qs = crearTest(r, cfg.c, cfg.n);
  if (qs.length < Math.min(5, cfg.n)) return toast("Con esos temas no hay suficientes preguntas; añade alguno más.");
  T = { cfg, qs, i: 0, resp: [], rival, duelo, t0: Date.now(), limite: cfg.reloj ? qs.length * 60000 : 0 };
  J = null;
  ir("test");
  moverMapa("cajaTest");
  mapa.capas({ relieve: true, referencias: true });
  preguntaTest();
  if (T.limite) relojTest();
}
function relojTest() {
  const paso = () => {
    if (!T || T.terminado) return;
    const quedan = Math.max(0, T.limite - (Date.now() - T.t0));
    const m = Math.floor(quedan / 60000), s = Math.floor((quedan % 60000) / 1000);
    $("tReloj").hidden = false; $("tReloj").textContent = `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
    if (quedan <= 0) return terminarTest();
    setTimeout(paso, 500);
  };
  paso();
}
function preguntaTest() {
  const q = T.qs[T.i];
  T.respondida = false;
  $("tNum").textContent = `Pregunta ${T.i + 1} de ${T.qs.length}`;
  const obj = q.ver ? PORID.get(q.ver) : null;
  const tema = obj ? temaDe(obj.cat) : null;
  $("tTema").textContent = tema ? `${tema.t} · ${tema.n}` : "";
  $("tTema").style.setProperty("--c", obj ? CATS[obj.cat].c : "var(--ambar)");
  $("tPregunta").textContent = q.q;
  $("tOpciones").replaceChildren(...q.opts.map((t, k) => h("button", { class: "opcion", onclick: () => responder(k) }, h("span", { class: "letra" }, "ABCD"[k]), h("span", {}, t))));
  $("tExp").hidden = true;
  $("tSiguiente").hidden = true;
  $("tBlanco").hidden = false;
  marcadorTest();
  // el mapa se muestra antes de responder solo si la pregunta trata de lo resaltado
  mapa.limpiar();
  $("cajaTest").hidden = !q.mapa;
  if (q.mapa && obj) mostrarEnMapa(obj, false);
}
function mostrarEnMapa(o, etiqueta, extra) {
  requestAnimationFrame(() => {
    mapa.limpiar();
    mapa.dibujarObjetivo(o, mapa.g.resalte, { clase: "sel", etiqueta });
    let [x0, y0, x1, y1] = caja(o);
    if (extra) { mapa.dibujarObjetivo(extra, mapa.g.estudio, { color: "#e8b04b", etiqueta: true, fino: true }); const c = caja(extra); x0 = Math.min(x0, c[0]); y0 = Math.min(y0, c[1]); x1 = Math.max(x1, c[2]); y1 = Math.max(y1, c[3]); }
    const w = x1 - x0, hgt = y1 - y0;
    mapa.encuadrar([x0, y0, x1, y1], 0.35, Math.max(260, Math.min(D.w, Math.max(w, hgt) * 1.4)));
  });
}
function responder(k) {
  if (!T || T.respondida) return;
  const q = T.qs[T.i];
  T.respondida = true;
  T.resp[T.i] = k;
  const botones = [...$("tOpciones").children];
  botones.forEach((b, i) => { b.disabled = true; if (i === q.ok) b.classList.add("ok"); else if (i === k) b.classList.add("ko"); });
  const bien = k === q.ok, blanco = k == null;
  if (q.ver && !blanco) PR.anotar(q.ver, bien ? 100 : 0);
  $("tExp").replaceChildren(h("b", { class: blanco ? "suave" : bien ? "bien" : "mal" }, blanco ? "En blanco. " : bien ? "¡Correcto! " : "Incorrecto. "), q.exp || "");
  $("tExp").hidden = false;
  $("tBlanco").hidden = true;
  $("tSiguiente").hidden = false;
  $("tSiguiente").textContent = T.i + 1 >= T.qs.length ? "Ver resultado" : "Siguiente";
  $("tSiguiente").focus({ preventScroll: true });
  marcadorTest();
  const o = q.ver ? PORID.get(q.ver) : null;
  if (o) { $("cajaTest").hidden = false; mostrarEnMapa(o, true, q.ver2 ? PORID.get(q.ver2) : null); }
}
function marcadorTest() {
  const ac = T.resp.filter((r, i) => r === T.qs[i].ok).length, fa = T.resp.filter((r, i) => r != null && r !== T.qs[i].ok).length;
  $("tAciertos").textContent = `${ac} ✓`; $("tFallos").textContent = `${fa} ✗`;
}
$("tBlanco").onclick = () => { if (T && !T.respondida) { T.resp[T.i] = null; responder(null); } };
$("tSiguiente").onclick = () => { if (!T) return; T.i++; if (T.i >= T.qs.length) return terminarTest(); preguntaTest(); };
$("tSalir").onclick = () => { if (T && T.resp.length && !confirm("¿Abandonar el test?")) return; T = null; ir(pestana); };

function notaTest() {
  const n = T.qs.length;
  const ac = T.qs.filter((q, i) => T.resp[i] === q.ok).length;
  const fa = T.qs.filter((q, i) => T.resp[i] != null && T.resp[i] !== q.ok).length;
  const neta = Math.max(0, ac - fa / 3);
  return { n, ac, fa, bl: n - ac - fa, neta, nota: Math.round((neta / n) * 100) / 10 };
}
function terminarTest() {
  if (!T || T.terminado) return;
  T.terminado = true;
  const r = notaTest();
  const total = Math.round(r.neta * 100) / 100;
  const puntos = T.qs.map((q, i) => (T.resp[i] === q.ok ? 1 : T.resp[i] == null ? 0 : -1));
  if (T.duelo) ON.responderDuelo(T.duelo, { puntos: r.nota, rondas: puntos });
  PR.registrarPartida({ modo: "test", total: r.nota, max: r.n, nota: r.nota, cats: T.cfg.c, semilla: T.cfg.s, rondas: puntos });
  resumen({
    modo: "test", cfg: T.cfg, titulo: `${r.ac} aciertos, ${r.fa} fallos, ${r.bl} en blanco`, total: r.nota, totalTxt: fmt1.format(r.nota),
    nota: `Nota sobre 10 (acierto +1, fallo −⅓). En el examen real, el bloque de territorio vale 20 puntos: con este rendimiento sacarías ${fmt1.format((r.neta / r.n) * 20)}.`,
    rondas: puntos.map((p, i) => ({ etq: i + 1, v: p > 0 ? "✓" : p < 0 ? "✗" : "–", cls: p > 0 ? "bien" : p < 0 ? "mal" : "suave" })),
    emojis: puntos.map((p) => (p > 0 ? "🟩" : p < 0 ? "🟥" : "⬜")).join(""),
    resultado: { t: r.nota, p: puntos }, rival: T.rival, duelo: T.duelo,
    fallos: T.qs.filter((q, i) => T.resp[i] !== q.ok).map((q) => ({ t: q.q, s: "Respuesta: " + q.opts[q.ok] })),
  });
  T = null;
}

// ====================================================================== FIN DE PARTIDA DE MAPA
function terminar() {
  if (!J || J.fin) return;
  J.fin = true;
  pararCrono();
  volverZona();
  const total = J.pts.reduce((a, b) => a + b, 0);
  const crono = J.cfg.m === "crono";
  const aciertos = J.res.filter((x) => x.pts >= 70).length;
  const z = zReto(J.cfg);
  const kms = J.res.map((r) => Math.round(r.km * 100) / 100);
  const modoDia = z === "fotos" ? "geo-fotos" : "geo-mapa";
  if (J.cfg.m === "diario" && J.cfg.f === PR.hoy() && !PR.diario(z)[J.cfg.f] && ON.cuenta()) {
    PR.guardarDiario(J.cfg.f, { total, rondas: J.pts }, z);
    ON.subirResultado({ modo: modoDia, fecha: J.cfg.f, puntos: total, rondas: J.pts, respuestas: kms });
    J.cuenta = true;
  } else if (J.cfg.m === "diario" && J.cfg.f < PR.hoy()) {
    const a = PR.leer("archivo", {}); a[modoDia + "_" + J.cfg.f] = { puntos: total, rondas: J.pts }; PR.guardar("archivo", a);
  }
  if (J.duelo) ON.responderDuelo(J.duelo, { puntos: total, rondas: J.pts, det: kms.map((k) => fmtKm(k)) });
  else if (J.cfg.dn) {          // duelo nuevo: se crea con mi resultado y sale el enlace
    const cfg = { ...J.cfg }; delete cfg.dn;
    J.dueloP = ganchos.crearDuelo?.({ modo: modoDia, cfg, puntos: total, rondas: J.pts, det: kms.map((k) => fmtKm(k)) });
  }
  ganchos.alTerminar?.();
  const record = J.cfg.m === "repaso" ? false : PR.registrarPartida({ modo: J.cfg.m, total, max: J.pts.length * 100, cats: J.cfg.c, semilla: J.cfg.s, rondas: J.pts, aciertos, z });
  const jugados = J.res.map((r) => PORID.get(r.id));
  // porcentaje: la misma puntuación (cada ronda vale 100) sobre el máximo posible
  const pctTotal = Math.round(total / Math.max(1, J.pts.length)), media = Math.round(total / Math.max(1, J.res.length));
  resumen({
    modo: J.cfg.m, cfg: J.cfg, titulo: crono ? `${aciertos} aciertos en 90 segundos` : `${J.pts.filter((p) => p >= 90).length} de ${J.pts.length} casi perfectas`,
    total, totalTxt: crono ? fmt.format(total) : pctTotal + "%", record, pct: crono ? media : pctTotal,
    nombres: crono ? null : jugados.map((o) => o.n),
    nota: crono ? `${J.res.length} respuestas · ${media}% de media` : `${fmt.format(total)} de ${fmt.format(J.pts.length * 100)} puntos`,
    rondas: J.pts.map((p, i) => ({ etq: jugados[i].n.length > 14 ? jugados[i].n.slice(0, 13) + "…" : jugados[i].n, v: p + "%", cls: clasePts(p) })),
    emojis: J.pts.map(cuadro).join(""),
    resultado: { t: total, p: J.pts }, rival: J.rival, duelo: J.duelo, dueloP: J.dueloP, cuenta: J.cuenta, kms,
    fallos: J.res.filter((r) => r.pts < 70).map((r) => { const o = PORID.get(r.id); return { t: o.n, s: `${CATS[o.cat].n} · fallaste por ${fmtKm(r.km)} · ${(o.ficha || [])[0] || ""}` }; }),
  });
}

// ====================================================================== RESUMEN, COMPARTIR Y DUELOS
let ultimo = null;
function resumen(R) {
  ultimo = R;
  ir("resumen");
  const delDia = R.modo === "diario" && R.cfg.f;
  $("rVolver").onclick = () => (delDia ? ir("marcador", R.cfg.fo ? "geo-fotos" : "geo-mapa") : R.modo === "diario" ? ir("retos") : ir(pestana));
  $("rVolver").textContent = delDia ? "Clasificación" : R.modo === "diario" ? "Mis duelos" : "Volver";
  $("rModo").textContent = nombreModo(R.cfg) + (nombreZona(R.cfg.z) && !R.cfg.c?.includes("foto") ? " · " + nombreZona(R.cfg.z) : "") + (NIVELES[R.cfg.nv] ? " · " + NIVELES[R.cfg.nv] : "") + (R.modo === "diario" ? " · " + (R.cfg.f || "duelo") : "");
  $("rTitulo").textContent = R.titulo;
  $("rTotal").textContent = R.totalTxt + (R.modo === "test" ? " / 10" : "");
  $("rNota").textContent = R.nota + (R.record ? " · ¡Nuevo récord personal!" : "");
  $("rPulla").textContent = R.pct != null ? pulla(R.pct) : "";
  $("rPulla").hidden = R.pct == null;
  $("rRondas").replaceChildren(...R.rondas.map((x) => h("div", { class: "ronda" }, h("b", { class: x.cls }, x.v), h("small", { class: "suave" }, x.etq))));
  // duelo: comparación con quien retó
  const caja = $("rDuelo"); caja.replaceChildren();
  if (R.dueloP) R.dueloP.then((id) => { if (!id) return; R.duelo = id; ganchos.tablaDuelo?.(id).then((t) => t && caja.replaceChildren(t)); });
  if (R.duelo) { caja.append(h("p", { class: "vacio" }, "Cargando el reto…")); setTimeout(() => ganchos.tablaDuelo?.(R.duelo).then((t) => t && caja.replaceChildren(t)), 1200); }
  $("rHoyCaja").hidden = !R.cuenta;
  if (R.cuenta) { $("rHoy").replaceChildren(h("p", { class: "vacio" }, "Cargando…")); setTimeout(() => ganchos.desgloseHoy?.(R.cfg.fo ? "geo-fotos" : "geo-mapa", R.cfg.f).then((t) => $("rHoy").replaceChildren(t || "")), 1500); }
  if (R.rival) {
    const yo = PR.perfil().nombre || "Tú", el = R.rival.r;
    const mio = R.resultado.t, suyo = el.t;
    const res = mio > suyo ? "¡Ganas!" : mio < suyo ? `Gana ${el.j}` : "Empate";
    PR.anotarDuelo(el.j, R.modo, mio, suyo, claveReto(R.rival), { py: R.resultado.p, pe: el.p, pn: R.nombres });
    if (R.rival.d && !R.rival.o) ON.responderDuelo(R.rival.d, { m: R.modo, t: mio, p: R.resultado.p });
    const filas = (R.modo !== "crono") ? R.rondas.map((x, i) => h("tr", {}, casilla(R.resultado.p[i], R.modo === "test"), h("td", {}, x.etq), el.p?.[i] == null ? h("td", {}, "–") : casilla(el.p[i], R.modo === "test"))) : [];
    caja.append(h("div", { class: "duelo" },
      h("div", { class: "duelo-cab" }, h("div", {}, yo, h("div", { class: "tot" }, fmtTotal(R.modo, mio))), h("span", { class: "vs" }, "VS"), h("div", {}, el.j, h("div", { class: "tot" }, fmtTotal(R.modo, suyo)))),
      h("div", { class: "duelo-veredicto " + (mio > suyo ? "bien" : mio < suyo ? "mal" : "medio") }, res),
      filas.length ? h("table", {}, h("tbody", {}, filas)) : null));
  }
  const nuevos = PR.logrosNuevos();
  $("rLogros").replaceChildren(...nuevos.map((l) => h("span", { class: "logro-nuevo" }, "🏅 ", l.n)));
  $("rCompartir").textContent = R.rival ? `Enviar mi resultado a ${R.rival.r.j}` : R.modo === "diario" && !R.cfg.f ? "Invitar a más gente" : "Retar a alguien";
  $("rCompartir").hidden = R.modo === "repaso";
  $("rFallosCaja").hidden = !R.fallos.length;
  $("rFallos").replaceChildren(...R.fallos.slice(0, 20).map((f) => h("li", {}, h("b", {}, f.t), h("small", {}, f.s))));
}
const fmtTotal = (modo, t) => (modo === "test" ? fmt1.format(t) : fmt.format(t));

$("rCompartir").onclick = async () => {
  const R = ultimo; if (!R) return;
  if (R.modo === "diario" && !R.cfg.f && ON.cuenta()) return R.duelo ? ganchos.invitar?.(R.duelo) : toast("Creando el duelo…");
  if (R.modo === "diario" && ON.cuenta()) return ganchos.retar?.({ modo: R.cfg.fo ? "geo-fotos" : "geo-mapa" });
  if (ON.cuenta() && !R.rival) {
    const z0 = R.cfg.z || "nafarroa";
    const cfg = { m: R.cfg.m, c: R.cfg.x || R.cfg.c[0] === "*" || R.cfg.c.length === todas(z0).length ? ["*"] : R.cfg.c, s: R.cfg.s, n: R.cfg.n, nv: R.cfg.nv, v: versionZona(z0), f: R.cfg.f, reloj: R.cfg.reloj, z: z0, x: R.cfg.x, fo: R.cfg.fo };
    for (const k of Object.keys(cfg)) if (cfg[k] == null) delete cfg[k];
    return ganchos.retar?.({ modo: R.modo === "diario" ? (R.cfg.fo ? "geo-fotos" : "geo-mapa") : "geo-" + R.modo, cfg, puntos: R.resultado.t, rondas: R.resultado.p, det: R.kms?.map((k) => fmtKm(k)) || null });
  }
  const nombre = await pedirNombre(); if (!nombre) return;
  const z = R.cfg.z || "nafarroa";
  const partida = { m: R.cfg.m, c: R.cfg.x || R.cfg.c[0] === "*" || R.cfg.c.length === todas(z).length ? ["*"] : R.cfg.c, s: R.cfg.s, n: R.cfg.n, nv: R.cfg.nv, v: versionZona(z), f: R.cfg.f, reloj: R.cfg.reloj };
  if (z !== "nafarroa") partida.z = z;
  if (R.cfg.x) partida.x = 1;
  if (R.cfg.fo) partida.fo = 1;
  const res = { j: nombre, ...R.resultado, f: PR.hoy() };
  if (!R.rival) {     // reto nuevo: las respuestas llegarán solas por internet
    R.d = R.d || ON.nuevoIdDuelo();
    partida.d = R.d;
    ON.recordarDuelo({ d: R.d, m: R.cfg.m, s: R.cfg.s, t: R.resultado.t, z, pn: R.nombres || null });
  }
  const url = crearEnlace(partida, res, R.rival ? R.rival.r : null);
  const nz = nombreZona(z) ? nombreZona(z) + " · " : "";
  const cab = R.modo === "diario" ? `Nonafarroa · ${R.cfg.fo ? "reto de fotos" : nz + "reto"} del ${R.cfg.f}` : `Nonafarroa · ${nz}${NOMBRE_MODO[R.modo]}`;
  const txt = R.rival
    ? `${cab}\n${nombre} ${fmtTotal(R.modo, R.resultado.t)} vs ${R.rival.r.j} ${fmtTotal(R.modo, R.rival.r.t)}\n${R.emojis}`
    : `${cab}\n${R.emojis} ${R.totalTxt}${R.modo === "test" ? "/10" : ""}\n¿Me superas?`;
  const r = await compartir({ titulo: "Nonafarroa", texto: txt, url });
  if (r === "copiado") toast("Enlace copiado: pégalo en WhatsApp o donde quieras");
};
$("rOtra").onclick = () => {
  const R = ultimo; if (!R) return ir("extra");
  if (R.modo === "diario") { ir("extra"); return abrirConfig(R.cfg.fo ? "fotos" : "localiza"); }
  if (R.modo === "repaso") return empezarRepaso();
  empezar({ ...R.cfg, s: nuevaSemilla(), objetivos: undefined });
};
// ----- enlace de reto entrante
export async function revisarEnlace() {
  const r = leerEnlace();
  if (!r) return;
  history.replaceState(null, "", location.pathname + location.search);
  if (r.error) return toast(r.error, 4000);
  r.z = ZONAS[r.z] ? r.z : "nafarroa";
  if (r.c?.[0] === "*") r.c = todas(r.z);
  try { await cargarZona(r.z); } catch { return toast("Necesitas conexión para abrir este reto", 3500); }
  const nz = nombreZona(r.z) ? " · " + nombreZona(r.z) : "";
  const yo = PR.perfil().nombre;
  const d = $("dlgReto");
  // respuesta a un reto mío: solo hay que mostrar el resultado
  if (r.o && yo && r.o.j === yo) {
    const pn = await nombresDe(r);
    PR.anotarDuelo(r.r.j, r.m, r.o.t, r.r.t, claveReto(r), { py: r.o.p, pe: r.r.p, pn });
    $("drTitulo").textContent = `${r.r.j} ha respondido a tu reto`;
    const gana = r.r.t > r.o.t ? `Gana ${r.r.j}` : r.r.t < r.o.t ? "¡Ganas tú!" : "Empate";
    $("drCuerpo").replaceChildren(h("p", {}, `${NOMBRE_MODO[r.m]}${nz}: tú ${fmtTotal(r.m, r.o.t)} · ${r.r.j} ${fmtTotal(r.m, r.r.t)}.`), h("p", { class: "medio" }, h("b", {}, gana)), rejillaDuelo(r.m, r.r.j, r.o.p, r.r.p, pn) || "", h("p", { class: "suave" }, "¿Revancha? Juega la misma partida otra vez con una semilla nueva."));
    $("drAceptar").textContent = "Revancha";
    abrirDialogo(d).then((v) => {
      if (v !== "ok") return;
      const m = r.m === "diario" ? (r.fo ? "fotos" : "localiza") : r.m;
      empezar({ m, c: r.c, s: nuevaSemilla(), n: r.n, nv: r.nv, v: versionZona(r.z), reloj: r.reloj, z: r.z, x: r.x });
    });
    return;
  }
  const temas = r.c.includes("foto") ? "fotos de toda Navarra" : r.x ? "Nafarroa, Iruñerria y Alde Zaharra" : r.c.length === todas(r.z).length ? "todos los temas" : temasZona(r.z).filter((t) => t.cats.some((c) => r.c.includes(c))).map((t) => t.corto).join(", ");
  $("drTitulo").textContent = `${r.r.j} te reta`;
  $("drCuerpo").replaceChildren(
    h("p", {}, `${nombreModo(r)}${r.c.includes("foto") ? "" : nz}${r.m === "diario" ? " del " + r.f : ""} · ${r.m === "test" ? r.n + " preguntas" : r.m === "crono" ? "90 segundos" : r.n + " rondas"} · ${temas}.`),
    h("p", { class: "gran-num", style: "font-size:2.2rem;margin:.3rem 0" }, fmtTotal(r.m, r.r.t), h("small", { class: "suave", style: "font-size:1rem" }, r.m === "test" ? " / 10" : " puntos")),
    h("p", { class: "suave" }, "Jugarás exactamente las mismas rondas." + (r.v && r.v !== versionZona(r.z) ? " Ojo: el reto se creó con otra versión de los datos y puede no coincidir del todo." : "")));
  $("drAceptar").textContent = "¡Acepto el reto!";
  abrirDialogo(d).then(async (v) => {
    if (v !== "ok") return;
    if (r.d) await pedirNombre();      // para que tu resultado le llegue con tu nombre
    const cfg = { m: r.m, c: r.c, s: r.s, n: r.n, nv: r.nv, v: r.v, f: r.f, reloj: r.reloj, z: r.z, x: r.x, fo: r.fo };
    empezar(cfg, r);
  });
}
window.addEventListener("hashchange", revisarEnlace);
// ====================================================================== ESTUDIO
let estudioTemas = estudioGuardado(zona);
let estudioSel = null;
function entrarEstudio() {
  J = null; T = null;
  moverMapa("cajaEstudio");
  mapa.capas(ayudas);
  mapa.ocultarReferencia(null);
  pintarEstudio();
}
function catsEstudio() { return temasZona(zona).filter((t) => estudioTemas.has(t.id)).flatMap((t) => t.cats); }
function pintarEstudio() {
  PR.guardar(sufijo("estudioTemas", zona), [...estudioTemas]);
  $("eTemas").replaceChildren(...temasZona(zona).map((t) => h("button", { class: "chip" + (estudioTemas.has(t.id) ? " on" : ""), onclick: () => { estudioTemas.has(t.id) ? estudioTemas.delete(t.id) : estudioTemas.add(t.id); pintarEstudio(); } }, t.corto)));
  mapa.limpiar();
  const lista = objetivosDe(catsEstudio()).filter((o) => o.cat !== "municipio" || catsEstudio().length === 3);
  for (const o of lista.filter((o) => o.g.t === "area")) mapa.dibujarObjetivo(o, mapa.g.estudio, { fino: true });
  for (const o of lista.filter((o) => o.g.t !== "area")) mapa.dibujarObjetivo(o, mapa.g.estudio, { fino: true });
  if (estudioSel) seleccionar(estudioSel, false);
  filtrarLista();
}
function filtrarLista() {
  const q = $("eBuscar").value.trim().toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
  const pool = q ? objetivosDe(todas()) : objetivosDe(catsEstudio());
  const lista = pool.filter((o) => !q || norm(o.n).includes(q) || (o.den && norm(o.den).includes(q))).slice(0, 300);
  $("eLista").replaceChildren(...lista.map((o) => {
    const s = PR.estado(o.id);
    return h("li", { class: estudioSel === o ? "sel" : "", onclick: () => seleccionar(o, true) },
      h("b", {}, o.n), h("small", {}, CATS[o.cat].n + (o.sub ? " · " + o.sub : "") + (s ? ` · ${s.ok}/${s.n} aciertos` : "")));
  }));
}
$("eBuscar").addEventListener("input", filtrarLista);
function seleccionar(o, encuadrar) {
  estudioSel = o;
  for (const e of mapa.g.estudio.querySelectorAll(".sel")) e.classList.remove("sel");
  mapa.g.resalte.replaceChildren(); mapa.g.etiquetas.replaceChildren();
  mapa.dibujarObjetivo(o, mapa.g.resalte, { clase: "sel", etiqueta: true });
  if (encuadrar) mapa.encuadrar(caja(o), 0.4, 200);
  const f = $("eFicha");
  const t = temaDe(o.cat);
  f.replaceChildren(h("button", { class: "cerrar", "aria-label": "Cerrar", onclick: () => { f.hidden = true; mapa.g.resalte.replaceChildren(); mapa.g.etiquetas.replaceChildren(); estudioSel = null; } }, "×"),
    h("p", { class: "cat-chip", style: `--c:${CATS[o.cat].c}` }, `${CATS[o.cat].n} · ${t.t}`), h("h3", {}, o.n), h("ul", {}, (o.ficha || []).map((l) => h("li", {}, l))));
  f.hidden = false;
  for (const li of $("eLista").children) li.classList.toggle("sel", li.firstChild.textContent === o.n);
}
function tocarEstudio(x, y) {
  const k = mapa.vista.w / mapa.svg.clientWidth, umbral = 14 * k;
  let mejor = null, md = Infinity, area = null, areaMin = Infinity;
  for (const o of objetivosDe(catsEstudio())) {
    const G = o.g;
    if (G.t === "punto") { const d = Math.hypot(x - G.x, y - G.y); if (d < md) { md = d; mejor = o; } }
    else if (G.t === "linea") { const d = cercano(x, y, G.l).d; if (d < md) { md = d; mejor = o; } }
    else if (dentro(x, y, G.r)) { const [a, b, c, e] = caja(o), s = (c - a) * (e - b); if (s < areaMin) { areaMin = s; area = o; } }
    else if (o.cat !== "municipio" && o.cat !== "muni") { const d = cercano(x, y, G.r, true).d; if (d < md) { md = d; mejor = o; } }
  }
  const o = md <= umbral ? mejor : area;
  if (o) seleccionar(o, false);
  else { const m = municipioEnLeyenda(x, y); if (m) toast(m, 1500); }
}

// ====================================================================== PROGRESO
export function pintarProgreso() {
  const c = ON.cuenta();
  if (!c) return;
  // cabecera con lo más importante
  const nombre = PR.perfil().nombre || c.nombre || "Sin nombre";
  const av = $("pAvatar");
  av.replaceChildren(c.foto ? h("img", { src: c.foto, alt: "", referrerpolicy: "no-referrer" }) : nombre[0].toUpperCase());
  $("pNombreVer").textContent = nombre;
  $("pEmail").textContent = c.email || "";
  const dia = Object.values(PR.diario()), lgs = PR.logros(), riv = PR.rivales();
  const stat = (ico, v, t) => h("div", { class: "stat" }, h("span", { class: "stat-ico" }, ico), h("b", {}, v), h("small", {}, t));
  $("pStats").replaceChildren(
    stat("📚", PR.dominio(todas("nafarroa")).pct + " %", "dominio del temario"),
    stat("🎮", PR.historial().length, "partidas"),
    stat("🏅", `${lgs.filter((l) => l.hecho).length}/${lgs.length}`, "logros"),
    stat("⚔️", riv.reduce((a, r) => a + r.g, 0), "duelos ganados"));
  $("pTemas").replaceChildren(...PR.dominioTemas().map((t) => barraTema(t, true)));
  const pe = PR.peores();
  $("pPeores").replaceChildren(...(pe.length ? pe.map(({ o, s }) => h("li", {}, h("b", {}, o.n), h("small", {}, `${CATS[o.cat].n} · ${s.ok}/${s.n} aciertos · último: ${s.u} pts`)))
    : [h("li", {}, h("small", {}, "Aún no hay datos. ¡Juega unas partidas!"))]));
  const lg = PR.logros();
  $("pLogrosN").textContent = `${lg.filter((l) => l.hecho).length}/${lg.length}`;
  $("pLogros").replaceChildren(...lg.map((l) => h("div", { class: "logro" + (l.hecho ? " hecho" : "") }, h("b", {}, (l.hecho ? "🏅 " : "🔒 ") + l.n), h("small", {}, l.d))));
  const rec = PR.records();
  $("pRecords").replaceChildren(...["diario", "localiza", "test", "crono"].map((m) => h("div", {}, NOMBRE_MODO[m], h("b", {}, rec[m] ? fmtTotal(m, rec[m].total) : "—"))));
  $("pHist").replaceChildren(...PR.historial().slice(0, 12).map((p) => h("li", {}, h("span", {}, (NOMBRE_MODO[p.modo] || p.modo) + (nombreZona(p.z) ? " · " + nombreZona(p.z) : ""), h("small", { class: "suave" }, " · " + new Date(p.ts).toLocaleDateString("es-ES"))), h("b", {}, fmtTotal(p.modo, p.total)))));
  $("pNombre").value = PR.perfil().nombre || "";
  pintarCuenta();
}

// ====================================================================== CUENTA (Google)
function pintarCuenta() {
  const c = ON.cuenta(), caja = $("pCuenta");
  if (!c) return caja.replaceChildren();
  const t = PR.leer("ultimaSinc", 0);
  caja.replaceChildren(
    h("p", { class: "suave peque" }, "Tu progreso se guarda en tu cuenta y se sincroniza con tus otros aparatos." + (t ? ` Última sincronización: ${new Date(t).toLocaleString("es-ES", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" })}.` : "")),
    h("div", { class: "acciones izq" },
      h("button", { class: "sec", onclick: () => sincronizarYa(true) }, "Sincronizar ahora"),
      h("button", { class: "enlace", onclick: salirCuenta }, "Cerrar sesión")));
}
async function entrarCuenta() {
  try {
    toast("Abriendo Google…");
    await ON.entrarGoogle();
    toast("¡Listo! Tu progreso ya está en tu cuenta", 3500);
    ir(vistaActual);
    return true;
  } catch (e) {
    const c = e?.code || "";
    if (c.includes("popup-closed") || c.includes("cancelled-popup")) return false;
    toast(c.includes("popup-blocked") ? "El navegador ha bloqueado la ventana de Google. Permite las ventanas emergentes y vuelve a probar."
      : !navigator.onLine ? "Necesitas conexión para entrar" : "No se pudo entrar con Google. Inténtalo otra vez.", 4500);
    return false;
  }
}
async function salirCuenta() {
  if (!confirm("¿Cerrar sesión? Se borrará el progreso de este aparato (sigue guardado en tu cuenta y vuelve al entrar).")) return;
  try { await ON.sincronizar(); } catch { if (!confirm("No se pudo sincronizar: lo último que hayas hecho en este aparato se perderá. ¿Cerrar sesión igualmente?")) return; }
  await ON.salirCuenta().catch(() => {});
  location.reload();
}
async function sincronizarYa(avisar) {
  if (!ON.cuenta() || !navigator.onLine) return;
  let cambio = false;
  try { cambio = await ON.sincronizar(); } catch { if (avisar) toast("No se pudo sincronizar ahora"); return; }
  if (avisar) toast("Sincronizado");
  if ((cambio || avisar) && ["geo", "extra", "perfil"].includes(vistaActual)) ir(vistaActual);
}
if (sincInicial) sincInicial.then((cambio) => { if (cambio && ["geo", "extra", "perfil"].includes(vistaActual)) ir(vistaActual); });
document.addEventListener("visibilitychange", () => { if (!document.hidden) sincronizarYa(false); });
$("pNombre").addEventListener("change", (e) => {
  const n = e.target.value.trim(); if (!n) return;
  PR.guardarPerfil({ ...PR.perfil(), nombre: n }); ON.renombrar(n); ON.olvidarResultados(); toast("Nombre guardado");
  $("pNombreVer").textContent = n;
});
$("pExportar").onclick = async () => { await navigator.clipboard.writeText(PR.exportar()); toast("Copia copiada al portapapeles"); };
$("pImportar").onclick = () => {
  const t = prompt("Pega aquí tu copia de seguridad:");
  if (!t) return;
  try { PR.importar(t); toast("Progreso restaurado"); setTimeout(() => location.reload(), 800); } catch { toast("Esa copia no es válida"); }
};

// ====================================================================== listo
pintarZonas();
if (/reto=/.test(location.hash)) revisarEnlace();

// ====================================================================== enlaces con el resto de Gon y Hander
const ganchos = {};
export const enganchar = (g) => Object.assign(ganchos, g);
export const enCurso = () => !!((J && !J.fin) || T);
export { pintarInicio, entrarEstudio };
export function jugarDiario(modo, f = PR.hoy()) {
  const cfg = modo === "geo-fotos" ? cfgFotos(f) : cfgDiario(f);
  if (f === PR.hoy() && PR.diario(zReto(cfg))[f]) return ir("marcador", modo);
  return empezar(cfg);
}
export function jugarNuevoDuelo(modo) {
  const cfg = modo === "geo-fotos" ? cfgFotos() : cfgDiario();
  cfg.s = "duelo-" + Math.random().toString(36).slice(2, 10); delete cfg.f; cfg.dn = 1;
  pestana = "geo";
  return empezar(cfg);
}
export const etiquetasDiario = (modo, f) => nombresDiario(f, modo === "geo-fotos" ? "fotos" : "mapa");
export function jugarDuelo(r, id, modo) {
  if (!r.m) r = modo === "geo-fotos" ? cfgFotos(r.f) : cfgDiario(r.f);   // reto lanzado desde la ficha del día
  r = { ...r, z: ZONAS[r.z] ? r.z : "nafarroa" };
  if (r.c?.[0] === "*") r.c = todas(r.z);
  if (r.m === "diario") {
    const ya = PR.diario(zReto(r))[r.f];
    if (ya) { ON.responderDuelo(id, { puntos: ya.total, rondas: ya.rondas }); toast("Ya habías jugado ese reto: va tu resultado"); return ir("retos", id); }
  }
  pestana = r.m === "diario" ? "geo" : "extra";
  return empezar({ m: r.m, c: r.c, s: r.s, n: r.n, nv: r.nv, v: r.v, f: r.f, reloj: r.reloj, z: r.z, x: r.x, fo: r.fo }, null, id);
}
window.GB = { empezar, ir, cambiarZona, get zona() { return zona; }, get mapa() { return mapa; }, get J() { return J; }, get T() { return T; } };   // para pruebas desde la consola
