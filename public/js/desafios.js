// Retos privados: cualquiera reta a otros a una partida concreta (un reto diario de cualquier día o una partida de los
// modos extra). Cada reto tiene su propia clasificación, aparte de la general, y no suma puntos en ella.
import { $, h, fmt, toast, hoy, fmtDia, MODOS, JUEGOS, nombreModo, rejilla, registrar, abrirDialogo, compartir, ir } from "./comun.js";
import * as ON from "./online.js";
import * as PR from "./progreso.js";

const EXTRA = { localiza: "Kokatu", test: "Test", crono: "Contrarreloj", fotos: "Fotos libres", repaso: "Repaso" };
export const modoDeCfg = (cfg) => (cfg.m === "diario" ? (cfg.fo ? "geo-fotos" : "geo-mapa") : "geo-" + cfg.m);
export function nombreReto(modo, cfg) {
  if (MODOS[modo]) return nombreModo(modo) + (cfg?.f ? " · " + (cfg.f === hoy() ? "hoy" : fmtDia(cfg.f)) : "");
  return "Geografía · " + (EXTRA[modo.slice(4)] || modo.slice(4));
}
const esTest = (modo) => modo === "geo-test";
const fmtTot = (modo, t) => (esTest(modo) ? String(Math.round(t * 10) / 10) : fmt.format(t));

let ganchos = { jugarGeo: null, jugarHis: null, jugarHisReto: null, nuevoGeo: null, nuevoHis: null, pedirCuenta: null };
export const enganchar = (g) => Object.assign(ganchos, g);

// ---------------------------------------------------------------- retar
// En los cuatro modos del día, «Retar» abre un duelo nuevo: 10 preguntas distintas a las del reto diario,
// que juegas tú primero; al acabar sale el enlace. En los modos extra de geografía se reta a la misma partida.
export function retar({ modo, cfg, puntos, rondas, det = null }) {
  if (!ON.cuenta()) return toast("Entra con tu cuenta para retar a alguien");
  if (MODOS[modo]) return nuevoDuelo(modo);
  return crear({ modo, cfg, puntos, rondas, det });
}
export async function nuevoDuelo(modo) {
  if (!ON.cuenta()) { ir("perfil"); return toast("Entra con tu cuenta para retar a alguien"); }
  $("drTitulo").textContent = "Nuevo duelo · " + nombreModo(modo);
  $("drCuerpo").replaceChildren(h("p", {}, "10 preguntas nuevas. Juegas tú y luego mandas el enlace."), h("p", { class: "suave" }, "No cuenta en la clasificación."));
  $("drAceptar").textContent = "Jugar";
  if (await abrirDialogo($("dlgReto")) !== "ok") return;
  return MODOS[modo].juego === "his" ? ganchos.nuevoHis?.(modo) : ganchos.nuevoGeo?.(modo);
}
// crea el duelo con mi resultado y comparte el enlace; devuelve su id
export async function crear({ modo, cfg = {}, reto = null, puntos, rondas, det = null }) {
  let d;
  try { toast("Creando el duelo…"); d = await ON.crearDuelo({ modo, cfg, reto, puntos, rondas, det }); }
  catch { toast(navigator.onLine ? "No se pudo crear el duelo" : "Necesitas conexión"); return null; }
  await invitar(d, { modo, cfg }, puntos);
  return d;
}
export async function invitar(id, D = null, puntos = null) {
  D ||= await ON.leerDuelo(id).catch(() => null);
  const txt = `Te reto en Gon y Hander · ${nombreReto(D?.modo || "", D?.cfg)}` + (puntos != null ? `: he sacado ${fmtTot(D.modo, puntos)}. ¿Me superas?` : "");
  const r = await compartir({ titulo: "Gon y Hander", texto: txt, url: location.origin + location.pathname + "#duelo=" + id });
  if (r === "copiado") toast("Enlace copiado: mándalo a quien quieras");
}

// ---------------------------------------------------------------- abrir un enlace #duelo=ID
export async function abrirDuelo(id) {
  let D;
  try { D = await ON.leerDuelo(id); } catch { return toast("Necesitas conexión para abrir el reto"); }
  if (!D) return toast("Ese reto no existe");
  const resp = await ON.respuestasDuelo(id).catch(() => []);
  const uid = ON.miUid();
  if (uid && resp.some((r) => r.uid === uid)) { ON.recordarDuelo(id, D.modo, D.cfg); return ir("retos", id); }
  $("drTitulo").textContent = `${D.nombre} te reta`;
  const suyo = resp.find((r) => r.uid === D.creador);
  $("drCuerpo").replaceChildren(h("p", { class: "reto-modo" }, nombreReto(D.modo, D.cfg)),
    suyo ? h("p", { class: "gran-num" }, fmtTot(D.modo, suyo.puntos)) : null,
    h("p", { class: "suave" }, `${resp.length} ${resp.length === 1 ? "jugador" : "jugadores"} · clasificación privada`));
  $("drAceptar").textContent = "Jugar";
  if (await abrirDialogo($("dlgReto")) !== "ok") return;
  if (!ON.cuenta()) { ir("perfil"); return toast("Entra con tu cuenta y vuelve a abrir el enlace", 3500); }
  ON.recordarDuelo(id, D.modo, D.cfg);
  if (D.reto) return ganchos.jugarHisReto?.(D, id);
  if (MODOS[D.modo]?.juego === "his") return ganchos.jugarHis?.(D.modo, D.cfg.f, id);
  ganchos.jugarGeo?.(D.cfg, id, D);
}

// ---------------------------------------------------------------- clasificación privada de un reto
export async function tablaDuelo(id) {
  let D, resp, nombres;
  try { [D, resp, nombres] = await Promise.all([ON.leerDuelo(id), ON.respuestasDuelo(id), ON.nombres().catch(() => new Map())]); } catch { return null; }
  if (!D) return null;
  const uid = ON.miUid();
  resp = resp.map((r) => ({ ...r, nombre: nombres.get(r.uid) || r.nombre, puntos: r.puntos ?? r.t, rondas: r.rondas ?? r.p })).sort((a, b) => b.puntos - a.puntos);
  const pos = (r) => 1 + resp.filter((x) => x.puntos > r.puntos).length;
  const lista = h("ol", { class: "podio-lista" }, resp.map((r) => h("li", { class: (r.uid === uid ? "yo " : "") + (pos(r) <= 3 ? "p" + pos(r) : "") },
    h("span", { class: "pos" }, pos(r) <= 3 ? ["🥇", "🥈", "🥉"][pos(r) - 1] : pos(r)), h("span", { class: "nom" }, r.nombre),
    esTest(D.modo) ? h("span") : h("span", { class: "barra-mini" }, h("i", { style: `width:${Math.min(100, r.puntos / 10)}%` })),
    h("b", { class: "pts" }, fmtTot(D.modo, r.puntos)))));
  const rej = D.modo === "geo-crono" ? null : rejilla(resp.map((r) => ({ nombre: r.nombre, yo: r.uid === uid, rondas: r.rondas, det: null })), { test: esTest(D.modo) });
  return h("div", { class: "duelo-tabla" },
    h("div", { class: "cab-sec" }, h("h3", {}, nombreReto(D.modo, D.cfg)), h("button", { class: "enlace", onclick: () => compartirDuelo(id, D) }, "Invitar")),
    lista, rej, h("p", { class: "suave peque" }, `Creado por ${nombres.get(D.creador) || D.nombre} · no cuenta en la general`));
}
const compartirDuelo = (id, D) => invitar(id, D);

// ---------------------------------------------------------------- vista Retos
registrar("retos", pintarRetos);
async function pintarRetos(abrirId) {
  const raiz = $("rtCuerpo");
  if (!ON.cuenta()) return raiz.replaceChildren(ganchos.pedirCuenta?.() || "");
  const mios = PR.leer("desafios", []);
  const nuevo = h("section", { class: "bloque nuevo-duelo" }, h("h3", {}, "Nuevo duelo"),
    h("div", { class: "duelo-modos" }, Object.entries(MODOS).map(([id, m]) => h("button", { class: "sec juego-" + m.juego, onclick: () => nuevoDuelo(id) },
      h("span", { class: "chip-juego" }, JUEGOS[m.juego].letra), m.ico, " ", m.n))));
  if (!mios.length) return raiz.replaceChildren(nuevo, h("p", { class: "vacio" }, "Aún no tienes duelos."));
  const rivales = h("section", { class: "bloque" }, h("h3", {}, "Cara a cara"), h("div", { class: "cargando" }, h("div", { class: "spin" })));
  const lista = h("section", { class: "bloque" }, h("h3", {}, "Mis retos"), mios.map((x) => {
    const det = h("details", { class: "reto-item", open: x.d === abrirId ? "" : null },
      h("summary", {}, h("span", { class: "chip-juego juego-" + (x.modo.startsWith("his") ? "his" : "geo") }, x.modo.startsWith("his") ? "H" : "G"),
        h("b", {}, nombreReto(x.modo, { f: x.f })), h("small", { class: "suave" }, fmtDia(new Date(x.ts).toISOString().slice(0, 10)))),
      h("div", { class: "reto-cuerpo" }));
    const cargar = async () => { const c = det.querySelector(".reto-cuerpo"); if (c.dataset.ok) return; c.dataset.ok = 1; c.append(h("div", { class: "cargando" }, h("div", { class: "spin" }))); c.replaceChildren((await tablaDuelo(x.d)) || h("p", { class: "vacio" }, "No se pudo cargar.")); };
    det.addEventListener("toggle", () => det.open && cargar());
    if (det.open) cargar();
    return det;
  }));
  raiz.replaceChildren(nuevo, rivales, lista);
  // cara a cara: en cada reto compartido, quién sacó más
  const uid = ON.miUid(), cara = new Map();
  const todas = await Promise.all(mios.slice(0, 40).map((x) => ON.respuestasDuelo(x.d).catch(() => [])));
  const nombres = await ON.nombres().catch(() => new Map());
  for (const resp of todas) {
    const yo = resp.find((r) => r.uid === uid); if (!yo) continue;
    const mio = yo.puntos ?? yo.t;
    for (const r of resp) {
      if (r.uid === uid) continue;
      const n = nombres.get(r.uid) || r.nombre, s = r.puntos ?? r.t, c = cara.get(n) || { n, g: 0, p: 0, e: 0 };
      if (mio > s) c.g++; else if (mio < s) c.p++; else c.e++;
      cara.set(n, c);
    }
  }
  for (const r of PR.rivales()) { const c = cara.get(r.n) || { n: r.n, g: 0, p: 0, e: 0 }; c.g += r.g; c.p += r.p; c.e += r.e; cara.set(r.n, c); }   // duelos por enlace antiguos
  const l = [...cara.values()].sort((a, b) => b.g - b.p - (a.g - a.p) || b.g - a.g);
  rivales.replaceChildren(h("h3", {}, "Cara a cara"), l.length ? h("table", { class: "tabla cara" },
    h("thead", {}, h("tr", {}, h("th", { class: "izq" }, "Rival"), h("th", {}, "Ganas"), h("th", {}, "Pierdes"), h("th", {}, "Empates"))),
    h("tbody", {}, l.map((c) => h("tr", {}, h("td", { class: "izq" }, c.n), h("td", { class: "bien" }, c.g), h("td", { class: "mal" }, c.p), h("td", {}, c.e)))))
    : h("p", { class: "vacio" }, "Cuando alguien juegue uno de tus retos, aparecerá aquí."));
}
export { JUEGOS };
