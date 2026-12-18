/**
 * Rattana Link Stats v1.2 — Apps Script
 * เก็บการกดลิงก์จาก go.html ลงชีท "Clicks" และส่งข้อมูลให้หน้า rattana-link-stats.html
 *
 * วิธีติดตั้ง
 * 1. วางโค้ดนี้ใน Apps Script (จะผูกกับชีทหรือเป็นโปรเจกต์เดี่ยวก็ได้)
 * 2. เลือกฟังก์ชัน setup แล้วกด "เรียกใช้" ครั้งแรก (อนุญาตสิทธิ์)
 *    → ถ้าโปรเจกต์ไม่ได้ผูกกับชีท จะสร้างชีท "Rattana Link Stats" ใน Drive ให้เอง
 *    → รหัสหลังบ้านอยู่ในชีท แท็บ "ตั้งค่า" ช่อง B1 (เปลี่ยนเองได้)
 * 3. ทำให้ใช้งานได้ (Deploy) → การทำให้ใช้งานได้รายการใหม่ → ประเภท: เว็บแอป
 *    ดำเนินการในฐานะ: ฉัน · ผู้มีสิทธิ์เข้าถึง: ทุกคน → คัดลอก URL (ลงท้าย /exec)
 * 4. วาง URL ใน go.html (GAS_URL) และ rattana-link-stats.html (GAS_URL)
 */

const SHEET_NAME = 'Clicks';
const SETTINGS_NAME = 'ตั้งค่า';

function ss_() {
  let ss = null;
  try { ss = SpreadsheetApp.getActiveSpreadsheet(); } catch (e) {}
  if (ss) return ss;
  const props = PropertiesService.getScriptProperties();
  const id = props.getProperty('SHEET_ID');
  if (id) return SpreadsheetApp.openById(id);
  ss = SpreadsheetApp.create('Rattana Link Stats');
  props.setProperty('SHEET_ID', ss.getId());
  return ss;
}

// รหัสหลังบ้าน: อยู่ในแท็บ "ตั้งค่า" ช่อง B1 (สร้างให้เองครั้งแรก)
function adminKey_() {
  const ss = ss_();
  let sh = ss.getSheetByName(SETTINGS_NAME);
  if (!sh) {
    sh = ss.insertSheet(SETTINGS_NAME);
    sh.getRange('A1:B1').setValues([['รหัสหลังบ้าน', Utilities.getUuid().replace(/-/g, '').slice(0, 10)]]);
    sh.getRange('A2').setValue('ใส่รหัสใน B1 ตอนเปิดหน้า Rattana Link Stats ครั้งแรก · เปลี่ยนรหัสได้ที่ B1');
  }
  return String(sh.getRange('B1').getValue()).trim();
}

// เรียกใช้ครั้งแรกเพื่อสร้างชีทและรหัส
function setup() {
  const ss = ss_();
  sheet_();
  adminKey_();
  const first = ss.getSheetByName('Sheet1') || ss.getSheetByName('แผ่นงาน1') || ss.getSheetByName('ชีต1');
  if (first && first.getLastRow() === 0 && ss.getSheets().length > 2) ss.deleteSheet(first);
  Logger.log('ชีทเก็บข้อมูล: ' + ss.getUrl());
}
const HEADERS = ['เวลา', 'ลิงก์', 'แหล่งที่มา', 'แคมเปญ', 'แอป/เบราว์เซอร์', 'อุปกรณ์', 'ระบบ',
  'จังหวัด/ภูมิภาค', 'เมือง', 'ประเทศ', 'เครือข่าย', 'Referrer', 'ID เครื่อง', 'ภาษา', 'User Agent'];

function sheet_() {
  const ss = ss_();
  let sh = ss.getSheetByName(SHEET_NAME);
  if (!sh) {
    sh = ss.insertSheet(SHEET_NAME);
    sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('A:A').setNumberFormat('yyyy-mm-dd hh:mm:ss');
  }
  return sh;
}

// ตัดความยาว + กันสูตรแปลกปลอม (ข้อความขึ้นต้นด้วย = + - @)
function clean_(v, max) {
  let s = String(v == null ? '' : v).replace(/[\r\n\t]+/g, ' ').trim().slice(0, max || 120);
  if (/^[=+\-@]/.test(s)) s = "'" + s;
  return s;
}

// v1.1: เหตุการณ์จากแอป ROO (เปิด / เข้าสู่ระบบ LINE / สั่งซื้อ) ของคนที่มาจากลิงก์
const EVENTS_NAME = 'Events';
const EVENT_HEADERS = ['เวลา', 'ประเภท', 'แหล่งที่มา', 'แคมเปญ', 'LINE userId', 'ชื่อ LINE', 'ชื่อร้าน', 'เลขออเดอร์', 'ยอด (บาท)', 'ID เครื่อง'];
function events_() {
  const ss = ss_();
  let sh = ss.getSheetByName(EVENTS_NAME);
  if (!sh) {
    sh = ss.insertSheet(EVENTS_NAME);
    sh.getRange(1, 1, 1, EVENT_HEADERS.length).setValues([EVENT_HEADERS]).setFontWeight('bold');
    sh.setFrozenRows(1);
    sh.getRange('A:A').setNumberFormat('yyyy-mm-dd hh:mm:ss');
  }
  return sh;
}
function eventRow_(d) {
  const type = ({ open: 'เปิดแอป', login: 'เข้าสู่ระบบ', order: 'สั่งซื้อ' })[d.type];
  if (!type) return null;
  return [new Date(), type, clean_(d.src, 60), clean_(d.c, 60), clean_(d.uid, 60), clean_(d.lineName, 80),
    clean_(d.shop, 120), clean_(d.orderId, 40), Number(d.total) || '', clean_(d.vid, 30)];
}

function doPost(e) {
  try {
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (d.action === 'event') {
      const er = eventRow_(d);
      if (!er) return ContentService.createTextOutput('skip');
      const lk = LockService.getScriptLock();
      lk.waitLock(10000);
      try { events_().appendRow(er); } finally { lk.releaseLock(); }
      return ContentService.createTextOutput('ok');
    }
    const row = [
      new Date(),
      clean_(d.to, 30), clean_(d.src, 60), clean_(d.c, 60), clean_(d.app, 40),
      clean_(d.device, 30), clean_(d.os, 30), clean_(d.region, 60), clean_(d.city, 60),
      clean_(d.country, 40), clean_(d.isp, 80), clean_(d.ref, 200), clean_(d.vid, 30),
      clean_(d.lang, 20), clean_(d.ua, 250)
    ];
    const lock = LockService.getScriptLock();
    lock.waitLock(10000);
    try { sheet_().appendRow(row); } finally { lock.releaseLock(); }
    return ContentService.createTextOutput('ok');
  } catch (err) {
    return ContentService.createTextOutput('error');
  }
}

function doGet(e) {
  const p = (e && e.parameter) || {};
  const key = adminKey_();
  if (!key || p.key !== key) return json_({ ok: false, error: 'key' });
  if (p.action === 'items') return json_(orderItems_(p.order));
  const days = Math.min(Math.max(Number(p.days) || 365, 1), 3650);
  const since = new Date(Date.now() - days * 86400000);
  return json_({ ok: true, rows: read_(sheet_(), 14, since), events: read_(events_(), EVENT_HEADERS.length, since) });
}

// v1.2: รายการสินค้าของออเดอร์ที่มาจากลิงก์ — อ่านอย่างเดียวจากชีท ROO (เปิดดูได้เฉพาะเลขที่มีในแท็บ Events)
const ROO_SHEET_ID = '18RSfuDdCadccWS_3v_Ggi70_X8FGEIVGrGUedkQLYUw';
const ROO_TABS = ['order', 'order ร้านส่ง'];
function orderItems_(order) {
  const id = String(order || '').trim();
  if (!id) return { ok: false, error: 'order' };
  const ev = events_(), n = ev.getLastRow();
  const known = n > 1 && ev.getRange(2, EVENT_HEADERS.indexOf('เลขออเดอร์') + 1, n - 1, 1).getValues().some(r => String(r[0]).trim() === id);
  if (!known) return { ok: false, error: 'order' };
  let ss;
  try { ss = SpreadsheetApp.openById(ROO_SHEET_ID); } catch (e) { return { ok: false, error: 'access' }; }
  const items = [];
  let skipped = 0;
  for (const tab of ROO_TABS) {
    const sh = ss.getSheetByName(tab);
    if (!sh || sh.getLastRow() < 2) continue;
    const head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(h => String(h).trim());
    const col = {};
    for (const h of ['orderId', 'ชื่อสินค้า', 'จำนวน', 'หน่วย', 'ยอดเงินรวม', 'รูปแบบ', 'สถานะอนุมัติ', 'ยกเลิก']) {
      col[h] = head.indexOf(h);
      if (col[h] < 0) return { ok: false, error: 'layout', message: tab + ': ' + h };
    }
    const ids = sh.getRange(2, col.orderId + 1, sh.getLastRow() - 1, 1).getValues();
    for (let i = 0; i < ids.length; i++) {
      if (String(ids[i][0]).trim() !== id) continue;
      let j = i;
      while (j + 1 < ids.length && String(ids[j + 1][0]).trim() === id) j++;
      sh.getRange(i + 2, 1, j - i + 1, head.length).getValues().forEach(r => {
        const status = String(r[col['สถานะอนุมัติ']]).trim();
        if (status === 'ไม่อนุมัติ') { skipped++; return; }   // ของที่ลูกค้าไม่ได้ติ๊กสั่ง หรือไม่ผ่านอนุมัติ
        items.push({ name: String(r[col['ชื่อสินค้า']]), qty: Number(r[col['จำนวน']]) || 0, unit: String(r[col['หน่วย']]),
          total: Number(r[col['ยอดเงินรวม']]) || 0, type: String(r[col['รูปแบบ']]).trim(), status: status,
          cancelled: String(r[col['ยกเลิก']]).trim() !== '' });
      });
      i = j;
    }
  }
  return { ok: true, items: items, skipped: skipped };
}

function read_(sh, cols, since) {
  const last = sh.getLastRow();
  if (last < 2) return [];
  const out = [];
  sh.getRange(2, 1, last - 1, cols).getValues().forEach(r => {
    const t = r[0] instanceof Date ? r[0] : new Date(r[0]);
    if (isNaN(t) || t < since) return;
    out.push([t.toISOString()].concat(r.slice(1).map(String)));
  });
  return out;
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}
