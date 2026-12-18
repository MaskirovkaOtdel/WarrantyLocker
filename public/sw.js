// WarrantyLocker service worker - hand-written, cache-first, same-origin only.
// The app makes zero network calls by design; this worker exists so the
// hosted build keeps working fully offline after the first load. It never
// intercepts or proxies cross-origin requests.

const CACHE = "warrantylocker-v1";
const PRECACHE = [
	"/",
	"/index.html",
	"/manifest.webmanifest",
	"/icon.svg",
	"/icon-192.png",
	"/icon-512.png",
];

self.addEventListener("install", (event) => {
	event.waitUntil(
		caches
			.open(CACHE)
			.then((cache) => cache.addAll(PRECACHE))
			.then(() => self.skipWaiting()),
	);
});

self.addEventListener("activate", (event) => {
	event.waitUntil(
		caches
			.keys()
			.then((keys) =>
				Promise.all(
					keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)),
				),
			)
			.then(() => self.clients.claim()),
	);
});

self.addEventListener("fetch", (event) => {
	const url = new URL(event.request.url);
	if (event.request.method !== "GET" || url.origin !== self.location.origin)
		return;
	event.respondWith(
		caches.match(event.request).then(
			(cached) =>
				cached ??
				fetch(event.request).then((response) => {
					const copy = response.clone();
					void caches
						.open(CACHE)
						.then((cache) => cache.put(event.request, copy));
					return response;
				}),
		),
	);
});
