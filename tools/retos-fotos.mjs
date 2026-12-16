// Pregenera los retos diarios de Historia · Fotos (10 fotos) en retos/his-fotos_{fecha} y soluciones/his-fotos_{fecha}.
// Uso: node retos-fotos.mjs [--dias 365] [--desde AAAA-MM-DD]
//   Por defecto, los días que falten desde mañana (Europe/Madrid) hasta dentro de un año. Nunca sobrescribe un reto.
// Las fotos se reparten por ciclos: no se repite ninguna hasta haber usado todo el banco (campo usos de fotos/{hash}).
import fs from 'node:fs'; import path from 'node:path';
import { db as base, PROYECTO, fmtMadrid, masDias } from './comun.mjs';

const db = base(PROYECTO);
const args = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => s.trim().split(/\s+/)));
const DIAS = +(args.dias ?? 365);
const DIR = path.dirname(new URL(import.meta.url).pathname).replace(/^\/([A-Za-z]:)/, '$1');
const desde = args.desde || masDias(fmtMadrid.format(new Date()), 1);
const N = 10, PIDE = [2, 2, 3, 3];   // por época: <1900, 1900-44, 1945-79, ≥1980

// banco: el de Firestore, completado con los índices locales (banco*.json) si hay fotos nuevas
// las fotos apartadas para duelos (duelo: true) no salen en el diario
const todasBanco = new Map((await db.collection('fotos').get()).docs.map((d) => [d.id, d.data()]));
const fotos = new Map([...todasBanco].filter(([, f]) => !f.duelo));
let nuevas = 0;
for (const f of fs.readdirSync(DIR).filter((x) => /^banco.*\.json$/.test(x))) {
  for (const [hash, x] of Object.entries(JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8')).fotos)) {
    if (todasBanco.has(hash) || !fs.existsSync(path.join(DIR, '..', 'public', 'f', hash + '.webp'))) continue;
    const datos = { anio: x.anio, autor: x.autor, licencia: x.licencia, urlFicha: x.urlFicha, titulo: x.titulo, ubicacion: x.ubicacion, usos: 0 };
    await db.doc(`fotos/${hash}`).set(datos); fotos.set(hash, datos); nuevas++;
  }
}
console.log(`Banco: ${fotos.size} fotos (${nuevas} nuevas)`);

let semilla = 20261217;
const rnd = () => ((semilla = (semilla * 1664525 + 1013904223) >>> 0) / 2 ** 32);
const mezclar = (a) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const epoca = (a) => (a < 1900 ? 0 : a < 1945 ? 1 : a < 1980 ? 2 : 3);
function elegirDia() {
  const todas = [...fotos.entries()];
  const minimo = Math.min(...todas.map(([, f]) => f.usos ?? 0));
  let libres = todas.filter(([, f]) => (f.usos ?? 0) === minimo);
  if (libres.length < N) libres = todas.filter(([, f]) => (f.usos ?? 0) <= minimo + 1);
  const cubos = [[], [], [], []];
  for (const e of mezclar(libres)) cubos[epoca(e[1].anio)].push(e);
  const vecinas = (k) => [k, k + 1, k - 1, k + 2, k - 2, k + 3, k - 3].filter((x) => x >= 0 && x < 4);
  const elegidas = [];
  for (let k = 0; k < 4; k++) for (let i = 0; i < PIDE[k]; i++) { const c = vecinas(k).find((x) => cubos[x].length); if (c != null) elegidas.push(cubos[c].shift()); }
  return mezclar(elegidas);
}

const ya = new Set((await db.collection('retos').where('__name__', '>=', 'his-fotos_' + desde).where('__name__', '<', 'his-fotos_9').get()).docs.map((d) => d.id));
let creados = 0;
for (let i = 0; i < DIAS; i++) {
  const id = 'his-fotos_' + masDias(desde, i);
  if (ya.has(id)) continue;
  const dia = elegirDia();
  if (dia.length < N) throw new Error('Banco insuficiente');
  const b = db.batch();
  b.create(db.doc(`retos/${id}`), { items: dia.map(([hash, x]) => ({ url: `/f/${hash}.webp`, ubicacion: x.ubicacion })) });
  b.create(db.doc(`soluciones/${id}`), { anios: dia.map(([, x]) => x.anio), items: dia.map(([, x]) => ({ autor: x.autor, licencia: x.licencia, urlFicha: x.urlFicha, titulo: x.titulo })) });
  for (const [hash, x] of dia) { x.usos = (x.usos ?? 0) + 1; b.update(db.doc(`fotos/${hash}`), { usos: x.usos }); }
  await b.commit();
  creados++;
}
console.log(`Retos de Fotos creados: ${creados} (desde ${desde}, ${DIAS} días)`);
