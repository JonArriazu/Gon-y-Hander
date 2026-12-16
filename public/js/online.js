// Parte online (Firebase «gon-y-hander»): cuenta de Google, progreso sincronizado, resultados de los retos diarios,
// clasificaciones, ligas (grupos para filtrar la clasificación) y retos privados entre jugadores.
import * as PR from "./progreso.js";
import { hoy, masDias } from "./comun.js";

const CONFIG = {
  apiKey: "AIzaSyCKw7-NRhEUIVAlBELKv-a37dnRhWVmP1w",
  authDomain: "gon-y-hander.firebaseapp.com",
  projectId: "gon-y-hander",
  storageBucket: "gon-y-hander.firebasestorage.app",
  messagingSenderId: "586027296456",
  appId: "1:586027296456:web:a757fce285eab41f2e27fd",
};
const SDK = "https://www.gstatic.com/firebasejs/12.8.0/";

let listo = null;   // promesa de { db, auth, F, AU, uid }
export function conectar() {
  if (!listo) listo = (async () => {
    const [A, AU, F] = await Promise.all([import(SDK + "firebase-app.js"), import(SDK + "firebase-auth.js"), import(SDK + "firebase-firestore.js")]);
    const app = A.initializeApp(CONFIG);
    const auth = AU.getAuth(app);
    await auth.authStateReady();
    if (!auth.currentUser) await AU.signInAnonymously(auth).catch(() => {});
    const u = auth.currentUser;
    if ((!u || u.isAnonymous) && cuenta()) PR.guardar("cuenta", null);          // la sesión de Google caducó
    if (u && !u.isAnonymous) PR.guardar("cuenta", { email: u.email, nombre: u.displayName, foto: u.photoURL, uid: u.uid });
    return { db: F.getFirestore(app), auth, F, AU, get uid() { return auth.currentUser?.uid || null; } };
  })().catch((e) => { listo = null; throw e; });
  return listo;
}
export const conTiempo = (p, ms = 15000) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error("tiempo")), ms))]);

// ---------------------------------------------------------------- cuenta de Google
export const cuenta = () => PR.leer("cuenta", null);
export const miUid = () => cuenta()?.uid || null;
export const preparar = () => conectar().catch(() => {});
export const nombre = () => PR.perfil().nombre || cuenta()?.nombre?.split(" ")[0] || "Anónimo";

export async function entrarGoogle() {
  const c = await conTiempo(conectar());
  const { auth, AU } = c;
  const prov = new AU.GoogleAuthProvider();
  prov.setCustomParameters({ prompt: "select_account" });
  if (!auth.currentUser) await AU.signInWithPopup(auth, prov);
  else {
    try { await AU.linkWithPopup(auth.currentUser, prov); }
    catch (e) {
      if (e.code !== "auth/credential-already-in-use") throw e;
      await AU.signInWithCredential(auth, AU.GoogleAuthProvider.credentialFromError(e));
    }
  }
  await trasEntrar(auth.currentUser);
}
export async function salirCuenta() {
  const { auth, AU } = await conTiempo(conectar());
  await AU.signOut(auth);
  for (const k of Object.keys(localStorage)) if (k.startsWith(PR.PREFIJO)) localStorage.removeItem(k);
}

// ---------------------------------------------------------------- progreso sincronizado (progreso/{uid})
const porClave = (l, k) => new Map((l || []).map((x) => [x[k], x]));
export const MEZCLA = {
  st: (a, b) => { const o = { ...a }; for (const [id, s] of Object.entries(b || {})) { const m = o[id]; if (!m || s.n > m.n || (s.n === m.n && s.prox > m.prox)) o[id] = s; } return o; },
  hist: (a, b) => { const m = porClave(a, "ts"); for (const x of b || []) if (!m.has(x.ts)) m.set(x.ts, x); return [...m.values()].sort((x, y) => y.ts - x.ts).slice(0, 300); },
  rec: (a, b) => { const o = { ...a }; for (const [k, r] of Object.entries(b || {})) if (!o[k] || r.total > o[k].total) o[k] = r; return o; },
  diario: (a, b) => { const o = { ...a }; for (const [f, r] of Object.entries(b || {})) if (!o[f] || r.total > o[f].total) o[f] = r; return o; },
  "diario-irunerria": (a, b) => MEZCLA.diario(a, b),
  "diario-aldezaharra": (a, b) => MEZCLA.diario(a, b),
  "diario-fotos": (a, b) => MEZCLA.diario(a, b),
  perfil: (a, b) => {
    const gana = !b?.nombre ? a : !a?.nombre ? b : (a.ts || 0) > (b.ts || 0) ? a : b;
    return { ...gana, alias: [...new Set([...(a?.alias || []), ...(b?.alias || []), a?.nombre, b?.nombre].filter(Boolean))] };
  },
  rivales: (a, b) => {
    const o = { ...a };
    for (const [n, r] of Object.entries(b || {})) {
      const m = o[n];
      if (!m) { o[n] = r; continue; }
      const mayor = r.g + r.p + r.e > m.g + m.p + m.e ? r : m;
      o[n] = { ...mayor, claves: [...new Set([...(m.claves || []), ...(r.claves || [])])].slice(0, 200) };
    }
    return o;
  },
  logros: (a, b) => { const o = { ...a }; for (const [k, t] of Object.entries(b || {})) o[k] = o[k] ? Math.min(o[k], t) : t; return o; },
  mejorRacha: (a, b) => Math.max(a || 0, b || 0),
  dianas: (a, b) => Math.max(a || 0, b || 0),
  ligas: (a, b) => [...porClave([...(b || []), ...(a || [])], "c").values()],
  desafios: (a, b) => [...porClave([...(b || []), ...(a || [])], "d").values()].sort((x, y) => y.ts - x.ts).slice(0, 100),
  archivo: (a, b) => ({ ...b, ...a }),
};

let sincronizando = null;
export function sincronizar() {
  if (!cuenta()) return Promise.resolve(false);
  if (sincronizando) return sincronizando;
  sincronizando = (async () => {
    const { db, uid, F, auth } = await conTiempo(conectar());
    if (!auth.currentUser || auth.currentUser.isAnonymous) return false;
    const ref = F.doc(db, "progreso", uid);
    let mezcla = {};
    await conTiempo(F.runTransaction(db, async (tx) => {
      const s = await tx.get(ref);
      const remoto = s.exists() ? s.data().datos || {} : {};
      mezcla = {};
      for (const k of PR.SINCRONIZADAS) {
        const loc = PR.leer(k, null), rem = remoto[k] != null ? JSON.parse(remoto[k]) : null;
        mezcla[k] = loc == null ? rem : rem == null ? loc : MEZCLA[k](loc, rem);
      }
      const datos = {};
      for (const [k, v] of Object.entries(mezcla)) if (v != null) datos[k] = JSON.stringify(v);
      tx.set(ref, { datos, ts: F.serverTimestamp() });
    }), 20000);
    let cambio = false;
    for (const [k, v] of Object.entries(mezcla)) {
      if (v == null) continue;
      const txt = JSON.stringify(v);
      if (localStorage.getItem(PR.PREFIJO + k) !== txt) { localStorage.setItem(PR.PREFIJO + k, txt); cambio = true; }
    }
    if (cambio) PR.recargar();
    PR.guardar("ultimaSinc", Date.now());
    return cambio;
  })().finally(() => { sincronizando = null; });
  return sincronizando;
}
let esperaSinc = 0;
PR.alCambiar(() => {
  if (!cuenta()) return;
  clearTimeout(esperaSinc);
  esperaSinc = setTimeout(() => { if (navigator.onLine) sincronizar().catch(() => {}); }, 5000);
});

// ---------------------------------------------------------------- nombres de los jugadores (jugadores/{uid})
let nombresCache = null;
export async function nombres(fresco = false) {
  if (nombresCache && !fresco) return nombresCache;
  const { db, F } = await conTiempo(conectar());
  const s = await F.getDocs(F.collection(db, "jugadores"));
  nombresCache = new Map(s.docs.map((d) => [d.id, d.data().nombre]));
  return nombresCache;
}
export async function renombrar(n) {
  if (!cuenta()) return false;
  try {
    const { db, uid, F } = await conTiempo(conectar());
    await F.setDoc(F.doc(db, "jugadores", uid), { nombre: n.slice(0, 20), ts: F.serverTimestamp() });
    await Promise.all(ligas().map((l) => F.setDoc(F.doc(db, "ligas", l.c, "miembros", uid), { nombre: n.slice(0, 20) }, { merge: true }).catch(() => {})));
    nombresCache?.set(uid, n);
    return true;
  } catch { return false; }
}

// ---------------------------------------------------------------- resultados de los retos diarios
// resultados/{modo}_{fecha}_{uid}: { modo, fecha, uid, nombre, puntos (sobre 1000), rondas[10], ts }
// dias/{modo}_{fecha}/envios/{uid}: { respuestas } (año o km de cada pregunta; solo lo ve quien ha jugado ese reto)
const memoria = { todo: null, t: 0 };
export async function resultados({ desde = null, fresco = false } = {}) {
  const { db, F } = await conTiempo(conectar());
  if (!fresco && memoria.todo && Date.now() - memoria.t < 60000) return memoria.todo.filter((r) => !desde || r.fecha >= desde);
  const col = F.collection(db, "resultados");
  const s = await conTiempo(F.getDocs(desde && !memoria.todo ? F.query(col, F.where("fecha", ">=", desde)) : col));
  const l = s.docs.map((d) => d.data());
  if (!desde || memoria.todo) { memoria.todo = l; memoria.t = Date.now(); }
  return l.filter((r) => !desde || r.fecha >= desde);
}
export const olvidarResultados = () => { memoria.todo = null; };
export async function miResultado(modo, fecha) {
  const uid = miUid(); if (!uid) return null;
  const { db, F } = await conTiempo(conectar());
  const s = await F.getDoc(F.doc(db, "resultados", `${modo}_${fecha}_${uid}`));
  return s.exists() ? s.data() : null;
}
export async function misResultados() {
  const uid = miUid(); if (!uid) return [];
  const { db, F } = await conTiempo(conectar());
  const s = await F.getDocs(F.query(F.collection(db, "resultados"), F.where("uid", "==", uid)));
  return s.docs.map((d) => d.data());
}
// respuestas de cada jugador en un reto (null si aún no se pueden ver)
export async function envios(modo, fecha) {
  const { db, F } = await conTiempo(conectar());
  try {
    const s = await F.getDocs(F.collection(db, "dias", `${modo}_${fecha}`, "envios"));
    return new Map(s.docs.map((d) => [d.id, d.data().respuestas]));
  } catch { return null; }
}
// reto de geografía: el cliente calcula los puntos y los sube (con la cola, aguanta sin conexión)
export function subirResultado(op) { encolar({ tipo: "res", ...op }); return subir(); }

// ---------------------------------------------------------------- ligas: grupos con código para filtrar la clasificación
export const ligas = () => PR.leer("ligas", []);
const guardarLigas = (l) => PR.guardar("ligas", l);
export const ligaActiva = () => { const a = PR.leer("ligaActiva", ""); return ligas().find((x) => x.c === a) || null; };
export const elegirLiga = (c) => PR.guardar("ligaActiva", c || "");
const LETRAS = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const nuevoCodigo = (n = 6) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => LETRAS[b % LETRAS.length]).join("");
export const normalizarCodigo = (t) => (t || "").toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 6);
export async function crearLiga(nombreLiga) {
  const { db, uid, F } = await conTiempo(conectar());
  for (let k = 0; k < 5; k++) {
    const c = nuevoCodigo(), ref = F.doc(db, "ligas", c);
    if ((await F.getDoc(ref)).exists()) continue;
    await F.setDoc(ref, { nombre: nombreLiga, creador: uid, creada: F.serverTimestamp() });
    await entrarLiga(c, nombreLiga);
    return c;
  }
  throw new Error("No se pudo crear la liga");
}
export async function infoLiga(c) {
  const { db, F } = await conTiempo(conectar());
  const s = await F.getDoc(F.doc(db, "ligas", c));
  return s.exists() ? { c, n: s.data().nombre } : null;
}
export async function unirse(c) { const info = await infoLiga(c); if (info) await entrarLiga(c, info.n); return info; }
async function entrarLiga(c, n) {
  const { db, uid, F } = await conectar();
  await F.setDoc(F.doc(db, "ligas", c, "miembros", uid), { uid, nombre: nombre(), unido: F.serverTimestamp() });
  guardarLigas([...ligas().filter((x) => x.c !== c), { c, n }]);
  elegirLiga(c);
}
export async function salirLiga(c) {
  guardarLigas(ligas().filter((x) => x.c !== c));
  if (ligaActiva()?.c === c || PR.leer("ligaActiva", "") === c) elegirLiga("");
  try { const { db, uid, F } = await conTiempo(conectar()); await F.deleteDoc(F.doc(db, "ligas", c, "miembros", uid)); } catch { /* sin conexión */ }
}
export async function miembros(c) {
  const { db, F } = await conTiempo(conectar());
  const s = await F.getDocs(F.collection(db, "ligas", c, "miembros"));
  return new Set(s.docs.map((d) => d.id));
}

// ---------------------------------------------------------------- retos privados entre jugadores
// duelos/{d}: { modo, cfg (JSON de la partida), creador, nombre, ts } · duelos/{d}/respuestas/{uid}: { nombre, puntos, rondas, det, ts }
// Su clasificación es privada: no cuenta para la general.
export const nuevoIdDuelo = () => nuevoCodigo(9);
export async function crearDuelo({ modo, cfg, reto = null, puntos, rondas, det = null, d = nuevoIdDuelo() }) {
  const { db, uid, F } = await conTiempo(conectar());
  await F.setDoc(F.doc(db, "duelos", d), limpio({ modo, cfg: JSON.stringify(cfg || {}), reto, creador: uid, nombre: nombre(), ts: F.serverTimestamp() }));
  await F.setDoc(F.doc(db, "duelos", d, "respuestas", uid), limpio({ uid, nombre: nombre(), puntos, rondas, det, ts: F.serverTimestamp() }));
  recordarDuelo(d, modo, cfg);
  return d;
}
const limpio = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v != null));
export function recordarDuelo(d, modo, cfg) {
  const l = PR.leer("desafios", []).filter((x) => x.d !== d);
  l.unshift({ d, modo, f: cfg?.f || null, ts: Date.now() });
  PR.guardar("desafios", l.slice(0, 100));
}
export async function leerDuelo(d) {
  const { db, F } = await conTiempo(conectar());
  const s = await F.getDoc(F.doc(db, "duelos", d));
  if (!s.exists()) return null;
  const x = s.data();
  return { d, ...x, cfg: x.cfg ? JSON.parse(x.cfg) : null };
}
export async function respuestasDuelo(d) {
  const { db, F } = await conTiempo(conectar());
  const s = await F.getDocs(F.collection(db, "duelos", d, "respuestas"));
  return s.docs.map((x) => ({ uid: x.id, ...x.data() }));
}
export function responderDuelo(d, r) { encolar({ tipo: "duelo", d, ...r }); return subir(); }

// ---------------------------------------------------------------- cola de subida
function encolar(op) { const c = PR.leer("colaOnline", []); c.push({ ...op, nombre: nombre() }); PR.guardar("colaOnline", c); }
let subiendo = null;
export function subir() {
  if (subiendo || !navigator.onLine || !PR.leer("colaOnline", []).length) return subiendo || Promise.resolve();
  subiendo = (async () => {
    const { db, uid, F } = await conTiempo(conectar());
    if (!uid) return;
    for (const op of PR.leer("colaOnline", [])) {
      try {
        if (op.tipo === "res" && cuenta()) {
          const b = F.writeBatch(db);
          b.set(F.doc(db, "resultados", `${op.modo}_${op.fecha}_${uid}`), { modo: op.modo, fecha: op.fecha, uid, nombre: op.nombre, puntos: op.puntos, rondas: op.rondas, ts: F.serverTimestamp() });
          if (op.respuestas) b.set(F.doc(db, "dias", `${op.modo}_${op.fecha}`, "envios", uid), { respuestas: op.respuestas, uid, ts: F.serverTimestamp() });
          await conTiempo(b.commit().catch((e) => { if (e.code !== "permission-denied") throw e; }));
          olvidarResultados();
        } else if (op.tipo === "duelo") {
          await conTiempo(F.setDoc(F.doc(db, "duelos", op.d, "respuestas", uid), limpio({ uid, nombre: op.nombre, puntos: op.puntos, rondas: op.rondas, det: op.det, m: op.m, t: op.t, p: op.p, ts: F.serverTimestamp() }))
            .catch((e) => { if (e.code !== "permission-denied") throw e; }));
        }
        PR.guardar("colaOnline", PR.leer("colaOnline", []).filter((x) => JSON.stringify(x) !== JSON.stringify(op)));
      } catch { break; }
    }
  })().catch(() => {}).finally(() => { subiendo = null; });
  return subiendo;
}
window.addEventListener("online", () => subir());

// racha de un modo a partir de las fechas jugadas
export function rachaDe(fechas) {
  const s = new Set(fechas);
  let f = hoy(), n = 0;
  if (!s.has(f)) f = masDias(f, -1);
  while (s.has(f)) { n++; f = masDias(f, -1); }
  return n;
}

// ---------------------------------------------------------------- correo y contraseña (también para cuentas de Google)
async function trasEntrar(u) {
  PR.guardar("cuenta", { email: u.email, nombre: u.displayName, foto: u.photoURL, uid: u.uid });
  await sincronizar();
  if (!PR.perfil().nombre) PR.guardar("perfil", { nombre: (u.displayName || u.email.split("@")[0]).split(" ")[0].slice(0, 20), ts: 0 });
  await renombrar(nombre());
  guardarCorreo(u);
}
export async function entrarCorreo(email, clave, crear = false) {
  const { auth, AU } = await conTiempo(conectar());
  const cred = crear ? await AU.createUserWithEmailAndPassword(auth, email, clave) : await AU.signInWithEmailAndPassword(auth, email, clave);
  await trasEntrar(cred.user);
}
// manda al correo el enlace para poner o cambiar la contraseña (sirve también para quien entra con Google)
export async function restablecer(email) {
  const { auth, AU } = await conTiempo(conectar());
  auth.languageCode = "es";
  await AU.sendPasswordResetEmail(auth, email);
}
// correo de cada cuenta: privado (solo lo ven su dueño y los administradores)
async function guardarCorreo(u) {
  if (!u?.email) return;
  try { const { db, F } = await conectar(); await F.setDoc(F.doc(db, "privado", u.uid), { email: u.email }); } catch { /* no es crítico */ }
}
export async function comprobarCuenta() {           // al arrancar: si la cuenta se ha dado de baja, fuera
  if (!cuenta()) return true;
  try {
    const { db, F, uid, auth } = await conTiempo(conectar());
    if (!auth.currentUser || auth.currentUser.isAnonymous) return true;
    guardarCorreo(auth.currentUser);
    const b = await F.getDoc(F.doc(db, "bajas", uid));
    return !b.exists();
  } catch { return true; }
}

// ---------------------------------------------------------------- administración (solo Ander y Jon; las reglas lo imponen)
export const ADMINS = ["9f5YWOdUnGdi60i373wLLOhFOJv1", "K57VEc6MzNWXPme5pH2T8dPAXU53"];
export const soyAdmin = () => ADMINS.includes(miUid());
export async function cuentas() {
  const { db, F } = await conTiempo(conectar());
  const [j, p, b, r] = await Promise.all(["jugadores", "privado", "bajas"].map((c) => F.getDocs(F.collection(db, c))).concat(resultados({ fresco: true })));
  const m = new Map();
  const x = (uid) => m.get(uid) || (m.set(uid, { uid, nombre: "", email: "", retos: 0, ultimo: "", baja: false }), m.get(uid));
  j.forEach((d) => (x(d.id).nombre = d.data().nombre));
  p.forEach((d) => (x(d.id).email = d.data().email));
  b.forEach((d) => (x(d.id).baja = true));
  for (const z of r) { const y = x(z.uid); y.retos++; if (z.fecha > y.ultimo) y.ultimo = z.fecha; if (!y.nombre) y.nombre = z.nombre; }
  return [...m.values()].sort((a, b) => b.retos - a.retos);
}
// borra todo lo de una cuenta y la bloquea (el registro de Firebase Auth solo se puede borrar con tools/borrar-auth.mjs)
export async function eliminarCuenta(uid) {
  const { db, F } = await conTiempo(conectar());
  const refs = [];
  const q = async (qq) => (await F.getDocs(qq)).forEach((d) => refs.push(d.ref));
  await Promise.all([
    q(F.query(F.collection(db, "resultados"), F.where("uid", "==", uid))),
    q(F.query(F.collectionGroup(db, "envios"), F.where("uid", "==", uid))),
    q(F.query(F.collectionGroup(db, "miembros"), F.where("uid", "==", uid))),
    q(F.query(F.collectionGroup(db, "respuestas"), F.where("uid", "==", uid))),
  ]);
  for (const c of ["jugadores", "progreso", "privado"]) refs.push(F.doc(db, c, uid));
  for (let i = 0; i < refs.length; i += 400) { const b = F.writeBatch(db); refs.slice(i, i + 400).forEach((r) => b.delete(r)); await b.commit(); }
  await F.setDoc(F.doc(db, "bajas", uid), { ts: F.serverTimestamp() });
  olvidarResultados(); nombresCache = null;
  return refs.length;
}
export async function readmitir(uid) { const { db, F } = await conTiempo(conectar()); await F.deleteDoc(F.doc(db, "bajas", uid)); }
