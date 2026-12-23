# Rattana CI v1.7.0

UI กลางของบริษัท — Crystal Luxury (โหมดสว่าง) + Luxury Dark (โหมดมืด)
ใช้ได้ทั้ง iOS · Android · Laptop พร้อม popup และโมชันแบบพรีเมียม

## ไฟล์
- `rattana-ui.css` — สี ฟอนต์ คอมโพเนนต์ popup และโมชันทั้งหมด (class ขึ้นต้นด้วย `rt-`)
- `rattana-ui.js` — `window.RattanaUI`: ธีม, TH/EN, popup, เมนู, drawer, toast, ยืนยัน, ปุ่ม loading, ตรวจอุปกรณ์, จัดรูปแบบวันที่/เงิน
- `rattana-logo-navy.png` — โลโก้บนพื้นกรมท่า (มีพื้นที่ว่างรอบโลโก้แล้ว) ใช้บนพื้นสว่าง
- `rattana-logo-transparent.png` — โลโก้พื้นใส ใช้บนพื้นกรมท่า/โหมดมืดเท่านั้น
- `index.html` — หน้า demo + คู่มือ (คัดลอกโค้ดได้)
- `sample/` — รูปสินค้าตัวอย่างสำหรับหน้า demo (ข้อมูลตัวอย่าง)
- `rattana-sw.js` — ตัวช่วยแสดงการแจ้งเตือนนอกแอป (โหลดเองเมื่อแจ้งเตือนครั้งแรก ไม่ได้แคชหน้าเว็บ)
- `holidays.json` — วันหยุดบริษัท (สำรองจากชีท วันหยุดนขัต)
- `vendor/` — ตัวอ่านบาร์โค้ด/QR (ZXing, MIT) โหลดเฉพาะตอนเปิดสแกนบนเครื่องที่ไม่มีตัวอ่านในตัว
- `tokens.json` — ค่าสีและขนาดต้นฉบับ (ตรงกับ Design System "Rattana CI" บน Claude)

## ลิงก์
- หน้า demo + วิธีใช้ (คัดลอกโค้ดได้): https://rattanaphaiboon.github.io/app/rattana-ui/
- ไฟล์: https://rattanaphaiboon.github.io/app/rattana-ui/rattana-ui.css · https://rattanaphaiboon.github.io/app/rattana-ui/rattana-ui.js

> โฟลเดอร์นี้เป็นของกลางให้ "ดึงไปใช้เอง" (opt-in) ไม่มีผลกับแอปอื่นใน repo จนกว่าแอปนั้นจะลิงก์ไฟล์เอง

## ใช้ในแอป
```html
<html lang="th" data-theme="light">
<head>
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <meta name="theme-color" content="#F4F7FB">
  <meta name="apple-mobile-web-app-capable" content="yes">
  <meta name="mobile-web-app-capable" content="yes">
  <link rel="stylesheet" href="https://rattanaphaiboon.github.io/app/rattana-ui/rattana-ui.css">
  <script src="https://rattanaphaiboon.github.io/app/rattana-ui/rattana-ui.js" defer></script>
  <title>Rattana ชื่อแอป v1.0</title>
  <link rel="apple-touch-icon" href="icons/ชื่อแอป-180.png">   <!-- ไอคอนของแอปนี้เอง -->
</head>
<body class="rt-app">
  <div class="rt-bg"><div class="rt-bg-arc"></div><div class="rt-bg-arc"></div></div>
  <main class="rt-container rt-page">
    <header class="rt-glass rt-topbar">
      <a class="rt-app-brand" href="./"><span><b>Rattana ชื่อแอป</b><small>v1.0</small></span></a>   <!-- ไอคอนแอปขึ้นข้างหน้าให้เอง -->
      …
    </header>
  </main>
</body>
```
### ไอคอน/โลโก้: แต่ละแอปใช้ของตัวเอง
- หัวแอป (`.rt-app-brand`) หน้าเข้าสู่ระบบ และการแจ้งเตือน ใช้ **ไอคอนของแอปนั้น** (`<link rel="apple-touch-icon">`) อัตโนมัติ
- แอปที่ยังไม่มีไอคอน → CI **ออกแบบไอคอนให้ตามงานของแอป** (รูปตามชื่อแอป + สีพื้นของแอป + ขอบทอง) เช่น Fuel = หัวจ่ายน้ำมัน/เขียว, Call Card = โทรศัพท์/แดงไวน์, Checkout = บิล/ม่วง
- เลือกเองได้: `<body data-rt-app-glyph="truck" data-rt-app-tone="green">`
  - รูป: cart store tag truck car fuel map box scan chart receipt wallet ticket phone calendar users check layers หรือ `letters` (ตัวอักษรจากชื่อ, กำหนดเองด้วย `data-rt-app-initials="ROO"`)
  - สี: navy blue teal green plum wine charcoal
- ดาวน์โหลดเป็นไฟล์ PNG (512 / 180) ได้ที่หน้า demo → "เอาไปใช้ · สร้างพรอมต์" → ข้อ 5 ไอคอนแอป · หรือ `RattanaUI.appIcon.png({name, glyph, tone}, 512)` (คืน data URL) · `RattanaUI.appIcon.svg(...)` · `RattanaUI.appIcon.element(..., 40)`
- **โลโก้ RATTANA ใช้เฉพาะเมื่อสั่ง:** `<body data-rt-login-logo="rattana">` หรือวางเองด้วย `<a class="rt-logo">` (ไฟล์ `rattana-logo-navy.png` บนพื้นสว่าง · `rattana-logo-transparent.png` บนพื้นกรมท่า/โหมดมืด · Sidebar สีกรมท่า: `<img class="rt-logo-on-navy">`)

## เลือกใช้เฉพาะบางส่วน (ไม่ต้องเอาทั้งชุด)
แอปที่มีหน้าตาของตัวเองอยู่แล้ว เลือกเอาเฉพาะส่วนที่อยากได้ — ไม่ต้องใส่ `rt-app` ที่ body และหน้าตาเดิมของแอปไม่เปลี่ยน
```html
<!-- ตัวอย่าง: เอาแค่ปุ่ม + กระดิ่งแจ้งเตือน + ป๊อปอัป -->
<link rel="stylesheet" href="https://rattanaphaiboon.github.io/app/rattana-ui/parts/buttons.css">
<link rel="stylesheet" href="https://rattanaphaiboon.github.io/app/rattana-ui/parts/notify.css">
<link rel="stylesheet" href="https://rattanaphaiboon.github.io/app/rattana-ui/parts/popups.css">
<script src="https://rattanaphaiboon.github.io/app/rattana-ui/rattana-ui.js" defer></script>   <!-- ใส่เมื่อใช้ป๊อปอัป/แจ้งเตือน/สแกน -->
```
| ไฟล์ `parts/…` | ได้อะไร |
|---|---|
| `buttons.css` | ปุ่มทุกแบบ (ทอง/อนุมัติ/ไม่อนุมัติ/กระจก) แถบปุ่มบันทึก |
| `notify.css` | กระดิ่ง + ตัวเลขแจ้งเตือน (`RattanaUI.setBadge`) |
| `background.css` | พื้นหลังแบบ Crystal Luxury / Luxury Dark (ใส่ `rt-app` ที่ body + `<div class="rt-bg">`) |
| `forms.css` | ช่องกรอก ดรอปดาวน์ ช่องค้นหามี X ตัวเลือกแบบปุ่มแบ่ง |
| `cards.css` | การ์ดกระจก KPI ตาราง ป้าย ไทล์ไอคอน การ์ดสินค้า |
| `layout.css` | แถบหัว เมนูข้าง เมนูล่าง ปุ่มขึ้นบนสุด หัวแอป+ไอคอน |
| `popups.css` | ป๊อปอัป ยืนยัน เมนู แผงข้าง toast รายการดรอปดาวน์ ซูมรูป สแกน |
| `motion.css` | โผล่ตอนเลื่อน การ์ดเอียง เปลี่ยนหน้าแบบลื่น |
| `user.css` | หน้าเข้าสู่ระบบ รูปโปรไฟล์ ปุ่มบัญชี |
| `base.css` | สี ฟอนต์ อนิเมชัน (ทุกไฟล์ดึงให้เองแล้ว ไม่ต้องใส่) |

`rattana-ui.css` = ทุกส่วนรวมกัน (เหมือนเดิม) · ลิงก์ CI **ก่อน** `<style>` ของแอป เพื่อให้ค่าสีของแอปเองชนะ

**ปิดลูกเล่นอัตโนมัติบางอย่าง:** `<html data-rt-off="totop select search lightbox ripple">`
- หน้าที่ไม่มี `rt-app` (เลือกบางส่วน) จะไม่มีลูกเล่นอัตโนมัติเลย ยกเว้นขอเอง เช่น `<body data-rt-totop>` = ขอปุ่มขึ้นบนสุด

## ไม่อยากอ่านเยอะ: ให้หน้า demo เขียนพรอมต์ให้
เปิด https://rattanaphaiboon.github.io/app/rattana-ui/#use (หรือกดปุ่ม "เอาไปใช้ · สร้างพรอมต์") → เลือก แอปใหม่/แอปเดิม · ทั้งชุด/บางส่วน · ใครใช้ (พนักงาน/ลูกค้า/ไม่ต้องเข้าสู่ระบบ) · สแกน/แจ้งเตือน/วันหยุด → ได้พรอมต์ไปวางใน AI ทันที

## ทำให้แอปหน้าตาเหมือนต้นฉบับ (เช็กลิสต์ — ส่งให้ AI ที่ช่วยสร้างแอปได้เลย)
1. ใส่ **ทั้ง 2 บรรทัด** ใน `<head>`: `rattana-ui.css` **และ** `rattana-ui.js` (ไม่มี .js = ไม่มี popup ดรอปดาวน์ใหม่ ซูมรูป และโมชัน)
2. ลิงก์ไฟล์จาก `https://rattanaphaiboon.github.io/app/rattana-ui/` — อย่าก๊อปไฟล์ไปเก็บเอง ไม่งั้นไม่อัปเดตตาม
3. `<html data-theme="light">` (หรือ `dark`) และ `<body class="rt-app">`
4. ใช้ class `rt-` ของ Rattana CI เช่น `rt-btn rt-btn-gold`, `rt-input`, `rt-select`, `rt-search`, `rt-glass` — อย่าเขียนสไตล์ทับเอง
5. ฟอร์ม/ปุ่ม/รายการ ดูตัวอย่างและกด "คัดลอกโค้ด" จากหน้า demo
6. กระดิ่งแจ้งเตือนใช้ `rt-btn rt-btn-glass rt-btn-icon rt-bell` + `<span class="rt-count">` และอัปเดตตัวเลขด้วย `RattanaUI.setBadge(n)`
7. ช่องค้นหาใช้ `<label class="rt-search">` (มีปุ่ม X ให้เอง) · หน้าที่เกี่ยวกับสินค้าใส่ `data-rt-scan` ให้มีปุ่มสแกน
8. อย่าทำปุ่มกลับขึ้นบนสุดเอง — Rattana CI ใส่ให้ทุกหน้า (`rt-app`)
10. หัวแอปใช้ `.rt-app-brand` + ไอคอนแอปของตัวเอง (`apple-touch-icon`) — ใช้โลโก้ RATTANA เฉพาะเมื่อสั่ง
9. แอปที่ต้องรู้ว่าใครใช้: `<body class="rt-app" data-rt-login="ชื่อแอป">` + `<button data-rt-user></button>` แล้วรอ `RattanaUI.user.ready` — อย่าทำหน้าเข้าสู่ระบบเอง

## v1.11.1 — หน้าขึ้นทันทีแม้ Google Fonts ช้า
- เดิม `rattana-ui.css` และ `parts/base.css` เรียกฟอนต์ด้วย `@import` ของ Google Fonts ทำให้หน้าขาวจนกว่า Google จะตอบ · ตอนนี้ประกาศ `@font-face` ไว้ในไฟล์เลย หน้าขึ้นทันทีด้วยฟอนต์ของเครื่อง แล้วเปลี่ยนเป็น Inter / IBM Plex Sans Thai เมื่อโหลดเสร็จ
- แอปที่ลิงก์ CI อยู่แล้วไม่ต้องแก้อะไร · **ห้ามใส่ `<link>` หรือ `@import` Google Fonts ของ Inter / IBM Plex Sans Thai ซ้ำในแอป** เพราะจะกลับมาขวางหน้าเหมือนเดิม

## ใหม่ใน v1.11 — สีประจำคลัง + เมนูบนเลื่อนตาม
- **สีประจำคลัง** ใช้เหมือนกันทุกแอป: **W1 เหลือง · W2 ฟ้า · W3 แดง · W4 เขียว · C4 เขียวอ่อน**
  - ป้าย: `<span data-rt-wh="W2"></span>` (อ่าน `w2`, `W-2`, `คลัง W2 ส่งของ` ได้) · ทึบ `class="rt-wh rt-wh-solid" data-wh="W3"` · ขนาด `rt-wh-lg` / `rt-wh-sm` · มีคำนำ `<small>ส่งจาก</small>`
  - การ์ด/รายการของคลัง: `class="rt-wh-stripe" data-wh="W1"` (แถบสีซ้าย) · แถวตาราง `<tr data-wh="W4">` · ชิปกรอง `<button class="rt-chip" data-wh="C4" aria-pressed="false">` (กดแล้วเป็นสีคลัง)
  - JS: `RattanaUI.warehouse.tag(code, { solid, size, label })` · `.color(code)` → `{ code, color, on }` · `.code('คลัง w-2')` → `W2` · เพิ่มคลังใหม่ `.define('W5', '#8B5CF6')`
  - สีในโค้ดของแอปเอง: `var(--wh)` `var(--wh-on)` `var(--wh-soft)` `var(--wh-text)` บนอะไรก็ได้ที่มี `data-wh`
  - ชิปผู้ใช้และหน้าบัญชีแสดงคลัง (W / คลังส่ง) เป็นป้ายสีคลังให้เอง
- **เมนูบนเลื่อนตาม** — ลิงก์ `rt-navlink` ที่ไปส่วน `#…` ในหน้าเดียว: กดแล้วขีดทองเลื่อนไปหัวข้อนั้น และเลื่อนจอแล้วเปลี่ยนตามส่วนที่อ่านอยู่ (แก้ปัญหาขีดทองค้างที่ "เริ่มต้น") · ตัวหนาของหัวข้อที่เลือกไม่ดันเมนูข้างๆ ขยับแล้ว

## v1.10.2 — ตรวจบั๊กทั้งชุดและแก้
- **โหมดมืดหายทุกครั้งที่เปิดแอปใหม่** — แอปที่ใช้โค้ดเริ่มต้น (`data-theme="light"`) จะทับค่าที่ผู้ใช้เลือกไว้ แก้แล้ว: จำโหมดที่เลือก **แยกต่อแอป** และใส่ก่อนวาดหน้า (ไม่กระพริบขาว) · เปิดแอปเฉยๆ ไม่ไปทับค่าที่เลือกไว้อีก
- **ดรอปดาวน์ปิดเองทันที** เมื่อหน้าเลื่อนนิดเดียว (หรือแอปอัปเดตรายการที่เลื่อนอยู่) — ตอนนี้ดรอปดาวน์เลื่อนตามช่อง และปิดเมื่อช่องหลุดจอเท่านั้น
- **วันที่แบบ '2026-11-26'** อ่านเป็นวันนั้นตามเวลาไทยเสมอ · วันที่ผิดรูปแบบคืนค่าว่าง ไม่ขึ้น "Invalid Date"
- `RattanaUI.menu(items)` เรียกแบบไม่ส่งปุ่มก็ได้ (ขึ้นเป็นแผ่นล่าง) · ส่งเป็น selector หรือ event ก็ได้
- `RattanaUI.load` กล่องหาไม่เจอไม่ทำให้แอปพัง
- การ์ดซ้อนในโหมดมืดกลับมาเป็นอีกระดับเหมือนเดิม · ตารางที่เลื่อนข้างได้ใช้แป้นพิมพ์เลื่อนได้ (เข้าถึงได้)
- ตรวจแล้วผ่าน: 84 รายการ (คอม/มือถือ × สว่าง/มืด) + การเข้าถึง (axe) ไม่มีปัญหาสี/คอนทราสต์ · ไม่มีหน่วยความจำรั่วจากป๊อปอัป/เมนู/ดรอปดาวน์ · ทุกส่วนย่อย (parts) โหลดเดี่ยวได้ · แอปจริง 9 ตัวไม่มี error

## v1.10.1 — แก้แอปช้า / เด้งออก (ประสิทธิภาพ)
- พื้นหลังหยุดขยับ (เดิมดวงไฟเบลอและเส้นโค้งทองเคลื่อนตลอดเวลา ทำให้เครื่องต้องวาดกระจกเบลอทุกใบใหม่ทุกเฟรม เครื่องร้อน ช้า และบน iPhone หน้าอาจรีโหลดเอง)
- กระจกเบลอ (backdrop-filter) เหลือเฉพาะแถบบน เมนูข้าง แถบล่าง ป๊อปอัป เมนู toast และของที่ลอยค้าง (sticky/fixed) · การ์ดเนื้อหาไม่เบลอแล้ว หน้าตาเหมือนเดิม — ชั้นกราฟิกลดจาก ~32 เหลือ ~8 ในหน้าทดสอบ
- ปุ่มกลับขึ้นบนสุด: เลิกคำนวณตำแหน่งทุกเฟรมตอนเลื่อน (คำนวณตอนหยุดเลื่อน) · ไม่เบลอ · งานสคริปต์ตอนเลื่อนลด ~94%
- ไม่เขียนค่าแป้นพิมพ์ลง <html> ทุกครั้งที่เลื่อนบน iPhone · แอปที่วาดรายการใหม่บ่อยๆ CI ตรวจของใหม่ทีเดียวต่อกลุ่ม
- อยากให้กระจกเบลอที่การ์ดไหน ใส่ `rt-glass-blur`

## ใหม่ใน v1.10 — โครงโหลด · หน้าว่าง/โหลดไม่สำเร็จ · เน็ตหลุด
- **โครงโหลดข้อมูล** — ระหว่างรอ Google Sheet ขึ้นกล่องจางๆ รูปเดียวกับเนื้อหา แทนหน้าว่าง
  - ง่ายสุด: กล่องที่ยังว่างใส่ `data-rt-skeleton="cards"` (หรือ `list` `table` `kpi` `text` · จำนวน `data-rt-count` · คอลัมน์ `data-rt-cols`) แล้วกล่องจางๆ หายเองเมื่อแอปใส่ข้อมูล
  - หรือ `RattanaUI.skeleton(กล่อง, 'list')` → `.done()`
- **หน้าว่าง / ไม่พบ / โหลดไม่สำเร็จ / ออฟไลน์** หน้าตาเดียวกันทุกแอป: `RattanaUI.state(กล่อง, 'empty' | 'search' | 'error' | 'offline', { title, message, retry, action, compact })` · มี `retry` = ปุ่ม "ลองใหม่"
- **แบบครบในบรรทัดเดียว**: `RattanaUI.load(กล่อง, () => fetch…, { skeleton: 'table', render: data => html, empty: {...} })` → โครงโหลด → แสดงข้อมูล / หน้าว่าง / โหลดไม่สำเร็จ + ลองใหม่ (เน็ตกลับมาโหลดใหม่ให้เอง)
- **เน็ตหลุด** (ได้อัตโนมัติทุกแอป): ป้าย "ออฟไลน์อยู่" ใต้แถบบน · กดปุ่มบันทึก / ส่ง / ยืนยัน / อนุมัติ / ลบ ตอนออฟไลน์จะเตือนก่อน (รอเน็ตก่อน / บันทึกต่อ) · เน็ตกลับมาขึ้น "กลับมาออนไลน์แล้ว"
  - ปุ่มบันทึกที่ชื่ออื่น ใส่ `data-rt-save` · บันทึกจากโค้ด: `if (await RattanaUI.guardOnline()) save()` · `RattanaUI.online()`
  - แอปที่มีระบบเก็บไว้ส่งทีหลังอยู่แล้ว: `<body data-rt-off="offline-guard">` (ไม่เตือน แต่ยังมีป้าย) · ไม่เอาทั้งหมด: `data-rt-off="offline"`
  - ลองดูโดยไม่ต้องถอดเน็ต: `RattanaUI.simulateOffline(true)` / `(false)`

## ใหม่ใน v1.9 — แยกชั้นให้ชัด + กรอบพอดีข้อความ
- การ์ดทุกใบมีขอบบาง + เงาหลายชั้น ไม่กลืนกับพื้นหลัง (โดยเฉพาะโหมดสว่าง) · การ์ดซ้อนในการ์ดเป็นพื้นอีกระดับพร้อมขอบและเงาของตัวเอง
- ช่องกรอกดูยุบลงไป ขอบชัดขึ้น · ปุ่มรอง/ชิปนูนขึ้นมีขอบล่างเข้มกว่า (3D) · แถบสลับ (segmented) เป็นร่องยุบ · ป้ายสถานะมีเส้นขอบสีเดียวกับตัวเอง
- กรอบพอดีข้อความ: ปุ่ม ชิป ป้าย แถบสลับ ไม่ยืดเต็มคอลัมน์อีกแล้ว · ปุ่มบันทึกใต้ฟอร์มกว้างพอดีคำ · ช่องเบอร์โทร/ตัวเลข/วันที่/เวลา กว้างสุด 280px บนจอใหญ่ (มือถือเต็มแถวเหมือนเดิม) · ช่องข้อความยาวขยายตามที่พิมพ์
- อยากให้เต็มแถว: `rt-btn-block` (ปุ่ม) · `rt-seg-block` (แถบสลับ) · กำหนดความกว้างช่องเอง: `rt-w-sm` 160px · `rt-w-md` 280px · `rt-w-lg` 440px · `rt-fit` ขยายตามข้อความ
- ปุ่มผู้ใช้ (`data-rt-user`) ที่ยังไม่มีคนเข้าสู่ระบบจะซ่อนไว้ ไม่ขึ้นกรอบว่าง

## ใหม่ใน v1.8 — ไอคอนแอปออกแบบให้ตามงานของแต่ละแอป
- แอปที่ไม่มีไอคอนของตัวเองได้ไอคอนที่ออกแบบให้ (รูปตามงาน + สีของแอป + ขอบทอง) ใช้ทั้งหัวแอป หน้าเข้าสู่ระบบ และการแจ้งเตือนนอกแอป
- ตัวช่วยสร้างพรอมต์มีข้อ "ไอคอนแอป": ออกแบบให้ / ใช้ไอคอนเดิม / ใช้โลโก้ RATTANA พร้อมดูตัวอย่าง เลือกรูป เลือกสี และดาวน์โหลด PNG
- แอปที่มีไอคอนอยู่แล้ว (`apple-touch-icon`) ยังใช้ของเดิมเหมือนเดิม

## ใหม่ใน v1.7
- **แต่ละแอปมีหน้าตาของตัวเอง:** หัวแอป หน้าเข้าสู่ระบบ และการแจ้งเตือนใช้ไอคอนของแอปนั้น ไม่มีไอคอน → ป้ายตัวอักษรจากชื่อแอป · โลโก้ RATTANA ใช้เมื่อสั่งเท่านั้น
- **เลือกใช้บางส่วนได้:** `parts/buttons.css`, `parts/notify.css`, `parts/background.css` … (ดูหัวข้อ "เลือกใช้เฉพาะบางส่วน")
- ปิดลูกเล่นอัตโนมัติทีละอย่างด้วย `data-rt-off` · ปุ่มขึ้นบนสุดขึ้นเองเฉพาะหน้า `rt-app`

## ใหม่ใน v1.6 — ผู้ใช้ในองค์กร (User for app)
ข้อมูลจากชีท **Rattana Users for apps › Sheet1** · เข้าสู่ระบบด้วยอีเมลบริษัท (บัญชี Google)
```html
<body class="rt-app" data-rt-login="ชื่อแอป" data-rt-login-role="3">   <!-- role ไม่ใส่ = ทุกคนในชีท -->
  …
  <button data-rt-user></button>   <!-- รูป + ชื่อเล่น + W มุมขวาบน · กดแล้วดูบัญชี/ออกจากระบบ -->
```
```js
RattanaUI.user.ready.then(u => {
  // u.name ชื่อ-สกุล · u.nickname · u.empId รหัสพนักงาน · u.w คลัง W · u.email · u.shipW คลังส่ง (ว่าง = ใช้ W)
  // u.role User Role (ตัวเลข / null ถ้าว่าง) · u.lineUserId · u.photo (ลิงก์รูปที่แสดงได้) · u.department · u.raw (ค่าดิบทุกคอลัมน์ที่ดึง)
});
RattanaUI.user.can(5);       // User Role ≥ 5 ไหม
RattanaUI.user.signOut();
RattanaUI.user.config({ defaultRole: 3, fields: ['รหัสขาย Bplus'] });   // role ว่างให้เป็น 3 · ขอคอลัมน์เพิ่ม
```
- หน้าเข้าสู่ระบบสวยแบบ Rattana ขึ้นเองก่อนแอป (แอปไม่โผล่ให้เห็นก่อน login) · จำการเข้าสู่ระบบไว้ 30 วัน
- **ดึงเฉพาะแถวของคนที่ login และเฉพาะคอลัมน์ที่ต้องใช้** — ไม่โหลดทั้งชีท
- ทุกครั้งที่เปิดแอป ตรวจชีทซ้ำเงียบๆ: ถูกลบออก / Status ไม่ใช่ Active / มีวันลาออก → ออกจากระบบให้เอง · role เปลี่ยน → อัปเดตเอง
- อีเมลซ้ำหลายแถว → ใช้แถวที่ Active และ role สูงสุด
- หาคอลัมน์จากชื่อหัว ไม่ใช่ตำแหน่ง — ย้าย/เพิ่มคอลัมน์ในชีทได้ไม่พัง
- รูปจาก Google Drive แสดงได้เลย (ไฟล์ต้องแชร์ "ทุกคนที่มีลิงก์") ไม่มีรูป → ใช้รูปบัญชี Google → ตัวอักษรแรก
- **โลโก้หน้าเข้าสู่ระบบ:** ใช้ไอคอนแอปของแอปนั้นเองก่อน (หาจาก `<link rel="apple-touch-icon">` หรือไอคอนขนาดใหญ่) ถ้าไม่มีหรือโหลดไม่ได้ → ใช้โลโก้ RATTANA ของ CI · กำหนดเองได้: `<body data-rt-login-logo="icons/my-app-180.png">` หรือ `RattanaUI.user.config({ logo: '...' })`
- เว็บที่ไม่ได้อยู่บน rattanaphaiboon.github.io ต้องเพิ่มที่อยู่เว็บใน Google Cloud (OAuth client ของบริษัท) ก่อน ปุ่ม Google ถึงจะขึ้น

### วันหยุดบริษัท (ชีท วันหยุดนขัต)
```js
RattanaUI.holidays.list();                       // [{ date: '2026-12-05', name: 'วันพ่อแห่งชาติ' }, …] อ่านจากชีทสด ไม่ได้ → ใช้ holidays.json
RattanaUI.holidays.is(new Date());               // ชื่อวันหยุด หรือ '' (เรียกหลัง list())
RattanaUI.holidays.next();                       // วันหยุดถัดไป
RattanaUI.holidays.addWorkdays(new Date(), 2);   // +2 วันทำการ (ข้ามวันอาทิตย์และวันหยุด · { saturday: false } = ข้ามเสาร์ด้วย)
```

## ใหม่ใน v1.5
### แก้บั๊ก: ตัวเลขแจ้งเตือนโดนตัด
ตั้งแต่ v1.1 ปุ่ม `rt-btn` ตัดส่วนที่ล้นออกไป (เพื่อเอฟเฟกต์คลื่นตอนกด) ทำให้ตัวเลขบนกระดิ่งโดนตัดทุกแอป — แก้แล้ว คลื่นยังสวยเหมือนเดิม
```html
<button class="rt-btn rt-btn-glass rt-btn-icon rt-bell" data-rt-bell aria-label="การแจ้งเตือน">…ไอคอนกระดิ่ง…<span class="rt-count">3</span></button>
```
`RattanaUI.setBadge(n)` เปลี่ยนตัวเลขบนกระดิ่ง (เด้ง + กระดิ่งสั่น) ตัวเลขบนไอคอนแอป และชื่อแท็บ `(n)`

### ช่องค้นหามีปุ่ม X ล้างทั้งหมด
ทุก `.rt-search` ได้ปุ่ม X ด้านขวาอัตโนมัติ (ขึ้นเมื่อมีข้อความ) กดแล้วล้างและแอปได้รับ event `input` เหมือนผู้ใช้ลบเอง · ช่อง `type="search"` อื่นๆ ในหน้า rt-app ก็ได้ X แบบ Rattana

### สแกนบาร์โค้ด / QR
- `<label class="rt-search" data-rt-scan>` → มีปุ่มสแกนสีทอง สแกนได้แล้วใส่รหัสในช่องให้เอง + event `rt:scan`
- ปุ่มอื่น: `<button data-rt-scan="#ช่องที่จะใส่รหัส">` · เรียกเอง: `RattanaUI.scan().then(code => …)`
- ใช้ตัวอ่านในเครื่องถ้ามี (Android, Mac) ไม่งั้นใช้ ZXing (iPhone, Windows) · อ่าน EAN-13/8, UPC, Code 128/39/93, ITF, Codabar, QR, Data Matrix, PDF417
- กันอ่านผิด: บาร์โค้ดเส้นต้องอ่านได้ค่าเดิม 2 ครั้งติดกัน · สลับวิธีอ่าน 3 แบบทุกเฟรม (อ่านฉลากซีด/แสงไม่เท่ากันได้) · โฟกัสต่อเนื่อง · ไฟฉาย · พิมพ์รหัสเองได้ถ้ากล้องใช้ไม่ได้
- ต้องเปิดผ่าน https (GitHub Pages ได้อยู่แล้ว)

### ปุ่มกลับขึ้นบนสุด (ทุกหน้า)
ขึ้นเองที่มุมขวาล่างเมื่อเลื่อนลงไปไกล มีวงทองบอกว่าเลื่อนไปถึงไหนแล้ว หลบเมนูล่างและปุ่มลอยอื่นของแอปให้เอง · แอปที่มีปุ่มนี้ของตัวเองอยู่แล้วจะไม่ขึ้นซ้ำ · ปิดได้ด้วย `<body data-rt-no-top>`

### แจ้งเตือนนอกแอป
```js
RattanaUI.notifyPermission();   // ขออนุญาต — เรียกตอนผู้ใช้กดปุ่ม
RattanaUI.notify('มีคำขออนุมัติใหม่', { body: 'REQ-00142', url: location.href, tag: 'req', badge: 4 });
```
- ผู้ใช้ดูแอปอยู่ → ขึ้นเป็น toast ในแอป · สลับไปแอปอื่น/ย่อจอ → ขึ้นเป็นการแจ้งเตือนของเครื่อง กดแล้วกลับเข้าแอป
- iPhone/iPad: ต้องเพิ่มแอปไว้ที่หน้าจอโฮมก่อน (iOS 16.4 ขึ้นไป) — `notifyPermission()` สอนขั้นตอนให้เอง
- แจ้งเตือนตอน **ปิดแอปไปแล้วจริงๆ** ต้องมีเซิร์ฟเวอร์ส่ง (Web Push) — `rattana-sw.js` รองรับไว้แล้ว รอต่อเซิร์ฟเวอร์

### อื่นๆ
- ลูกของ `.rt-glass` ที่แอปตั้ง `position: absolute` ไม่โดนบังคับเป็น relative แล้ว
- ขอบทองตอนกดช่องกรอก (จาก v1.4.1) ใช้กับดรอปดาวน์ที่เปิดอยู่ด้วย

## ใหม่ใน v1.4.1
- กดช่องค้นหา / ช่องกรอก / ดรอปดาวน์ ไม่มีขอบดำแล้ว เหลือขอบทอง + วงทองอ่อน (Surat 2026-11-21: ใช้ทุกแอป)

## ใหม่ใน v1.4
- `<select>` ทุกตัวในหน้า `rt-app` ได้ดรอปดาวน์แบบ Rattana อัตโนมัติ แม้ลืมใส่ class `rt-select` (ตัวที่ไม่มี class ได้หน้าตากล่องแบบ Rattana ด้วย)

## ใหม่ใน v1.3
### ดรอปดาวน์แบบใหม่ (`select.rt-select`)
- บนคอม/แล็ปท็อป: กดแล้วได้รายการแบบกระจกของ Rattana เด้งขึ้นมา มีเครื่องหมายถูกที่ตัวที่เลือก ชื่อยาวขึ้นบรรทัดใหม่ไม่ตัด
- เกิน 10 รายการมีช่องพิมพ์ค้นหาให้เอง · ใช้คีย์บอร์ดได้ (↑ ↓ Enter Esc)
- ใช้ `<select>` เดิมได้เลย ไม่ต้องแก้โค้ด (v1.4: ทุก `<select>` ในหน้า `rt-app` ได้เอง) — `onchange` / `.value` / ฟอร์ม ทำงานเหมือนเดิม
- มือถือใช้ตัวเลือกของเครื่อง (iPhone/Android) ซึ่งจะเป็นสีตามธีมแล้ว ไม่ขาวโพลนในโหมดมืด
- อยากได้รายการแบบเดิมของเบราว์เซอร์ ใส่ `data-rt-native`
- เรียกเอง: `RattanaUI.selectMenu(selectElement)`

### ช่องค้นหา (`.rt-search`)
ไม่มีกรอบสี่เหลี่ยมโผล่ตอนกดพิมพ์แล้ว เหลือแค่ขอบทองโค้งรอบช่องเดียว

## ใหม่ใน v1.2
### กดรูปสินค้าแล้วรูปเด้งขึ้นมา (lightbox)
- รูปใน `.rt-product-media` กดได้เลย ไม่ต้องเขียนเพิ่ม: รูปเด้งขยายออกจากการ์ด มีชื่อสินค้าเต็มและราคาอยู่ใต้รูป
- ดูรูปถัดไปในตารางสินค้าเดียวกันได้: คอมกดลูกศรหรือปุ่มคีย์บอร์ด · มือถือปัดซ้าย/ขวา
- แตะรูปเพื่อซูม ×2.2 · ปัดลง กด Esc หรือแตะพื้นหลังเพื่อปิด
- รูปอื่นๆ ใส่ `data-rt-zoom` ก็กดดูได้ · ปิดด้วย `data-rt-zoom="false"` · รูปใหญ่แยกใส่ `data-rt-src="..."`
- เรียกเอง: `RattanaUI.lightbox(['a.jpg', 'b.jpg'], 0)` หรือ `RattanaUI.lightbox([{ src, caption: 'ชื่อสินค้า', sub: '฿1,290' }])`

### ชื่อสินค้าไม่ถูกตัดแล้ว
`.rt-product-name` แสดงชื่อเต็มเสมอ ขึ้นบรรทัดใหม่ได้ตามยาว (แอปเก่าที่ใส่ `rt-clamp2` ไว้ก็แสดงเต็มเอง) และราคาในการ์ดแถวเดียวกันอยู่ระดับเดียวกัน

## ใหม่ใน v1.1
### Popup (คอม = หน้าต่างกลางจอ · มือถือ = bottom sheet ปัดลงปิด หลบคีย์บอร์ดเอง)
```js
RattanaUI.popup({ icon: 'question', title: 'บันทึก?', message: '...', content: '<div>...</div>',
  actions: [{ label: 'ยกเลิก', variant: 'glass', value: false },
            { label: 'บันทึก', variant: 'gold', value: true, onClick: () => save() }] })   // คืน Promise = ปุ่มหมุนรอ
  .then(v => ...);
RattanaUI.confirm({ title, message, variant: 'approve' | 'reject', confirmText })   // → true/false (เหมือน v1.0)
RattanaUI.alert({ type: 'success' | 'error' | 'warning' | 'info', title, message });
RattanaUI.menu(button, [{ label: 'แก้ไข', value: 'edit' }, '-', { label: 'ลบ', value: 'del', danger: true }]);
RattanaUI.drawer({ title: 'ตัวกรอง', content: '...', side: 'right' | 'left' });
RattanaUI.sheet({ title, content });
RattanaUI.toast('ลบแล้ว', { type: 'info', duration: 6000, action: { label: 'เลิกทำ', onClick: undo } });  // ปัดทิ้งได้
```
icon: `success` `approve` `error` `reject` `warning` `info` `question` `gold`

### โมชัน (ใส่ attribute อย่างเดียว)
| attribute / class | ผล |
|---|---|
| `data-rt-reveal` (`scale` `left` `right` `blur`) | โผล่ตอนเลื่อนถึง |
| `data-rt-stagger="70"` | ลูกทุกตัวโผล่ทีละชิ้น |
| `data-rt-tilt="8"` | การ์ด 3D เอียงตามเมาส์ (คอมเท่านั้น) |
| `data-rt-count="248350" data-prefix="฿"` | ตัวเลขนับขึ้นเมื่อเห็น |
| `class="rt-page"` | หน้าเปิดแบบค่อย ๆ ปรากฏ + เปลี่ยนหน้ามี transition |
| `RattanaUI.transition(fn)` | เปลี่ยนเนื้อหาในหน้าแบบลื่น |

ปุ่มมีคลื่นแสงตอนกด, ปุ่มทองมีแสงวิ่ง, สลับธีมเป็นวงกลมกระจาย · เครื่องที่ตั้ง "ลดการเคลื่อนไหว" จะนิ่งเอง

### ปุ่มบันทึกแบบสั้น
- `rt-btn-block` เต็มความกว้างเฉพาะบนมือถือ · คอม/แท็บเล็ตเป็นปุ่มสั้นชิดขวา
- แถบปุ่ม: ข้อมูลอยู่ซ้าย ปุ่มอยู่ขวา
```html
<div class="rt-actions">
  <div class="rt-actions-info"><span class="rt-cell-main">รวม 12 รายการ · ฿35,400.00</span><span class="rt-cell-sub">บันทึกล่าสุด 11:20 น.</span></div>
  <button class="rt-btn rt-btn-glass">ยกเลิก</button>
  <button class="rt-btn rt-btn-gold">บันทึก</button>
</div>
```

### อุปกรณ์
- `html[data-platform="ios|android|desktop"]`, `data-input="touch|mouse"`, `data-standalone` และ `RattanaUI.platform`
- เว้นขอบรอยบาก/แถบ home ให้เอง: `.rt-safe-top` `.rt-safe-bottom` `.rt-sticky-top` `.rt-pad-bottom-nav`
- ช่องกรอก 16px บนจอสัมผัส (iPhone ไม่ซูมเอง) · ปุ่มกดอย่างน้อย 40–44px · hover เฉพาะเมาส์
- `RattanaUI.haptic('light' | 'success' | 'error')` สั่นบน Android
- โครงหน้าแอป `.rt-shell` (แล็ปท็อปเห็นเมนูข้าง · มือถือ/แท็บเล็ตสไลด์ออกด้วย `[data-rt-menu-toggle]`)
- ซ่อน/แสดง: `.rt-only-mobile` `.rt-only-desktop` `.rt-hide-mobile` `.rt-hide-desktop` `.rt-hide-standalone`

## กฎโลโก้
ห้ามวาดใหม่ เปลี่ยนสี ยืด ครอป แยกรถเข็นออกจากตัวหนังสือ หรือใส่เอฟเฟกต์ · ไฟล์พื้นใสห้ามวางบนพื้นสว่าง (ตัวหนังสือสีขาวจะหายไป)

## อัปเดตเวอร์ชัน
แก้ไฟล์ใน repo นี้ที่เดียว ทุกแอปที่ลิงก์มาจะได้หน้าตาใหม่ทันที (v1.1 ใช้ class และคำสั่งเดิมของ v1.0 ได้ทั้งหมด)
ถ้ากลัวแอปเก่าพัง ให้ทำโฟลเดอร์ตามเวอร์ชัน เช่น `/v1/rattana-ui.css` แล้วให้แอปลิงก์ไปที่เวอร์ชันที่ต้องการ
