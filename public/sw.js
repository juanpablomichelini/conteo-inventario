// Service worker: guarda la pantalla de conteo para que abra aunque no haya señal.
// Las cargas sin señal las guarda la app en la memoria de la colectora y las envía después.
const CACHE = "conteo-v1";

self.addEventListener("install", (evento) => {
  evento.waitUntil(caches.open(CACHE).then((c) => c.add("/conteo")).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener("activate", (evento) => {
  evento.waitUntil(
    caches
      .keys()
      .then((claves) => Promise.all(claves.filter((c) => c !== CACHE).map((c) => caches.delete(c))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (evento) => {
  const pedido = evento.request;
  if (pedido.method !== "GET") return; // Guardar y anular siempre van al servidor.
  const url = new URL(pedido.url);
  if (url.origin !== self.location.origin) return;

  // Pantalla de conteo: primero internet; sin señal, la última copia guardada.
  if (pedido.mode === "navigate" && url.pathname === "/conteo") {
    evento.respondWith(
      fetch(pedido)
        .then((respuesta) => {
          const copia = respuesta.clone();
          caches.open(CACHE).then((c) => c.put("/conteo", copia));
          return respuesta;
        })
        .catch(() => caches.match("/conteo")),
    );
    return;
  }

  // Archivos de la app (no cambian nunca con el mismo nombre): primero la copia guardada.
  if (url.pathname.startsWith("/_next/static/")) {
    evento.respondWith(
      caches.match(pedido).then(
        (guardada) =>
          guardada ||
          fetch(pedido).then((respuesta) => {
            const copia = respuesta.clone();
            caches.open(CACHE).then((c) => c.put(pedido, copia));
            return respuesta;
          }),
      ),
    );
  }
});
