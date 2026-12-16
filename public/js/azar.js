// Generadores aleatorios. Las partidas compartibles (reto del día, duelos) usan una semilla para que
// todos los jugadores reciban exactamente las mismas preguntas; el resto usa crypto.
export function hash(str) {            // cadena -> entero de 32 bits (FNV-1a + mezcla final)
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193); }
  h ^= h >>> 16; h = Math.imul(h, 0x85ebca6b); h ^= h >>> 13; h = Math.imul(h, 0xc2b2ae35); h ^= h >>> 16;
  return h >>> 0;
}

export function sembrado(semilla) {     // sfc32: rápido y con buena calidad estadística
  let a = hash("a" + semilla), b = hash("b" + semilla), c = hash("c" + semilla), d = hash("d" + semilla);
  return () => {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    let t = (a + b) | 0; a = b ^ (b >>> 9); b = (c + (c << 3)) | 0; c = (c << 21) | (c >>> 11);
    d = (d + 1) | 0; t = (t + d) | 0; c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
}

export const cripto = () => crypto.getRandomValues(new Uint32Array(1))[0] / 4294967296;

export function nuevaSemilla() {
  const a = new Uint32Array(2); crypto.getRandomValues(a);
  return (a[0].toString(36) + a[1].toString(36)).slice(0, 10);
}

// Utilidades que reciben el generador para poder repetir la partida con la misma semilla
export const elegir = (r, lista) => lista[Math.floor(r() * lista.length)];
export function barajar(r, lista) {
  const a = [...lista];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
export function ponderado(r, lista, peso) {   // elige con probabilidad proporcional a peso(x)
  let total = 0; const ps = lista.map(x => (total += Math.max(0, peso(x))));
  const v = r() * total;
  for (let i = 0; i < lista.length; i++) if (v < ps[i]) return lista[i];
  return lista[lista.length - 1];
}
