// Mapa SVG propio: capas de contexto, chincheta, resaltado de objetivos, zoom con rueda/pellizco y arrastre.
import { D, ZD, ZONAS, CATS } from "./datos.js";

const NS = "http://www.w3.org/2000/svg";
const el = (tag, attrs = {}, padre) => {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) if (v != null) e.setAttribute(k, v);
  if (padre) padre.appendChild(e);
  return e;
};
const ruta = (partes, cerrar) => partes.map((p) => {
  let s = "M" + p[0] + " " + p[1];
  for (let i = 2; i < p.length; i += 2) s += "L" + p[i] + " " + p[i + 1];
  return cerrar ? s + "Z" : s;
}).join("");

// Capas de contexto de cada zona y las categorías que "delatan" (se ocultan cuando se pregunta por ellas)
export const CAPAS = {
  nafarroa: {
    // por defecto, un mapa sencillo y claro (estilo mapa de carreteras): sin relieve, con ríos, carreteras y límites
    relieve: { n: "Relieve", def: false },
    municipios: { n: "Municipios", def: true, delata: ["municipio"] },
    merindades: { n: "Merindades", def: false, delata: ["merindad"] },
    rios: { n: "Ríos", def: true, delata: ["rio", "embalse", "canal", "laguna"] },
    carreteras: { n: "Carreteras", def: true, delata: ["carretera", "puerto"] },
    tren: { n: "Tren", def: false, delata: ["ffcc", "estacion"] },
    referencias: { n: "Ciudades", def: true, delata: ["municipio"] },
  },
  irunerria: {
    calles: { n: "Calles", def: true },
    carreteras: { n: "Carreteras", def: true },
    rios: { n: "Ríos", def: true, delata: ["ibai"] },
    municipios: { n: "Municipios", def: false, delata: ["muni", "pueblo"] },
    barrios: { n: "Barrios", def: false, delata: ["barrio"] },
  },
  aldezaharra: {
    edificios: { n: "Edificios", def: true },
    calles: { n: "Calles", def: true },
    murallas: { n: "Murallas", def: true },
  },
};
export const CAPAS_CONTEXTO = CAPAS.nafarroa;
export const capasPorDefecto = (z) => Object.fromEntries(Object.entries(CAPAS[z]).map(([k, v]) => [k, v.def]));
const CIUDADES = ["Pamplona / Iruña", "Tudela", "Estella-Lizarra", "Tafalla", "Sangüesa / Zangoza", "Olite / Erriberri",
  "Altsasu / Alsasua", "Baztan", "Lodosa", "Peralta / Azkoien", "Bera", "Aoiz / Agoitz", "Corella", "Viana", "Lumbier", "Isaba / Izaba", "Puente la Reina / Gares", "Leitza", "Elizondo"];

export function crearMapa(contenedor, { alTocar, zona = "nafarroa" } = {}) {
  const Z = ZONAS[zona];
  const B = zona === "nafarroa" ? D : ZD[zona];
  // extensión de la zona (en Navarra, todo el lienzo)
  const [X0, Y0, X1, Y1] = zona === "nafarroa" ? [0, 0, D.w, D.h] : B.caja;
  const W = X1 - X0, H = Y1 - Y0;
  const factor = W / 1510;                           // tamaño de la zona respecto a Navarra (para los encuadres)
  const svg = el("svg", { class: "mapa-svg zona-" + zona, viewBox: `${X0} ${Y0} ${W} ${H}`, role: "img", "aria-label": "Mapa de " + Z.n }, contenedor);
  const defs = el("defs", {}, svg);
  const idClip = "clip-" + zona;
  const clip = el("clipPath", { id: idClip }, defs);
  el("path", { d: ruta(B.contorno, true), "fill-rule": "evenodd" }, clip);

  const g = {};
  const CAPAS_BASE = {
    nafarroa: ["vecinos", "fondo", "relieve", "merindades", "municipios", "rios", "carreteras", "tren", "contorno"],
    irunerria: ["fondo", "suelo", "verde", "calles", "carreteras", "rios", "municipios", "barrios", "contorno"],
    aldezaharra: ["fondo", "verde", "rios", "calles", "edificios", "murallas", "contorno"],
  }[zona];
  for (const n of [...CAPAS_BASE, "estudio", "resalte", "marcas", "referencias", "etiquetas"]) g[n] = el("g", { class: "capa-" + n }, svg);

  // ----- dibujo de la base
  const refs = [];
  if (zona === "nafarroa") {
    for (const v of D.vecinos) el("path", { d: ruta(v.r, true), class: "vecino" }, g.vecinos);
    el("path", { d: ruta(D.contorno, true), class: "tierra", "fill-rule": "evenodd" }, g.fondo);
    el("image", { href: "relieve.jpg", x: 0, y: 0, width: W, height: H, preserveAspectRatio: "none", "clip-path": `url(#${idClip})`, class: "img-relieve" }, g.relieve)
      .addEventListener("error", (e) => e.target.remove());
    el("path", { d: D.territorios.map((m) => ruta(m.r, true)).join(""), class: "lim-mun" }, g.municipios);
    el("path", { d: D.merindades.map((m) => ruta(m.r, true)).join(""), class: "lim-mer" }, g.merindades);
    for (const r of D.rios) el("path", { d: ruta(r.l), class: "ctx-rio" + (r.km > 40 ? " mayor" : "") }, g.rios);
    for (const e of D.embalses) if (e.ha > 30) el("path", { d: ruta(e.r, true), class: "ctx-embalse" }, g.rios);
    for (const c of D.carreteras) el("path", { d: ruta(c.l), class: "ctx-ctra t-" + c.t }, g.carreteras);
    for (const f of D.ffcc) el("path", { d: ruta(f.l), class: "ctx-tren" + (f.sit === "En servicio" ? "" : " sin") }, g.tren);
    for (const n of CIUDADES) {
      const m = D.municipios.find((x) => x.n === n);
      if (!m) continue;
      const gr = el("g", { class: "ref", "data-c": m.c }, g.referencias);
      refs.push({ gr, x: m.x, y: m.y, c: el("circle", { cx: m.x, cy: m.y }, gr), t: el("text", { x: m.x, y: m.y }, gr) });
      refs.at(-1).t.textContent = n.split(" / ")[0].replace("Estella-Lizarra", "Estella");
    }
  } else {
    const C = B.ctx;
    const area = (capa, rs, clase) => rs?.length && el("path", { d: ruta(rs, true), class: clase, "fill-rule": "evenodd" }, capa);
    const lin = (capa, ps, clase) => ps?.length && el("path", { d: ruta(ps), class: clase }, capa);
    // alrededor de la zona: un fondo oscuro; dentro, la «tierra»
    el("rect", { x: X0 - W, y: Y0 - H, width: W * 3, height: H * 3, class: "vecino" }, g.fondo);
    area(g.fondo, B.contorno, "tierra");
    area(g.verde, C.verde, "ctx-verde");
    lin(g.rios, C.rios, "ctx-rio mayor");
    if (zona === "irunerria") {
      area(g.suelo, C.suelo, "ctx-suelo");
      lin(g.calles, C.calles, "ctx-calle");
      lin(g.carreteras, C.vias, "ctx-ctra");
      lin(g.carreteras, C.autovias, "ctx-ctra t-A");
      area(g.municipios, C.municipios, "lim-mun fuerte");
      area(g.barrios, C.barrios, "lim-barrio");
    } else {
      lin(g.calles, C.calles, "ctx-calle casco");
      area(g.edificios, C.edificios, "ctx-edif");
      lin(g.murallas, C.murallas, "ctx-muralla");
    }
  }
  el("path", { d: ruta(B.contorno, true), class: "contorno" + (zona === "nafarroa" ? "" : " zona"), "fill-rule": "evenodd" }, g.contorno);

  // ----- vista (viewBox) y escalado de símbolos
  let vb = { x: X0, y: Y0, w: W, h: H };
  const pxPorUnidad = () => svg.clientWidth / vb.w || 1;
  function escalar() {
    const k = 1 / pxPorUnidad();
    svg.style.setProperty("--k", k);
    for (const r of refs) { r.c.setAttribute("r", 3 * k); r.t.setAttribute("x", r.x + 6 * k); r.t.setAttribute("y", r.y + 4 * k); r.t.setAttribute("font-size", 12 * k); }
    for (const c of svg.querySelectorAll("[data-r]")) c.setAttribute("r", c.dataset.r * k);
    for (const t of svg.querySelectorAll("text[data-fs]")) {
      t.setAttribute("font-size", t.dataset.fs * k);
      if (t.dataset.dx) t.setAttribute("x", +t.dataset.x + t.dataset.dx * k);
      if (t.dataset.dy) t.setAttribute("y", +t.dataset.y + t.dataset.dy * k);
    }
    for (const p of svg.querySelectorAll("[data-pin]")) {
      p.setAttribute("transform", `translate(${p.dataset.x} ${p.dataset.y}) scale(${k})`);
    }
  }
  function aplicar() {
    svg.setAttribute("viewBox", `${vb.x} ${vb.y} ${vb.w} ${vb.h}`);
    escalar();
  }
  function ajustarProporcion(v) {           // mantiene la proporción del contenedor
    const r = svg.clientWidth / Math.max(1, svg.clientHeight);
    if (!isFinite(r) || r <= 0) return v;
    if (v.w / v.h > r) { const h = v.w / r; return { x: v.x, y: v.y - (h - v.h) / 2, w: v.w, h }; }
    const w = v.h * r; return { x: v.x - (w - v.w) / 2, y: v.y, w, h: v.h };
  }
  let anim = 0;
  function irA(destino, animar = true) {
    destino = ajustarProporcion(destino);
    cancelAnimationFrame(anim);
    if (!animar || matchMedia("(prefers-reduced-motion: reduce)").matches) { vb = destino; return aplicar(); }
    const desde = { ...vb }, t0 = performance.now(), dur = 450;
    const paso = (t) => {
      const u = Math.min(1, (t - t0) / dur), e = 1 - Math.pow(1 - u, 3);
      vb = { x: desde.x + (destino.x - desde.x) * e, y: desde.y + (destino.y - desde.y) * e, w: desde.w + (destino.w - desde.w) * e, h: desde.h + (destino.h - desde.h) * e };
      aplicar();
      if (u < 1) anim = requestAnimationFrame(paso);
    };
    anim = requestAnimationFrame(paso);
  }
  const verTodo = (animar = true) => irA({ x: X0, y: Y0, w: W, h: H }, animar);
  function encuadrar([x0, y0, x1, y1], margen = 0.25, minimo = 120) {
    minimo *= factor;                       // los mínimos están pensados para Navarra
    let w = Math.max(x1 - x0, minimo), h = Math.max(y1 - y0, minimo);
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
    w *= 1 + margen * 2; h *= 1 + margen * 2;
    irA({ x: cx - w / 2, y: cy - h / 2, w, h });
  }
  function zoom(f, cx = vb.x + vb.w / 2, cy = vb.y + vb.h / 2) {
    const w = Math.min(Math.max(vb.w * f, Z.zmin), W * 2.2), h = (w * vb.h) / vb.w;
    vb = { x: cx - ((cx - vb.x) * w) / vb.w, y: cy - ((cy - vb.y) * h) / vb.h, w, h };
    aplicar();
  }
  // pantalla → coordenadas del mapa, con la matriz real del SVG (exacto aunque haya bandas por la proporción)
  const aMapa = (cx, cy) => {
    const m = svg.getScreenCTM();
    if (m) { const p = new DOMPoint(cx, cy).matrixTransform(m.inverse()); return [p.x, p.y]; }
    const r = svg.getBoundingClientRect();
    return [vb.x + ((cx - r.left) / r.width) * vb.w, vb.y + ((cy - r.top) / r.height) * vb.h];
  };
  // unidades de mapa por píxel de pantalla (para arrastrar)
  const escalaPx = () => { const m = svg.getScreenCTM(); return m && m.a ? 1 / m.a : vb.w / Math.max(1, svg.clientWidth); };

  // ----- gestos: un toque pone la chincheta; arrastrar mueve; dos dedos o la rueda hacen zoom
  const punteros = new Map();
  let arrastre = null, pellizco = null;
  const empezarArrastre = (p, tocable, tipo) => {
    arrastre = { x: p.x, y: p.y, vb: { ...vb }, tocable, umbral: tipo === "mouse" ? 5 : 12, t: performance.now() };
  };
  svg.addEventListener("pointerdown", (e) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;          // solo el botón principal
    if (e.isPrimary) { punteros.clear(); pellizco = null; }           // gesto nuevo: fuera dedos «colgados»
    cancelAnimationFrame(anim);                                       // parar un encuadre animado en curso
    try { svg.setPointerCapture(e.pointerId); } catch { /* sin captura */ }
    punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (punteros.size === 1) empezarArrastre(punteros.get(e.pointerId), true, e.pointerType);
    else if (punteros.size === 2) {
      const [a, b] = [...punteros.values()];
      pellizco = { d: Math.hypot(a.x - b.x, a.y - b.y), vb: { ...vb }, c: aMapa((a.x + b.x) / 2, (a.y + b.y) / 2) };
      if (arrastre) arrastre.tocable = false;
    }
    for (const p of svg.parentElement?.querySelectorAll(".capas-pop") || []) p.hidden = true;   // tocar el mapa cierra el menú de capas
  });
  svg.addEventListener("pointermove", (e) => {
    if (!punteros.has(e.pointerId)) return;
    punteros.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pellizco && punteros.size === 2) {
      const [a, b] = [...punteros.values()];
      const d = Math.hypot(a.x - b.x, a.y - b.y), f = pellizco.d / Math.max(d, 1);
      const w = Math.min(Math.max(pellizco.vb.w * f, Z.zmin), W * 2.2), h = (w * pellizco.vb.h) / pellizco.vb.w;
      const [cx, cy] = pellizco.c, r = svg.getBoundingClientRect();
      const mx = ((a.x + b.x) / 2 - r.left) / r.width, my = ((a.y + b.y) / 2 - r.top) / r.height;
      vb = { x: cx - mx * w, y: cy - my * h, w, h };
      aplicar();
    } else if (arrastre && punteros.size === 1) {
      const dx = e.clientX - arrastre.x, dy = e.clientY - arrastre.y;
      if (arrastre.tocable && Math.hypot(dx, dy) > arrastre.umbral) {
        arrastre.tocable = false;                                     // ya es un arrastre: se mueve desde aquí, sin salto
        arrastre.x = e.clientX; arrastre.y = e.clientY; arrastre.vb = { ...vb };
        return;
      }
      if (!arrastre.tocable) {
        const k = escalaPx();
        vb = { ...vb, x: arrastre.vb.x - dx * k, y: arrastre.vb.y - dy * k };
        aplicar();
      }
    }
  });
  const soltar = (e) => {
    if (!punteros.has(e.pointerId)) return;
    const toque = e.type === "pointerup" && arrastre?.tocable && punteros.size === 1;
    punteros.delete(e.pointerId);
    if (toque && alTocar) alTocar(...aMapa(arrastre.x, arrastre.y));   // donde empezó el toque, no donde se levantó
    if (punteros.size === 1) {                                        // queda un dedo tras pellizcar: sigue arrastrando sin saltar
      pellizco = null;
      empezarArrastre([...punteros.values()][0], false, e.pointerType);
    }
    if (punteros.size === 0) { arrastre = null; pellizco = null; }
  };
  svg.addEventListener("pointerup", soltar);
  svg.addEventListener("pointercancel", soltar);
  svg.addEventListener("lostpointercapture", soltar);
  svg.addEventListener("contextmenu", (e) => e.preventDefault());    // pulsación larga en el móvil
  svg.addEventListener("wheel", (e) => {
    e.preventDefault();
    cancelAnimationFrame(anim);
    const f = Math.pow(1.0018, Math.max(-300, Math.min(300, e.deltaMode === 1 ? e.deltaY * 33 : e.deltaY)));   // suave con trackpad y con rueda
    zoom(f, ...aMapa(e.clientX, e.clientY));
  }, { passive: false });
  new ResizeObserver(() => { vb = ajustarProporcion(vb); aplicar(); }).observe(svg);

  // ----- capas de contexto
  const visibles = {};
  function capas(estado, ocultarPor = []) {
    for (const [k, def] of Object.entries(CAPAS[zona])) {
      const on = !!estado[k] && !(def.delata || []).some((c) => ocultarPor.includes(c));
      visibles[k] = on;
      g[k].style.display = on ? "" : "none";
    }
  }
  function ocultarReferencia(codigo) {
    for (const r of refs) r.gr.style.display = r.gr.dataset.c == codigo ? "none" : "";
  }

  // ----- dibujo de objetivos
  function dibujarObjetivo(o, capa, { color = CATS[o.cat].c, clase = "", etiqueta = false, fino = false } = {}) {
    const G = o.g, gr = el("g", { class: "obj " + clase, "data-id": o.id, style: `--c:${color}` }, capa);
    if (G.t === "area") el("path", { d: ruta(G.r, true), class: "obj-area" + (fino ? " fino" : ""), "fill-rule": "evenodd" }, gr);
    else if (G.t === "linea") {
      el("path", { d: ruta(G.l), class: "obj-linea-halo" }, gr);
      el("path", { d: ruta(G.l), class: "obj-linea" + (fino ? " fino" : "") }, gr);
    }
    if (G.t === "punto" || o.cat === "eolico") el("circle", { cx: G.x, cy: G.y, "data-r": fino ? 4 : 7, class: "obj-punto" }, gr);
    if (etiqueta) {
      const t = el("text", { x: G.x, y: G.y, "data-x": G.x, "data-y": G.y, "data-dy": -12, "data-fs": 13, class: "obj-etq", "text-anchor": "middle" }, g.etiquetas);
      t.textContent = o.n;
      gr._etq = t;
    }
    escalar();
    return gr;
  }
  function pin(x, y, clase = "") {
    const p = el("g", { class: "pin " + clase, "data-pin": 1, "data-x": x, "data-y": y }, g.marcas);
    el("path", { d: "M0 0 C -2 -8 -10 -12 -10 -20 A 10 10 0 1 1 10 -20 C 10 -12 2 -8 0 0 Z", class: "pin-cuerpo" }, p);
    el("circle", { cx: 0, cy: -20, r: 3.6, class: "pin-ojo" }, p);
    escalar();
    return p;
  }
  function union(x1, y1, x2, y2) { return el("line", { x1, y1, x2, y2, class: "union" }, g.marcas); }
  function limpiar() { for (const k of ["resalte", "marcas", "etiquetas", "estudio"]) g[k].replaceChildren(); }

  verTodo(false);
  return { zona, factor, svg, g, capas, ocultarReferencia, dibujarObjetivo, pin, union, limpiar, encuadrar, verTodo, zoom, escalar, irA, visibles, get vista() { return vb; } };
}
