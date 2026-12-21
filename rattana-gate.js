/* rattana-gate.js v1.3 — ด่านกลาง: พนักงานต้องลงทะเบียนก่อนใช้แอปภายในของรัตนไพบูลย์ (Surat 2026-11-22)
   ลงทะเบียน = แอดไลน์ OA Rattana-แจ้งข่าว + ยอมรับ PDPA และข้อตกลงรักษาความลับ (เก็บใน Users Sheet คอลัมน์ AH-AJ)
   ใส่ 1 บรรทัดก่อน </body> ของแอปภายใน:
     <script src="https://rattanaphaiboon.github.io/app/rattana-gate.js" defer></script>
   · อ่านอีเมลคนที่ล็อกอินจาก localStorage rattana_session / rattanaUser (ล็อกอินกลางของ Hub)
     แอปที่ล็อกอินแบบอื่น ให้เรียก RattanaGate.check(email) หลังล็อกอินเสร็จ
   · ถามหลังบ้าน Rattana Ticket ?action=regCheck · ผ่านแล้วจำในเครื่อง 1 วัน
   · ต่อหลังบ้านไม่ได้ = ไม่บัง (กันแอปใช้ไม่ได้ทั้งบริษัท)
   · ห้ามใส่ในแอปที่คนนอกใช้ (ROO, SupplyLink, Pre-Book, SMR Service Desk) และหน้า Ticket (ที่กรอกฟอร์ม)
   · v1.5 ล็อกแอปรายคน (Surat 2026-12-08): Users Sheet คอลัมน์ "แอปที่เข้าได้" ใส่ชื่อไฟล์แอป คั่นด้วยจุลภาค (เช่น rattana-sales-app, rattana-sales)
     ช่องว่าง = ไม่จำกัด (เหมือนเดิม) · ใส่ไว้ = เปิดแอปอื่นจะบังจอ พากลับแอปที่เข้าได้ · Hub กับ Ticket เข้าได้เสมอ
     ต่อหลังบ้านไม่ได้ = ใช้ผลครั้งก่อน ถ้าไม่เคยมี = ไม่บัง · Hub เรียก RattanaGate.allows(url) ซ่อนการ์ด
   · v1.6 ล็อกรายแอปจากชีต Hub แท็บ List: min_role (Role ขั้นต่ำ) · allowed_depts (แผนกที่เข้าได้) · เปิดลิงก์ตรงก็บัง
     v1.7 ใส่ทั้งสองช่อง = Role ถึง หรือ แผนกตรง อย่างใดอย่างหนึ่งเข้าได้
     อีเมลไม่อยู่ใน Users Sheet / แอปที่ไม่ได้ตั้งไว้ = ไม่บัง */
(function () {
  if (window.RattanaGate) return;
  var VER = 'v1.9';   /* v1.9 หลังบ้านตอบแค่เข้าได้/ไม่ได้ (no = แอปที่ Role/แผนกไม่ถึง) ไม่ส่งแผนก+กติกาแอปแล้ว · หน้าบังไม่บอก Role/แผนกที่ต้องใช้ (ผลตรวจความปลอดภัย 2026-12-21 · Surat เลือก ก) · v1.8 Role ล่าสุดจากชีต Users เขียนกลับ session กลาง (rattana_session) เมื่อไม่ตรง แอปเปิดครั้งถัดไปได้สิทธิ์ใหม่ ไม่ต้องออกแล้วเข้าใหม่ (Surat 2026-12-11 · T-0105) · v1.7 ใส่ทั้ง min_role และ allowed_depts = ผ่านข้อใดข้อหนึ่งก็เข้าได้ (Surat 2026-12-08) · v1.6 บังจอตาม min_role / allowed_depts ของชีต Hub · v1.5 ล็อกแอปรายคน (คอลัมน์ แอปที่เข้าได้) · v1.4 จดแอปที่พามา (ลงทะเบียนเสร็จกดกลับได้) · v1.3 แอปวาดหน้าใหม่แล้วหน้าบังหาย → ใส่กลับเอง (ตรวจทุก 1 วิ) · v1.2 หน้าบังแบบ Rattana CI (กรมท่า-ทอง · การ์ดกระจก · 3 ขั้น) · v1.1 ตรวจซ้อนกันไม่หาย */
  var API = 'https://script.google.com/macros/s/AKfycby84X40inD9qNolqDB2M-iIC4MufFMD5VQAubf_iwZGb77FRWRx-ij04xzIx5DCP32_hQ/exec';
  var OA = 'https://line.me/R/ti/p/@869ayfup', KEY = 'rattana_gate_v3', busy = false, last = '', queued = null, blockedFor = '', gateEl = null, cssEl = null;
  function ls(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function pick(o) {   /* หาอีเมลใน object ที่แอปเก็บคนล็อกอิน: .email · .data.email · .user.email · .me.email */
    if (!o || typeof o !== 'object') return '';
    var c = [o.email, o.data && o.data.email, o.user && o.user.email, o.me && o.me.email];
    for (var i = 0; i < c.length; i++) { var e = String(c[i] || '').replace(/\s+/g, '').toLowerCase(); if (/^[^@]+@[^@]+\.[^@]+$/.test(e)) return e; }
    return '';
  }
  function emailNow() {
    var ks = ['rattana_session', 'rattanaUser', 'rf_session'];   /* ล็อกอินกลางของ Hub + R-flow */
    for (var i = 0; i < ks.length; i++) {
      try {
        var p = JSON.parse(ls(ks[i]) || 'null'); if (!p) continue;
        if (p.exp && Date.now() > p.exp) continue;
        var e = pick(p); if (e) return e;
      } catch (x) {}
    }
    try { if (typeof currentUser !== 'undefined') { var e1 = pick(currentUser); if (e1) return e1; } } catch (x) {}   /* แอปที่เก็บคนล็อกอินในตัวแปร currentUser */
    try { var e2 = pick(window.currentUser); if (e2) return e2; } catch (x) {}
    return '';
  }
  /* v1.5 จำผลในเครื่อง 30 นาที { e, reg, apps, until } · หมดอายุแล้วยังเก็บไว้ใช้ตอนต่อหลังบ้านไม่ได้ */
  var TTL = 30 * 60 * 1000, APP_BASE = 'https://rattanaphaiboon.github.io/app/';
  var ALWAYS = ['', 'index', 'rattana-hub', 'rattana-ticket'];   /* เข้าได้เสมอ: Hub (ล็อกอิน/เลือกแอป) · Ticket (แจ้งปัญหา/ลงทะเบียน) */
  var NAMES = { 'rattana-sales-app': 'Sales App (ขายสินค้า)', 'rattana-sales': 'Rattana Sales (ขายสินค้า รุ่นใหม่)', 'rattana-hub': 'Rattana Hub' };
  var myApps = null;   /* null = ยังไม่รู้ · [] = ไม่จำกัด · [..] = เข้าได้เฉพาะ */
  var me = { role: 0, no: {}, rules: {} };   /* v1.9 no = { แอป: 'role' } จากหลังบ้าน · rules เก็บไว้เฉพาะผลเก่าในเครื่อง */
  function cacheGet(e) { try { var c = JSON.parse(ls(KEY) || 'null'); return c && c.e === e ? c : null; } catch (x) { return null; } }
  function cacheSet(e, j) { try { localStorage.setItem(KEY, JSON.stringify({ e: e, j: j, until: Date.now() + TTL })); } catch (x) {} }
  function appName(u) {   /* ลิงก์หรือชื่อ → ชื่อไฟล์ ไม่มี .html ตัวเล็ก */
    u = String(u || '').split('?')[0].split('#')[0].replace(/\/+$/, '');
    return u.substring(u.lastIndexOf('/') + 1).replace(/\.html?$/i, '').toLowerCase();
  }
  function cleanApps(a) { return (Array.isArray(a) ? a : []).map(appName).filter(String); }
  /* v1.6 เหตุที่เข้าไม่ได้: '' = เข้าได้ · 'app' = ไม่อยู่ในรายชื่อรายคน · 'role' = Role/แผนกไม่ถึงตามชีต Hub */
  function why(u) {
    var n = appName(u);
    if (ALWAYS.indexOf(n) >= 0) return '';
    if (myApps && myApps.length && myApps.indexOf(n) < 0) return 'app';
    if (me.no && me.no[n]) return 'role';   /* v1.9 หลังบ้านตัดสินแล้ว */
    var r = me.role && me.rules ? me.rules[n] : null;   /* ผลเก่าในเครื่อง (ก่อน v1.9) */
    if (r) {   /* v1.7 ใส่ช่องเดียว = ต้องผ่านช่องนั้น · ใส่ทั้งสอง = Role ถึง หรือ แผนกตรง */
      var hasR = !!r.r, hasD = !!(r.d && r.d.length);
      var okR = hasR && me.role >= r.r, okD = hasD && (me.depts || []).some(function (d) { return r.d.indexOf(d) >= 0; });
      if ((hasR || hasD) && !okR && !okD) return 'role';
    }
    return '';
  }
  function allows(u) { return !why(u); }
  function pageName() { return appName(location.pathname); }
  function unblock() { blockedFor = ''; gateEl = null; var d = document.getElementById('rtGate'); if (d && d.parentNode) d.parentNode.removeChild(d); var c = document.getElementById('rtGateCss'); if (c && c.parentNode) c.parentNode.removeChild(c); try { document.documentElement.style.overflow = ''; } catch (x) {} }
  var CSS = '#rtGate{position:fixed;inset:0;z-index:2147483647;display:flex;align-items:center;justify-content:center;padding:18px;box-sizing:border-box;overflow:auto;' +
    'font-family:"IBM Plex Sans Thai",Inter,"Leelawadee UI",system-ui,sans-serif;color:#011e3e;-webkit-font-smoothing:antialiased;' +
    'background:radial-gradient(60% 45% at 18% 12%,rgba(252,183,15,.22),transparent 70%),radial-gradient(55% 50% at 88% 90%,rgba(56,132,255,.28),transparent 70%),linear-gradient(160deg,#102b49 0%,#011e3e 55%,#06172b 100%)}' +
    '#rtGate *{box-sizing:border-box}' +
    '#rtGate .g-card{width:100%;max-width:420px;border-radius:24px;padding:24px 22px 18px;background:rgba(255,255,255,.94);border:1px solid rgba(255,255,255,.95);' +
    'box-shadow:0 30px 60px -20px rgba(0,0,0,.55),inset 0 1px 0 #fff;-webkit-backdrop-filter:blur(18px);backdrop-filter:blur(18px);animation:rtgIn .42s cubic-bezier(.2,.9,.25,1)}' +
    '@keyframes rtgIn{from{opacity:0;transform:translateY(14px) scale(.98)}to{opacity:1;transform:none}}' +
    '#rtGate .g-logo{display:block;height:34px;margin:0 auto 14px}' +
    '#rtGate .g-badge{width:58px;height:58px;margin:0 auto 12px;border-radius:18px;display:flex;align-items:center;justify-content:center;background:#fff3d2;color:#8a6200;box-shadow:inset 0 0 0 1px rgba(252,183,15,.45)}' +
    '#rtGate h2{margin:0;font-size:22px;font-weight:700;text-align:center;letter-spacing:.1px}' +
    '#rtGate .g-sub{margin:6px 0 16px;text-align:center;font-size:14.5px;line-height:1.6;color:#4a5d75}' +
    '#rtGate ol{list-style:none;margin:0 0 18px;padding:0;display:grid;gap:8px}' +
    '#rtGate li{display:flex;gap:12px;align-items:flex-start;padding:10px 12px;border-radius:14px;background:rgba(1,30,62,.04);font-size:14.5px;line-height:1.5}' +
    '#rtGate li b{font-weight:700}' +
    '#rtGate .g-n{flex:none;width:26px;height:26px;border-radius:50%;display:flex;align-items:center;justify-content:center;font-weight:700;font-size:13.5px;color:#011e3e;' +
    'background:linear-gradient(180deg,#ffd35a,#fcb70f 55%,#eaa300);box-shadow:inset 0 1px 0 rgba(255,255,255,.7)}' +
    '#rtGate .g-btn{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:50px;padding:12px 16px;border-radius:999px;font:inherit;font-size:16px;font-weight:700;text-decoration:none;cursor:pointer;border:0;transition:filter .14s,transform .14s}' +
    '#rtGate .g-btn:active{transform:scale(.98)}' +
    '#rtGate .g-gold{color:#011e3e;background:linear-gradient(180deg,#ffd35a 0%,#fcb70f 55%,#eaa300 100%);box-shadow:inset 0 1px 0 rgba(255,255,255,.7),inset 0 -2px 0 rgba(138,98,0,.25),0 12px 24px -10px rgba(234,163,0,.8)}' +
    '#rtGate .g-gold:hover{filter:brightness(1.04)}' +
    '#rtGate .g-line{width:22px;height:22px;border-radius:6px;background:#06c755;color:#fff;font-size:10px;font-weight:800;display:flex;align-items:center;justify-content:center;letter-spacing:-.2px}' +
    '#rtGate .g-glass{margin-top:10px;color:#011e3e;background:rgba(255,255,255,.86);box-shadow:inset 0 0 0 1px rgba(1,30,62,.14)}' +
    '#rtGate .g-glass:hover{background:#fff}' +
    '#rtGate .g-msg{margin-top:12px;text-align:center;font-size:12.5px;color:#5b6b82;line-height:1.5}' +
    '#rtGate .g-msg.is-warn{color:#b45309;font-weight:600}' +
    '@media (max-width:380px){#rtGate .g-card{padding:20px 16px 16px}#rtGate h2{font-size:20px}}';
  function block(e, kind, apps) {
    kind = kind || 'reg';
    var cur = document.getElementById('rtGate');
    if (cur && cur.getAttribute('data-kind') === kind) return;
    if (cur) unblock();
    blockedFor = e;
    if (kind === 'reg') try { localStorage.setItem('rattana_reg_from', JSON.stringify({ url: location.href, title: document.title, t: Date.now() })); } catch (x) {}   /* v1.4 ลงทะเบียนเสร็จ Ticket มีปุ่มกลับมาแอปนี้ */
    if (!document.getElementById('rtGateFont')) { try { var f = document.createElement('link'); f.id = 'rtGateFont'; f.rel = 'stylesheet'; f.href = 'https://fonts.googleapis.com/css2?family=IBM+Plex+Sans+Thai:wght@400;600;700&display=swap'; document.head.appendChild(f); } catch (x) {} }
    var st = cssEl = document.createElement('style'); st.id = 'rtGateCss'; st.textContent = CSS; (document.head || document.documentElement).appendChild(st);
    var d = gateEl = document.createElement('div'); d.id = 'rtGate'; d.setAttribute('data-kind', kind); d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-labelledby', 'rtGateT');
    if (kind === 'role') {   /* v1.6 Role/แผนกไม่ถึงตามชีต Hub */
      var esc2 = function (t) { return String(t).replace(/[<>&"]/g, ''); };
      var need = [];   /* v1.9 ไม่บอก Role/แผนกที่ต้องใช้ (หลังบ้านไม่ส่งกติกาแล้ว) */
      d.innerHTML = '<div class="g-card">' +
        '<img class="g-logo" src="https://rattanaphaiboon.github.io/app/rattana-ui/rattana-logo-navy.png" alt="RATTANA" onerror="this.style.display=\'none\'">' +
        '<div class="g-badge"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></div>' +
        '<h2 id="rtGateT">แอปนี้ไม่ได้เปิดให้บัญชีนี้</h2>' +
        '<p class="g-sub">แอปนี้ใช้ได้เฉพาะ ' + esc2(need.join(' หรือ ') || 'บางตำแหน่ง') + '<br>ถ้าต้องใช้งาน ติดต่อหัวหน้างานหรือฝ่ายพัฒนาธุรกิจ</p>' +
        '<a class="g-btn g-gold" href="' + APP_BASE + 'rattana-hub.html">กลับหน้า Hub</a>' +
        '<button type="button" class="g-btn g-glass" id="rtGateRe">ตรวจอีกครั้ง</button>' +
        '<div class="g-msg" id="rtGateMsg">บัญชี ' + esc2(e) + ' · Role ' + (me.role || '-') + ' · ด่าน ' + VER + '</div></div>';
    } else
    if (kind === 'app') {   /* v1.5 บัญชีนี้เข้าได้เฉพาะบางแอป */
      var esc = function (t) { return String(t).replace(/[<>&"]/g, ''); };
      var btns = apps.map(function (a, i) {
        return '<a class="g-btn ' + (i ? 'g-glass' : 'g-gold') + '" href="' + APP_BASE + encodeURIComponent(a) + '.html">' + esc(NAMES[a] || a) + '</a>';
      }).join('');
      d.innerHTML = '<div class="g-card">' +
        '<img class="g-logo" src="https://rattanaphaiboon.github.io/app/rattana-ui/rattana-logo-navy.png" alt="RATTANA" onerror="this.style.display=\'none\'">' +
        '<div class="g-badge"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="11" width="14" height="10" rx="2"/><path d="M8 11V7a4 4 0 0 1 8 0v4"/></svg></div>' +
        '<h2 id="rtGateT">บัญชีนี้ใช้แอปนี้ไม่ได้</h2>' +
        '<p class="g-sub">บัญชีของคุณเปิดได้เฉพาะแอปด้านล่าง<br>ถ้าต้องใช้แอปนี้ ติดต่อหัวหน้างานหรือฝ่ายพัฒนาธุรกิจ</p>' +
        '<div style="display:grid;gap:10px">' + btns + '</div>' +
        '<a class="g-btn g-glass" href="' + APP_BASE + 'rattana-hub.html">กลับหน้า Hub</a>' +
        '<button type="button" class="g-btn g-glass" id="rtGateRe">ตรวจอีกครั้ง</button>' +
        '<div class="g-msg" id="rtGateMsg">บัญชี ' + esc(e) + ' · ด่าน ' + VER + '</div></div>';
    } else
    d.innerHTML = '<div class="g-card">' +
      '<img class="g-logo" src="https://rattanaphaiboon.github.io/app/rattana-ui/rattana-logo-navy.png" alt="RATTANA" onerror="this.style.display=\'none\'">' +
      '<div class="g-badge"><svg viewBox="0 0 24 24" width="30" height="30" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3l7 3v5c0 4.6-3 8.3-7 10-4-1.7-7-5.4-7-10V6l7-3z"/><path d="M9 12l2 2 4-4"/></svg></div>' +
      '<h2 id="rtGateT">ลงทะเบียนก่อนใช้งาน</h2>' +
      '<p class="g-sub">แอปภายในรัตนไพบูลย์ ต้องยืนยันตัวตน<br>และยอมรับ PDPA กับข้อตกลงรักษาความลับก่อน</p>' +
      '<ol><li><span class="g-n">1</span><span>แอดไลน์ <b>Rattana-แจ้งข่าว</b></span></li>' +
      '<li><span class="g-n">2</span><span>กดลิงก์ฟอร์มที่ส่งมา (แอดไว้แล้ว กดเมนู <b>ลงทะเบียน</b>)</span></li>' +
      '<li><span class="g-n">3</span><span>กลับมากด <b>ตรวจอีกครั้ง</b> ใช้งานได้เลย</span></li></ol>' +
      '<a class="g-btn g-gold" href="' + OA + '" target="_blank" rel="noopener"><span class="g-line">LINE</span>แอดไลน์และลงทะเบียน</a>' +
      '<button type="button" class="g-btn g-glass" id="rtGateRe">ลงทะเบียนแล้ว ตรวจอีกครั้ง</button>' +
      '<div class="g-msg" id="rtGateMsg">บัญชี ' + e.replace(/[<>&"]/g, '') + ' · ด่าน ' + VER + '</div></div>';
    (document.body || document.documentElement).appendChild(d);
    try { document.documentElement.style.overflow = 'hidden'; } catch (x) {}
    document.getElementById('rtGateRe').onclick = function () { var m = document.getElementById('rtGateMsg'); if (m) { m.className = 'g-msg'; m.textContent = 'กำลังตรวจ…'; } check(e, true); };
  }
  function next() { busy = false; if (queued) { var q = queued; queued = null; check(q.e, q.f); } }
  /* v1.5 ตัดสินจากผล: แอปไม่อยู่ในรายชื่อ = บังแบบ app ก่อน · ยังไม่ลงทะเบียน = บังแบบ reg · ผ่าน = เปิดจอ */
  function apply(e, j) {
    j = j || {};
    myApps = cleanApps(j.apps);
    me = { role: parseInt(j.role, 10) || 0, no: (j.no && typeof j.no === 'object') ? j.no : {}, depts: Array.isArray(j.depts) ? j.depts : [], rules: (!j.no && j.rules && typeof j.rules === 'object') ? j.rules : {} };
    try { window.dispatchEvent(new CustomEvent('rattana-gate-apps', { detail: { email: e, apps: myApps.slice() } })); } catch (x) {}
    var w = why(pageName());
    if (w) { block(e, w, myApps); return; }
    if (!j.reg) { block(e, 'reg'); return; }
    unblock();
  }
  /* v1.8 เขียน Role/แผนก ล่าสุดกลับ session กลาง · เฉพาะผลสดจากหลังบ้าน · อีเมลตรงกัน · role > 0 · ต่างจากเดิมเท่านั้น
     ไม่รู้ Role (0) / ไม่มี session / หมดอายุ = ไม่แตะ · ไม่เปลี่ยนวันหมดอายุ ไม่เด้งใครออก */
  function syncRole(e, j) {
    try {
      var role = parseInt(j && j.role, 10) || 0; if (role <= 0) return;
      var raw = ls('rattana_session'); if (!raw) return;
      var p = JSON.parse(raw); if (!p || !p.data || typeof p.data !== 'object') return;
      if (p.exp && Date.now() > p.exp) return;
      if (String(p.data.email || '').replace(/\s+/g, '').toLowerCase() !== e) return;
      var ch = false;
      if ((parseInt(p.data.role, 10) || 0) !== role) { p.data.role = role; ch = true; }
      var ds = Array.isArray(j.depts) ? j.depts : [];
      if (ds.length === 1 && String(ds[0] || '').trim() && String(p.data.dept || '').trim() !== String(ds[0]).trim()) { p.data.dept = String(ds[0]).trim(); ch = true; }
      if (!ch) return;
      localStorage.setItem('rattana_session', JSON.stringify(p));
      try { if (ls('rattanaUser')) { var q = JSON.parse(ls('rattanaUser')); if (q && q.data && String(q.data.email || '').replace(/\s+/g, '').toLowerCase() === e) localStorage.setItem('rattanaUser', JSON.stringify(p)); } } catch (x) {}
      try { console.log('[RattanaGate ' + VER + '] อัปเดตสิทธิ์จากชีต → Role ' + role); } catch (x) {}
    } catch (x) {}
  }
  function check(e, force) {
    e = String(e || '').replace(/\s+/g, '').toLowerCase();
    if (!e) return;
    if (busy) { queued = { e: e, f: force }; return; }
    var c = cacheGet(e);
    if (c && c.j) {
      if (!force && c.until > Date.now()) { apply(e, c.j); return; }
      if (!force) apply(e, c.j);   /* หมดอายุ: ใช้ผลเดิมไปก่อน แล้วถามใหม่ */
    }
    busy = true;
    fetch(API + '?action=regCheck&email=' + encodeURIComponent(e) + '&n=' + Date.now(), { cache: 'no-store' })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        next();
        if (!j || !j.ok) return;   /* ตอบผิดปกติ = ไม่บัง (หรือใช้ผลเดิม) */
        var keep = { reg: !!j.reg, apps: cleanApps(j.apps), role: j.role, no: j.no, depts: j.depts, rules: j.no ? undefined : j.rules };   /* v1.9 หลังบ้านเก่ายังส่ง rules = ใช้ไปก่อน */
        cacheSet(e, keep);
        syncRole(e, keep);   /* v1.8 */
        apply(e, keep);
        var m = document.getElementById('rtGateMsg'), g = document.getElementById('rtGate');
        if (m && force && g && g.getAttribute('data-kind') === 'reg') { m.className = 'g-msg is-warn'; m.textContent = 'ยังไม่พบการลงทะเบียน ถ้าเพิ่งกรอก รอสัก 1 นาทีแล้วกดอีกครั้ง'; }
      })
      .catch(function () { next(); });
  }
  function tick() { var e = emailNow(); if (e && e !== last) { last = e; check(e, false); } }
  window.RattanaGate = { ver: VER, allows: allows, apps: function () { return myApps ? myApps.slice() : null; }, check: function (e) { last = String(e || '').replace(/\s+/g, '').toLowerCase(); check(last, false); } };
  /* v1.3 แอปที่วาดหน้าใหม่ทั้งหน้า (เช่น Hub) ลบหน้าบังทิ้ง → ใส่กลับ */
  function guard() {
    if (!blockedFor || !gateEl) return;
    if (!document.getElementById('rtGateCss') && cssEl) (document.head || document.documentElement).appendChild(cssEl);
    if (!document.getElementById('rtGate')) { (document.body || document.documentElement).appendChild(gateEl); try { document.documentElement.style.overflow = 'hidden'; } catch (x) {} }
  }
  tick(); setInterval(tick, 3000); setInterval(guard, 1000);   /* ล็อกอินทีหลังก็ตรวจ */
})();
