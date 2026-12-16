// Retos entre amigos sin servidor: la partida se describe con una semilla, así que quien abre el enlace
// juega exactamente las mismas rondas. El enlace lleva además el resultado de quien reta.
// La firma solo evita ediciones accidentales del enlace; no es una protección contra trampas deliberadas.
import { hash } from "./azar.js";

const SAL = "geobombero-navarra-v1";
const b64 = (s) => btoa(String.fromCharCode(...new TextEncoder().encode(s))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
const deb64 = (s) => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/-/g, "+").replace(/_/g, "/")), (c) => c.charCodeAt(0)));

// partida: { m: modo, c: [cats], s: semilla, n: rondas, nv: nivel, v: versión de datos }
// resultado: { j: jugador, t: total, p: [puntos por ronda], f: fecha }
export function crearEnlace(partida, resultado, rival = null) {
  const cuerpo = { ...partida, r: resultado, o: rival };
  const txt = JSON.stringify(cuerpo);
  const firma = (hash(SAL + txt) >>> 0).toString(36);
  const url = new URL(location.href);
  url.search = ""; url.hash = "reto=" + b64(txt) + "." + firma;
  return url.toString();
}

export function leerEnlace(h = location.hash) {
  const m = /reto=([\w-]+)\.([0-9a-z]+)/.exec(h);
  if (!m) return null;
  try {
    const txt = deb64(m[1]);
    if ((hash(SAL + txt) >>> 0).toString(36) !== m[2]) return { error: "El enlace del reto está dañado o se ha modificado." };
    return JSON.parse(txt);
  } catch {
    return { error: "No se pudo leer el enlace del reto." };
  }
}

export const claveReto = (r) => (hash(JSON.stringify([r.m, r.s, r.r?.j, r.r?.t])) >>> 0).toString(36);

export async function compartir({ titulo, texto, url }) {
  const datos = { title: titulo, text: texto + (url ? "\n" + url : "") };
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try { await navigator.share(url ? { title: titulo, text: texto, url } : datos); return "compartido"; } catch (e) { if (e.name === "AbortError") return "cancelado"; }
  }
  await navigator.clipboard.writeText(datos.text);
  return "copiado";
}
