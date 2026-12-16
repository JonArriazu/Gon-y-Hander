// Clasificación: una pestaña por modo (y la general), con el día desglosado pregunta a pregunta, la temporada y el histórico.
// Puntos de clasificación iguales para todos los modos: cada día, tantos como jugadores menos los que te ganan.
// Las ligas son grupos: filtran la clasificación a sus miembros.
import { $, h, fmt, toast, hoy, masDias, fmtDia, fechaLarga, JUEGOS, MODOS, modosDe, puntosDelDia, temporada, casilla, rejilla, registrar, abrirDialogo, compartir } from "./comun.js";
import * as ON from "./online.js";

const E = { tab: "general", periodo: "hoy", dia: hoy(), ver: "puntos" };
const INICIO_HIS = "2026-12-16";
let ganchos = { etiquetas: null, det: null, pedirCuenta: null };
export const enganchar = (g) => Object.assign(ganchos, g);
let turno = 0;

registrar("marcador", (tab) => { if (tab && (tab === "general" || MODOS[tab])) { E.tab = tab; E.dia = hoy(); if (E.periodo !== "hoy") E.periodo = "hoy"; } pintar(); });
document.addEventListener("visibilitychange", () => { if (!document.hidden && document.body.dataset.vista === "marcador") pintar(true); });

export async function pintar(fresco = false) {
  const yo = ++turno, vivo = () => yo === turno;
  const raiz = $("mCuerpo");
  pintarTabs();
  const acc = $("mAcceso");
  if (ON.cuenta()) acc.replaceChildren();
  else if (!acc.firstChild) acc.replaceChildren(h("details", { class: "bloque aviso-acceso" }, h("summary", {}, h("b", {}, "Entra para jugar y salir en la clasificación")), ganchos.pedirCuenta?.() || ""));
  raiz.replaceChildren(h("div", { class: "cargando" }, h("div", { class: "spin" })));
  let todos, nombres, filtro = null;
  try {
    const liga = ON.ligaActiva();
    [todos, nombres, filtro] = await Promise.all([ON.resultados({ fresco }), ON.nombres(fresco), liga ? ON.miembros(liga.c) : null]);
  } catch {
    if (vivo()) raiz.replaceChildren(h("p", { class: "vacio" }, navigator.onLine ? "No se pudo cargar la clasificación." : "Sin conexión."), h("button", { class: "sec", onclick: () => pintar(true) }, "Reintentar"));
    return;
  }
  if (!vivo()) return;
  const yoUid = ON.miUid();
  const rs = todos.filter((r) => !filtro || filtro.has(r.uid)).map((r) => ({ ...r, nombre: nombres.get(r.uid) || r.nombre }));
  const modos = E.tab === "general" ? Object.keys(MODOS) : [E.tab];
  if (E.periodo === "hoy") return E.tab === "general" ? diaGeneral(raiz, rs, yoUid) : diaModo(raiz, rs, yoUid, vivo);
  const T = temporada();
  const desde = E.periodo === "temporada" ? T.inicio : null;
  const filas = acumular(rs.filter((r) => modos.includes(r.modo) && (!desde || (r.fecha >= desde && r.fecha <= T.fin))), yoUid, E.periodo === "temporada" ? T.dias.filter((d) => d <= hoy()) : null);
  const cuerpo = [];
  if (E.periodo === "temporada") {
    const quedan = T.dias.filter((d) => d > hoy()).length;
    cuerpo.push(h("p", { class: "temp-cab" }, h("b", {}, T.nombre), ` · ${fmtDia(T.inicio)} – ${fmtDia(T.fin)} · ${quedan ? (quedan === 1 ? "queda 1 día" : `quedan ${quedan} días`) : "último día"}`));
    const graf = h("div", { class: "graf" });
    cuerpo.push(graf);
    requestAnimationFrame(() => dibujarGrafica(graf, T, filas));
  }
  cuerpo.push(tablaClasif(filas));
  raiz.replaceChildren(...cuerpo);
}

// ---------------------------------------------------------------- cálculo
function acumular(rs, yoUid, dias = null) {
  const filas = new Map();
  const fila = (r) => filas.get(r.uid) || (filas.set(r.uid, { uid: r.uid, nombre: r.nombre, pts: 0, dias: 0, victorias: 0, suma: 0, mejor: 0, yo: r.uid === yoUid, serie: [] }), filas.get(r.uid));
  const porDia = new Map();
  for (const r of rs) { fila(r); const k = r.modo + "|" + r.fecha; (porDia.get(k) || porDia.set(k, []).get(k)).push(r); }
  const ptsDia = new Map();   // fecha -> Map uid -> pts del día (sumando modos)
  for (const [k, l] of porDia) {
    const f = k.split("|")[1], p = puntosDelDia(l), m = ptsDia.get(f) || ptsDia.set(f, new Map()).get(f);
    for (const r of l) {
      const x = fila(r), v = p.get(r.uid);
      x.pts += v; x.dias++; x.suma += r.puntos; x.mejor = Math.max(x.mejor, r.puntos);
      if (v === l.length && l.length > 1) x.victorias++;
      m.set(r.uid, (m.get(r.uid) || 0) + v);
    }
  }
  const lista = [...filas.values()];
  if (dias) for (const x of lista) { let acc = 0; x.serie = dias.map((d) => (acc += ptsDia.get(d)?.get(x.uid) || 0)); }
  return lista.sort((a, b) => b.pts - a.pts || b.victorias - a.victorias || b.suma - a.suma || a.nombre.localeCompare(b.nombre));
}
const puesto = (l, x, k = "pts") => 1 + l.filter((y) => y[k] > x[k]).length;
const medalla = (p) => (p <= 3 ? ["🥇", "🥈", "🥉"][p - 1] : p);

function tablaClasif(filas) {
  if (!filas.length) return h("p", { class: "vacio" }, "Aún no hay resultados.");
  return h("table", { class: "tabla clasif" },
    h("thead", {}, h("tr", {}, h("th", {}), h("th", { class: "izq" }, "Jugador"), h("th", { title: "Puntos de clasificación" }, "Pts"), h("th", { title: "Retos jugados" }, "Retos"), h("th", { title: "Retos ganados" }, "🏆"), h("th", { title: "Media por reto (sobre 1000)" }, "Media"))),
    h("tbody", {}, filas.map((f) => h("tr", { class: f.yo ? "yo" : "" },
      h("td", { class: "pos" }, medalla(puesto(filas, f))),
      h("td", { class: "izq" }, f.color ? h("i", { class: "clave", style: `background:${f.color}` }) : null, f.nombre),
      h("td", { class: "pts" }, fmt.format(f.pts)), h("td", {}, f.dias), h("td", {}, f.victorias || "–"), h("td", {}, fmt.format(Math.round(f.suma / Math.max(1, f.dias))))))));
}

// ---------------------------------------------------------------- un día de un modo: puestos y desglose pregunta a pregunta
async function diaModo(raiz, rs, yoUid, vivo) {
  const modo = E.tab, f = E.dia;
  const del = rs.filter((r) => r.modo === modo && r.fecha === f).sort((a, b) => b.puntos - a.puntos);
  const pd = puntosDelDia(del);
  const jugado = del.some((r) => r.uid === yoUid);
  const visible = jugado || f < hoy();          // qué se preguntaba y qué respondió cada uno: solo tras jugar
  const lista = del.length ? h("ol", { class: "podio-lista" }, del.map((r) => {
    const p = 1 + del.filter((x) => x.puntos > r.puntos).length;
    return h("li", { class: (r.uid === yoUid ? "yo " : "") + (p <= 3 ? "p" + p : "") },
      h("span", { class: "pos" }, medalla(p)), h("span", { class: "nom" }, r.nombre),
      h("span", { class: "barra-mini" }, h("i", { style: `width:${r.puntos / 10}%` })),
      h("b", { class: "pts" }, fmt.format(r.puntos)), h("small", { class: "suave", title: "Puntos de clasificación" }, `+${pd.get(r.uid)}`));
  })) : h("p", { class: "vacio" }, f === hoy() ? "Hoy aún no ha jugado nadie." : "Ese día no jugó nadie.");
  const filas = del.map((r) => ({ uid: r.uid, nombre: r.nombre, yo: r.uid === yoUid, rondas: r.rondas, total: r.puntos }));
  const cajaRej = h("div", {});
  const conmutador = h("div", { class: "segmento peque", hidden: "" }, [["puntos", "Puntos"], ["respuestas", "Respuestas"]].map(([k, t]) =>
    h("button", { class: E.ver === k ? "on" : "", onclick: () => { E.ver = k; pintarRej(); conmutador.querySelectorAll("button").forEach((b) => b.classList.toggle("on", b.textContent === t)); } }, t)));
  let etiquetas = null, dets = null;
  const pintarRej = () => {
    const rej = rejilla(filas.map((x) => ({ ...x, det: E.ver === "respuestas" && dets ? dets.get(x.uid) : null })), { nombres: etiquetas, total: true });
    cajaRej.replaceChildren(rej || "");
  };
  const mio = del.find((r) => r.uid === yoUid);
  const retar = mio && ganchos.retar ? h("div", { class: "acciones centro" }, h("button", { class: "sec", onclick: () => ganchos.retar({ modo, cfg: { f }, puntos: mio.puntos, rondas: mio.rondas }) }, "⚔️ Retar a alguien a este reto")) : null;
  raiz.replaceChildren(navDia(), h("section", { class: "bloque" }, lista, retar),
    del.length ? h("section", { class: "bloque" }, h("div", { class: "cab-sec" }, h("h3", {}, "Desglose"), conmutador), cajaRej,
      !visible ? h("p", { class: "pregs-pie" }, "Juega el reto para ver qué se preguntaba y qué respondió cada uno.") : null) : null);
  pintarRej();
  if (!visible || !del.length) return;
  [etiquetas, dets] = await Promise.all([ganchos.etiquetas?.(modo, f), ganchos.det?.(modo, f)]);
  if (!vivo()) return;
  if (dets) conmutador.hidden = false;
  pintarRej();
}
function navDia() {
  const f = E.dia;
  return h("div", { class: "nav-dia" },
    h("button", { class: "icono", "aria-label": "Día anterior", onclick: () => { E.dia = masDias(f, -1); pintar(); } }, "‹"),
    h("b", {}, f === hoy() ? "Hoy" : fechaLarga(f)),
    h("button", { class: "icono", "aria-label": "Día siguiente", disabled: f >= hoy() ? "" : null, onclick: () => { E.dia = masDias(f, 1); pintar(); } }, "›"));
}

// ---------------------------------------------------------------- un día, general: los cuatro retos de cada jugador
function diaGeneral(raiz, rs, yoUid) {
  const f = E.dia, del = rs.filter((r) => r.fecha === f);
  const modos = Object.keys(MODOS), filas = new Map();
  for (const m of modos) {
    const l = del.filter((r) => r.modo === m), p = puntosDelDia(l);
    for (const r of l) {
      const x = filas.get(r.uid) || filas.set(r.uid, { uid: r.uid, nombre: r.nombre, yo: r.uid === yoUid, m: {}, pts: 0, suma: 0 }).get(r.uid);
      x.m[m] = r.puntos; x.pts += p.get(r.uid); x.suma += r.puntos;
    }
  }
  // días anteriores a que existiera Historia: todos con 0 en sus modos (no da puntos a nadie)
  for (const m of modos) if (MODOS[m].juego === "his" && f < INICIO_HIS) for (const x of filas.values()) x.m[m] = 0;
  const l = [...filas.values()].sort((a, b) => b.pts - a.pts || b.suma - a.suma);
  raiz.replaceChildren(navDia(), l.length ? h("section", { class: "bloque" }, h("table", { class: "tabla gen" },
    h("thead", {}, h("tr", {}, h("th", {}), h("th", { class: "izq" }, "Jugador"),
      modos.map((m) => h("th", { class: "juego-" + MODOS[m].juego, title: JUEGOS[MODOS[m].juego].n + " · " + MODOS[m].n }, h("span", { class: "letra" }, JUEGOS[MODOS[m].juego].letra), MODOS[m].n)),
      h("th", { title: "Puntos de clasificación del día" }, "Pts"))),
    h("tbody", {}, l.map((x) => h("tr", { class: x.yo ? "yo" : "" }, h("td", { class: "pos" }, medalla(puesto(l, x))), h("td", { class: "izq" }, x.nombre),
      modos.map((m) => (x.m[m] == null ? h("td", { class: "nada" }, "·") : (() => { const c = casilla(x.m[m] / 10); c.textContent = fmt.format(x.m[m]); return c; })())),
      h("td", { class: "pts" }, x.pts)))))) : h("p", { class: "vacio" }, "Sin resultados ese día."));
}

// ---------------------------------------------------------------- pestañas, periodo y liga
function pintarTabs() {
  const tab = (k, t, cls = "") => h("button", { class: (E.tab === k ? "on " : "") + cls, role: "tab", "aria-selected": E.tab === k ? "true" : "false", onclick: () => { E.tab = k; pintar(); } }, t);
  $("mTabs").replaceChildren(tab("general", "General"),
    ...Object.values(JUEGOS).map((j) => h("div", { class: "grupo juego-" + j.id }, h("span", { class: "letra" }, j.letra), modosDe(j.id).map((m) => tab(m.id, m.n)))));
  $("mPeriodo").replaceChildren(...[["hoy", "Día"], ["temporada", "Temporada"], ["historico", "Histórico"]].map(([k, t]) =>
    h("button", { class: E.periodo === k ? "on" : "", onclick: () => { E.periodo = k; pintar(); } }, t)));
  const ls = ON.ligas(), act = ON.ligaActiva();
  $("mLiga").replaceChildren(
    h("select", { "aria-label": "Grupo", onchange: (e) => { ON.elegirLiga(e.target.value); pintar(); } },
      h("option", { value: "" }, "Todos"), ls.map((l) => h("option", { value: l.c, selected: act?.c === l.c ? "" : null }, l.n))),
    h("button", { class: "icono", title: "Ligas", "aria-label": "Ligas", onclick: gestionarLigas }, "⋯"));
}

async function gestionarLigas() {
  if (!ON.cuenta()) return toast("Entra con tu cuenta para usar ligas");
  const d = $("dlgLiga"), act = ON.ligaActiva();
  $("lCodigo").value = ""; $("lNombre").value = "";
  $("lActual").hidden = !act;
  if (act) { $("lActualN").textContent = act.n; $("lActualC").textContent = act.c; }
  let v = await abrirDialogo(d);
  const codigo = ON.normalizarCodigo($("lCodigo").value), nombreLiga = $("lNombre").value.trim();
  if (v === "unir" && !codigo && nombreLiga) v = "crear";
  try {
    if (v === "invitar" && act) return invitar(act);
    if (v === "salir" && act) { if (!confirm(`¿Salir de «${act.n}»?`)) return; await ON.salirLiga(act.c); return pintar(); }
    if (v === "unir") {
      if (codigo.length !== 6) return toast("El código tiene 6 caracteres");
      const info = await ON.unirse(codigo);
      if (!info) return toast(`No existe la liga ${codigo}`);
      toast(`Te has unido a «${info.n}»`); return pintar();
    }
    if (v === "crear") {
      if (!nombreLiga) return toast("Ponle un nombre");
      const c = await ON.crearLiga(nombreLiga);
      pintar(); invitar({ c, n: nombreLiga });
    }
  } catch { toast(navigator.onLine ? "No se pudo completar" : "Sin conexión"); }
}
async function invitar(l) {
  const r = await compartir({ titulo: "Gon y Hander", texto: `Únete a «${l.n}» en Gon y Hander. Código: ${l.c}`, url: location.origin + location.pathname + "#liga=" + l.c });
  if (r === "copiado") toast("Invitación copiada");
}
export async function invitacionLiga(c) {
  if (ON.ligas().some((l) => l.c === c)) { ON.elegirLiga(c); return; }
  if (!ON.cuenta()) return toast("Entra con tu cuenta y vuelve a abrir la invitación", 3500);
  try { const info = await ON.unirse(c); toast(info ? `Te has unido a «${info.n}»` : `No existe la liga ${c}`); } catch { toast("No se pudo entrar en la liga"); }
}

// ---------------------------------------------------------------- gráfica de la temporada
const COLORES = ["#3b7dd8", "#d0702c", "#2a9d84", "#b8860b", "#c2508a", "#4d9a3a", "#7f6fd6", "#c85a5a"];
function dibujarGrafica(caja, T, filas) {
  const conSerie = filas.filter((f) => f.serie.length);
  if (!conSerie.length) return;
  [...filas].sort((a, b) => a.uid.localeCompare(b.uid)).forEach((f, i) => { f.color = COLORES[i] || null; });
  const NS = "http://www.w3.org/2000/svg";
  const s = (tag, at = {}, ...hijos) => { const e = document.createElementNS(NS, tag); for (const [k, v] of Object.entries(at)) e.setAttribute(k, v); e.append(...hijos); return e; };
  const W = Math.max(280, caja.clientWidth || 320), H = 210, M = { l: 30, r: 12, t: 12, b: 24 };
  const n = T.dias.length, x = (i) => M.l + (i / (n - 1)) * (W - M.l - M.r);
  const max = Math.max(4, ...filas.map((f) => f.serie.at(-1) || 0));
  const paso = max <= 10 ? 2 : max <= 25 ? 5 : max <= 60 ? 10 : 20, tope = Math.ceil(max / paso) * paso;
  const y = (v) => H - M.b - (v / tope) * (H - M.t - M.b);
  const svg = s("svg", { viewBox: `0 0 ${W} ${H}`, width: W, height: H, role: "img", "aria-label": "Puntos acumulados de la temporada" });
  for (let v = 0; v <= tope; v += paso) svg.append(s("line", { x1: M.l, x2: W - M.r, y1: y(v), y2: y(v), class: v ? "g-rejilla" : "g-base" }), s("text", { x: M.l - 6, y: y(v) + 4, class: "g-eje", "text-anchor": "end" }, String(v)));
  T.dias.forEach((f, i) => { if (i % 2 === 0 || i === n - 1) svg.append(s("text", { x: x(i), y: H - 6, class: "g-eje", "text-anchor": "middle" }, String(+f.slice(8)))); });
  const capa = (f) => (f.yo ? 2 : f.color ? 1 : 0);
  for (const f of [...conSerie].sort((a, b) => capa(a) - capa(b))) {
    const col = f.color || "#b3b0a8";
    svg.append(s("polyline", { points: f.serie.map((v, i) => `${x(i).toFixed(1)},${y(v).toFixed(1)}`).join(" "), fill: "none", stroke: col, "stroke-width": f.yo ? 3 : 2, "stroke-linejoin": "round", "stroke-linecap": "round" }));
    const u = f.serie.length - 1;
    svg.append(s("circle", { cx: x(u), cy: y(f.serie[u]), r: 4, fill: col, stroke: "var(--panel)", "stroke-width": 2 }));
  }
  const cruz = s("line", { y1: M.t, y2: H - M.b, class: "g-cruz", visibility: "hidden" });
  const zona = s("rect", { x: M.l, y: 0, width: W - M.l - M.r, height: H, fill: "transparent", tabindex: 0 });
  svg.append(cruz, zona);
  const globo = h("div", { class: "g-globo", hidden: "" }), ult = conSerie[0].serie.length - 1;
  const mostrar = (i) => {
    i = Math.max(0, Math.min(ult, i));
    cruz.setAttribute("x1", x(i)); cruz.setAttribute("x2", x(i)); cruz.setAttribute("visibility", "visible");
    globo.replaceChildren(h("p", { class: "g-fecha" }, fmtDia(T.dias[i], { weekday: "short", day: "numeric", month: "short" })),
      ...[...conSerie].sort((a, b) => b.serie[i] - a.serie[i]).map((f) => h("div", { class: "g-fila" }, h("i", { class: "g-tecla", style: `background:${f.color || "#b3b0a8"}` }), h("b", {}, f.serie[i]), h("span", {}, f.nombre))));
    globo.hidden = false;
    const izq = x(i) > W / 2;
    globo.style.left = izq ? "" : `${x(i) + 10}px`; globo.style.right = izq ? `${W - x(i) + 10}px` : "";
  };
  zona.addEventListener("pointermove", (e) => { const r = svg.getBoundingClientRect(); mostrar(Math.round(((e.clientX - r.left) * (W / r.width) - M.l) / ((W - M.l - M.r) / (n - 1)))); });
  zona.addEventListener("pointerleave", () => { cruz.setAttribute("visibility", "hidden"); globo.hidden = true; });
  caja.replaceChildren(svg, globo);
  // la tabla de debajo lleva la clave de color de cada jugador
  const t = caja.parentElement?.querySelector(".tabla.clasif");
  if (t) t.replaceWith(tablaClasif(filas));
}
