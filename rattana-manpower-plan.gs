/**
 * Rattana กำลังคน · วางแผนกำลังคน — หลังบ้าน v1.3
 * สคริปต์แยก (standalone) เปิดชีท "2. ค่างาน" ด้วย openById · เขียนเฉพาะแท็บ "แผนกำลังคน"
 *
 * GET  ?a=photos          → { ok, photos: [[ชื่อ, ชื่อเล่น, รหัสพนักงาน, DriveId], …] } รูปพนักงานพม่า (คัดลอกจากชีท ทะเบียนพม่า คอลัมน์ รูป)
 * GET  ?a=load            → { ok, version, plans: { "W1|คลังและขนส่ง": { plan, by, at } } }
 * POST {a:'save', key, plan, by}  (Content-Type text/plain) → { ok, at }
 *
 * แท็บ แผนกำลังคน: 1 แถว = 1 หน่วย/คัน (หน่วยที่มีเกิน 4 ช่อง ต่อแถวถัดไป)
 *  A ศูนย์ | B แผนก | C หน่วยรถ | D รหัสรถ | E คนขับ | F-H ผู้ช่วย 1-3 | I หมายเหตุ | J ขาด (คน)
 *  K บันทึกโดย | L เวลาบันทึก | M ข้อมูลแอป (ห้ามแก้ — แอปอ่านช่องนี้)
 * Deploy: การทำให้ใช้งานได้ ▸ เว็บแอป · เรียกใช้ในฐานะ "ฉัน" · ผู้มีสิทธิ์ "ทุกคน"
 */
var GS_VERSION = '1.3';
var SHEET_ID = '1VBsJ8agEuLkifni5kHe1t4owQngseBU2ddJQz5ESZeU';
var TAB = 'แผนกำลังคน';
var HEAD = ['ศูนย์', 'แผนก', 'หน่วยรถ', 'รหัสรถ', 'คนขับ', 'ผู้ช่วย 1', 'ผู้ช่วย 2', 'ผู้ช่วย 3', 'หมายเหตุ', 'ขาด (คน)', 'บันทึกโดย', 'เวลาบันทึก', 'ข้อมูลแอป (ห้ามแก้)'];
var NC = HEAD.length;
var CENTER_ORDER = ['W1', 'W2', 'W3', 'W4', 'C4', 'HQ'];

function out_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function sheet_() {
  var ss = SpreadsheetApp.openById(SHEET_ID);
  var sh = ss.getSheetByName(TAB) || ss.insertSheet(TAB);
  return sh;
}

function doGet(e) {
  var a = (e && e.parameter && e.parameter.a) || 'load';
  try {
    if (a === 'ping') return out_({ ok: true, version: GS_VERSION });
    if (a === 'photos') return out_({ ok: true, version: GS_VERSION, photos: photos_() });
    return out_({ ok: true, version: GS_VERSION, plans: readPlans_() });
  } catch (err) {
    return out_({ ok: false, version: GS_VERSION, error: String(err && err.message || err) });
  }
}

function doPost(e) {
  try {
    var b = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (b.a !== 'save') return out_({ ok: false, error: 'unknown action' });
    var key = String(b.key || '');
    var m = /^([A-Z0-9]{1,4})\|(.+)$/.exec(key);
    if (!m) return out_({ ok: false, error: 'bad key' });
    var plan = b.plan;
    if (!plan || !plan.groups || !plan.groups.length) return out_({ ok: false, error: 'empty plan' });
    var lock = LockService.getScriptLock();
    lock.waitLock(20000);
    try {
      // กันเขียนทับ: มีคนบันทึกแผนเดียวกันหลังจากที่แอปนี้โหลดไป → ถามก่อน (force = ยืนยันทับ)
      var cur = readPlans_()[key];
      if (cur && !b.force && String(b.base || '') !== cur.at) {
        return out_({ ok: false, conflict: true, by: cur.by, at: cur.at, version: GS_VERSION });
      }
      var at = Utilities.formatDate(new Date(), 'Asia/Bangkok', 'yyyy-MM-dd HH:mm:ss');
      writePlan_(m[1], m[2], cleanPlan_(plan), String(b.by || '').slice(0, 120), at);
      return out_({ ok: true, version: GS_VERSION, at: at });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return out_({ ok: false, version: GS_VERSION, error: String(err && err.message || err) });
  }
}

/* เก็บเฉพาะโครงที่แอปใช้ กันข้อมูลแปลกปลอม */
function cleanPlan_(p) {
  var s = function (v, n) { return String(v == null ? '' : v).slice(0, n || 80); };
  return {
    groups: p.groups.slice(0, 40).map(function (g) {
      return {
        name: s(g.name),
        units: (g.units || []).slice(0, 80).map(function (u) {
          return {
            code: s(u.code), st: u.st === 'spare' ? 'spare' : 'on',
            slots: (u.slots || []).slice(0, 40).map(function (x) { var o = { role: s(x.role), who: s(x.who, 120) }; if (x.nick) o.nick = s(x.nick, 40); return o; })
          };
        })
      };
    })
  };
}

function isNewLayout_(sh) {
  return sh.getLastRow() >= 1 && String(sh.getRange(1, 1).getValue()).trim() === HEAD[0] && String(sh.getRange(1, NC).getValue()).trim() === HEAD[NC - 1];
}

function readPlans_() {
  var sh = sheet_();
  var plans = {};
  if (!isNewLayout_(sh) || sh.getLastRow() < 2) return plans;
  var v = sh.getRange(2, 1, sh.getLastRow() - 1, NC).getValues();
  v.forEach(function (r) {
    var j = String(r[NC - 1] || '');
    if (!j) return;
    try {
      var p = JSON.parse(j);
      plans[String(r[0]).trim() + '|' + String(r[1]).trim()] = { plan: p, by: String(r[10] || ''), at: fmt_(r[11]) };
    } catch (e) {}
  });
  return plans;
}

function fmt_(v) {
  if (v instanceof Date) return Utilities.formatDate(v, 'Asia/Bangkok', 'yyyy-MM-dd HH:mm:ss');
  return String(v || '');
}

/* ชื่อที่แสดงในชีท: "?ชื่อ" = ชื่อที่ไม่พบในค่างาน → แสดงชื่อเฉยๆ · id = ชื่อ-สกุล → ใช้ชื่อเล่นที่แอปส่งมา (nick) */
/* ใส่ ' นำหน้า กันชีทแปลงเป็นวันที่/สูตร (เช่น 80-5865, =...) */
function txt_(v) { v = String(v == null ? '' : v); return v ? "'" + v : ''; }

function rowsFor_(c, d, plan, by, at) {
  var rows = [];
  plan.groups.forEach(function (g) {
    g.units.forEach(function (u) {
      var need = 0, cells = [];
      u.slots.forEach(function (x) {
        var who = x.who ? (x.nick || x.who).replace(/^\?/, '') : (u.st === 'spare' ? '' : 'ว่าง');
        if (!x.who && u.st !== 'spare') need++;
        cells.push(who);
      });
      var note = u.st === 'spare' ? 'สำรอง (ไม่นับขาด)' : (need ? 'ว่าง ' + need : '');
      if (!cells.length) cells = [''];
      for (var i = 0; i < cells.length; i += 4) {
        var part = cells.slice(i, i + 4);
        while (part.length < 4) part.push('');
        var first = i === 0;
        rows.push([c, d, txt_(g.name), txt_(u.code + (first ? '' : ' (ต่อ)'))].concat(part.map(txt_)).concat([first ? note : '', first ? need : '', first ? txt_(by) : '', first ? "'" + at : '', '']));
      }
    });
  });
  if (rows.length) rows[0][NC - 1] = JSON.stringify(plan);
  return rows;
}

function writePlan_(c, d, plan, by, at) {
  var sh = sheet_();
  var keep = [];
  if (isNewLayout_(sh) && sh.getLastRow() >= 2) {
    keep = sh.getRange(2, 1, sh.getLastRow() - 1, NC).getValues().filter(function (r) {
      return String(r[0]).trim() && !(String(r[0]).trim() === c && String(r[1]).trim() === d);
    }).map(function (r) {
      return r.map(function (v, i) { return (i === 9 || i === NC - 1 || typeof v !== 'string' || !v) ? v : "'" + v; });
    });
  } else if (sh.getLastRow() >= 1) {
    // แท็บแบบเดิม (ร่างที่ทำมือ) — เก็บสำเนาไว้แท็บสำรองก่อนเปลี่ยนรูปแบบ
    var bk = SpreadsheetApp.openById(SHEET_ID).getSheetByName(TAB + ' (ร่างเดิม)');
    if (!bk) sh.copyTo(SpreadsheetApp.openById(SHEET_ID)).setName(TAB + ' (ร่างเดิม)');
  }
  var mine = rowsFor_(c, d, plan, by, at);
  // เรียง: ศูนย์ตามลำดับ → แผนก · แถวของแต่ละแผนกติดกัน
  var blocks = {}, order = [];
  keep.concat(mine).forEach(function (r) {
    var k = String(r[0]).trim() + '|' + String(r[1]).trim();
    if (!blocks[k]) { blocks[k] = []; order.push(k); }
    blocks[k].push(r);
  });
  order.sort(function (a, b) {
    var ca = CENTER_ORDER.indexOf(a.split('|')[0]), cb = CENTER_ORDER.indexOf(b.split('|')[0]);
    if (ca < 0) ca = 99; if (cb < 0) cb = 99;
    return ca - cb || (a < b ? -1 : a > b ? 1 : 0);
  });
  var all = [];
  order.forEach(function (k) { all = all.concat(blocks[k]); });

  sh.clear();
  sh.getRange(1, 1, sh.getMaxRows(), sh.getMaxColumns()).clearDataValidations();   // ดรอปดาวน์จากร่างเดิม (เช่น A = พรีปลีก/พรีส่ง) ทำให้เขียนไม่ได้
  sh.getRange(1, 1, 1, NC).setValues([HEAD]).setFontWeight('bold').setBackground('#011e3e').setFontColor('#ffffff');
  if (all.length) {
    sh.getRange(2, 1, all.length, NC).setValues(all);
    var rng = sh.getRange(2, 5, all.length, 4);
    var bg = rng.getValues().map(function (r) { return r.map(function (x) { return x === 'ว่าง' ? '#fde2e2' : null; }); });
    var fc = rng.getValues().map(function (r) { return r.map(function (x) { return x === 'ว่าง' ? '#c62828' : null; }); });
    rng.setBackgrounds(bg).setFontColors(fc);
    sh.getRange(2, 10, all.length, 1).setFontColor('#c62828').setFontWeight('bold');
    sh.getRange(2, NC, all.length, 1).setFontColor('#9aa4b2').setFontSize(8).setWrap(false);
  }
  sh.setFrozenRows(1);
  sh.setColumnWidth(NC, 120);
  SpreadsheetApp.flush();
}

/* ทดสอบในตัวแก้ไข: กด Run ฟังก์ชันนี้เพื่อให้สิทธิ์ครั้งแรก */
function setup() {
  var sh = sheet_();
  Logger.log('แท็บ %s พร้อม · แบบใหม่=%s · แผนที่บันทึกแล้ว=%s', TAB, isNewLayout_(sh), Object.keys(readPlans_()).length);
}

/* ---------- รูปพนักงานพม่า (v1.3) ----------
 * ชีท "ทะเบียนพม่า" เก็บรูปแบบ "รูปในเซลล์" (คอลัมน์ K) ซึ่งเปิดจากหน้าเว็บตรงๆ ไม่ได้
 * syncMmPhotos() คัดลอกรูปไปไว้ในโฟลเดอร์ไดรฟ์ (ตั้งชื่อไฟล์ รหัส|ชื่อ|ชื่อเล่น) แล้วแอปดึงรูปผ่าน ?a=photos
 * อ่านเฉพาะ ชื่อ/ชื่อเล่น/รหัสพนง./รูป เท่านั้น — ไม่แตะเลขพาส/ใบอนุญาต/ประกันสังคม
 * กด "เรียกใช้" syncMmPhotos ครั้งแรก 1 ครั้ง (ให้สิทธิ์) → ตั้งให้ทำเองทุกวันตี 5 อัตโนมัติ
 */
var MM_ID = '1ytCtNCYMxkplzUq349mdwtqpgfIPPdp_ZtARWIXV-84';
var MM_TAB = 'ทะเบียนพม่า';
var PH_FOLDER = 'Rattana กำลังคน · รูปพนักงานพม่า';

function phFolder_() {
  var it = DriveApp.getFoldersByName(PH_FOLDER);
  return it.hasNext() ? it.next() : DriveApp.createFolder(PH_FOLDER);
}

function syncMmPhotos() {
  var t0 = Date.now();
  if (!ScriptApp.getProjectTriggers().some(function (t) { return t.getHandlerFunction() === 'syncMmPhotos'; })) {
    ScriptApp.newTrigger('syncMmPhotos').timeBased().everyDays(1).atHour(5).create();
  }
  var sh = SpreadsheetApp.openById(MM_ID).getSheetByName(MM_TAB);
  var n = sh.getLastRow() - 1;
  if (n < 1) return;
  var H = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (h) { return String(h).replace(/\s+/g, ''); });
  var col = function (name) { return H.indexOf(name); };
  var iN = col('ชื่อ'), iK = col('ชื่อเล่น'), iC = col('รหัสพนง.'), iP = col('รูป');
  if (iN < 0 || iP < 0) throw new Error('ไม่พบหัวคอลัมน์ ชื่อ / รูป ในแท็บ ' + MM_TAB);
  var last = Math.max(iN, iK, iC, iP) + 1;
  var v = sh.getRange(2, 1, n, last).getValues();
  var folder = phFolder_(), have = {}, files = folder.getFiles();
  while (files.hasNext()) { var f = files.next(); have[String(f.getName()).split('|').slice(0, 2).join('|')] = 1; }
  var added = 0, fail = 0;
  for (var i = 0; i < v.length; i++) {
    if (Date.now() - t0 > 280000) break;          // เหลือทำต่อรอบหน้า
    var r = v[i], img = r[iP];
    var name = String(r[iN] || '').replace(/\s+/g, ' ').trim();
    var code = iC >= 0 ? String(r[iC] || '').trim() : '';
    var nick = iK >= 0 ? String(r[iK] || '').trim() : '';
    if (!name || !img || typeof img.getContentUrl !== 'function') continue;
    var k = code + '|' + name;
    if (have[k]) continue;
    try {
      var blob = UrlFetchApp.fetch(img.getContentUrl()).getBlob();
      var f2 = folder.createFile(blob).setName(k + '|' + nick);
      try { f2.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW); }
      catch (e1) { try { f2.setSharing(DriveApp.Access.DOMAIN_WITH_LINK, DriveApp.Permission.VIEW); } catch (e2) {} }
      have[k] = 1; added++;
    } catch (e) { fail++; Logger.log('แถว ' + (i + 2) + ' ' + name + ': ' + e); }
  }
  CacheService.getScriptCache().remove('mmPhotos');
  Logger.log('เพิ่มรูปใหม่ ' + added + ' · ไม่สำเร็จ ' + fail + ' · รวมในโฟลเดอร์ ' + Object.keys(have).length);
}

function photos_() {
  var c = CacheService.getScriptCache(), hit = c.get('mmPhotos');
  if (hit) return JSON.parse(hit);
  var it = DriveApp.getFoldersByName(PH_FOLDER), list = [];
  if (it.hasNext()) {
    var files = it.next().getFiles();
    while (files.hasNext()) {
      var f = files.next(), p = String(f.getName()).split('|');
      if (p.length >= 2) list.push([p[1], p[2] || '', p[0], f.getId()]);
    }
  }
  c.put('mmPhotos', JSON.stringify(list), 21600);
  return list;
}
