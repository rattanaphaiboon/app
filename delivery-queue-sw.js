/* จัดคิวรถ (delivery-queue-app.html) service worker — v9.561 · v9.688 สตรีมทันที + เน็ตค้าง 15 วิ ใช้แคช
   หน้าที่มีอย่างเดียว: ทำให้ติดตั้งเป็นแอปจริงได้ (Android สร้าง WebAPK) + เปิดแอปได้ตอนเน็ตหลุด
   เดิม manifest เป็น data: URL และไม่มี service worker → ติดตั้งแล้วได้แค่ "ทางลัด" กดไอคอนเปิดเข้าเบราว์เซอร์ (อาการเดียวกับ D-MAN ก่อน v3.350)

   ★★ ห้ามยุ่งกับหน้าอื่นในโฟลเดอร์ /app/ เด็ดขาด
      โฟลเดอร์นี้มีหลายแอป (D-MAN/HR/เช็คสต็อก ฯลฯ) — ดักเฉพาะหน้า delivery-queue-app.html หน้าเดียว
      (D-MAN v3.350 เคยดักทุกไฟล์ .html แล้วแคชทับกันด้วยคีย์เดียว = กดแอปหนึ่งแล้วโผล่อีกแอป)
   ★★ network-first เสมอ ห้ามเปลี่ยนเป็น cache-first
      แอปนี้อัปเดตแทบทุกวัน ถ้า cache-first คนจัดรถจะค้างเวอร์ชันเก่าโดยไม่รู้ตัว */
const CACHE = 'dq-shell-v1';
const PAGE  = 'delivery-queue-app.html';
const SLOW_MS = 15000;                                // v9.688: หัวไฟล์ไม่มาใน 15 วิ → ใช้แคช (ถ้ามี)              // คีย์แคช = หน้านี้หน้าเดียว

function isMyPage(url){
  return url.origin === self.location.origin && url.pathname.endsWith('/' + PAGE);
}

self.addEventListener('install', function(e){
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function(c){ return c.add(PAGE); }).catch(function(){}));
});

self.addEventListener('activate', function(e){
  e.waitUntil((async function(){
    const keys = await caches.keys();
    // ลบเฉพาะแคชของแอปนี้รุ่นเก่า (dq-shell-*) — แคชของแอปอื่นในโดเมนเดียวกันไม่แตะ
    await Promise.all(keys.filter(function(k){ return k.indexOf('dq-shell-') === 0 && k !== CACHE; }).map(function(k){ return caches.delete(k); }));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', function(e){
  const req = e.request;
  if (req.method !== 'GET') return;
  let url;
  try { url = new URL(req.url); } catch(err){ return; }
  if (!isMyPage(url)) return;                         // ไฟล์อื่น/แอปอื่น/ชีท/GAS ปล่อยผ่านทั้งหมด

  // v9.688: user "เปิดแท็บที่เคยเปิดค้างไว้กลับมา แอปขึ้นหน้าขาวตลอด ไม่โหลดให้เลย"
  //   ต้นเหตุ: เดิม await cache.put(net.clone()) ก่อน return → ต้องโหลดไฟล์ 2.8 MB ครบ+เขียนแคชเสร็จก่อน หน้าจอถึงเริ่มวาด
  //   (วัดในเครื่อง user: ผ่าน SW ตัวแรกมา 5–18 วิ · ไม่ผ่าน SW 0.6 วิ) + fetch ไม่มีเวลาหมด เน็ตค้าง = ขาวค้างตลอด
  //   แก้: ส่งของจากเน็ตให้หน้าทันที (สตรีม) แล้วค่อยเก็บแคชเบื้องหลัง · หัวไฟล์ไม่มาใน 15 วิ + มีของในแคช = เปิดของในแคชก่อน
  //   ยังเป็น network-first: เน็ตปกติได้ของใหม่เสมอ ใช้แคชเฉพาะตอนเน็ตหลุด/ค้างจริง
  let saveP = Promise.resolve();
  const netP = fetch(req).then(function(net){
    if (net && net.ok) {                              // clone ก่อนหน้าเริ่มอ่าน body · เขียนแคชเบื้องหลัง ไม่ให้หน้ารอ
      const copy = net.clone();
      saveP = caches.open(CACHE).then(function(c){ return c.put(PAGE, copy); }).catch(function(){});
    }
    return net;
  });
  e.waitUntil(netP.then(function(){ return saveP; }, function(){}));
  e.respondWith((async function(){
    let tm = null;
    const slow = new Promise(function(res){ tm = setTimeout(function(){ res(null); }, SLOW_MS); });
    try {
      const first = await Promise.race([netP, slow]);
      if (first) return first;                        // เน็ตตอบทัน = ของใหม่ (ส่วนใหญ่ < 1 วิ)
      const hit = await caches.match(PAGE);           // เน็ตค้างเกิน SLOW_MS → มีแคชเปิดแคชไปก่อน
      return hit || await netP;                       // ไม่มีแคช = รอเน็ตต่อ
    } catch(err) {
      const hit = await caches.match(PAGE);           // เน็ตหลุด = เปิดของที่เก็บไว้
      return hit || Response.error();
    } finally { clearTimeout(tm); }
  })());
});
