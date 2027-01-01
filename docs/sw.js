const CACHE = 'duelo-lusitano';
const SCOPE = self.registration.scope;
const HOME = new URL('./', SCOPE).href;
const SKIP = new URL(self.location).searchParams.get('audio') === 'm4a' ? '.ogg' : '.m4a';
const slot = (name) => new URL('offline-list-' + name, SCOPE).href;
const keysOf = (list) =>
  new Map(
    list.map(([path, hash]) => {
      const url = path === 'index.html' ? HOME : new URL(path, SCOPE).href;
      return [url, url + '?v=' + hash];
    }),
  );

const read = async (cache, name) => {
  const res = await cache.match(slot(name));
  return res ? res.json() : null;
};
const write = (cache, name, list) => cache.put(slot(name), new Response(JSON.stringify(list)));
async function prepare() {
  const cache = await caches.open(CACHE);
  const res = await fetch(new URL('files.json', SCOPE).href, { cache: 'no-cache' });
  if (!res.ok) throw new Error('files.json ' + res.status);
  const list = (await res.json()).filter(([path]) => !path.endsWith(SKIP));
  const now = await read(cache, 'now');
  if (now && JSON.stringify(now) === JSON.stringify(list)) return;
  const todo = [...keysOf(list)];
  const worker = async () => {
    for (let item = todo.shift(); item; item = todo.shift()) {
      const [url, key] = item;
      if (await cache.match(key)) continue;
      const file = await fetch(url, { cache: 'no-cache' });
      if (!file.ok) throw new Error(url + ' ' + file.status);
      await cache.put(key, file);
    }
  };
  await Promise.all([worker(), worker(), worker(), worker()]);
  await write(cache, now ? 'next' : 'now', list);
}

let current = null;
async function keys(cache) {
  current ??= keysOf((await read(cache, 'now')) ?? []);
  return current;
}

async function swap(cache) {
  const next = await read(cache, 'next');
  if (!next) return;
  await write(cache, 'now', next);
  await cache.delete(slot('next'));
  current = keysOf(next);
  const keep = new Set([...current.values(), slot('now')]);
  for (const req of await cache.keys()) if (!keep.has(req.url)) await cache.delete(req);
}

let busy = null;
const update = () => (busy ??= prepare().finally(() => (busy = null)));

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(update());
});

self.addEventListener('message', (event) => {
  if (event.data === 'update') event.waitUntil(update().catch(() => {}));
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || !request.url.startsWith(SCOPE)) return;
  const page = request.mode === 'navigate';
  const url = page && !/\/(cidade|floresta|chegada|porto|castelo|biblioteca|adamastor)\.html([?#]|$)/.test(request.url) ? HOME : request.url.split(/[?#]/)[0];
  if (url.endsWith('/sw.js') || url.endsWith('/files.json')) return;
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      if (page && request.destination !== 'iframe' && !busy) await swap(cache);
      const key = (await keys(cache)).get(url);
      return (key && (await cache.match(key))) || fetch(request);
    })(),
  );
});