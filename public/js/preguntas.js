// Preguntas tipo test (4 alternativas, una válida, como en el examen) generadas a partir de los datos oficiales.
import { D, OBJ, MUN, CATS, TIPO_CARRETERA, fmt, fmt1, nombreMun } from "./datos.js";
import { elegir, barajar } from "./azar.js";
import { distKm } from "./geometria.js";

const corto = (n) => n.split(" / ")[0];
const unicos = (a) => [...new Set(a)];

function preg(r, q, ok, falsas, exp, extra = {}) {
  const f = barajar(r, unicos(falsas.filter((x) => x && x !== ok))).slice(0, 3);
  if (f.length < 2) return null;
  const opts = barajar(r, [ok, ...f]);
  return { q, opts, ok: opts.indexOf(ok), exp, ...extra };
}
const otros = (r, lista, excluir, n = 6) => barajar(r, lista.filter((x) => !excluir.includes(x))).slice(0, n);
// municipios vecinos (para distractores creíbles): los más cercanos a un punto
const cercanos = (x, y, n, excl = []) => D.municipios.filter((m) => !excl.includes(m.c))
  .map((m) => ({ m, d: Math.hypot(m.x - x, m.y - y) })).sort((a, b) => a.d - b.d).slice(0, n).map((o) => o.m);
const munPob = (min) => D.municipios.filter((m) => m.p >= min);
const parquesDesde = (x, y) => OBJ.bomberos.map((b) => ({ b, km: distKm(x, y, b.g.x, b.g.y) })).sort((a, b) => a.km - b.km);

// "¿En qué municipio está X?" genérico para cualquier categoría con municipio asociado
const norm = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "");
// el nombre ya delata el municipio (p. ej. «Parque solar Tudela» en Tudela)
const delata = (o) => nombreMun(o.m).split(/ \/ |-/).some((p) => p.length > 3 && norm(o.n).includes(norm(p)));
function enQueMunicipio(r, cat, filtro = () => true) {
  const o = elegir(r, OBJ[cat].filter((x) => x.m && MUN.get(x.m) && !MUN.get(x.m).fac && filtro(x) && !delata(x)));
  if (!o) return null;
  const falsas = cercanos(o.g.x, o.g.y, 8, [o.m]).map((m) => corto(m.n));
  return preg(r, `¿En qué término municipal se encuentra ${articulo(o)}?`, corto(nombreMun(o.m)), barajar(r, falsas).slice(0, 4),
    `${o.n}: término de ${nombreMun(o.m)}.`, { ver: o.id });
}
function articulo(o) {
  const n = o.n;
  if (/^(Parque|Polígono|Puerto|Embalse|Canal|Aeródromo|Pantano)/.test(n)) return "el " + n[0].toLowerCase() + n.slice(1);
  if (/^(Helisuperficie|Estación|Laguna|Balsa|Zona)/.test(n)) return "la " + n[0].toLowerCase() + n.slice(1);
  return `«${n}» (${CATS[o.cat].n.toLowerCase()})`;
}

export const GENERADORES = [
  // ---------------------------------------------------------------- municipios y divisiones
  { cats: ["municipio", "merindad"], f(r) {
    const m = elegir(r, D.municipios);
    return preg(r, `¿A qué merindad pertenece ${m.n}?`, m.mer, D.merindades.map((x) => x.n), `${m.n} pertenece a la merindad de ${m.mer}.`, { ver: "m" + m.c });
  } },
  { cats: ["municipio", "comarca"], f(r) {
    const m = elegir(r, D.municipios);
    return preg(r, `Según el Mapa Local de Navarra, ¿en qué comarca está ${m.n}?`, m.com, D.comarcas.map((x) => x.n), `${m.n} está en la comarca ${m.com}.`, { ver: "m" + m.c });
  } },
  { cats: ["merindad"], f(r) {
    const k = elegir(r, D.merindades), dentro = barajar(r, k.mu.map((c) => MUN.get(c)).filter((m) => m.p > 300)).slice(0, 3);
    const fuera = elegir(r, D.municipios.filter((m) => m.mer !== k.n && m.p > 300));
    return preg(r, `¿Cuál de estos municipios NO pertenece a la merindad de ${k.n}?`, fuera.n, dentro.map((m) => m.n),
      `${fuera.n} está en la merindad de ${fuera.mer}.`, { ver: "m" + fuera.c });
  } },
  { cats: ["municipio"], f(r) {
    const c = barajar(r, munPob(800)).slice(0, 4), top = c.reduce((a, b) => (b.p > a.p ? b : a));
    return preg(r, "¿Cuál de estos municipios tiene más habitantes?", top.n, c.map((m) => m.n),
      c.sort((a, b) => b.p - a.p).map((m) => `${m.n}: ${fmt.format(m.p)}`).join(" · "));
  } },
  { cats: ["municipio"], f(r) {
    const c = barajar(r, D.municipios.filter((m) => m.km2 > 15)).slice(0, 4), top = c.reduce((a, b) => (b.km2 > a.km2 ? b : a));
    return preg(r, "¿Cuál de estos municipios tiene mayor superficie?", top.n, c.map((m) => m.n),
      c.sort((a, b) => b.km2 - a.km2).map((m) => `${m.n}: ${fmt1.format(m.km2)} km²`).join(" · "));
  } },
  // ---------------------------------------------------------------- relieve
  { cats: ["cumbre"], f(r) {
    let c; for (let k = 0; k < 40; k++) { c = barajar(r, OBJ.cumbre.filter((x) => x.fama >= 2)).slice(0, 4); const z = c.map((o) => o.z).sort((a, b) => b - a); if (z[0] - z[1] >= 40) break; }
    const top = c.reduce((a, b) => (b.z > a.z ? b : a));
    return preg(r, "¿Cuál de estas cumbres es la más alta?", top.n, c.map((o) => o.n), c.sort((a, b) => b.z - a.z).map((o) => `${o.n}: ${fmt.format(o.z)} m`).join(" · "), { ver: top.id });
  } },
  { cats: ["cumbre", "sierra"], f(r) {
    const sierras = OBJ.sierra.map((s) => s.n);
    const o = elegir(r, OBJ.cumbre.filter((c) => c.fama >= 2 && sierras.includes(c.maz)));
    if (!o) return null;
    const cerca = OBJ.sierra.filter((s) => s.n !== o.maz).sort((a, b) => Math.hypot(a.g.x - o.g.x, a.g.y - o.g.y) - Math.hypot(b.g.x - o.g.x, b.g.y - o.g.y)).slice(0, 6).map((s) => s.n);
    return preg(r, `¿En qué sierra o macizo se encuentra ${o.n}?`, o.maz, cerca, `${o.n} (${fmt.format(o.z)} m) pertenece al macizo de ${o.maz}.`, { ver: o.id });
  } },
  { cats: ["cumbre"], f(r) {
    const o = elegir(r, OBJ.cumbre.filter((c) => c.fama >= 2)), base = Math.round(o.z / 50) * 50;
    const ops = barajar(r, [-450, -300, -150, 150, 300, 450]).slice(0, 3).map((d) => `${fmt.format(base + d)} m`);
    return preg(r, `¿Qué altitud aproximada tiene ${o.n}?`, `${fmt.format(base)} m`, ops, `${o.n}: ${fmt.format(o.z)} m (${o.maz}).`, { ver: o.id });
  } },
  { cats: ["cumbre"], f(r) {
    const top = OBJ.cumbre[0];
    return preg(r, "¿Cuál es el techo de Navarra?", top.n, OBJ.cumbre.slice(1, 12).map((o) => o.n),
      `${top.n}, ${fmt.format(top.z)} m, en el macizo de ${top.maz}.`, { ver: top.id });
  } },
  { cats: ["sierra"], f(r) {
    const s = elegir(r, OBJ.sierra.filter((x) => x.mu.length));
    const c = elegir(r, s.mu), falsas = D.municipios.filter((m) => !s.mu.includes(m.c) && Math.hypot(m.x - s.g.x, m.y - s.g.y) < 500);
    return preg(r, `¿Qué sierra o macizo se extiende por el término de ${nombreMun(c)}?`, s.n,
      OBJ.sierra.filter((x) => !x.mu.includes(c)).map((x) => x.n), `${s.n}: cima más alta a ${fmt.format(s.z)} m.`, { ver: s.id });
  } },
  // ---------------------------------------------------------------- hidrografía
  { cats: ["rio"], f(r) {
    const o = elegir(r, OBJ.rio.filter((x) => x.mu.length)), c = elegir(r, o.mu);
    return preg(r, `¿Qué río pasa por el término de ${nombreMun(c)}?`, o.n, OBJ.rio.filter((x) => !x.mu.includes(c) && x.fama > 1).map((x) => x.n),
      `El ${o.n} pasa por ${nombreMun(c)}. ${o.ficha[2]}`, { ver: o.id });
  } },
  { cats: ["rio"], f(r) {
    const o = elegir(r, OBJ.rio.filter((x) => x.fama > 1)), c = MUN.get(elegir(r, o.mu));
    const falsas = cercanos(c.x, c.y, 30, o.mu).filter((m) => !o.mu.includes(m.c)).slice(8, 20);
    return preg(r, `¿Por cuál de estos municipios pasa el ${o.n}?`, c.n, barajar(r, falsas).map((m) => m.n), o.ficha[2], { ver: o.id });
  } },
  { cats: ["rio"], f(r) {
    const o = elegir(r, OBJ.rio.filter((x) => x.fama > 1));
    const ok = o.cu === "Cantábrica" ? "Cantábrica (desemboca en el mar Cantábrico)" : "Mediterránea (cuenca del Ebro)";
    return preg(r, `¿A qué vertiente pertenece el ${o.n}?`, ok, ["Cantábrica (desemboca en el mar Cantábrico)", "Mediterránea (cuenca del Ebro)", "Atlántica (cuenca del Duero)"],
      `El ${o.n} es de vertiente ${o.cu.toLowerCase()}.`, { ver: o.id });
  } },
  { cats: ["rio"], f(r) {
    const c = barajar(r, OBJ.rio.filter((x) => x.km > 25)).slice(0, 4), top = c.reduce((a, b) => (b.km > a.km ? b : a));
    return preg(r, "¿Cuál de estos ríos tiene un recorrido más largo por Navarra?", top.n, c.map((o) => o.n), c.sort((a, b) => b.km - a.km).map((o) => `${o.n}: ${fmt1.format(o.km)} km`).join(" · "));
  } },
  { cats: ["embalse", "rio"], f(r) {
    const o = elegir(r, OBJ.embalse.filter((e) => e.rio));
    if (!o) return null;
    return preg(r, `¿Qué río embalsa ${o.n.replace(/^Embalse de /, "el embalse de ")}?`, o.rio, OBJ.rio.filter((x) => x.fama > 1).map((x) => x.n), o.ficha.join(" · "), { ver: o.id });
  } },
  { cats: ["embalse"], f(r) {
    const c = barajar(r, OBJ.embalse.filter((e) => e.ha > 20)).slice(0, 4), top = c.reduce((a, b) => (b.ha > a.ha ? b : a));
    return preg(r, "¿Cuál de estos embalses tiene mayor superficie?", top.n, c.map((o) => o.n), c.sort((a, b) => b.ha - a.ha).map((o) => `${o.n}: ${fmt.format(o.ha)} ha`).join(" · "));
  } },
  { cats: ["embalse"], f: (r) => enQueMunicipio(r, "embalse", (o) => o.ha > 10) },
  { cats: ["laguna"], f: (r) => enQueMunicipio(r, "laguna") },
  { cats: ["canal"], f(r) {
    const o = elegir(r, OBJ.canal), c = elegir(r, o.mu);
    return preg(r, `¿Qué canal atraviesa el término de ${nombreMun(c)}?`, o.n, OBJ.canal.filter((x) => !x.mu.includes(c)).map((x) => x.n), o.ficha.join(" · "), { ver: o.id });
  } },
  // ---------------------------------------------------------------- bomberos
  { cats: ["bomberos"], f(r) {
    for (let k = 0; k < 50; k++) {
      const m = elegir(r, D.municipios), s = parquesDesde(m.x, m.y);
      if (s[1].km - s[0].km < 3) continue;
      return preg(r, `¿Qué parque de bomberos queda más cerca de ${m.n} en línea recta?`, s[0].b.n, [s[1].b.n, ...barajar(r, s.slice(2, 7)).map((x) => x.b.n)],
        `${s[0].b.n}: ${fmt1.format(s[0].km)} km · ${s[1].b.n}: ${fmt1.format(s[1].km)} km (en línea recta; la salida real depende de la carretera).`, { ver: s[0].b.id, ver2: "m" + m.c });
    }
    return null;
  } },
  { cats: ["bomberos"], f(r) {
    const b = elegir(r, OBJ.bomberos);
    return preg(r, `El ${b.n} es un parque…`, b.tp === "P" ? "Profesional" : "De bomberos voluntarios", ["Profesional", "De bomberos voluntarios", "Estacional, solo en campaña de verano"],
      `${b.n}: ${b.sub.toLowerCase()}. Navarra cuenta con ${OBJ.bomberos.filter((x) => x.tp === "P").length} parques profesionales y ${OBJ.bomberos.filter((x) => x.tp === "V").length} de voluntarios.`, { ver: b.id });
  } },
  { cats: ["bomberos"], f(r) {
    const v = OBJ.bomberos.filter((x) => x.tp === "V"), p = OBJ.bomberos.filter((x) => x.tp === "P");
    const ok = elegir(r, v);
    return preg(r, "¿Cuál de estos es un parque de bomberos VOLUNTARIOS?", ok.n, barajar(r, p).map((x) => x.n),
      `Parques de voluntarios: ${v.map((x) => x.n.replace("Parque de ", "")).join(", ")}.`, { ver: ok.id });
  } },
  { cats: ["bomberos"], f: (r) => enQueMunicipio(r, "bomberos") },
  { cats: ["bomberos"], f(r) {
    const n = OBJ.bomberos.filter((x) => x.tp === "P").length;
    return preg(r, "¿Cuántos parques de bomberos profesionales figuran en la red de Navarra?", String(n), [n - 2, n - 1, n + 1, n + 3, n + 5].map(String),
      `${n} profesionales: ${OBJ.bomberos.filter((x) => x.tp === "P").map((x) => x.n.replace("Parque de ", "")).join(", ")}.`);
  } },
  // ---------------------------------------------------------------- polígonos, energía, helis
  { cats: ["poligono"], f: (r) => enQueMunicipio(r, "poligono", (o) => o.ha > 15 && !o.n.toLowerCase().includes(corto(nombreMun(o.m)).toLowerCase())) },
  { cats: ["eolico"], f: (r) => enQueMunicipio(r, "eolico") },
  { cats: ["eolico"], f(r) {
    const c = barajar(r, OBJ.eolico.filter((x) => x.ae > 0)).slice(0, 4), top = c.reduce((a, b) => (b.ae > a.ae ? b : a));
    return preg(r, "¿Cuál de estos parques eólicos tiene más aerogeneradores?", top.n, c.map((o) => o.n), c.sort((a, b) => b.ae - a.ae).map((o) => `${o.n}: ${o.ae}`).join(" · "));
  } },
  { cats: ["solar"], f: (r) => enQueMunicipio(r, "solar", (o) => o.mw > 1) },
  { cats: ["solar"], f(r) {
    const c = barajar(r, OBJ.solar).slice(0, 4), top = c.reduce((a, b) => (b.mw > a.mw ? b : a));
    return preg(r, "¿Cuál de estas plantas solares tiene más potencia?", top.n, c.map((o) => o.n), c.sort((a, b) => b.mw - a.mw).map((o) => `${o.n}: ${fmt1.format(o.mw)} MW`).join(" · "));
  } },
  { cats: ["heli"], f: (r) => enQueMunicipio(r, "heli") },
  { cats: ["heli"], f(r) {
    const a = OBJ.heli.filter((x) => x.tp === "Aeródromo"), h = OBJ.heli.filter((x) => x.tp !== "Aeródromo");
    if (!a.length) return null;
    const ok = elegir(r, a);
    return preg(r, "¿Cuál de estas instalaciones es un aeródromo (no una helisuperficie)?", ok.n.replace(/^Aeródromo de /, ""), barajar(r, h).map((x) => x.n.replace(/^Helisuperficie de /, "")),
      `Aeródromos de la red: ${a.map((x) => x.n.replace(/^Aeródromo de /, "")).join(", ")}.`, { ver: ok.id });
  } },
  // ---------------------------------------------------------------- ferrocarril
  { cats: ["ffcc"], f(r) {
    const o = elegir(r, OBJ.ffcc), c = elegir(r, o.mu);
    return preg(r, `¿Qué línea de ferrocarril pasa por ${nombreMun(c)}?`, o.n, OBJ.ffcc.filter((x) => !x.mu.includes(c)).map((x) => x.n).concat(["Línea Pamplona-Sangüesa", "Línea Tudela-Tarazona"]),
      o.ficha.join(" · "), { ver: o.id });
  } },
  { cats: ["estacion"], f: (r) => enQueMunicipio(r, "estacion") },
  { cats: ["estacion", "ffcc"], f(r) {
    const con = new Set(OBJ.estacion.map((e) => e.m)), ok = MUN.get(elegir(r, [...con]));
    const sin = D.municipios.filter((m) => !con.has(m.c) && m.p > 2000);
    return preg(r, "¿Cuál de estos municipios tiene estación o apartadero ferroviario?", ok.n, barajar(r, sin).map((m) => m.n),
      `Estaciones y apartaderos: ${OBJ.estacion.map((e) => e.n.replace("Estación ", "")).join(", ")}.`);
  } },
  // ---------------------------------------------------------------- Camino de Santiago
  { cats: ["camino"], f(r) {
    const o = elegir(r, OBJ.camino), c = MUN.get(elegir(r, o.mu));
    const todos = new Set(OBJ.camino.flatMap((x) => x.mu));
    const falsas = cercanos(c.x, c.y, 40).filter((m) => !todos.has(m.c) && m.p > 150).slice(4, 18);
    return preg(r, `¿Por cuál de estos municipios pasa el ${o.n}?`, c.n, barajar(r, falsas).map((m) => m.n), o.ficha[1], { ver: o.id });
  } },
  { cats: ["camino"], f(r) {
    if (OBJ.camino.length < 2) return null;
    const o = elegir(r, OBJ.camino), solo = o.mu.filter((c) => OBJ.camino.every((x) => x === o || !x.mu.includes(c)));
    if (!solo.length) return null;
    const c = elegir(r, solo);
    return preg(r, `¿Qué ramal del Camino de Santiago pasa por ${nombreMun(c)}?`, o.n, [...OBJ.camino.map((x) => x.n), "Camino del Baztán", "Camino Ignaciano"], o.ficha[1], { ver: o.id });
  } },
  // ---------------------------------------------------------------- carreteras y puertos
  { cats: ["carretera"], f(r) {
    const o = elegir(r, OBJ.carretera.filter((x) => x.fama >= 2 || r() < 0.3));
    return preg(r, `Según el Catálogo de Carreteras de Navarra, la ${o.n} es…`, TIPO_CARRETERA[o.tp], Object.values(TIPO_CARRETERA),
      `${o.n} (${o.den}): ${TIPO_CARRETERA[o.tp].toLowerCase()}.`, { ver: o.id });
  } },
  { cats: ["carretera"], f(r) {
    const o = elegir(r, OBJ.carretera.filter((x) => x.den && x.fama >= 1.5));
    const mismas = OBJ.carretera.filter((x) => x !== o && x.den && x.den !== o.den);
    return r() < 0.5
      ? preg(r, `¿Qué carretera tiene la denominación «${o.den}»?`, o.n, barajar(r, mismas).map((x) => x.n), o.ficha.join(" · "), { ver: o.id })
      : preg(r, `¿Cuál es la denominación de la ${o.n}?`, o.den, barajar(r, mismas).map((x) => x.den), o.ficha.join(" · "), { ver: o.id });
  } },
  { cats: ["carretera"], f(r) {
    const o = elegir(r, OBJ.carretera.filter((x) => x.mu.length && x.fama >= 2)), c = elegir(r, o.mu);
    return preg(r, `¿Qué carretera atraviesa el término de ${nombreMun(c)}?`, o.n, OBJ.carretera.filter((x) => !x.mu.includes(c) && x.fama >= 2).map((x) => x.n),
      `${o.n} (${o.den}) pasa por ${nombreMun(c)}.`, { ver: o.id });
  } },
  { cats: ["carretera"], f(r) {
    const t = elegir(r, ["AP", "A"]), ok = elegir(r, OBJ.carretera.filter((x) => x.tp === t));
    const falsas = OBJ.carretera.filter((x) => x.tp !== t && ["VD", "CAP", "IG"].includes(x.tp));
    return preg(r, `¿Cuál de estas vías es una ${TIPO_CARRETERA[t].toLowerCase()}?`, ok.n, barajar(r, falsas).map((x) => x.n),
      `${TIPO_CARRETERA[t]}s en Navarra: ${OBJ.carretera.filter((x) => x.tp === t).map((x) => x.n).join(", ")}.`, { ver: ok.id });
  } },
  { cats: ["puerto"], f(r) {
    const p = elegir(r, OBJ.puerto);
    return preg(r, `¿Por qué carretera se cruza el ${p.n.replace(/^Puerto/, "puerto")}?`, p.via, unicos(OBJ.puerto.map((x) => x.via).concat(OBJ.carretera.filter((x) => x.tp === "ICF" || x.tp === "IG").map((x) => x.n))),
      p.ficha.join(" · "), { ver: p.id });
  } },
  { cats: ["puerto"], f(r) {
    const c = barajar(r, OBJ.puerto.filter((x) => x.z)).slice(0, 4);
    if (c.length < 4) return null;
    const top = c.reduce((a, b) => (b.z > a.z ? b : a));
    return preg(r, "¿Cuál de estos puertos está a mayor altitud?", top.n, c.map((o) => o.n), c.sort((a, b) => b.z - a.z).map((o) => `${o.n}: ${fmt.format(o.z)} m`).join(" · "), { ver: top.id });
  } },
  { cats: ["natural"], f(r) {
    const o = elegir(r, OBJ.natural), c = elegir(r, o.mu);
    return preg(r, `¿Qué parque natural ocupa parte del término de ${nombreMun(c)}?`, o.n, [...OBJ.natural.filter((x) => !x.mu.includes(c)).map((x) => x.n), "Sierra de Leyre", "Foz de Arbayún", "Selva de Irati"],
      o.ficha.join(" · "), { ver: o.id });
  } },
];

// "¿Qué es lo resaltado en el mapa?": vale para cualquier categoría con al menos 4 elementos
function identificar(r, cats) {
  const c = elegir(r, cats.filter((c) => (OBJ[c] || []).length >= 4));
  if (!c) return null;
  const pool = OBJ[c].filter((o) => o.fama >= 2);
  const o = elegir(r, pool.length >= 4 ? pool : OBJ[c].filter((o) => o.fama >= 1).length >= 4 ? OBJ[c].filter((o) => o.fama >= 1) : OBJ[c]);
  // distractores de la misma categoría y, si se puede, cercanos (más difícil)
  const cerca = OBJ[c].filter((x) => x !== o).map((x) => ({ x, d: Math.hypot(x.g.x - o.g.x, x.g.y - o.g.y) })).sort((a, b) => a.d - b.d).slice(0, 8).map((a) => a.x.n);
  return preg(r, `Observa lo resaltado en el mapa: ¿qué ${CATS[c].n.toLowerCase()} es?`, o.n, cerca, (o.ficha || []).join(" · "), { ver: o.id, mapa: true });
}

export function crearTest(r, cats, n = 20) {
  const gens = GENERADORES.filter((g) => g.cats.some((c) => cats.includes(c)));
  const qs = [], vistos = new Set();
  for (let k = 0; qs.length < n && k < n * 40; k++) {
    let q = null;
    try { q = r() < 0.22 || !gens.length ? identificar(r, cats) : elegir(r, gens).f(r, cats); } catch (e) { console.warn(e); q = null; }
    if (!q || q.opts.length < 3 || q.ok < 0 || vistos.has(q.q)) continue;
    vistos.add(q.q); qs.push(q);
  }
  return qs;
}
