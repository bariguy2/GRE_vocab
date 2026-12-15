const CACHE='gre-pocket-v19';
const SHELL=['/study.html','/pocket.css','/pocket.js','/listen.js','/listen-worker.js','/playlist.js','/voice.js','/core.js','/search.js','/generation.js','/gregmat-groups.js','/collection.js','/icon.svg','/manifest.webmanifest'];
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(SHELL)).then(()=>self.skipWaiting()));});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('gre-pocket-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim()));});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);const page=['/','/study','/study.html'].includes(u.pathname);if(e.request.method!=='GET'||u.origin!==self.location.origin||(!page&&!SHELL.includes(u.pathname)))return;e.respondWith(fetch(e.request).then(r=>{if(r.ok&&!r.redirected){const copy=r.clone();caches.open(CACHE).then(c=>c.put(e.request,copy));}return r;}).catch(async()=>{const r=await caches.match(e.request)|| (page?await caches.match('/study.html'):null);return r||new Response('Open GRE Pocket online once to enable offline studying.',{status:503});}));});

