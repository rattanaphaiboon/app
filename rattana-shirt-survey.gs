// Rattana สำรวจไซซ์เสื้อพนักงาน ปี 2570 — หลังบ้าน (Google Apps Script) v1.12
// หน้าเว็บ: https://rattanaphaiboon.github.io/app/rattana-shirt-survey.html
//
// ══════════════ วิธีติดตั้ง (ทำครั้งเดียว) ══════════════
//  1. เปิดชีต "หักเงินค่าเสื้อ เบิกเสื้อพนักงาน รัตนมาร์ท"
//  2. เมนู ส่วนขยาย (Extensions) ▸ Apps Script → วางไฟล์นี้ทั้งไฟล์ → Ctrl+S
//  3. เลือกฟังก์ชัน setupSheet ▸ Run (ครั้งแรกจะขอสิทธิ์ — กดอนุญาต)  → ใส่หัวตารางในแท็บ APP สำรวจพนักงาน 2027
//  4. Deploy ▸ New deployment ▸ ⚙️ Web app
//        Execute as: Me  /  Who has access: Anyone (ทุกคน)   ← ต้อง "ทุกคน" เท่านั้น
//  5. คัดลอก URL ที่ลงท้าย /exec ส่งให้ Claude ใส่ใน CONFIG.gasUrl
//  แก้โค้ดครั้งต่อไป: Deploy ▸ Manage deployments ▸ ✏️ ▸ Version: New version ▸ Deploy
//
//  ข้อมูลพนักงาน (อ่านอย่างเดียว ไม่เขียน):
//    ① ทะเบียนพนักงาน 1M6HdISs… แท็บ Sheet1 (ชื่อ ชื่อเล่น W แผนก เริ่มงาน รหัสค่างาน→ตำแหน่ง)
//    ② แท็บ ปั้ม (พนักงานปั๊ม) — ค้นต่อเมื่อไม่พบใน Sheet1
//    ③ แท็บ LINE_USERS — คนที่ลงทะเบียน LINE OA แล้ว: รูปโปรไฟล์ + ใช้แทนเมื่อไม่พบใน ①②
//    ④ แท็บ ข้อมูลพนักงาน ในชีตนี้ — สำรองสุดท้าย

var VERSION = '1.12';
var SHEET_ID = '1h13PV02z4r-r1uUtZ9DQCxnMIMkBPJwQpytY1Pm-oqY';
var TAB = 'APP สำรวจพนักงาน 2027';
var LOCAL_EMP_TAB = 'ข้อมูลพนักงาน';
var REG_SHEET_ID = '1M6HdISsLN684qRWyQ73CA4AmUzmYtZaOlffDJXZZIXQ';   // ทะเบียนพนักงาน
var REG_TAB = 'Sheet1', PUMP_TAB = 'ปั้ม', LINE_TAB = 'LINE_USERS';
var POS_SHEET_ID = '1VBsJ8agEuLkifni5kHe1t4owQngseBU2ddJQz5ESZeU', POS_TAB = 'Update ค่างาน';
var DEADLINE = new Date('2026-12-05T15:30:00+07:00');   // เสาร์ 5/12/2569 15.30 น.
var SIZES = { 'S': 36, 'M': 38, 'L': 40, 'XL': 42, '2XL': 44, '3XL': 46, '4XL': 48, '5XL': 52,
  '6XL': 54, '7XL': 56, '8XL': 58, '9XL': 60, '10XL': 62 };
var HEADERS = ['เวลาส่ง', 'รหัสพนักงาน', 'ชื่อ-สกุล', 'ชื่อเล่น', 'ศูนย์ (W)', 'บริษัท', 'แผนก', 'ตำแหน่ง',
  'เริ่มงาน', 'อายุงาน', 'Size', 'รอบอกเสื้อ (ซม.)', 'รอบอกตัวจริง (ซม.)', 'หมายเหตุ', 'พบในทะเบียน',
  'LINE OA', 'ส่งครั้งที่', 'ภาษา'];
var I_SIZE = 10, I_COUNT = 16;   // 0-based

function ss_() { return SpreadsheetApp.openById(SHEET_ID); }
function out_(o) { return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function clean_(v) { return v == null ? '' : String(v).replace(/\s+/g, ' ').trim(); }
function norm_(v) {
  return clean_(v).replace(/[๐-๙]/g, function (d) { return String('๐๑๒๓๔๕๖๗๘๙'.indexOf(d)); })
    .replace(/[\s\-.]/g, '').replace(/^0+(?=\d)/, '');
}
function now_() { return Utilities.formatDate(new Date(), 'Asia/Bangkok', 'd/M/yyyy HH:mm:ss'); }

function setupSheet() {
  var ss = ss_(), sh = ss.getSheetByName(TAB) || ss.insertSheet(TAB);
  sh.getRange(1, 1, 1, HEADERS.length).setValues([HEADERS]).setFontWeight('bold')
    .setBackground('#0d1b3e').setFontColor('#ffffff');
  sh.setFrozenRows(1);
  sh.getRange('B:B').setNumberFormat('@');
}
function sheet_() {
  var sh = ss_().getSheetByName(TAB);
  if (!sh || String(sh.getRange(1, 1).getValue()) === '') { setupSheet(); sh = ss_().getSheetByName(TAB); }
  return sh;
}

// ── วันที่ / อายุงาน ──
function toDate_(v) {
  if (v instanceof Date && !isNaN(v)) return v;
  var s = clean_(v), m;
  if ((m = s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))) return new Date(+m[1] > 2400 ? +m[1] - 543 : +m[1], +m[2] - 1, +m[3]);
  if ((m = s.match(/^(\d{1,2})[\/.\-](\d{1,2})[\/.\-](\d{2,4})$/))) {
    var y = +m[3]; if (y < 100) y += 2000; if (y > 2400) y -= 543;
    var a = +m[1], b = +m[2];               // ทะเบียนแสดงแบบ ด/ว/ปี (m/d/yyyy) — ถ้าตัวแรกเกิน 12 แปลว่าเป็น ว/ด/ปี
    return a > 12 ? new Date(y, b - 1, a) : new Date(y, a - 1, b);
  }
  return null;
}
var TH_MON = ['ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.', 'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'];
function thDate_(d) { return d ? d.getDate() + ' ' + TH_MON[d.getMonth()] + ' ' + (d.getFullYear() + 543) : ''; }
function tenure_(d) {
  if (!d) return '';
  var n = new Date(), y = n.getFullYear() - d.getFullYear(), m = n.getMonth() - d.getMonth();
  if (n.getDate() < d.getDate()) m--;
  if (m < 0) { y--; m += 12; }
  if (y < 0) return '';
  if (y === 0 && m === 0) return 'ไม่ถึง 1 เดือน';
  return (y ? y + ' ปี ' : '') + (m ? m + ' เดือน' : '').trim();
}

// ── ค้นแถวตามรหัสในแท็บใดก็ได้ (หาคอลัมน์จากชื่อหัว) ──
function rowByCode_(sh, codeHeaders, id) {
  if (!sh || sh.getLastRow() < 2) return null;
  var lc = sh.getLastColumn(), H = sh.getRange(1, 1, 1, lc).getValues()[0].map(clean_), iC = -1;
  for (var k = 0; k < codeHeaders.length && iC < 0; k++) iC = H.indexOf(codeHeaders[k]);
  if (iC < 0) return null;
  var codes = sh.getRange(2, iC + 1, sh.getLastRow() - 1, 1).getValues(), key = norm_(id), hits = [];
  for (var r = 0; r < codes.length; r++) if (norm_(codes[r][0]) === key) hits.push(r + 2);
  if (!hits.length) return null;
  var rows = hits.map(function (rn) { return sh.getRange(rn, 1, 1, lc).getValues()[0]; });
  var get = function (row, names) { for (var j = 0; j < names.length; j++) { var i = H.indexOf(names[j]); if (i >= 0 && clean_(row[i])) return row[i]; } return ''; };
  return { rows: rows, get: get, H: H };
}
function positionMap_() {
  var c = CacheService.getScriptCache(), hit = c.get('pos_v1');
  if (hit) return JSON.parse(hit);
  var map = {};
  try {
    var sh = SpreadsheetApp.openById(POS_SHEET_ID).getSheetByName(POS_TAB);
    var v = sh.getDataRange().getValues(), H = v[0].map(clean_), iC = H.indexOf('รหัสค่างาน'), iN = H.indexOf('ชื่อตำแหน่ง');
    if (iC >= 0 && iN >= 0) for (var r = 1; r < v.length; r++) { var k = clean_(v[r][iC]).toUpperCase(); if (k && clean_(v[r][iN])) map[k] = clean_(v[r][iN]); }
    c.put('pos_v1', JSON.stringify(map), 21600);
  } catch (e) {}
  return map;
}
var QUIT_RE = /resign|inactive|terminat|ลาออก|พ้นสภาพ/i;

function findEmp_(id) {
  var reg = SpreadsheetApp.openById(REG_SHEET_ID), emp = null;
  // ① Sheet1
  var f = rowByCode_(reg.getSheetByName(REG_TAB), ['รหัสพนักงาน'], id);
  if (f) {
    var row = f.rows[0];
    f.rows.forEach(function (r) { if (!clean_(f.get(r, ['วัน/เดือน/ปี ลาออก', 'วัน/เดือน/ปี\nลาออก'])) && !QUIT_RE.test(clean_(f.get(r, ['Status'])))) row = r; });
    var job = clean_(f.get(row, ['รหัสค่างาน'])).toUpperCase();
    emp = { name: clean_(f.get(row, ['ชื่อ - สกุล'])), nick: clean_(f.get(row, ['ชื่อเล่น'])), wh: clean_(f.get(row, ['W'])).toUpperCase(),
      dept: clean_(f.get(row, ['แผนก'])), company: clean_(f.get(row, ['บริษัท'])),
      pos: (job && positionMap_()[job]) || clean_(f.get(row, ['ตำแหน่ง'])), start: toDate_(f.get(row, ['เริ่มงาน'])), src: 'ทะเบียนพนักงาน' };
  }
  // ② ปั้ม
  if (!emp) {
    f = rowByCode_(reg.getSheetByName(PUMP_TAB), ['รหัสใหม่', 'รหัสพนักงาน'], id);
    if (f) { var p = f.rows[f.rows.length - 1];
      emp = { name: clean_(f.get(p, ['ชื่อสกุล', 'ชื่อ - สกุล'])), nick: clean_(f.get(p, ['ชื่อเล่น'])), wh: clean_(f.get(p, ['สาขา'])),
        dept: clean_(f.get(p, ['คลัง'])), company: 'ปั๊ม', pos: clean_(f.get(p, ['ตำแหน่ง'])), start: toDate_(f.get(p, ['เข้า'])), src: 'ทะเบียนปั๊ม' }; }
  }
  // ③ LINE_USERS (รูป + ใช้แทนเมื่อไม่พบ)
  var line = null;
  try {
    f = rowByCode_(reg.getSheetByName(LINE_TAB), ['รหัสพนักงาน'], id);
    if (f) { var l = f.rows[f.rows.length - 1];
      line = { status: clean_(f.get(l, ['สถานะ'])), pic: clean_(f.get(l, ['รูปโปรไฟล์ LINE'])), name: clean_(f.get(l, ['ชื่อพนักงาน'])),
        nick: clean_(f.get(l, ['ชื่อเล่น'])), wh: clean_(f.get(l, ['สาขา'])), dept: clean_(f.get(l, ['แผนก'])) }; }
  } catch (e) {}
  if (!emp && line && line.name) emp = { name: line.name, nick: line.nick, wh: line.wh, dept: line.dept, company: '', pos: '', start: null, src: 'LINE_USERS' };
  // ④ แท็บ ข้อมูลพนักงาน ในชีตนี้
  if (!emp) {
    f = rowByCode_(ss_().getSheetByName(LOCAL_EMP_TAB), ['รหัสพนักงาน'], id);
    if (f) { var q = f.rows[0];
      f.rows.forEach(function (r) { if (/active/i.test(clean_(f.get(r, ['Status'])))) q = r; });
      emp = { name: clean_(f.get(q, ['ชื่อ-สกุล'])), nick: clean_(f.get(q, ['ชื่อเล่น'])), wh: clean_(f.get(q, ['W'])), dept: clean_(f.get(q, ['แผนก2'])),
        company: clean_(f.get(q, ['บริษัท'])), pos: clean_(f.get(q, ['งาน'])), start: toDate_(f.get(q, ['เริ่มงาน'])), src: 'ข้อมูลพนักงาน (ชีตเสื้อ)' }; }
  }
  if (!emp) return null;
  emp.id = clean_(id);
  emp.startTxt = thDate_(emp.start);
  emp.tenure = tenure_(emp.start);
  emp.line = line ? (line.status || 'ลงทะเบียนแล้ว') : '';
  emp.pic = line && /^https?:/.test(line.pic) ? line.pic : '';
  emp.lineOk = !!line && (!line.status || /ลงทะเบียนแล้ว/.test(line.status));   // คนไทยต้องลงทะเบียน LINE พนักงานก่อนสำรวจ
  delete emp.start;
  return emp;
}
// ── ทีมของหัวหน้า/ผจก.: ทุกคนที่ "ชื่อหัวหน้างาน" (Sheet1) ชี้มาที่คนนี้ รวมลูกทีมของลูกทีมต่อลงไป ──
// คืน null ถ้าไม่ใช่หัวหน้าของใคร · pending = ยังไม่กรอก (มี line=false ถ้าคนไทยยังไม่ลง LINE)
function nameKey_(s) { return clean_(s).replace(/\s+/g, ''); }
function team_(supName) {
  var sh = SpreadsheetApp.openById(REG_SHEET_ID).getSheetByName(REG_TAB);
  var v = sh.getDataRange().getValues(), H = v[0].map(clean_);
  var c = function (n) { return H.indexOf(n); };
  var iId = c('รหัสพนักงาน'), iNm = c('ชื่อ - สกุล'), iNk = c('ชื่อเล่น'), iW = c('W'), iDp = c('แผนก'), iSt = c('Status'),
    iSup = c('ชื่อหัวหน้างาน'), iNat = c('สัญชาติ'), iQ = c('วัน/เดือน/ปี ลาออก');
  if (iSup < 0) return null;
  var people = [];
  for (var r = 1; r < v.length; r++) {
    var id = clean_(v[r][iId]);
    if (!/^\d+$/.test(id)) continue;
    if (iQ >= 0 && clean_(v[r][iQ])) continue;
    if (iSt >= 0 && !/active/i.test(clean_(v[r][iSt]))) continue;
    if (iW >= 0 && clean_(v[r][iW]).toUpperCase() === 'STATION') continue;   // STATION ไม่สำรวจเสื้อ
    if (iDp >= 0 && /^(บริหาร|ฝึกงาน)$/.test(clean_(v[r][iDp]))) continue;   // บริหาร / ฝึกงาน ไม่สำรวจเสื้อ
    people.push({ id: id, name: clean_(v[r][iNm]), nick: iNk >= 0 ? clean_(v[r][iNk]) : '', wh: iW >= 0 ? clean_(v[r][iW]).toUpperCase() : '',
      dept: iDp >= 0 ? clean_(v[r][iDp]) : '', sup: nameKey_(v[r][iSup]), thai: iNat < 0 || !/พม่า|เมียนมา|myanmar/i.test(clean_(v[r][iNat])),
      supName: clean_(v[r][iSup]) });
  }
  // ไล่ลงทีละชั้น (กันวนด้วย seen)
  var seen = {}, members = [], queue = [nameKey_(supName)], me = nameKey_(supName);
  while (queue.length) {
    var k = queue.shift();
    people.forEach(function (p) {
      if (p.sup === k && !seen[p.id] && nameKey_(p.name) !== me) { seen[p.id] = 1; members.push(p); queue.push(nameKey_(p.name)); }
    });
  }
  if (!members.length) return null;
  // กรอกแล้ว = มีรหัสในแท็บผลสำรวจ
  var done = {}, a = sheet_(), n = a.getLastRow();
  if (n > 1) a.getRange(2, 2, n - 1, 1).getDisplayValues().forEach(function (x) { if (x[0]) done[norm_(x[0])] = 1; });
  // ลง LINE แล้ว
  var lineOk = {};
  try {
    var ls = SpreadsheetApp.openById(REG_SHEET_ID).getSheetByName(LINE_TAB), lv = ls.getDataRange().getValues(), LH = lv[0].map(clean_);
    var lc = LH.indexOf('รหัสพนักงาน'), ls2 = LH.indexOf('สถานะ');
    for (var j = 1; j < lv.length; j++) if (clean_(lv[j][lc]) && (ls2 < 0 || !clean_(lv[j][ls2]) || /ลงทะเบียนแล้ว/.test(lv[j][ls2]))) lineOk[norm_(lv[j][lc])] = 1;
  } catch (e) {}
  var pending = members.filter(function (p) { return !done[norm_(p.id)]; }).map(function (p) {
    return { id: p.id, name: p.name, nick: p.nick, wh: p.wh, dept: p.dept, via: p.supName, line: !p.thai || !!lineOk[norm_(p.id)] };
  });
  pending.sort(function (x, y) { return (x.dept + x.name).localeCompare(y.dept + y.name, 'th'); });
  return { total: members.length, done: members.length - pending.length, pending: pending };
}
function prevRow_(sh, id) {
  var n = sh.getLastRow(); if (n < 2) return null;
  var ids = sh.getRange(2, 2, n - 1, 1).getDisplayValues(), key = norm_(id);
  for (var i = ids.length - 1; i >= 0; i--) if (norm_(ids[i][0]) === key) return i + 2;
  return null;
}

function doGet(e) {
  var p = (e && e.parameter) || {};
  try {
    if (p.action === 'ping') return out_({ ok: true, version: VERSION, deadline: DEADLINE.toISOString() });
    if (p.action === 'find') {
      if (!p.id) return out_({ ok: false, error: 'ไม่มีรหัส' });
      var emp = findEmp_(p.id);
      if (!emp) return out_({ ok: true, found: false });
      var sh = sheet_(), r = prevRow_(sh, p.id), prev = null;
      if (r) { var row = sh.getRange(r, 1, 1, HEADERS.length).getDisplayValues()[0]; prev = { at: row[0], size: row[I_SIZE] }; }
      var team = null; try { if (emp.src === 'ทะเบียนพนักงาน') team = team_(emp.name); } catch (te) {}
      return out_({ ok: true, found: true, emp: emp, prev: prev, team: team });
    }
    if (p.action === 'team') {   // ปุ่ม "รีเฟรช" ในหน้าต่างรายชื่อทีม
      var e2 = p.id ? findEmp_(p.id) : null;
      return out_({ ok: true, team: e2 && e2.src === 'ทะเบียนพนักงาน' ? team_(e2.name) : null });
    }
    return out_({ ok: false, error: 'unknown action' });
  } catch (err) { return out_({ ok: false, error: String(err.message || err) }); }
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    var d = JSON.parse(e.postData.contents || '{}');
    if (d.action !== 'submit') return out_({ ok: false, error: 'unknown action' });
    if (new Date() > DEADLINE) return out_({ ok: false, error: 'ปิดรับแบบสำรวจแล้ว (หมดเขต 5 ธ.ค. 2569 15.30 น.)' });
    var id = clean_(d.id), size = clean_(d.size).toUpperCase();
    if (!id) return out_({ ok: false, error: 'กรุณากรอกรหัสพนักงาน' });
    var chest = parseFloat(d.chest), other = size === 'อื่นๆ', no = size === 'ไม่รับเสื้อ';   // no = ไม่ประสงค์รับเสื้อ ต้องมีเหตุผล   // อื่นๆ = อกใหญ่กว่าตาราง ต้องมีรอบอกจริง
    if (!SIZES[size] && !other && !no) return out_({ ok: false, error: 'ไซซ์ไม่ถูกต้อง' });
    if (other && !(chest >= 20 && chest <= 250)) return out_({ ok: false, error: 'เลือก อื่นๆ ต้องใส่รอบอกจริง (ซม.)' });
    if (no && clean_(d.note).length < 3) return out_({ ok: false, error: 'กรุณาระบุเหตุผลที่ไม่ประสงค์รับเสื้อ' });
    var emp = findEmp_(id), m = d.manual || {};
    if (!emp && !clean_(m.name)) return out_({ ok: false, error: 'กรุณากรอกชื่อ-นามสกุล' });
    // 4/12: ไม่บังคับลง LINE แล้ว (user สั่ง) — คอลัมน์ LINE OA ยังบันทึกสถานะไว้ดู
    var row = emp
      ? [now_(), id, emp.name, emp.nick, emp.wh, emp.company, emp.dept, emp.pos, emp.startTxt, emp.tenure]
      : [now_(), id, clean_(m.name), clean_(m.nick), clean_(m.wh), '', '', '', '', ''];
    row = row.concat([size, (other || no) ? '' : SIZES[size], clean_(d.chest), String(d.note || '').slice(0, 500),
      emp ? emp.src : 'ไม่พบ (กรอกเอง)', emp && emp.line ? emp.line : (d.lang === 'พม่า' ? 'ไม่ต้องใช้ (พม่า)' : 'ยังไม่ลงทะเบียน'), 1, d.lang === 'พม่า' ? 'พม่า' : 'ไทย']);
    lock.waitLock(20000);
    var sh = sheet_(), r = prevRow_(sh, id), updated = false;
    if (r) { row[I_COUNT] = (Number(sh.getRange(r, I_COUNT + 1).getValue()) || 1) + 1; sh.getRange(r, 1, 1, row.length).setValues([row]); updated = true; }
    else { sh.appendRow(row); }
    return out_({ ok: true, updated: updated });
  } catch (err) { return out_({ ok: false, error: String(err.message || err) }); }
  finally { try { lock.releaseLock(); } catch (x) {} }
}

// ทดสอบในตัวแก้ไข: เปลี่ยนรหัสแล้ว Run → ดูผลใน Execution log
function testFind() { Logger.log(JSON.stringify(findEmp_('65142'))); }
