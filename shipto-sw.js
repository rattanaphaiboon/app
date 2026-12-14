/* Rattana ShipTo service worker
   มีหน้าที่เดียว: ให้ติดตั้งเป็นแอปบนมือถือ/คอมได้ + เปิดหน้าแอปได้ตอนเน็ตหลุด
   ★ ดักเฉพาะไฟล์ของ ShipTo เท่านั้น — โฟลเดอร์ /app/ มีแอปอื่นหลายตัว ห้ามแตะ
   ★ network-first เสมอ (แอปอัปเดตบ่อย ห้ามเปลี่ยนเป็น cache-first ไม่งั้นเซลล์ค้างเวอร์ชันเก่า) */
const CACHE = 'shipto-shell-v2';   // v2: โลโก้ RTN ST
const KEEP = ['rattana-shipto.html', 'shipto-icon-192.png', 'shipto-icon-512.png', 'shipto-logo-96.png'];
const keyOf = url => { if (url.origin !== self.location.origin) return ''; const f = url.pathname.split('/').pop(); return KEEP.indexOf(f) >= 0 ? f : ''; };

self.addEventListener('install', e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(KEEP.map(k => c.add(k).catch(() => {})))).catch(() => {}));
});
self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(k => k.startsWith('shipto-') && k !== CACHE).map(k => caches.delete(k)));
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  let url; try { url = new URL(req.url); } catch (err) { return; }
  const key = keyOf(url); if (!key) return;   // ไฟล์อื่น / แอปอื่น / ชีท / Apps Script ปล่อยผ่านทั้งหมด
  e.respondWith((async () => {
    try {
      const net = await fetch(req);
      if (net && net.ok) { const c = await caches.open(CACHE); c.put(key, net.clone()).catch(() => {}); }
      return net;
    } catch (err) {
      const hit = await caches.match(key);
      if (hit) return hit;
      throw err;
    }
  })());
});
