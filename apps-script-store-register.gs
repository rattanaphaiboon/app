/**
 * Rattana ลงทะเบียนร้านค้า v1.2 — รับข้อมูลจากฟอร์มแล้วเขียนลงชีท Customer
 * เขียนตาม "ชื่อหัวคอลัมน์" แถวที่ 1 (ย้ายลำดับคอลัมน์ได้ ไม่พัง)
 * ติดตั้ง: ดู README-ติดตั้ง.md
 */
const SPREADSHEET_ID = '1IsgAKEGRTjyMxksdAIj0LStFIXBwMVsovR8iYtsOO3E';
const SHEET_NAME = 'Customer';
const NEW_STATUS = 'รอตรวจสอบ';   // ค่าในคอลัมน์ _status ของร้านที่ลูกค้ากรอกเข้ามา

function doPost(e) {
  const lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
    const d = JSON.parse((e && e.postData && e.postData.contents) || '{}');

    // กันสูตรแปลกปลอม (=, +, -, @ ขึ้นต้น) + จำกัดความยาว
    const clean = (v, max) => String(v == null ? '' : v).trim().replace(/^[=+\-@]/, "'$&").slice(0, max || 500);
    const digits = v => String(v || '').replace(/\D/g, '');

    const shopName = clean(d.shopName, 150);
    const taxId = digits(d.taxId);
    const phone = digits(d.phone);
    if (!shopName) return json({ ok: false, error: 'ไม่มีชื่อร้านค้า' });
    if (!/^\d{13}$/.test(taxId)) return json({ ok: false, error: 'เลขผู้เสียภาษีต้องมี 13 หลัก' });
    if (!/^0\d{8,9}$/.test(phone)) return json({ ok: false, error: 'เบอร์โทรไม่ถูกต้อง' });

    const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
    if (!sh) return json({ ok: false, error: 'ไม่พบชีท ' + SHEET_NAME });

    const lastCol = sh.getLastColumn();
    const headers = sh.getRange(1, 1, 1, lastCol).getDisplayValues()[0].map(h => String(h).trim());
    const col = name => headers.indexOf(name);   // 0-based, -1 = ไม่มี

    // ภพ.20 ซ้ำกับที่มีอยู่แล้วหรือไม่
    const taxIdx = col('ภพ.20');
    const lastRow = sh.getLastRow();
    const dup = taxIdx >= 0 && lastRow > 1 &&
      sh.getRange(2, taxIdx + 1, lastRow - 1, 1).getDisplayValues().some(r => digits(r[0]) === taxId);

    const bkk = d.province === 'กรุงเทพมหานคร';
    const area = [
      d.tambon && (bkk ? 'แขวง' : 'ต.') + d.tambon,
      d.amphoe && (bkk ? 'เขต' : 'อ.') + d.amphoe,
      d.province && (bkk ? d.province : 'จ.' + d.province),
    ].filter(Boolean).join(' ');

    const lineName = clean(d.lineDisplayName, 100);
    // Location รูปแบบเดียวกับแอปเซลล์: "lat,lng" ทศนิยม 7 ตำแหน่ง
    const loc = /^-?\d{1,3}\.\d+,-?\d{1,3}\.\d+$/.test(String(d.location || '')) ? String(d.location) : '';
    const acc = loc && isFinite(+d.gpsAccuracy) && d.gpsAccuracy !== '' ? String(Math.round(+d.gpsAccuracy)) : '';
    const values = {
      'ชื่อร้านค้า': shopName,
      'ที่อยู่': clean(d.houseNo, 120),
      'หมู่': clean(d.moo, 3),
      'ต.,อ.,จ.': clean(area, 200),
      'รหัสไปรษณีย์': digits(d.zip).slice(0, 5),
      'เบอร์โทร': phone,
      'Location': loc,
      '_gpsAccuracy': acc,
      'ภพ.20': taxId,
      'หมายเหตุร้านค้า': clean(d.note, 1000),
      '_status': dup ? NEW_STATUS + ' (ภพ.20 ซ้ำ)' : NEW_STATUS,
      '_submittedBy': lineName ? 'LINE: ' + lineName : 'ลูกค้า (ฟอร์ม v' + clean(d.appVersion, 10) + ')',
      '_submittedAt': new Date(),
      'Line': clean(d.lineUserId, 64),
    };

    const row = new Array(lastCol).fill('');
    Object.keys(values).forEach(k => { const i = col(k); if (i >= 0) row[i] = values[k]; });

    const target = lastRow + 1;
    const range = sh.getRange(target, 1, 1, lastCol);
    // ทุกช่องเป็นข้อความ (เลข 0 ข้างหน้าไม่หาย) ยกเว้นวันเวลา
    const fmt = headers.map(h => h === '_submittedAt' ? 'dd/mm/yyyy hh:mm' : '@');
    range.setNumberFormats([fmt]);
    range.setValues([row]);

    return json({ ok: true, row: target, duplicate: dup });
  } catch (err) {
    return json({ ok: false, error: String(err && err.message || err) });
  } finally {
    try { lock.releaseLock(); } catch (_) {}
  }
}

function doGet() {
  return json({ ok: true, app: 'Rattana ลงทะเบียนร้านค้า', version: '1.2' });
}

function json(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

/** กดรันครั้งเดียวในตัวแก้ไข เพื่ออนุญาตสิทธิ์ และเช็กว่าหาคอลัมน์เจอครบ */
function setup() {
  const sh = SpreadsheetApp.openById(SPREADSHEET_ID).getSheetByName(SHEET_NAME);
  if (!sh) throw new Error('ไม่พบชีท ' + SHEET_NAME);
  const headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getDisplayValues()[0].map(h => String(h).trim());
  const need = ['ชื่อร้านค้า', 'ที่อยู่', 'หมู่', 'ต.,อ.,จ.', 'รหัสไปรษณีย์', 'เบอร์โทร', 'ภพ.20',
    'หมายเหตุร้านค้า', '_status', '_submittedBy', '_submittedAt', 'Line', 'Location', '_gpsAccuracy'];
  const missing = need.filter(n => headers.indexOf(n) < 0);
  Logger.log(missing.length ? 'ไม่พบคอลัมน์: ' + missing.join(', ') : 'พบคอลัมน์ครบ ✓');
}
