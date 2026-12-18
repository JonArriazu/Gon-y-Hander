// Portada (elegir Geografía o Historia), la ficha de cada juego con sus dos retos diarios y los anteriores,
// el acceso (Google o correo y contraseña), los retos diarios en el perfil y el panel de administración.
import { $, h, fmt, toast, hoy, masDias, fmtDia, JUEGOS, MODOS, modosDe, rejilla, registrar, ir, vistaActual } from "./comun.js";
import * as ON from "./online.js";
import * as PR from "./progreso.js";

let ganchos = { jugar: null, retar: null };
export const enganchar = (g) => Object.assign(ganchos, g);

// resultados propios (los que cuentan) y partidas de práctica de días anteriores
let mios = null;
export async function misDatos(fresco = false) {
  if (mios && !fresco) return mios;
  const l = ON.cuenta() ? await ON.misResultados().catch(() => []) : [];
  mios = new Map(l.map((r) => [`${r.modo}_${r.fecha}`, r]));
  return mios;
}
export const olvidar = () => { mios = null; };
const practica = (modo, f) => PR.leer("archivo", {})[`${modo}_${f}`] || null;
const racha = (m, modo) => ON.rachaDe([...m.values()].filter((r) => r.modo === modo).map((r) => r.fecha));

// ---------------------------------------------------------------- portada
const IMG_JUEGO = { geo: "irati", his: "ujue" };
registrar("inicio", pintarInicio);
// sección «Cómo se juega»: al pasar por cada reto cambia la foto; al pulsarlo se juega el de hoy
for (const b of document.querySelectorAll("#iServicios .services-text")) {
  const marcar = () => {
    for (const x of document.querySelectorAll("#iServicios .services-text")) x.classList.toggle("on", x === b);
    document.querySelectorAll("#iServicios .services-images").forEach((im, k) => im.classList.toggle("on", String(k) === b.dataset.img));
  };
  b.addEventListener("pointerenter", marcar);
  b.addEventListener("focus", marcar);
  b.addEventListener("click", () => jugar(b.dataset.modo, hoy()));
}
document.getElementById("iJugar")?.addEventListener("click", (e) => { e.preventDefault(); $("iJuegos").scrollIntoView({ behavior: "smooth", block: "start" }); });
async function pintarInicio() {
  const raiz = $("iJuegos");
  const lista = Object.values(JUEGOS);
  const pintarCon = (m) => raiz.replaceChildren(...lista.map((j, i) => h("article", { class: "juego-tarjeta juego-" + j.id, onclick: (e) => { if (!e.target.closest(".modo-chip")) ir(j.id); } },
    h("div", { class: "juego-imagen" },
      h("img", { src: `img/portada/${IMG_JUEGO[j.id]}.webp`, alt: "", loading: "lazy", class: "project-image" }), h("div", { class: "overlay" }),
      h("div", { class: "project-main" },
        h("h2", { class: "diffrence" }, j.n),
        h("p", { class: "project-category-text" }, `( ${modosDe(j.id).map((md) => (md.id === "his-fotos" ? "Fotos antiguas" : md.n)).join(" · ")} )`),
        h("div", { class: "discover" }, h("span", { class: "paragraph-title" }, "Entrar ↗"))),
      h("div", { class: "project-counter-holder" }, h("span", {}, i + 1), h("span", {}, "/"), h("span", {}, lista.length))),
    h("div", { class: "modo-chips" }, modosDe(j.id).map((md) => {
      const r = m?.get(`${md.id}_${hoy()}`);
      return h("button", { class: "modo-chip" + (r ? " hecho" : ""), onclick: () => (r ? ir("marcador", md.id) : jugar(md.id, hoy())) },
        h("span", {}, md.ico, " ", md.n), r ? h("b", {}, fmt.format(r.puntos)) : h("b", { class: "jugar" }, "Jugar"),
        m ? h("small", { title: "Días seguidos" }, `🔥 ${racha(m, md.id)}`) : null);
    })))));
  pintarCon(mios);
  pintarCon(await misDatos(true));
}

// ---------------------------------------------------------------- ficha de cada juego
registrar("geo", () => pintarJuego("geo"));
registrar("his", () => pintarJuego("his"));
async function pintarJuego(j) {
  const raiz = $(j === "geo" ? "gCuerpo" : "hCuerpo");
  const pintarCon = (m) => {
    const tarjetas = modosDe(j).map((md) => {
      const r = m?.get(`${md.id}_${hoy()}`);
      return h("article", { class: "reto-tarjeta" + (r ? " hecho" : "") },
        h("div", { class: "reto-cab" }, h("h3", {}, md.ico, " ", md.n), m ? h("span", { class: "racha", title: "Días seguidos" }, "🔥 ", racha(m, md.id)) : null),
        r ? [h("p", { class: "reto-pts" }, fmt.format(r.puntos), h("small", {}, " / 1000")), rejilla([{ rondas: r.rondas }], { mejor: false }),
          h("div", { class: "acciones izq" }, h("button", { class: "sec", onclick: () => ir("marcador", md.id) }, "Clasificación"),
            h("button", { class: "sec", onclick: () => ganchos.retar?.({ modo: md.id, cfg: { f: hoy() }, puntos: r.puntos, rondas: r.rondas }) }, "Retar"),
            j === "his" ? h("button", { class: "enlace", onclick: () => jugar(md.id, hoy()) }, "Ver respuestas") : null)]
          : h("button", { class: "pri ancho", onclick: () => jugar(md.id, hoy()) }, "Jugar"));
    });
    const dias = Array.from({ length: 13 }, (_, i) => masDias(hoy(), -(i + 1)));
    const archivo = h("details", { class: "bloque archivo" }, h("summary", {}, h("h3", {}, "Retos anteriores")),
      h("table", { class: "tabla archivo-t" },
        h("thead", {}, h("tr", {}, h("th", { class: "izq" }, "Día"), modosDe(j).map((md) => h("th", {}, md.n)))),
        h("tbody", {}, dias.map((f) => h("tr", {}, h("td", { class: "izq" }, fmtDia(f, { weekday: "short", day: "numeric", month: "short" })),
          modosDe(j).map((md) => {
            const r = m?.get(`${md.id}_${f}`), p = practica(md.id, f);
            return h("td", {}, h("button", { class: "celda" + (r ? " hecho" : p ? " practica" : ""), title: r ? "Contó en la clasificación" : p ? "Práctica" : "Jugar (práctica, no cuenta)", onclick: () => jugar(md.id, f) },
              r ? fmt.format(r.puntos) : p ? fmt.format(p.puntos) : "Jugar"));
          }))))));
    raiz.replaceChildren(...[h("div", { class: "retos-dia" }, tarjetas),
      j === "geo" ? h("button", { class: "extra-btn", onclick: () => ir("extra") }, h("b", {}, "Modos de juego extra"), h("span", {}, "Kokatu · Fotos · Test · Contrarreloj · Repaso · Estudiar")) : null,
      archivo].filter(Boolean));
  };
  pintarCon(mios);
  pintarCon(await misDatos(true));
}
function jugar(modo, f) { ganchos.jugar?.(modo, f); }

// ---------------------------------------------------------------- acceso: Google o correo y contraseña
export function pedirCuenta() {
  ON.preparar();
  const correo = h("input", { type: "email", placeholder: "Correo", autocomplete: "email" });
  const clave = h("input", { type: "password", placeholder: "Contraseña", autocomplete: "current-password" });
  const err = h("p", { class: "error peque" });
  const listo = () => { olvidar(); toast("Dentro"); ir(vistaActual); };
  const fallo = (e) => {
    const c = e?.code || "";
    err.textContent = c.includes("invalid-credential") || c.includes("wrong-password") || c.includes("user-not-found") ? "Correo o contraseña incorrectos."
      : c.includes("email-already-in-use") ? "Ese correo ya tiene cuenta: entra o restablece la contraseña."
      : c.includes("weak-password") ? "La contraseña debe tener al menos 6 caracteres."
      : c.includes("invalid-email") ? "Correo no válido." : c.includes("popup") ? "" : "No se pudo entrar. Inténtalo otra vez.";
  };
  const con = (f) => async () => { err.textContent = ""; try { await f(); listo(); } catch (e) { fallo(e); } };
  return h("div", { class: "acceso" },
    h("button", { class: "pri boton-google", onclick: con(() => ON.entrarGoogle()) }, h("span", { class: "g" }, "G"), "Entrar con Google"),
    h("div", { class: "o" }, "o"),
    h("form", { class: "acceso-correo", onsubmit: (e) => { e.preventDefault(); con(() => ON.entrarCorreo(correo.value.trim(), clave.value))(); } },
      correo, clave,
      h("div", { class: "acciones" },
        h("button", { type: "button", class: "sec", onclick: con(() => ON.entrarCorreo(correo.value.trim(), clave.value, true)) }, "Crear cuenta"),
        h("button", { class: "pri" }, "Entrar")),
      h("button", { type: "button", class: "enlace", onclick: async () => {
        const c = correo.value.trim();
        if (!c) { err.textContent = "Escribe tu correo y vuelve a pulsar."; return correo.focus(); }
        try { await ON.restablecer(c); toast(`Si ${c} tiene cuenta, le llegará un enlace para poner la contraseña`, 4500); } catch (e) { fallo(e); }
      } }, "¿Has olvidado la contraseña?")),
    err);
}

// ---------------------------------------------------------------- perfil: los retos diarios
export async function pintarPerfilRetos() {
  const caja = $("pRetos"); if (!caja) return;
  const m = await misDatos();
  const filas = Object.values(MODOS).map((md) => {
    const l = [...m.values()].filter((r) => r.modo === md.id);
    return h("tr", {}, h("td", { class: "izq" }, h("span", { class: "chip-juego juego-" + md.juego }, JUEGOS[md.juego].letra), md.n),
      h("td", {}, l.length), h("td", {}, l.length ? fmt.format(Math.round(l.reduce((a, r) => a + r.puntos, 0) / l.length)) : "–"),
      h("td", {}, l.length ? fmt.format(Math.max(...l.map((r) => r.puntos))) : "–"), h("td", {}, racha(m, md.id)));
  });
  caja.replaceChildren(h("table", { class: "tabla" }, h("thead", {}, h("tr", {}, h("th", { class: "izq" }, "Reto"), h("th", {}, "Jugados"), h("th", {}, "Media"), h("th", {}, "Mejor"), h("th", {}, "🔥"))), h("tbody", {}, filas)));
  const c = ON.cuenta();
  $("pClave").replaceChildren(c?.email ? h("button", { class: "sec", onclick: async () => {
    try { await ON.restablecer(c.email); toast(`Enlace enviado a ${c.email}`, 4000); } catch { toast("No se pudo enviar el correo"); }
  } }, "Poner o cambiar contraseña") : "", ON.soyAdmin() ? h("button", { class: "sec", "data-ir": "admin" }, "Administración") : "");
}

// ---------------------------------------------------------------- administración (Ander y Jon)
registrar("admin", pintarAdmin);
async function pintarAdmin() {
  const raiz = $("aCuerpo");
  if (!ON.soyAdmin()) return raiz.replaceChildren(h("p", { class: "vacio" }, "Solo para administradores."));
  raiz.replaceChildren(h("div", { class: "cargando" }, h("div", { class: "spin" })));
  let l;
  try { l = await ON.cuentas(); } catch (e) { return raiz.replaceChildren(h("p", { class: "vacio" }, "No se pudieron cargar las cuentas: " + (e.code || e.message))); }
  const filtro = h("input", { type: "search", placeholder: "Buscar nombre o correo" });
  const tabla = h("tbody");
  const pintarFilas = () => {
    const q = filtro.value.trim().toLowerCase();
    tabla.replaceChildren(...l.filter((x) => !q || (x.nombre + " " + x.email).toLowerCase().includes(q)).map((x) => h("tr", { class: x.baja ? "baja" : "" },
      h("td", { class: "izq" }, h("b", {}, x.nombre || "(sin nombre)"), h("br"), h("small", { class: "suave" }, x.email || x.uid.slice(0, 10))),
      h("td", {}, x.retos), h("td", {}, x.ultimo ? fmtDia(x.ultimo) : "–"),
      h("td", { class: "acc" },
        x.email ? h("button", { class: "enlace", title: "Enviar enlace para restablecer la contraseña", onclick: async () => { try { await ON.restablecer(x.email); toast(`Enviado a ${x.email}`); } catch { toast("No se pudo enviar"); } } }, "Contraseña") : null,
        ON.ADMINS.includes(x.uid) ? null : x.baja
          ? h("button", { class: "enlace", onclick: async () => { await ON.readmitir(x.uid); x.baja = false; pintarFilas(); toast("Cuenta readmitida"); } }, "Readmitir")
          : h("button", { class: "enlace peligro", onclick: async () => {
            if (!confirm(`¿Eliminar la cuenta de «${x.nombre || x.email || x.uid}»? Se borran sus resultados, su progreso y sus retos, y no podrá volver a jugar.`)) return;
            try { const n = await ON.eliminarCuenta(x.uid); x.baja = true; x.retos = 0; pintarFilas(); toast(`Cuenta eliminada (${n} documentos)`); } catch (e) { toast("No se pudo eliminar: " + (e.code || e.message)); }
          } }, "Eliminar")))));
  };
  filtro.oninput = pintarFilas;
  raiz.replaceChildren(filtro, h("table", { class: "tabla admin" }, h("thead", {}, h("tr", {}, h("th", { class: "izq" }, "Cuenta"), h("th", {}, "Retos"), h("th", {}, "Último"), h("th", {}))), tabla),
    h("p", { class: "suave peque" }, `${l.length} cuentas`));
  pintarFilas();
}
