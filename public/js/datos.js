// Catálogo: carga navarra.json y lo convierte en "objetivos" homogéneos que usan el mapa, el juego y el test.
export const fmt = new Intl.NumberFormat("es-ES");
export const fmt1 = new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 });

// Zonas de juego: cada una con sus temas, su mapa y sus puntuaciones (todas en el mismo marco de coordenadas).
// escala: km de error a los que una respuesta vale ~37 puntos (Navarra es mucho más grande que el Casco Viejo).
export const ZONAS = {
  nafarroa: { id: "nafarroa", n: "Nafarroa", dir: "datos/", escala: 10, zmin: 40 },
  irunerria: { id: "irunerria", n: "Iruñerria", dir: "datos/iru/", escala: 1.5, zmin: 5, sem: "iru" },
  aldezaharra: { id: "aldezaharra", n: "Alde Zaharra", dir: "datos/alde/", escala: 0.1, zmin: 0.4, sem: "alde" },
};
export const ZONA0 = "nafarroa";

// Categorías jugables agrupadas por tema (en Navarra, los del temario: Resolución 762/2026, temas 20 a 32)
export const TEMAS = [
  { id: "div", n: "Municipios y merindades", corto: "Municipios", t: "Base", cats: ["municipio", "merindad", "comarca"] },
  { id: "t20", n: "Relieve y montes de Navarra", corto: "Relieve", t: "Tema 20", cats: ["cumbre", "sierra"] },
  { id: "t23", n: "Espacios naturales", corto: "Naturales", t: "Tema 23", cats: ["natural"] },
  { id: "t24", n: "Parques de bomberos", corto: "Bomberos", t: "Tema 24", cats: ["bomberos"] },
  { id: "t25", n: "Red hidrográfica", corto: "Agua", t: "Tema 25", cats: ["rio", "embalse", "canal", "laguna"] },
  { id: "t26", n: "Polígonos industriales", corto: "Polígonos", t: "Tema 26", cats: ["poligono"] },
  { id: "t27", n: "Parques eólicos", corto: "Eólicos", t: "Tema 27", cats: ["eolico"] },
  { id: "t28", n: "Parques solares", corto: "Solares", t: "Tema 28", cats: ["solar"] },
  { id: "t29", n: "Helisuperficies y helipuertos", corto: "Helis", t: "Tema 29", cats: ["heli"] },
  { id: "t30", n: "Red de ferrocarril", corto: "Tren", t: "Tema 30", cats: ["ffcc", "estacion"] },
  { id: "t31", n: "Camino de Santiago", corto: "Camino", t: "Tema 31", cats: ["camino"] },
  { id: "t32", n: "Carreteras y puertos", corto: "Carreteras", t: "Tema 32", cats: ["carretera", "puerto"] },
].map((t) => ({ ...t, z: "nafarroa" })).concat([
  { id: "ibarr", n: "Barrios de Pamplona", corto: "Barrios", cats: ["barrio"], z: "irunerria" },
  { id: "imuni", n: "Municipios de la comarca", corto: "Municipios", cats: ["muni"], z: "irunerria" },
  { id: "ipueb", n: "Pueblos y concejos", corto: "Pueblos", cats: ["pueblo"], z: "irunerria" },
  { id: "isiti", n: "Sitios emblemáticos", corto: "Sitios", cats: ["sitio"], z: "irunerria" },
  { id: "iibai", n: "Ríos", corto: "Ríos", cats: ["ibai"], z: "irunerria" },
  { id: "acall", n: "Calles", corto: "Calles", cats: ["calle"], z: "aldezaharra" },
  { id: "aplaz", n: "Plazas", corto: "Plazas", cats: ["plaza"], z: "aldezaharra" },
  { id: "amonu", n: "Monumentos y sitios", corto: "Monumentos", cats: ["monumento"], z: "aldezaharra" },
  { id: "abare", n: "Bares y cafés", corto: "Bares", cats: ["bar"], z: "aldezaharra" },
  { id: "apena", n: "Peñas", corto: "Peñas", cats: ["pena"], z: "aldezaharra" },
].map((t) => ({ ...t, t: ZONAS[t.z].n })));
export const temasZona = (z) => TEMAS.filter((t) => t.z === z);
export const catsZona = (z) => temasZona(z).flatMap((t) => t.cats);

// tol: radio (km) que cuenta como acierto pleno para puntos y líneas; color de resaltado
export const CATS = {
  municipio: { n: "Municipio", pl: "Municipios", tol: 0, c: "#e8b04b" },
  merindad: { n: "Merindad", pl: "Merindades", tol: 0, c: "#e8b04b" },
  comarca: { n: "Comarca", pl: "Comarcas", tol: 0, c: "#e8b04b" },
  cumbre: { n: "Cumbre", pl: "Cumbres", tol: 1.5, c: "#c98a5a" },
  sierra: { n: "Sierra / macizo", pl: "Sierras y macizos", tol: 0, c: "#c98a5a" },
  natural: { n: "Espacio natural", pl: "Espacios naturales", tol: 0, c: "#6fbf73" },
  bomberos: { n: "Parque de bomberos", pl: "Parques de bomberos", tol: 1.5, c: "#ff4b3e" },
  rio: { n: "Río", pl: "Ríos", tol: 1.2, c: "#4aa8ff" },
  embalse: { n: "Embalse", pl: "Embalses", tol: 0.5, c: "#4aa8ff" },
  canal: { n: "Canal", pl: "Canales", tol: 1.2, c: "#7cc7ff" },
  laguna: { n: "Laguna / zona húmeda", pl: "Lagunas", tol: 1, c: "#4aa8ff" },
  poligono: { n: "Polígono industrial", pl: "Polígonos industriales", tol: 1, c: "#b48cff" },
  eolico: { n: "Parque eólico", pl: "Parques eólicos", tol: 1.5, c: "#9fe0d0" },
  solar: { n: "Parque solar", pl: "Parques solares", tol: 1, c: "#ffd54a" },
  heli: { n: "Helisuperficie", pl: "Helisuperficies", tol: 1.5, c: "#ff9f40" },
  ffcc: { n: "Línea de ferrocarril", pl: "Líneas de ferrocarril", tol: 1.2, c: "#8b929a" },
  estacion: { n: "Estación de ferrocarril", pl: "Estaciones", tol: 1.2, c: "#8b929a" },
  camino: { n: "Camino de Santiago", pl: "Camino de Santiago", tol: 1.2, c: "#ffd54a" },
  carretera: { n: "Carretera", pl: "Carreteras", tol: 1.2, c: "#ff7a59" },
  puerto: { n: "Puerto de montaña", pl: "Puertos de montaña", tol: 1.5, c: "#c98a5a" },
  // Iruñerria (p: prefijo de los ids, para no chocar con los de Navarra)
  barrio: { n: "Barrio", pl: "Barrios", tol: 0, c: "#e8b04b", p: "brr" },
  muni: { n: "Municipio", pl: "Municipios", tol: 0, c: "#e8b04b", p: "mun" },
  pueblo: { n: "Pueblo / concejo", pl: "Pueblos", tol: 0.1, c: "#f2c879", p: "pbl" },
  sitio: { n: "Sitio emblemático", pl: "Sitios emblemáticos", tol: 0.03, c: "#ff7a59", p: "sit" },
  ibai: { n: "Río", pl: "Ríos", tol: 0.15, c: "#4aa8ff", p: "iba" },
  // Alde Zaharra
  calle: { n: "Calle", pl: "Calles", tol: 0.012, c: "#ffd54a", p: "cal" },
  plaza: { n: "Plaza", pl: "Plazas", tol: 0.008, c: "#e8b04b", p: "pla" },
  monumento: { n: "Monumento / sitio", pl: "Monumentos", tol: 0.008, c: "#ff7a59", p: "mon" },
  bar: { n: "Bar / café", pl: "Bares", tol: 0.015, c: "#b48cff", p: "bar" },
  pena: { n: "Peña", pl: "Peñas", tol: 0.015, c: "#ff4b3e", p: "pen" },
  // modo Fotos (toda Navarra): lugares con foto en Wikimedia Commons; no es un tema de estudio
  foto: { n: "Foto", pl: "Fotos", tol: 0.8, c: "#ff9f40", p: "fot" },
};

export const TIPO_CARRETERA = {
  AP: "Autopista", A: "Autovía", VD: "Vía desdoblada", CAP: "Carretera de altas prestaciones",
  IG: "Carretera de interés general", ICF: "Carretera de interés de la Comunidad Foral",
};

export let D = null;                 // datos crudos
export const OBJ = {};               // cat -> [objetivo]
export const PORID = new Map();      // id -> objetivo
export const MUN = new Map();        // código INE -> municipio crudo
export let KM = 0.1;                 // km por unidad de mapa

const area = (o) => ({ t: "area", r: o.r, x: o.x, y: o.y });
const linea = (o) => {
  // punto representativo de una línea: el vértice central de su parte más larga
  const parte = o.l.reduce((a, b) => (b.length > a.length ? b : a), o.l[0] || [0, 0]);
  const k = Math.floor(parte.length / 4) * 2;
  return { t: "linea", l: o.l, x: parte[k], y: parte[k + 1] };
};
const punto = (o) => ({ t: "punto", x: o.x, y: o.y });
export const nombreMun = (c) => MUN.get(c)?.n ?? "?";
const corto = (n) => n.split(" / ")[0];

async function texto(url) {
  for (let intento = 0; ; intento++) {
    try {
      const r = await fetch(url);
      if (!r.ok) throw new Error(`${url}: ${r.status}`);
      return await r.text();
    } catch (e) {
      if (intento >= 2) throw e;
      await new Promise((res) => setTimeout(res, 400 * (intento + 1)));
    }
  }
}
// ids estables entre versiones de los datos (el progreso guardado se refiere a ellos)
const slug = (s) => s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
function add(cat, lista, f, z = "nafarroa") {
  const pre = CATS[cat].p || cat.slice(0, 3);
  OBJ[cat] = lista.map((o, i) => {
    const x = f(o, i);
    x.cat = cat; x.zona = z;
    if (!x.id) {
      let id = pre + ":" + slug(x.n);
      for (let k = 2; PORID.has(id); k++) id = pre + ":" + slug(x.n) + "-" + k;
      x.id = id;
    }
    PORID.set(x.id, x);
    return x;
  });
}
async function leerDatos(dir) {
  // los datos van en trozos pequeños (algunos antivirus cortan las descargas de texto grandes)
  const ind = JSON.parse(await texto(dir + "indice.json"));
  const partes = await Promise.all(Array.from({ length: ind.partes }, (_, i) => texto(`${dir}parte-${i}.txt?v=${ind.version}`)));
  return JSON.parse(partes.join(""));
}

// fotos del modo Fotos (datos/fotos/, de Wikidata y Wikimedia Commons): se cargan la primera vez que hacen falta
let fotosP = null, FOTOS_V = "";
const COMMONS = "https://upload.wikimedia.org/wikipedia/commons/";
export const versionFotos = () => FOTOS_V;
export const fotosCargadas = () => !!OBJ.foto;
export function cargarFotos() {
  return (fotosP ||= (async () => {
    const ind = JSON.parse(await texto("datos/fotos/indice.json"));
    FOTOS_V = ind.version;
    const d = await leerDatos("datos/fotos/");
    // municipios, sierras y ríos se puntúan con su forma en el mapa (r: [categoría, nombre]); lo demás, con su punto
    const ref = (o) => o.r && OBJ[o.r[0]]?.find((x) => x.n === o.r[1]);
    add("foto", d.fotos, (o) => { const r = ref(o); return { id: "fot:" + o.q, n: o.n, g: r ? r.g : punto(o), tol: r ? CATS[r.cat].tol : o.k === "monte" ? 1.5 : CATS.foto.tol,
      fama: o.f, nivel: o.nv, k: o.k, tipo: o.t, mun: o.m,
      foto: { u: `${COMMONS}${o.th ? "thumb/" : ""}${o.h}/${o.e}${o.th ? "/960px-" + o.e : ""}`, a: o.a, l: o.l, p: "https://commons.wikimedia.org/wiki/File:" + o.e }, ficha: [o.t && o.t[0].toUpperCase() + o.t.slice(1), o.m && o.k !== "pueblo" && o.k !== "rio" && "En " + o.m].filter(Boolean) }; });
  })().catch((e) => { fotosP = null; throw e; }));
}

// datos base (contorno, capas de contexto) de cada zona ya cargada; Navarra también está en D
export const ZD = {};
const cargando = {};
export function cargarZona(z) {
  if (z === "nafarroa") return Promise.resolve(D);
  if (!ZONAS[z]) return Promise.reject(new Error("Zona desconocida: " + z));
  return (cargando[z] ||= leerDatos(ZONAS[z].dir).then((d) => {
    for (const [cat, lista] of Object.entries(d.obj)) {
      if (!CATS[cat]) continue;
      add(cat, lista, (o) => ({
        n: o.n, g: o.r ? area(o) : o.l ? linea(o) : punto(o), fama: o.fama ?? 1, sub: o.sub, tol: o.tol, m: o.m,
        ficha: (o.ficha || []).filter(Boolean),
      }), z);
    }
    ZD[z] = d;
    return d;
  }).catch((e) => { delete cargando[z]; throw e; }));
}
export const zonaCargada = (z) => z === "nafarroa" ? !!D : !!ZD[z];

export async function cargar() {
  D = await leerDatos("datos/");
  ZD.nafarroa = D;
  KM = D.crs.u / 1000;
  for (const m of D.municipios) MUN.set(m.c, m);
  // D.territorios: municipios + comunales sin municipio (Bardenas, Urbasa…); D.municipios: solo los 272 municipios
  D.territorios = D.municipios;
  D.municipios = D.municipios.filter((m) => !m.fac);

  add("municipio", D.municipios, (m) => ({
    id: "m" + m.c, n: m.n, g: area(m), m: m.c, mu: [m.c], p: m.p,
    fama: m.p >= 10000 ? 6 : m.p >= 3000 ? 4 : m.p >= 1000 ? 2.5 : m.p >= 300 ? 1.4 : 1,
    sub: `${fmt.format(m.p)} hab. · Merindad de ${m.mer}`,
    ficha: [`Merindad de ${m.mer}`, `Comarca: ${m.com}`, `${fmt.format(m.p)} habitantes (2025)`, `${fmt1.format(m.km2)} km² · capital a ${fmt.format(m.alt)} m`],
  }));
  add("merindad", D.merindades, (o) => ({ n: "Merindad de " + o.n, g: area(o), mu: o.mu, fama: 3, ficha: [`${o.mu.length} municipios`] }));
  add("comarca", D.comarcas, (o) => ({ n: o.n, g: area(o), mu: o.mu, fama: 2, ficha: [`Mapa Local de Navarra · ${o.mu.length} municipios`] }));
  add("cumbre", D.cumbres, (o) => ({
    n: o.n, g: punto(o), m: o.m, z: o.z, maz: o.maz,
    fama: { "1+": 4, "1": 3, "1-": 2.2, "2+": 1.2 }[o.cat] ?? 0.6, sub: `${fmt.format(o.z)} m · ${o.maz}`,
    ficha: [`${fmt.format(o.z)} m de altitud`, `Macizo / sierra: ${o.maz}`, `Término de ${nombreMun(o.m)}`],
  }));
  add("sierra", D.sierras, (o) => ({
    n: o.n, g: area(o), mu: o.mu, z: o.z, fama: o.nc >= 30 ? 3 : 1.5,
    ficha: [`Cima más alta: ${o.top} (${fmt.format(o.z)} m)`, `${o.nc} cumbres catalogadas`],
  }));
  add("natural", D.naturales, (o) => ({ n: o.n, g: area(o), mu: o.mu, fama: 3, ficha: [`Parque natural`, `Municipios: ${o.mu.map(nombreMun).join(", ")}`] }));
  add("bomberos", D.bomberos, (o) => ({
    n: o.n, g: punto(o), m: o.m, tp: o.t, fama: o.t === "P" ? 4 : 3,
    sub: o.t === "P" ? "Parque profesional" : "Parque de voluntarios",
    ficha: [o.t === "P" ? "Parque profesional" : "Parque de bomberos voluntarios", `${o.dir} · ${nombreMun(o.m)}`],
  }));
  add("rio", D.rios, (o) => ({
    n: o.n, g: linea(o), mu: o.mu, km: o.km, cu: o.cu, fama: o.km > 60 ? 5 : o.km > 30 ? 2.5 : 1,
    sub: `${fmt1.format(o.km)} km en Navarra · vertiente ${o.cu.toLowerCase()}`,
    ficha: [`Vertiente ${o.cu.toLowerCase()}`, `${fmt1.format(o.km)} km de cauce en Navarra`, `Pasa por ${o.mu.length} municipios: ${o.mu.slice(0, 8).map(nombreMun).map(corto).join(", ")}${o.mu.length > 8 ? "…" : ""}`],
  }));
  add("embalse", D.embalses, (o) => ({
    n: o.n, g: area(o), m: o.m, mu: o.mu, ha: o.ha, rio: o.rio, fama: o.ha > 300 ? 4 : o.ha > 40 ? 2 : 1,
    ficha: [`${fmt.format(o.ha)} ha de lámina de agua`, o.rio ? `Río: ${o.rio}` : null, `Término: ${o.mu.map(nombreMun).join(", ")}`].filter(Boolean),
  }));
  add("canal", D.canales, (o) => ({
    n: o.n, g: linea(o), mu: o.mu, km: o.km, fama: o.km > 30 ? 3 : 1.5,
    ficha: [`${fmt1.format(o.km)} km en Navarra`, `Municipios: ${o.mu.map(nombreMun).map(corto).join(", ")}`],
  }));
  add("laguna", D.lagunas, (o) => ({ n: o.n, g: area(o), m: o.m, fama: o.zh ? 2 : 1, ficha: [o.zh ? "Inventario de Zonas Húmedas de Navarra" : "Laguna", `Término de ${nombreMun(o.m)}`] }));
  add("poligono", D.poligonos, (o) => ({
    n: o.n, g: area(o), m: o.m, ha: o.ha, fama: o.ha > 100 ? 3 : o.ha > 30 ? 1.5 : 0.5,
    sub: nombreMun(o.m), ficha: [`${fmt1.format(o.ha)} ha`, `Término de ${nombreMun(o.m)}`],
  }));
  add("eolico", D.eolicos, (o) => ({
    n: o.n, g: { ...linea(o), x: o.x, y: o.y }, m: o.m, mu: o.mu, ae: o.ae, mw: o.mw, fama: o.mw > 30 ? 2 : 1,
    ficha: [`${o.ae} aerogeneradores · ${fmt1.format(o.mw)} MW`, `Término de ${o.mu.length ? o.mu.map(nombreMun).join(", ") : nombreMun(o.m)}`],
  }));
  add("solar", D.solares, (o) => ({
    n: o.n, g: area(o), m: o.m, mw: o.mw, fama: o.mw > 5 ? 2 : 0.7,
    ficha: [`${fmt1.format(o.mw)} MW · ${fmt1.format(o.ha)} ha`, `Término de ${nombreMun(o.m)}`],
  }));
  add("heli", D.helis, (o) => ({
    n: (o.t === "Aeródromo" ? "Aeródromo de " : "Helisuperficie de ") + o.n, g: punto(o), m: o.m, tp: o.t, uso: o.uso, fama: 1,
    ficha: [o.t + (o.uso && o.uso !== o.t ? ` (${o.uso})` : ""), o.sup ? `Tipo: ${o.sup.toLowerCase()}` : null, `Estado: ${o.est.toLowerCase()}`, `Término de ${nombreMun(o.m)}`].filter(Boolean),
  }));
  add("ffcc", D.ffcc, (o) => ({
    n: o.n + (o.sit === "En servicio" ? "" : " (sin servicio)"), g: linea(o), mu: o.mu, km: o.km, fama: 2,
    ficha: [o.sit, `${fmt1.format(o.km)} km en Navarra`, `Municipios: ${o.mu.map(nombreMun).map(corto).join(", ")}`],
  }));
  add("estacion", D.estaciones, (o) => ({
    n: "Estación " + o.n, g: punto(o), m: o.m, tp: o.t, fama: o.t === "Estación" ? 2 : 1,
    ficha: [`${o.t} · ${o.uso}`, `Término de ${nombreMun(o.m)}`, o.pk ? `PK ${o.pk}` : null].filter(Boolean),
  }));
  add("camino", D.camino, (o) => ({
    n: o.n, g: linea(o), mu: o.mu, km: o.km, fama: 3,
    ficha: [`${fmt1.format(o.km)} km en Navarra`, `Pasa por ${o.mu.length} municipios: ${o.mu.map(nombreMun).map(corto).join(", ")}`],
  }));
  add("carretera", D.carreteras, (o) => ({
    n: o.n, den: o.den, g: linea(o), mu: o.mu, km: o.km, tp: o.t, ori: o.ori, fin: o.fin,
    fama: { AP: 4, A: 4, VD: 2.5, CAP: 2.5, IG: 2, ICF: 1 }[o.t] ?? 1,
    sub: o.den, ficha: [TIPO_CARRETERA[o.t], o.den, `${fmt1.format(o.km)} km · de ${o.ori} a ${o.fin}`],
  }));
  add("puerto", D.puertos, (o) => ({
    n: o.n, g: punto(o), m: o.m, z: o.z, via: o.via, fama: o.z > 900 ? 2 : 1,
    ficha: [o.z ? `${fmt.format(o.z)} m` : null, `Carretera ${o.via}`, `Término de ${nombreMun(o.m)}`].filter(Boolean),
  }));
  return D;
}

export const temaDe = (cat) => TEMAS.find((t) => t.cats.includes(cat));
export const objetivosDe = (cats) => cats.flatMap((c) => OBJ[c] || []);
