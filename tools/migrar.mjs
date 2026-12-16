// Migra los datos de los dos juegos originales a Gon y Hander, limpiando y unificando cuentas.
//   Geografía (Nonafarroa): proyecto geobomber-1d407 · Historia (¿En qué año?): proyecto en-que-anio
// Uso: node migrar.mjs [--simular]
//   --simular: lo calcula todo y escribe el informe, sin tocar el proyecto nuevo.
// Los proyectos originales solo se leen.
//
// Cuentas:
//  · Se conservan solo las que tienen algún resultado en un reto diario (las que salen en la clasificación).
//  · Fuera: anónimas sin datos, cuentas de prueba y cuentas que nunca jugaron un reto.
//  · Se fusionan con su cuenta de Google los uid anónimos antiguos de la misma persona (mismo resultado el mismo día
//    o mismo nombre en la misma liga) y, entre juegos, las cuentas con el mismo Google (Ander, Jon, Inés).
//  · Las cuentas de Google se importan en Firebase Auth con su uid de Geografía, así al entrar recuperan todo.
import fs from 'node:fs'; import os from 'node:os'; import path from 'node:path'; import { execSync } from 'node:child_process';
import { db, PROYECTO, ptsAnio, escribir } from './comun.mjs';

const SIMULAR = process.argv.includes('--simular');
const GEO = 'geobomber-1d407', HIS = 'en-que-anio';
const TMP = fs.mkdtempSync(path.join(os.tmpdir(), 'gyh-'));
const geo = db(GEO), his = db(HIS), nuevo = db(PROYECTO);

// ---------------------------------------------------------------- 1. leer los originales
async function volcar(base) {
  const out = new Map();
  async function rec(ref, pfx) {
    for (const c of ref ? await ref.listCollections() : await base.listCollections()) {
      const snap = await c.get();
      for (const d of snap.docs) out.set(pfx + c.id + '/' + d.id, d.data());
      const ids = new Set(snap.docs.map((d) => d.id));
      for (const d of await c.listDocuments()) { if (c.id !== 'fotos') await rec(d, pfx + c.id + '/' + d.id + '/'); ids.delete(d.id); }
    }
  }
  await rec(null, '');
  return out;
}
console.log('Leyendo Geografía…'); const G = await volcar(geo);
console.log('Leyendo Historia…'); const H = await volcar(his);
const exportar = (p) => { const f = path.join(TMP, p + '.json'); execSync(`firebase auth:export "${f}" --format=json --project ${p}`, { stdio: 'ignore' }); return JSON.parse(fs.readFileSync(f, 'utf8')).users; };
const AG = exportar(GEO), AH = exportar(HIS);
const google = (u) => (u.providerUserInfo || []).find((p) => p.providerId === 'google.com');
const aFecha = (x) => { const d = x?.toDate ? x.toDate() : new Date(x ?? Date.now()); return isNaN(d) ? new Date() : d; };
const docs = (m, re) => [...m].filter(([k]) => re.test(k)).map(([k, v]) => ({ k, p: k.split('/'), v }));

// ---------------------------------------------------------------- 2. cuentas: fusión y limpieza
const alias = new Map();   // uid antiguo -> uid definitivo
const authGeo = new Map(AG.map((u) => [u.localId, u]));
const esGoogle = (uid) => !!google(authGeo.get(uid) || {});
// historia -> geografía por la cuenta de Google
const porGoogle = new Map(AG.filter(google).map((u) => [google(u).rawId, u.localId]));
const nuevosGoogle = [];
for (const u of AH) { const g = google(u); if (!g) continue; if (porGoogle.has(g.rawId)) alias.set(u.localId, porGoogle.get(g.rawId)); else nuevosGoogle.push(u); }
// anónimos de geografía: mismo resultado el mismo día que una cuenta de Google -> la misma persona
const resLiga = docs(G, /^ligas\/[^/]+\/resultados\//).map((x) => x.v);
const huella = (r) => (r.zona || '') + r.fecha + JSON.stringify(r.rondas);
const dueno = new Map();
for (const r of resLiga) if (esGoogle(r.uid)) dueno.set(huella(r), r.uid);
for (const r of resLiga) if (!esGoogle(r.uid) && dueno.has(huella(r))) alias.set(r.uid, dueno.get(huella(r)));
// anónimos con el mismo nombre que una sola cuenta de Google de su misma liga
const miembros = docs(G, /^ligas\/[^/]+\/miembros\//);
for (const m of miembros) {
  const uid = m.p[3]; if (esGoogle(uid) || alias.has(uid)) continue;
  const mismos = miembros.filter((x) => x.p[1] === m.p[1] && esGoogle(x.p[3]) && x.v.nombre.trim().toLowerCase() === m.v.nombre.trim().toLowerCase());
  if (mismos.length === 1) alias.set(uid, mismos[0].p[3]);
}
const U = (uid) => alias.get(uid) || uid;

// ---------------------------------------------------------------- 3. resultados de los retos diarios
const resultados = new Map();    // modo_fecha_uid -> doc
const zonaDe = new Map();
function poner(modo, fecha, uid, nombre, rondas, zona = null) {
  rondas = rondas.map((x) => Math.max(0, Math.min(100, Math.round(x))));
  if (rondas.length !== 10) return;
  const id = `${modo}_${fecha}_${uid}`, prev = resultados.get(id), puntos = rondas.reduce((a, b) => a + b, 0);
  const unico = !zona;   // el reto único manda sobre los de una sola zona (4-12-2026); entre zonas, el mejor
  if (prev) {
    const prevUnico = zonaDe.get(id) === null;
    if (prevUnico && !unico) return;
    if (prevUnico === unico && prev.puntos >= puntos) return;
  }
  resultados.set(id, { modo, fecha, uid, nombre, puntos, rondas, ts: new Date(fecha + 'T12:00:00Z'), migrado: true });
  zonaDe.set(id, zona);
}
for (const r of resLiga) poner(r.zona === 'fotos' ? 'geo-fotos' : 'geo-mapa', r.fecha, U(r.uid), r.nombre, r.rondas, r.zona && r.zona !== 'fotos' && r.zona !== 'nafarroa' ? r.zona : null);
const blobs = docs(G, /^usuarios\/[^/]+$/).map((x) => ({ uid: x.p[1], d: Object.fromEntries(Object.entries(x.v.datos || {}).map(([k, v]) => [k, JSON.parse(v)])) }));
for (const { uid, d } of blobs) {
  const n = d.perfil?.nombre || '';
  for (const [k, z] of [['diario', null], ['diario-irunerria', 'irunerria'], ['diario-aldezaharra', 'aldezaharra']]) for (const [f, r] of Object.entries(d[k] || {})) poner('geo-mapa', f, U(uid), n, r.rondas, z);
  for (const [f, r] of Object.entries(d['diario-fotos'] || {})) poner('geo-fotos', f, U(uid), n, r.rondas);
}
// historia: se recalculan con la fórmula única y se escalan a 1000 (los retos antiguos tenían 5 preguntas)
const envios = [];
for (const [col, modo, colSol] of [['partidas', 'his-sucesos', 'soluciones'], ['partidas_fotos', 'his-fotos', 'soluciones_fotos']]) {
  for (const { p, v } of docs(H, new RegExp(`^${col}/[^/]+/jugadores/`))) {
    const f = p[1], sol = H.get(`${colSol}/${f}`); if (!sol) continue;
    const anios = sol.anios || sol.items.map((i) => i.anio);
    const rondas = v.respuestas.map((r, i) => ptsAnio(modo, r, anios[i]));
    const uid = U(p[3]), id = `${modo}_${f}_${uid}`;
    resultados.set(id, { modo, fecha: f, uid, nombre: v.nombre, puntos: Math.round(rondas.reduce((a, b) => a + b, 0) * 10 / rondas.length), rondas, ts: new Date(f + 'T12:00:00Z'), migrado: true });
  }
  for (const { p, v } of docs(H, new RegExp(`^${col}/[^/]+/envios/`))) envios.push([`dias/${modo}_${p[1]}/envios/${U(p[3])}`, { respuestas: v.respuestas, uid: U(p[3]), ts: new Date(p[1] + 'T12:00:00Z') }]);
}
// quién se queda: quien tiene algún resultado
const quedan = new Set([...resultados.values()].map((r) => r.uid));

// ---------------------------------------------------------------- 4. nombres y correos
const nombres = new Map();
for (const r of [...resultados.values()].sort((a, b) => a.fecha.localeCompare(b.fecha))) nombres.set(r.uid, r.nombre);
for (const m of miembros) if (quedan.has(U(m.p[3]))) nombres.set(U(m.p[3]), m.v.nombre);
for (const { uid, d } of blobs) if (quedan.has(U(uid)) && d.perfil?.nombre) nombres.set(U(uid), d.perfil.nombre);
for (const r of resultados.values()) r.nombre = nombres.get(r.uid) || r.nombre;
const correo = new Map();
for (const u of [...AG, ...AH]) if (u.email && quedan.has(U(u.localId))) correo.set(U(u.localId), u.email);

// ---------------------------------------------------------------- 5. retos privados (duelos)
const nivelDia = (f) => ['inter', 'facil', 'inter', 'experto', 'dificil', 'dificil', 'inter'][new Date(f + 'T12:00:00').getDay()];
function cfgDe(x, n) {
  if (x.m === 'diario' && /^dia-/.test(x.s)) { const f = x.s.slice(4); return { m: 'diario', c: ['*'], s: x.s, n: 10, nv: nivelDia(f), f, z: 'nafarroa', x: 1 }; }
  if (x.m === 'diario' && /^fotos-/.test(x.s)) { const f = x.s.slice(6); return { m: 'diario', fo: 1, c: ['foto'], s: x.s, n: 10, nv: nivelDia(f), f, z: 'nafarroa' }; }
  return { m: x.m, c: x.m === 'fotos' ? ['foto'] : ['*'], s: x.s, n: n || 10, nv: 'inter', z: x.z || 'nafarroa' };
}
const modoDe = (cfg) => (cfg.m === 'diario' ? (cfg.fo ? 'geo-fotos' : 'geo-mapa') : 'geo-' + cfg.m);
const duelos = new Map();     // d -> { creador, x, resp: Map }
for (const { uid, d } of blobs) for (const x of d.duelosOnline || []) duelos.set(x.d, { creador: U(uid), x, resp: new Map(), hist: d.hist || [] });
for (const { p, v } of docs(G, /^duelos\/[^/]+\/respuestas\//)) {
  const uid = U(p[3]); if (!quedan.has(uid)) continue;
  const D = duelos.get(p[1]) || duelos.set(p[1], { creador: null, x: { d: p[1], m: v.m, s: null }, resp: new Map(), hist: [] }).get(p[1]);
  D.resp.set(uid, { uid, nombre: nombres.get(uid) || v.nombre, puntos: v.t, rondas: v.p, ts: aFecha(v.ts) });
}
const opsDuelos = [], desafios = new Map();
for (const [d, D] of duelos) {
  if (!D.resp.size || !D.creador || !quedan.has(D.creador)) continue;
  const mio = D.hist.find((h) => h.semilla === D.x.s && h.modo === D.x.m);
  const cfg = cfgDe(D.x, mio?.rondas?.length), modo = modoDe(cfg);
  if (!D.resp.has(D.creador)) D.resp.set(D.creador, { uid: D.creador, nombre: nombres.get(D.creador), puntos: D.x.t, rondas: mio?.rondas || [], ts: aFecha(D.x.ts || Date.now()) });
  opsDuelos.push([`duelos/${d}`, { modo, cfg: JSON.stringify(cfg), creador: D.creador, nombre: nombres.get(D.creador) || '', ts: aFecha(D.x.ts || Date.now()), migrado: true }]);
  for (const r of D.resp.values()) {
    opsDuelos.push([`duelos/${d}/respuestas/${r.uid}`, r]);
    (desafios.get(r.uid) || desafios.set(r.uid, []).get(r.uid)).push({ d, modo, f: cfg.f || null, ts: +r.ts });
  }
}

// ---------------------------------------------------------------- 6. progreso de cada cuenta (Geografía)
const opsProgreso = [];
for (const { uid, d } of blobs) {
  const u = U(uid); if (!quedan.has(u)) continue;
  const datos = { ...d };
  delete datos.duelosOnline;
  datos.desafios = (desafios.get(u) || []).sort((a, b) => b.ts - a.ts);
  datos.ligas = (d.ligas || []).filter((l) => G.has('ligas/' + l.c));
  opsProgreso.push([`progreso/${u}`, { datos: Object.fromEntries(Object.entries(datos).map(([k, v]) => [k, JSON.stringify(v)])), ts: new Date() }]);
}

// ---------------------------------------------------------------- 7. ligas
const opsLigas = [];
for (const { p, v } of docs(G, /^ligas\/[^/]+$/)) opsLigas.push([`ligas/${p[1]}`, { nombre: v.nombre, creador: U(v.creador), creada: aFecha(v.creada) }]);
const vistos = new Set();
for (const m of miembros) {
  const uid = U(m.p[3]), k = m.p[1] + uid;
  if (!quedan.has(uid) || vistos.has(k)) continue;
  vistos.add(k);
  opsLigas.push([`ligas/${m.p[1]}/miembros/${uid}`, { uid, nombre: nombres.get(uid) || m.v.nombre, unido: aFecha(m.v.unido) }]);
}

// ---------------------------------------------------------------- 8. retos de Historia ya jugados o del pasado (los futuros los crea retos-fotos.mjs)
const opsHis = [];
for (const { p, v } of docs(H, /^retos\/[^/]+$/)) opsHis.push([`retos/his-sucesos_${p[1]}`, { items: v.eventos }]);
for (const { p, v } of docs(H, /^soluciones\/[^/]+$/)) opsHis.push([`soluciones/his-sucesos_${p[1]}`, { anios: v.anios }]);
const hoy = new Intl.DateTimeFormat('en-CA', { timeZone: 'Europe/Madrid' }).format(new Date());
const fotosUsadas = new Map();
for (const { p, v } of docs(H, /^retos_fotos\/[^/]+$/)) {
  if (p[1] > hoy) continue;
  opsHis.push([`retos/his-fotos_${p[1]}`, { items: v.fotos }]);
  const s = H.get('soluciones_fotos/' + p[1]);
  opsHis.push([`soluciones/his-fotos_${p[1]}`, { anios: s.items.map((i) => i.anio), items: s.items.map(({ anio, ...r }) => r) }]);
  for (const f of v.fotos) { const h = f.url.match(/\/f\/(\w+)\.webp/)[1]; fotosUsadas.set(h, (fotosUsadas.get(h) || 0) + 1); }
}
for (const { p, v } of docs(H, /^usados\//)) opsHis.push([`usados/${p[1]}`, v]);
const banco = (await his.collection('fotos').get()).docs;
for (const d of banco) { const x = d.data(); opsHis.push([`fotos/${d.id}`, { ...x, usos: fotosUsadas.get(d.id) || 0 }]); }

// ---------------------------------------------------------------- 9. escribir
const opsBase = [];
for (const u of quedan) {
  opsBase.push([`jugadores/${u}`, { nombre: (nombres.get(u) || 'Jugador').slice(0, 20), ts: new Date() }]);
  if (correo.has(u)) opsBase.push([`privado/${u}`, { email: correo.get(u) }]);
}
const opsRes = [...resultados].map(([id, r]) => [`resultados/${id}`, r]);
let n = 0;
for (const ops of [opsBase, opsRes, envios, opsProgreso, opsLigas, opsDuelos, opsHis]) n += await escribir(nuevo, ops, { simular: SIMULAR });

// Firebase Auth: cuentas de Google que se quedan, con su uid definitivo
const authNuevo = [];
const porUid = new Map([...AG, ...AH].map((u) => [U(u.localId), u]));
for (const u of quedan) {
  const a = authGeo.get(u) || porUid.get(u); const g = a && google(a); if (!g) continue;
  authNuevo.push({ localId: u, email: a.email, emailVerified: true, displayName: a.displayName || g.displayName, photoUrl: a.photoUrl || g.photoUrl,
    providerUserInfo: [{ providerId: 'google.com', rawId: g.rawId, email: g.email || a.email, displayName: g.displayName, photoUrl: g.photoUrl }], createdAt: a.createdAt, lastSignedInAt: a.lastSignedInAt });
}
const fAuth = path.join(TMP, 'auth-nuevo.json');
fs.writeFileSync(fAuth, JSON.stringify({ users: authNuevo }));
if (!SIMULAR) execSync(`firebase auth:import "${fAuth}" --project ${PROYECTO}`, { stdio: 'inherit' });

// ---------------------------------------------------------------- informe (sin correos)
const fuera = AG.filter((u) => !quedan.has(U(u.localId)) && !alias.has(u.localId));
console.log(`\n${SIMULAR ? 'SIMULACIÓN · ' : ''}Documentos escritos: ${n}`);
console.log(`Jugadores: ${quedan.size} (${authNuevo.length} con cuenta de Google importada)`);
console.log('Fusionados:', [...alias].map(([a, b]) => `${a.slice(0, 6)}→${nombres.get(b) || b.slice(0, 6)}`).join(', '));
console.log(`Cuentas eliminadas: ${fuera.length} (${fuera.filter((u) => !google(u)).length} anónimas, ${fuera.filter(google).length} de Google sin partidas)`);
console.log(`Resultados: ${opsRes.length} (geo ${opsRes.filter(([, r]) => r.modo.startsWith('geo')).length}, historia ${opsRes.filter(([, r]) => r.modo.startsWith('his')).length}) · retos privados: ${opsDuelos.filter(([k]) => !k.includes('respuestas')).length} · ligas: ${opsLigas.filter(([k]) => !k.includes('miembros')).length}`);
console.log('Jugadores:', [...quedan].map((u) => nombres.get(u)).sort().join(', '));
fs.rmSync(TMP, { recursive: true, force: true });
