/* SupplyLink (rattana-supplylink.html) — เก็บหน้าแอปไว้ในเครื่อง ให้เปิดครั้งต่อไปไม่ต้องรอโหลด · Surat 2026-12-22
   ขอบเขต = เฉพาะ /app/rattana-supplylink.html → ไม่แตะแอปอื่นใน /app/
   - เปิดปกติ: ส่งหน้าที่เก็บไว้ทันที แล้วโหลดของใหม่มาเก็บเบื้องหลัง (แอปอ่านเลขเวอร์ชันจาก VER แล้วขึ้นแถบให้แตะอัปเดต)
   - กดรีเฟรช หรือของที่เก็บเกิน 7 วัน: เอาจากเน็ตก่อน (เน็ตช้าเกิน 6 วิ หรือไม่มีเน็ต = ใช้ของที่เก็บไว้)
   - ไม่เก็บข้อมูลใดๆ: หลังบ้าน · ล็อกอิน · query ในลิงก์ ไม่ผ่านที่นี่ */
const CACHE = 'sl-shell-1', MAX_AGE = 7 * 864e5, WAIT = 6000;
const PAGE = new URL('rattana-supplylink.html', self.location).href, VER = new URL('__sl_ver', self.location).href;

async function refresh(c, mode) {
  const r = await fetch(PAGE, { cache: mode || 'no-cache' });
  if (!r.ok || r.type !== 'basic' || r.redirected) return r;
  const txt = await r.clone().text(), m = /APP_VERSION: '(v[\d.]+)'/.exec(txt);
  if (!m || !/<\/html>\s*$/.test(txt)) return r;                 /* โหลดมาไม่ครบไฟล์ = ไม่เก็บ */
  await c.put(PAGE, new Response(txt, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'X-SL-At': String(Date.now()) } }));
  await c.put(VER, new Response(m[1]));
  return r;
}
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => refresh(c, 'default')).catch(() => {})); });
self.addEventListener('activate', e => { e.waitUntil(Promise.all([self.clients.claim(),
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('sl-shell-') && k !== CACHE).map(k => caches.delete(k))))])); });
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || req.mode !== 'navigate') return;
  const u = new URL(req.url);
  if (u.origin !== self.location.origin || !u.pathname.endsWith('/rattana-supplylink.html')) return;
  const open = caches.open(CACHE), done = open.then(c => refresh(c));
  e.waitUntil(done.catch(() => {}));
  e.respondWith((async () => {
    const hit = await open.then(c => c.match(PAGE)).catch(() => null);
    if (!hit) return fetch(req);
    const fresh = Date.now() - Number(hit.headers.get('X-SL-At') || 0) < MAX_AGE;
    if (fresh && req.cache !== 'no-cache' && req.cache !== 'reload') return hit;
    const net = await Promise.race([done.catch(() => null), new Promise(r => setTimeout(r, WAIT, null))]);
    return net && net.ok ? net : hit;
  })());
});
