// Geometría en coordenadas del mapa (1 unidad = 100 m) y puntuación por distancia.
import { KM, CATS, MUN, ZONAS } from "./datos.js";

export function dentro(x, y, anillos) {          // par-impar sobre todos los anillos (respeta huecos)
  let c = false;
  for (const r of anillos) {
    for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
      const xi = r[i], yi = r[i + 1], xj = r[j], yj = r[j + 1];
      if ((yi > y) !== (yj > y) && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
    }
  }
  return c;
}

function cercanoSegmento(px, py, ax, ay, bx, by) {
  const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy;
  let t = l ? ((px - ax) * dx + (py - ay) * dy) / l : 0;
  t = t < 0 ? 0 : t > 1 ? 1 : t;
  const x = ax + t * dx, y = ay + t * dy;
  return { d: Math.hypot(px - x, py - y), x, y };
}

export function cercano(px, py, partes, cerradas = false) {   // punto más cercano de un conjunto de polilíneas
  let mejor = { d: Infinity, x: px, y: py };
  for (const p of partes) {
    const n = p.length;
    for (let i = 0; i + 3 < n; i += 2) {
      const c = cercanoSegmento(px, py, p[i], p[i + 1], p[i + 2], p[i + 3]);
      if (c.d < mejor.d) mejor = c;
    }
    if (cerradas && n >= 4) {
      const c = cercanoSegmento(px, py, p[n - 2], p[n - 1], p[0], p[1]);
      if (c.d < mejor.d) mejor = c;
    }
  }
  return mejor;
}

export const distKm = (x1, y1, x2, y2) => Math.hypot(x1 - x2, y1 - y2) * KM;

// 100 puntos dentro de la tolerancia; después decae según la escala de la zona
// (en Navarra: ~61 a 5 km, ~37 a 10 km, ~14 a 20 km; en el Casco Viejo lo mismo con 50, 100 y 200 m)
export const puntosPorKm = (km, escala = 10) => (km <= 0 ? 100 : Math.max(0, Math.round(100 * Math.exp(-km / escala))));

export function puntuar(o, x, y) {
  const G = o.g, tol = o.tol ?? CATS[o.cat].tol, esc = ZONAS[o.zona]?.escala ?? 10;
  if (G.t === "area") {
    if (dentro(x, y, G.r)) return { km: 0, pts: 100, exacto: true, nx: x, ny: y };
    const c = cercano(x, y, G.r, true), km = c.d * KM;
    if (km <= tol) return { km: 0, pts: 100, exacto: true, nx: c.x, ny: c.y };
    return { km, pts: puntosPorKm(km - tol, esc), exacto: false, nx: c.x, ny: c.y };
  }
  const c = G.t === "punto" ? { d: Math.hypot(x - G.x, y - G.y), x: G.x, y: G.y } : cercano(x, y, G.l);
  const km = c.d * KM;
  if (km <= tol) return { km, pts: 100, exacto: true, nx: c.x, ny: c.y };
  return { km, pts: puntosPorKm(km - tol, esc), exacto: false, nx: c.x, ny: c.y };
}

export function municipioEn(x, y) {
  for (const m of MUN.values()) if (dentro(x, y, m.r)) return m;
  return null;
}

export function caja(o) {                         // [x0, y0, x1, y1] de un objetivo
  const G = o.g;
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  const partes = G.t === "area" ? G.r : G.t === "linea" ? G.l : [[G.x, G.y]];
  for (const p of partes) for (let i = 0; i < p.length; i += 2) {
    x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]);
  }
  return [x0, y0, x1, y1];
}
