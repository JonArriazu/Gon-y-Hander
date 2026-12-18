// Funciona sin conexión: guarda la aplicación y los datos; los datos se actualizan en segundo plano.
const CACHE = "gyh-v14";
const ARCHIVOS = ["./", "index.html", "estilos.css", "icono.svg", "manifest.webmanifest", "datos/indice.json",
  "js/app.js", "js/datos.js", "js/mapa.js", "js/geometria.js", "js/azar.js", "js/preguntas.js", "js/progreso.js", "js/reto.js", "js/online.js", "js/pullas.js",
  "js/main.js", "js/comun.js", "js/portada.js", "js/marcador.js", "js/desafios.js", "js/historia.js", "js/animaciones.js",
  "fuentes/inter.woff2", "fuentes/oswald.woff2", "fuentes/tasa-orbiter.woff2"];

self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS)).then(() => self.skipWaiting())));
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET" || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(CACHE).then(async (c) => {
    const guardado = await c.match(e.request, { ignoreSearch: true });
    const red = fetch(e.request, { cache: "no-cache" }).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; }).catch(() => guardado);
    // la aplicación (html, js, css): primero la red, así siempre va la última versión; sin conexión, la guardada
    const app = e.request.mode === "navigate" || /\.(js|css|html)$/.test(new URL(e.request.url).pathname);
    if (app) return guardado ? Promise.race([red, new Promise((r) => setTimeout(() => r(guardado), 4000))]) : red;
    return guardado || red;
  }));
});
