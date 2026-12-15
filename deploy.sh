#!/usr/bin/env bash
# Deploy แอป Rattana จาก D:\App ขึ้น GitHub Pages (rattanaphaiboon/app · main)
#
# วิธีใช้
#   bash deploy.sh                  → อัปทุกไฟล์ในรายการ APPS ที่มีการแก้ไข
#   bash deploy.sh supply-lite      → อัปเฉพาะไฟล์ที่ระบุ (พิมพ์ชื่อสั้น ๆ ได้ ไม่ต้องใส่ .html)
#   bash deploy.sh --dry            → ดูว่าจะอัปอะไรบ้าง แต่ยังไม่ commit/push
#
# push แล้ว GitHub Actions (.github/workflows/deploy-pages.yml) จะ deploy ให้เอง
# รอประมาณ 1-2 นาที เว็บถึงจะอัปเดต
set -e

SRC_DIR="D:/App"
DEPLOY="/c/Users/hp/rattana-voice-deploy"
PAGES_URL="https://rattanaphaiboon.github.io/app"

# ⬇️ เพิ่มแอปใหม่ตรงนี้
APPS=(
  rattana-shirt-survey.html
  rattana-shirt-survey.gs
  rattana-voice.html
  rattana-newhire.html
  rattana-supply-lite.html
  rattana-supply-lite.webmanifest
  rattana-supply-lite-sw.js
  supply-lite-icon-32.png
  supply-lite-icon-180.png
  supply-lite-icon-192.png
  supply-lite-icon-512.png
  rattana-scorecard.html
  rattana-pc-checkin.html
  rattana-pc-checkin-guide.html
  rattana-empid.html
  rattana-repair-doc.html
  ref-jumbo-coolant.jpg
  ref-jumbo-brake.jpg
  ref-jumbo-power.jpg
  ref-pickup-coolant.jpg
  ref-pickup-brake.jpg
  ref-pickup-power.jpg
  ref-pickup-batt.jpg
  ref-pickup-oil.jpg
  ref-tyre-photo.jpg
  ref-dash-photo.jpg
  ref-oil-photo.jpg
  rattana-onboard.html
  rattana-hr-docs.html
  rattana-jobs.html
  rattana-jobs.webmanifest
  jobs-icon-32.png
  jobs-icon-180.png
  jobs-icon-192.png
  jobs-icon-512.png
  rattana-quote.html
  rattana-quote-brief.html
  rattana-carcheck-brief.html
  rattana-quote-easy-preview.html
  rattana-quote-qr-poster.html
  rattana-carcheck-brief-poster.jpg
  rattana-360.html
  rattana-audit711.html
  rattana-audit711.webmanifest
  audit-icon-32.png
  audit-icon-180.png
  audit-icon-192.png
  audit-icon-512.png
  rattana-360.gs
  rattana-first7.html
  rattana-first7.gs
  rattana-first7.webmanifest
  first7-icon.svg
  first7-icon-32.png
  first7-icon-180.png
  first7-icon-192.png
  first7-icon-512.png
  rattana-clip.html
  rattana-emergency.html
  rattana-emergency.gs
  rattana-emergency.webmanifest
  rattana-emergency-areas.json
  emergency-icon-32.png
  emergency-icon-180.png
  emergency-icon-192.png
  emergency-icon-512.png
  rattana-repair-doc.webmanifest
  rattana-repair-doc-sw.js
  carcheck-icon-180.png
  carcheck-icon-192.png
  carcheck-icon-512.png
  eq-pallet.png
  eq-ehand.png
  eq-forklift.png
  eq-reach.png
  rattana-img2pdf.html
  rattana-img2pdf-history.gs
  rattana-img2pdf-sw.js
  rattana-img2pdf-version.json
  rattana-img2pdf.webmanifest
  img2pdf-icon-32.png
  img2pdf-icon-180.png
  img2pdf-icon-192.png
  img2pdf-icon-512.png
  rattana-pc-checkin.webmanifest
  rattana-pc-checkin-sw.js
  pc-icon-192.png
  pc-icon-512.png
  pc-icon-mask.png
  pc-icon-180.png
  rattana-manpower.html
  rattana-manpower.gs
  rattana-manpower-data.json
  rattana-manpower-team.html
  rattana-manpower-hire.html
  rattana-manpower-plan.html
  rattana-manpower-plan.gs
  rattana-manpower.webmanifest
  rattana-manpower-team.webmanifest
  manpower-icon.svg
  manpower-icon-32.png
  manpower-icon-180.png
  manpower-icon-192.png
  manpower-icon-512.png
  team-icon.svg
  team-icon-32.png
  team-icon-180.png
  team-icon-192.png
  team-icon-512.png
  rattana-staff-line.html
  rattana-coffee.html
  rattana-coffee.webmanifest
  coffee-icon-32.png
  coffee-icon-180.png
  coffee-icon-192.png
  coffee-icon-512.png
  rattana-coffee-poster.html
  rattana-truck-advance.html
  rattana-zone.html
  rattana-zone.gs
  zone-icon.svg
  zone-icon-32.png
  zone-icon-180.png
  zone-icon-192.png
  zone-icon-512.png
  rattana-hr-chat.html
  rattana-hr-chat.webmanifest
  hr-chat-icon.svg
  hr-chat-icon-32.png
  hr-chat-icon-180.png
  hr-chat-icon-192.png
  hr-chat-icon-512.png
  rattana-orientation.html
  orientation/exec-apinya.png
  orientation/exec-peerapat.png
  orientation/exec-somphop.png
  orientation/exec-surat.png
  orientation/exec-thanaporn.png
)

DRY=0
PICK=()
for a in "$@"; do
  case "$a" in
    --dry) DRY=1 ;;
    *)
      # พิมพ์ชื่อย่อได้ เช่น "supply-lite" → หาไฟล์ในลิสต์ APPS ที่ชื่อมีคำนี้อยู่
      hit=""
      for f in "${APPS[@]}"; do
        case "$f" in *"${a%.html}"*) hit="$f"; break ;; esac
      done
      PICK+=("${hit:-${a%.html}.html}")
      ;;
  esac
done
[ ${#PICK[@]} -gt 0 ] && APPS=("${PICK[@]}")

# Rattana Scanner: สร้างไฟล์เวอร์ชันอัตโนมัติจาก <title> ในไฟล์ HTML
# แอปใช้ไฟล์นี้เช็กว่ามีเวอร์ชันใหม่ไหม — สร้างจากของจริงทุกครั้ง เลขจะได้ไม่หลุดไม่ตรงกัน
if [ -f "$SRC_DIR/rattana-img2pdf.html" ]; then
  SCANV=$(grep -aoE '<title>Rattana Scanner v[0-9.]+' "$SRC_DIR/rattana-img2pdf.html" | grep -oE '[0-9]+\.[0-9]+' | head -1)
  if [ -n "$SCANV" ]; then
    printf '{"version":"%s"}\n' "$SCANV" > "$SRC_DIR/rattana-img2pdf-version.json"
  fi
fi

cd "$DEPLOY"

# ดึงของล่าสุดจาก remote ก่อน กัน push ไม่ผ่านเพราะตามหลังอยู่
git pull --quiet --no-edit origin main || true

CHANGED=()
for f in "${APPS[@]}"; do
  if [ ! -f "$SRC_DIR/$f" ]; then
    echo "ข้าม            $f — ไม่พบไฟล์ใน $SRC_DIR"
    continue
  fi
  cp "$SRC_DIR/$f" "$DEPLOY/$f"

  # ไฟล์ใหม่ที่ git ยังไม่รู้จัก = ต้องอัปแน่นอน
  if git ls-files --error-unmatch "$f" >/dev/null 2>&1; then
    if git diff --quiet -- "$f"; then
      echo "ไม่มีอะไรเปลี่ยน $f"
      continue
    fi
  fi

  VER=$(grep -aoE 'v[0-9]+\.[0-9]+' "$f" | head -1 || true)
  CHANGED+=("$f")
  echo "พร้อมอัป        $f  ${VER:-(ไม่พบเลขเวอร์ชัน)}"
done

if [ ${#CHANGED[@]} -eq 0 ]; then
  echo "ไม่มีไฟล์ที่ต้องอัป"
  exit 0
fi

if [ "$DRY" = "1" ]; then
  echo
  echo "โหมด --dry: หยุดแค่นี้ ยังไม่ได้ commit/push"
  exit 0
fi

git add "${CHANGED[@]}"

MSG="Update $(printf '%s ' "${CHANGED[@]}" | sed 's/ $//')"
for f in "${CHANGED[@]}"; do
  VER=$(grep -aoE 'v[0-9]+\.[0-9]+' "$f" | head -1 || true)
  [ -n "$VER" ] && MSG="$MSG"$'\n'"- $f $VER"
done

git commit -q -F - <<EOF
$MSG

Co-Authored-By: Claude Opus 5 <noreply@anthropic.com>
EOF

git push --quiet origin main

echo
echo "push เรียบร้อย → github.com/rattanaphaiboon/app (main)"
for f in "${CHANGED[@]}"; do echo "  $PAGES_URL/$f"; done
echo "GitHub Actions กำลัง deploy — รอ 1-2 นาทีแล้วกด refresh"
