// Build 4 kept Ora on the phone for no signal. This takes that away again: the browser
// fetches /sw.js by itself, finds this one, and it clears what was kept and removes itself.
self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil((async () => {
  for (const name of await caches.keys()) await caches.delete(name);
  await self.registration.unregister();
  for (const client of await self.clients.matchAll({ type: "window" })) await client.navigate(client.url).catch(() => {});
})()));
