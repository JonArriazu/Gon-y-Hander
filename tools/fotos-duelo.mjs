// Aparta un grupo de fotos del banco solo para duelos (nunca salen en el reto diario de H·Fotos) y las publica
// con su año en duelos_fotos/banco, que cualquier jugador puede leer. Después rehace los retos diarios futuros sin ellas.
// Uso: node fotos-duelo.mjs [--cuantas 600]
import { execSync } from 'node:child_process';
import { db as base, PROYECTO, fmtMadrid } from './comun.mjs';
const db = base(PROYECTO);
const args = Object.fromEntries(process.argv.slice(2).join(' ').split('--').filter(Boolean).map((s) => s.trim().split(/\s+/)));
const CUANTAS = +(args.cuantas ?? 600);
const hoy = fmtMadrid.format(new Date());

const banco = new Map((await db.collection('fotos').get()).docs.map((d) => [d.id, d.data()]));
const retos = (await db.collection('retos').where('__name__', '>=', 'his-fotos_').where('__name__', '<', 'his-fotos_9').get()).docs;
const pasados = retos.filter((d) => d.id.slice(10) <= hoy), futuros = retos.filter((d) => d.id.slice(10) > hoy);
const hashDe = (url) => url.match(/\/f\/(\w+)\.webp/)[1];
// usos reales: solo los días ya jugados (los futuros se rehacen)
const usos = new Map();
for (const d of pasados) for (const it of d.data().items) usos.set(hashDe(it.url), (usos.get(hashDe(it.url)) || 0) + 1);

// fotos de duelo: al azar entre las que nunca han salido, repartidas por épocas como el banco
let elegidas = [...banco].filter(([h, f]) => f.duelo);
if (elegidas.length < CUANTAS) {
  const libres = [...banco].filter(([h, f]) => !f.duelo && !usos.has(h));
  for (let i = libres.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [libres[i], libres[j]] = [libres[j], libres[i]]; }
  elegidas = elegidas.concat(libres.slice(0, CUANTAS - elegidas.length));
}
const deDuelo = new Set(elegidas.map(([h]) => h));
console.log(`Fotos de duelo: ${deDuelo.size} · para el diario: ${banco.size - deDuelo.size}`);

// 1. banco: marca las de duelo y pone los usos reales
let b = db.batch(), n = 0;
for (const [h, f] of banco) {
  b.update(db.doc(`fotos/${h}`), { usos: usos.get(h) || 0, duelo: deDuelo.has(h) });
  if (++n % 400 === 0) { await b.commit(); b = db.batch(); }
}
await b.commit();
// 2. banco público de duelos (un solo documento)
await db.doc('duelos_fotos/banco').set({ fotos: elegidas.map(([h, f]) => ({ url: `/f/${h}.webp`, ubicacion: f.ubicacion, anio: f.anio, autor: f.autor, licencia: f.licencia, urlFicha: f.urlFicha, titulo: f.titulo })) });
// 3. borra los retos diarios futuros y los rehace sin las fotos de duelo
b = db.batch(); n = 0;
for (const d of futuros) {
  b.delete(d.ref); b.delete(db.doc(`soluciones/${d.id}`));
  if (++n % 200 === 0) { await b.commit(); b = db.batch(); }
}
await b.commit();
console.log(`Retos futuros borrados: ${futuros.length}. Rehaciendo…`);
execSync('node retos-fotos.mjs', { stdio: 'inherit', cwd: new URL('.', import.meta.url).pathname.replace(/^\/([A-Za-z]:)/, '$1') });
