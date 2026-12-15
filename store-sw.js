/* Rattana ยอดหนี้ — Service Worker แจ้งเตือนจ่ายหน้าร้าน (เฉพาะฝ่ายบัญชี) v1
 * แบบเดียวกับแอปแก้บิล: หลังบ้านปลุกเครื่องแบบไม่มีข้อมูล → เครื่องถามข้อความเอง (pushPeek) → เด้ง (ปิดแอปอยู่ก็เด้ง)
 * scope = หน้าแอปลูกหนี้ของตัวเอง ไม่ยุ่งกับ service worker ของแอปอื่น */
const GAS_URL = 'https://script.google.com/macros/s/AKfycbzqkAF7C0p9nj5xtHiKCWnhLhQ7xdK3wA7d7wnjkOJlHAqLj5C06ZWCk_zf86yWJ6iR/exec';
const ICON = 'rattana-debt-icon-192.png';
const APP = self.registration.scope.split('/').pop() || 'rattana-debt.html';

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));

async function seenIds() { try { const r = await (await caches.open('store-push')).match('seen'); return r ? await r.json() : []; } catch (e) { return []; } }
async function saveSeen(ids) { try { await (await caches.open('store-push')).put('seen', new Response(JSON.stringify(ids.slice(-100)))); } catch (e) {} }

self.addEventListener('push', e => {
  e.waitUntil((async () => {
    let msgs = [];
    try {
      const sub = await self.registration.pushManager.getSubscription();
      const res = await fetch(GAS_URL, { method: 'POST', body: JSON.stringify({ action: 'pushPeek', endpoint: sub ? sub.endpoint : '' }) });
      msgs = ((await res.json()).msgs) || [];
      msgs = msgs.filter(m => !(m && String(m.id || '').indexOf('C|') === 0));   // ปิดเซลล์เข้าเก็บไว้ก่อน (ยังไม่เริ่มใช้)
    } catch (err) {}
    const seen = await seenIds();
    let fresh = msgs.filter(m => m && m.id && !seen.includes(m.id));
    if (!fresh.length && msgs.length) fresh = [msgs[msgs.length - 1]];
    if (!fresh.length) fresh = [{ title: '🏪 ลูกค้ามาจ่ายหน้าร้าน', body: 'มีรายการใหม่ — แตะเพื่อเปิดดู', tag: 'update' }];
    await saveSeen(seen.concat(fresh.map(m => m.id).filter(Boolean)));
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    wins.forEach(c => c.postMessage({ type: 'store-refresh' }));
    await Promise.all(fresh.map(m => self.registration.showNotification(m.title || '🏪 ลูกค้ามาจ่ายหน้าร้าน', {
      body: m.body || '', icon: ICON, badge: ICON, tag: 'store-' + (m.tag || m.id || Date.now()), renotify: true,
      requireInteraction: true, data: { url: APP + (m.link || '') }, vibrate: [200, 100, 200],
    })));
  })());
});

self.addEventListener('notificationclick', e => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || APP, self.registration.scope).href;
  e.waitUntil((async () => {
    const all = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const open = all.find(c => c.url.split('?')[0].endsWith(APP));
    if (open) { open.postMessage({ type: 'store-open', link: url }); await open.focus(); return; }
    await self.clients.openWindow(url);
  })());
});
