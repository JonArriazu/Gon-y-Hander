// Arranque de Gon y Hander: une la portada, la clasificación, los retos privados, Historia y el motor de Geografía.
import { $, h, ir, registrar, ponerGuardia, toast, hoy, MODOS, rejilla, vistaActual } from "./comun.js";
import * as ON from "./online.js";
import * as PR from "./progreso.js";
import * as P from "./portada.js";
import * as M from "./marcador.js";
import * as R from "./desafios.js";
import * as HIS from "./historia.js";
import { arrancar as animar } from "./animaciones.js";

// el motor de Geografía (mapas y datos) se carga en segundo plano
let geoP = null;
const GEO = () => (geoP ||= import("./app.js").then((g) => { g.enganchar(ganchosGeo); return g; }).catch((e) => { geoP = null; toast("No se pudieron cargar los mapas"); throw e; }));
const esHis = (modo) => MODOS[modo]?.juego === "his";
const fmtKm = (km) => (km < 1 ? `${Math.round(km * 1000)} m` : `${Math.round(km * 10) / 10} km`);

// desglose del día de un modo, para el final de cada reto: todos los que han jugado, pregunta a pregunta
async function desgloseHoy(modo, f = hoy()) {
  try {
    const [rs, nombres] = await Promise.all([ON.resultados({ fresco: true }), ON.nombres()]);
    const yo = ON.miUid();
    const del = rs.filter((r) => r.modo === modo && r.fecha === f).sort((a, b) => b.puntos - a.puntos);
    if (!del.length) return null;
    const etq = esHis(modo) ? HIS.etiquetas(modo, f) : GEO().then((g) => g.etiquetasDiario(modo, f));
    const pos = (r) => 1 + del.filter((x) => x.puntos > r.puntos).length;
    return h("div", {},
      rejilla(del.map((r) => ({ nombre: `${pos(r)}. ${nombres.get(r.uid) || r.nombre}`, yo: r.uid === yo, rondas: r.rondas, total: r.puntos })), { nombres: etq, total: true }),
      h("div", { class: "acciones izq" }, h("button", { class: "enlace", onclick: () => ir("marcador", modo) }, "Clasificación completa")));
  } catch { return null; }
}
async function detalle(modo, f) {
  const m = await ON.envios(modo, f);
  if (!m) return null;
  const fx = esHis(modo) ? HIS.formatoAnio : fmtKm;
  return new Map([...m].map(([uid, l]) => [uid, (l || []).map((x) => (x == null ? null : fx(x)))]));
}

const ganchosGeo = { retar: R.retar, crearDuelo: R.crear, invitar: R.invitar, tablaDuelo: R.tablaDuelo, desgloseHoy, alTerminar: () => P.olvidar() };
P.enganchar({ jugar: (modo, f) => (esHis(modo) ? HIS.abrir(modo, f) : GEO().then((g) => g.jugarDiario(modo, f))), retar: R.retar });
M.enganchar({ retar: R.retar, etiquetas: (modo, f) => (esHis(modo) ? HIS.etiquetas(modo, f) : GEO().then((g) => g.etiquetasDiario(modo, f))), det: detalle, pedirCuenta: P.pedirCuenta });
R.enganchar({ nuevoGeo: (modo) => GEO().then((g) => g.jugarNuevoDuelo(modo)), nuevoHis: (modo) => HIS.nuevoDuelo(modo), jugarHisReto: (D, id) => HIS.abrirReto(D, id), jugarGeo: (cfg, id, D) => GEO().then((g) => g.jugarDuelo(cfg, id, D?.modo)), jugarHis: (modo, f, id) => HIS.abrir(modo, f, { duelo: id }), pedirCuenta: P.pedirCuenta });
HIS.enganchar({ alTerminar: () => P.olvidar(), retar: R.retar, crearDuelo: R.crear, invitar: R.invitar, tablaDuelo: R.tablaDuelo, desgloseHoy, pedirCuenta: P.pedirCuenta });

ponerGuardia(() => {
  if (HIS.enCurso() && vistaActual === "hjuego" && !confirm("¿Dejar el reto a medias? Tus respuestas se guardan.")) return false;
  return geoGuardia();
});
let geoGuardia = () => true;
GEO().then((g) => { geoGuardia = g.guardia; }).catch(() => {});

// ---------------------------------------------------------------- perfil
registrar("perfil", async () => {
  const c = ON.cuenta();
  $("pFuera").hidden = !!c; $("pDentro").hidden = !c;
  if (!c) return $("pAcceso").replaceChildren(P.pedirCuenta());
  const nombre = PR.perfil().nombre || c.nombre || c.email || "";
  $("pAvatar").replaceChildren(c.foto ? h("img", { src: c.foto, alt: "", referrerpolicy: "no-referrer" }) : (nombre[0] || "?").toUpperCase());
  $("pNombreVer").textContent = nombre; $("pEmail").textContent = c.email || "";
  $("pNombre").value = PR.perfil().nombre || "";
  P.pintarPerfilRetos();
  GEO().then((g) => g.pintarProgreso()).catch(() => {});
});

// ---------------------------------------------------------------- enlaces: #duelo=ID, #liga=CÓDIGO y retos antiguos (#reto=…)
async function revisarEnlace() {
  const d = /duelo=([A-Z0-9]{9})/.exec(location.hash), l = /liga=([A-Za-z0-9]{6})/.exec(location.hash);
  if (d || l) history.replaceState(null, "", location.pathname + location.search);
  if (d) return R.abrirDuelo(d[1]);
  if (l) { await M.invitacionLiga(l[1].toUpperCase()); return ir("marcador"); }
  if (/reto=/.test(location.hash)) (await GEO()).revisarEnlace();
}
window.addEventListener("hashchange", revisarEnlace);

// ---------------------------------------------------------------- arranque
ir("inicio");
try { animar(); } catch (e) { console.warn(e); document.body.classList.remove("intro"); }
ON.comprobarCuenta().then(async (ok) => {
  if (ok) return;
  await ON.salirCuenta().catch(() => {});
  toast("Esta cuenta se ha dado de baja.", 5000);
  setTimeout(() => location.reload(), 2500);
});
if (ON.cuenta()) ON.sincronizar().catch(() => {});
ON.subir();
revisarEnlace();

if ("serviceWorker" in navigator && location.protocol === "https:") {
  // al llegar una versión nueva, recarga (salvo en mitad de una partida)
  const habia = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener("controllerchange", () => { if (habia && !HIS.enCurso() && !["juego", "test", "hjuego"].includes(vistaActual)) location.reload(); });
  navigator.serviceWorker.register("sw.js").then((r) => r.update()).catch(() => {});
}
window.GYH = { ON, PR, GEO, ir };
