# -*- coding: utf-8 -*-
"""Rattana Ticket — เครื่องมือให้ Claude อ่าน/ปิด Ticket

  python tools\\ticket.py brief                     # สรุปสั้นตอนเปิดแชท (hook SessionStart เรียก) · ไม่มีค้าง = ไม่พิมพ์อะไร
  python tools\\ticket.py list                      # Ticket ที่ยังไม่ปิดทั้งหมด (รายข้อ)
  python tools\\ticket.py list "Sales App"          # เฉพาะแอป (ชื่อตาม Rattana Hub)
  python tools\\ticket.py show T-0012               # รายละเอียดทุกข้อ + โหลดรูปมาไว้ Ticket_App\\out\\img\\ (ใช้ Read ดูรูป)
  python tools\\ticket.py close T-0012-1 "แก้อะไร (ใส่ version)" "วิธีใช้งานหลังแก้ (สั้นๆ เว้นได้)"
  python tools\\ticket.py block T-0012-1 "ติดอะไร"
  python tools\\ticket.py open "ชื่อแอป" "หัวข้อ" "รายละเอียด" [YYYY-MM-DD]   # Claude จดเรื่องที่เจอเอง
  python tools\\ticket.py init                      # ตั้ง key ครั้งแรกครั้งเดียว

Claude รับเรื่องอัตโนมัติ (ดู Ticket_App\\AI-TICKET-JOB.md):
  python tools\\ticket.py queue                     # ข้อที่ Claude ต้องทำต่อ (JSON) · ช่วงทดลอง = แอปที่ PILOT_OWNERS ดูแล
  python tools\\ticket.py working T-0012-1          # จองว่ากำลังทำ (กันรอบอื่นทำซ้ำ)
  python tools\\ticket.py ask T-0012-1 "สรุปที่เข้าใจ" questions.json   # [{"q":"…","choices":["…","…"]}] ≤3 ข้อ ≤4 ตัวเลือก · ส่งการ์ดถึงเจ้าของแอป
  python tools\\ticket.py propose T-0012-1 "จะแก้อะไร" https://…mockup   # ส่งการ์ด ดู mockup / คอนเฟิร์ม / ขอแก้
  python tools\\ticket.py reset T-0012-1            # คืนสถานะให้รอบหน้าทำใหม่ (ทำไม่สำเร็จ)

อัปเดตนโยบาย (v2.31 · Surat 26/11) — โพสต์ที่เดียว ทุกแชทอ่านเอง (ฮุก UserPromptSubmit เรียก polhook):
  python tools\\ticket.py policy                    # นโยบายที่ยังเปิด + ผลรายแอป (--all รวมที่ปิดแล้ว)
  python tools\\ticket.py policy show P-0001        # รายละเอียด + โหลดรูป
  python tools\\ticket.py policy post "หัวข้อ" "รายละเอียด" ["แอป1,แอป2"]   # โพสต์แทน Surat (Surat สั่งในแชทเท่านั้น)
  python tools\\ticket.py policy done P-0001 "ชื่อแอป" "แก้อะไร (ใส่ version)"
  python tools\\ticket.py policy skip P-0001 "ชื่อแอป" "ทำไมไม่เกี่ยว"

ปิดงาน = ปิดทีละข้อ (id มีเลขข้อท้าย เช่น T-0012-1) · ปิดแล้วระบบแจ้งไลน์กลุ่ม Ticket ให้เอง
key เก็บที่ <โฟลเดอร์งาน>\\Ticket_App\\.claude-key (ห้ามเข้า repo · ห้ามพิมพ์ในแชท)

key ทีมงาน (v2.39 · Surat 08/12) — Claude เครื่องเจ้าของแอปแต่ละคน ทำได้เฉพาะ Ticket/นโยบายของแอปตัวเอง:
  python tools\\ticket.py join you@rattanaphaiboon.com   # เครื่องทีมงาน: สร้าง key แล้วยืนยันเองด้วย Google (รันซ้ำ = เช็คว่าใช้ได้แล้วไหม)
  python tools\\ticket.py team                           # เครื่อง Surat: ดูคำขอ/key ทั้งหมด
  python tools\\ticket.py team ok you@…                  # อนุมัติ (no = ไม่อนุมัติ · del = ถอน key)
ไฟล์นี้ต้องอยู่ใน <โฟลเดอร์งาน>\\tools\\ · ก๊อปขึ้นเว็บด้วยที่ rattanaphaiboon-app\\claude-kit\\ticket.py (แก้ที่นี่แล้วก๊อปทับ)
กติกา: ปิดได้เฉพาะเรื่องที่แก้เสร็จและเช็ค live แล้ว · คำอธิบายเป็นภาษาคน ไม่มี emoji · ใส่เลข version ที่แก้
"""
import base64, json, os, secrets, sys, urllib.parse, urllib.request

URL = 'https://script.google.com/macros/s/AKfycby84X40inD9qNolqDB2M-iIC4MufFMD5VQAubf_iwZGb77FRWRx-ij04xzIx5DCP32_hQ/exec'
HOME = os.environ.get('RATTANA_HOME') or os.path.dirname(os.path.dirname(os.path.abspath(__file__)))   # เครื่อง Surat = D:\Calude
SELF = os.path.abspath(__file__)
KEY_FILE = os.path.join(HOME, 'Ticket_App', '.claude-key')
IMG_DIR = os.path.join(HOME, 'Ticket_App', 'out', 'img')
OWNER_FILE = os.path.join(HOME, 'Ticket_App', '.ai-owner')   # อีเมลเจ้าของแอปที่ Claude เครื่องนี้ทำให้ (บรรทัดละ 1) · ไม่มีไฟล์ = Surat
TEAM_FILE = os.path.join(HOME, 'Ticket_App', '.team')   # v2.39 มีไฟล์นี้ = เครื่องทีมงาน (join เขียนให้) · ฮุกทุกข้อความเช็ค Ticket ใหม่ด้วย
def my_owners():
    try:
        return {x.strip().lower() for x in open(OWNER_FILE, encoding='utf-8') if '@' in x}
    except OSError:
        return {'surat.rat@rattanaphaiboon.com'}
PILOT_OWNERS = my_owners()   # Surat 22/11: Claude ของแต่ละคนดึงเฉพาะเรื่องที่ตัวเองเป็นเจ้าของแอป
AI_TODO = {'': 'new', 'answered': 'answered', 'confirmed': 'confirmed', 'revise': 'revise'}


def ai_queue(ts):
    """ข้อที่ Claude ต้องทำ: ยังไม่ปิด · ไม่ติดปัญหา · ไม่ใช่เรื่องที่ Claude จดเอง · เจ้าของอยู่ในช่วงทดลอง · สถานะรอ Claude"""
    out = []
    for t in ts:
        st = t.get('aiStage') or ''
        if t.get('status') in ('done', 'blocked') or t.get('repEmail') == 'claude' or st not in AI_TODO:
            continue
        if PILOT_OWNERS and (t.get('ownEmail') or '').lower() not in PILOT_OWNERS:
            continue
        out.append(dict(t, todo=AI_TODO[st]))
    return sorted(out, key=lambda t: ({'confirmed': 0, 'revise': 1, 'answered': 2, 'new': 3}[t['todo']], t.get('createdAt') or ''))


def key():
    if not os.path.exists(KEY_FILE):
        sys.exit('ยังไม่มี key — รัน: python tools\\ticket.py init')
    return open(KEY_FILE, encoding='utf-8').read().strip()


def call(params=None, body=None, timeout=60):
    if body is None:
        req = urllib.request.Request(URL + '?' + urllib.parse.urlencode(params))
    else:
        req = urllib.request.Request(URL, data=json.dumps(body).encode('utf-8'), headers={'Content-Type': 'text/plain;charset=utf-8'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return json.loads(r.read().decode('utf-8'))


def imgs(t, k='images'):
    try:
        a = json.loads(t.get(k) or '[]')
        return a if isinstance(a, list) else []
    except Exception:
        return []


def open_list(app=None, timeout=60):
    p = {'action': 'claudeList', 'key': key()}
    if app:
        p['app'] = app
    r = call(params=p, timeout=timeout)
    if not r.get('ok'):
        sys.exit(str(r.get('error')))
    return r


def groups(ts):
    out = {}
    for t in ts:
        out.setdefault(t.get('grp') or t['id'], []).append(t)
    return sorted(out.items(), key=lambda kv: (kv[1][0]['due'] or '9999', kv[1][0]['createdAt']))


POL_DIR = os.path.join(HOME, 'Ticket_App', 'out', 'ticket-ai')
POL_CACHE = os.path.join(POL_DIR, 'pol-cache.json')
POL_SEEN = os.path.join(POL_DIR, 'pol-seen.json')
POL_EVERY = 600   # ฮุกยิงหลังบ้านอย่างมากทุก 10 นาที (ทุกแชทใช้แคชร่วม)
POL_DAYS = 14     # แชทเห็นนโยบายที่โพสต์ไม่เกิน 14 วัน (เก่ากว่านี้ดูด้วย ticket.py policy)


def pol_fetch(timeout=60):
    r = call(params={'action': 'claudePolicies', 'key': key()}, timeout=timeout)
    if not r.get('ok'):
        raise RuntimeError(str(r.get('error')))
    return r


def pol_res(r, pid):
    return [x for x in r.get('results') or [] if x.get('polId') == pid]


def pol_print(r, p):
    apps = imgs(p, 'apps')
    print('%s [%s] %s · โพสต์โดย %s · %s' % (p['id'], 'เปิด' if p.get('status') == 'active' else 'ปิดแล้ว', p['title'], p.get('byName'), p.get('at')))
    print('  ' + (p.get('detail') or '').replace('\n', '\n  '))
    if imgs(p):
        print('  มีรูป %d รูป (ดู: python "%s" policy show %s)' % (len(imgs(p)), SELF, p['id']))
    if apps:
        print('  แอปที่น่าจะโดน: ' + ', '.join(apps))
    rs = pol_res(r, p['id'])
    for x in rs:
        print('  - %s: %s · %s · %s %s' % (x['app'], {'done': 'แก้แล้ว', 'skip': 'ไม่เกี่ยว'}.get(x.get('result'), x.get('result')), x.get('note'), x.get('byName'), x.get('at')))
    left = [a for a in apps if a.lower() not in {x['app'].lower() for x in rs}]
    if left:
        print('  ยังไม่ลงผล: ' + ', '.join(left))


def pol_hook():
    """UserPromptSubmit: นโยบายที่แชทนี้ยังไม่เคยเห็น → พิมพ์ให้ Claude อ่าน (เงียบถ้าไม่มี/เน็ตล่ม)"""
    import time, datetime
    try:
        sid = (json.loads(sys.stdin.read() or '{}').get('session_id') or 'x')[:80]
    except Exception:
        sid = 'x'
    os.makedirs(POL_DIR, exist_ok=True)

    def jl(p, d):
        try:
            with open(p, encoding='utf-8') as f:
                return json.load(f)
        except Exception:
            return d

    def jw(p, o):
        try:
            with open(p, 'w', encoding='utf-8') as f:
                json.dump(o, f, ensure_ascii=False)
        except OSError:
            pass
    c = jl(POL_CACHE, {})
    if time.time() - (c.get('t') or 0) > POL_EVERY:
        try:
            r = pol_fetch(timeout=8)
            c = {'t': time.time(), 'r': {'policies': r.get('policies') or [], 'results': r.get('results') or []}}
        except BaseException:
            c['t'] = time.time() - POL_EVERY + 120   # พลาด = ลองใหม่ใน 2 นาที
        jw(POL_CACHE, c)
    if os.path.exists(TEAM_FILE):
        tk_hook(sid, jl, jw)
    r = c.get('r') or {}
    cut = (datetime.datetime.now() - datetime.timedelta(days=POL_DAYS)).strftime('%Y-%m-%d')
    seen = jl(POL_SEEN, {})
    mine = seen.get(sid) or []
    new = [p for p in r.get('policies') or [] if p.get('status') == 'active' and p['id'] not in mine and ((p.get('at') or '') >= cut or not imgs(p, 'apps'))]   # กติกาทุกแอป (ไม่เลือกแอป) เห็นทุกแชทเสมอ ไม่หมดอายุ (Surat 29/11)
    if not new:
        return
    print('อัปเดตนโยบายจาก Rattana Ticket (%d เรื่องที่แชทนี้ยังไม่เคยเห็น) — อ่านก่อนตอบ:' % len(new))
    for p in sorted(new, key=lambda x: x['id']):
        pol_print(r, p)
    print('ให้ Claude: บอก Surat 1 บรรทัดว่ามีนโยบายใหม่ แล้วเช็คว่าแอป/งานที่แชทนี้ดูแล (โค้ดในเครื่องนี้) โดนนโยบายนี้ไหม · '
          'โดน = แก้ตามนโยบาย (จองไฟล์ · bump version · push · เช็ค live) แล้วลงผล: python "' + SELF + '" policy done <P-xxxx> "<ชื่อแอปตาม Hub>" "<แก้อะไร vX>" · '
          'ไม่โดน = python "' + SELF + '" policy skip <P-xxxx> "<แอป>" "<เหตุผล>" · แอปของแชทอื่นหรือของคนอื่น ห้ามแตะ (เจ้าของแก้เอง) · '
          'ถ้ากำลังทำงานอื่นอยู่ ทำงานเดิมให้จบก่อนแล้วค่อยแก้ตามนโยบาย · '
          'นโยบายที่ไม่ระบุแอป = กติกาการทำงานของทุกคนที่เขียนแอป: ทำตามในทุกงานต่อจากนี้ และลงผล done ว่า "รับเป็นกติกาแล้ว" ให้แอปที่แชทนี้ดูแล · '
          'ดูผลทุกแอป: python "' + SELF + '" policy')
    seen[sid] = (mine + [p['id'] for p in new])[-200:]
    if len(seen) > 300:
        seen = dict(list(seen.items())[-300:])
    jw(POL_SEEN, seen)


def tk_hook(sid, jl, jw):
    """v2.39 เครื่องทีมงาน: Ticket ที่แชทนี้ยังไม่เคยเห็น (เช็คทุก 3 นาที) → ให้ Claude ทำทันที"""
    import time
    cf, sf = os.path.join(POL_DIR, 'tk-cache.json'), os.path.join(POL_DIR, 'tk-seen.json')
    c = jl(cf, {})
    if time.time() - (c.get('t') or 0) > 180:
        try:
            c = {'t': time.time(), 'ts': open_list(timeout=8)['tickets']}
        except BaseException:
            c['t'] = time.time() - 60
        jw(cf, c)
    seen = jl(sf, {})
    mine = seen.get(sid) or []
    new = [t for t in c.get('ts') or [] if t['id'] not in mine and t.get('status') != 'blocked']
    if not new:
        return
    new.sort(key=lambda t: (t.get('due') or '9999', t.get('createdAt') or ''))
    print('Rattana Ticket: เรื่องของแอปคุณที่แชทนี้ยังไม่เคยเห็น %d ข้อ' % len(new))
    for t in new[:10]:
        print('  %s · %s · %s%s' % (t['id'], t.get('app'), t.get('title'), (' · กำหนด ' + t['due']) if t.get('due') else ''))
    print('ให้ Claude: เริ่มทำทันที (เลยกำหนดก่อน) ไม่ต้องรอใครสั่ง แม้กำหนดเสร็จยังอีกหลายวัน (เริ่ม = อ่านเรื่อง + ทำ mockup) · ถ้ากำลังทำงานอื่น ทำให้จบก่อนแล้วต่อเรื่องนี้ · '
          'รายละเอียด/รูป: python "%s" show <T-xxxx> · ไม่ชัด = ask ถามก่อน · ทำ mockup ให้เจ้าของเครื่องดูก่อน ห้ามแก้ไฟล์แอปจริงจนกว่าเจ้าของเครื่องจะตอบอนุมัติในแชท · อนุมัติแล้วค่อยแก้จริง bump version push เช็ค live แล้ว close · ทำไม่ได้ block' % SELF)
    seen[sid] = (mine + [t['id'] for t in new])[-300:]
    if len(seen) > 300:
        seen = dict(list(seen.items())[-300:])
    jw(sf, seen)


def pol_cmd(a):
    sub = a[1] if len(a) > 1 else 'list'
    try:
        if sub == 'list' or sub == '--all':
            r = pol_fetch()
            al = '--all' in a
            ps = [p for p in r.get('policies') or [] if p.get('status') == 'active' or al]
            print('นโยบาย%s %d เรื่อง · %s' % ('ทั้งหมด' if al else 'ที่ยังเปิด', len(ps), r.get('version')))
            for p in ps:
                print()
                pol_print(r, p)
        elif sub == 'show' and len(a) >= 3:
            r = pol_fetch()
            p = [x for x in r.get('policies') or [] if x['id'] == a[2].upper()]
            if not p:
                sys.exit('ไม่พบ ' + a[2])
            pol_print(r, p[0])
            os.makedirs(IMG_DIR, exist_ok=True)
            for i, fid in enumerate(imgs(p[0])):
                path = os.path.join(IMG_DIR, '%s_%d.jpg' % (p[0]['id'], i + 1))
                try:
                    with urllib.request.urlopen('https://drive.google.com/thumbnail?id=%s&sz=w1600' % urllib.parse.quote(fid), timeout=60) as f:
                        open(path, 'wb').write(f.read())
                    print('  รูป: ' + path)
                except Exception as e:
                    print('  รูปโหลดไม่ได้ (%s): %s' % (fid, e))
        elif sub == 'post' and len(a) >= 4:
            apps = [x.strip() for x in (a[4] if len(a) > 4 else '').split(',') if x.strip()]
            r = call(body={'action': 'claudePolCreate', 'key': key(), 'title': a[2], 'detail': a[3], 'apps': apps, 'images': [], 'nonce': secrets.token_hex(8)})
            if not r.get('ok'):
                sys.exit(str(r.get('error')))
            print('โพสต์ ' + r['policy']['id'] + ' แล้ว')
        elif sub in ('done', 'skip', 'undo') and len(a) >= 4:
            r = call(body={'action': 'claudePolResult', 'key': key(), 'polId': a[2], 'app': a[3], 'result': '' if sub == 'undo' else sub, 'note': a[4] if len(a) > 4 else ''})
            if not r.get('ok'):
                sys.exit(str(r.get('error')))
            print('ลงผล %s · %s = %s แล้ว' % (a[2].upper(), a[3], sub))
        elif sub in ('close', 'reopen') and len(a) >= 3:
            r = call(body={'action': 'claudePolClose', 'key': key(), 'polId': a[2], 'reopen': sub == 'reopen'})
            if not r.get('ok'):
                sys.exit(str(r.get('error')))
            print(('ปิด ' if sub == 'close' else 'เปิดอีกครั้ง ') + a[2].upper() + ' แล้ว')
        else:
            print(__doc__)
    except RuntimeError as e:
        sys.exit(str(e))


def main(a):
    sys.stdout.reconfigure(encoding='utf-8')
    cmd = a[0] if a else 'list'
    if cmd == 'polhook':
        pol_hook()
        return
    if cmd == 'policy':
        pol_cmd(a)
        return
    if cmd == 'brief':
        try:
            r0 = open_list(timeout=20)
            ts = r0['tickets']
        except BaseException:
            return   # เน็ตล่ม/ยังไม่มี key = เงียบ ไม่ให้แชทเปิดช้า
        if not ts:
            return
        gs = groups(ts)
        team = bool(r0.get('team'))
        print('Rattana Ticket: ยังไม่ปิด %d ข้อ ใน %d Ticket (แจ้งปัญหาแอปจากทีม)' % (len(ts), len(gs)))
        for g, items in gs[:12]:
            f = items[0]
            print('- %s · %s · จาก %s · กำหนด %s' % (g, f['app'], f['repName'], f['due'] or '-'))
            for t in items:
                n = len(imgs(t))
                print('    %s [%s] %s%s%s' % (t['id'], t['status'], t['title'], (' · รูป %d' % n) if n else '', (' · ติด: ' + t['blockNote'][:60]) if t.get('blockNote') else ''))
        if len(gs) > 12:
            print('  (และอีก %d Ticket)' % (len(gs) - 12))
        if team:   # Surat 08/12: เครื่องทีมงาน ทำเลยไม่ต้องรอ แม้มีกำหนดเสร็จอีกหลายวัน
            print('ให้ Claude: นี่คือเรื่องของแอปที่เจ้าของเครื่องดูแล · เริ่มทำทันทีทีละเรื่อง (เลยกำหนดก่อน) ไม่ต้องรอคนสั่ง แม้กำหนดเสร็จยังอีกหลายวัน (เริ่ม = อ่านเรื่อง + ทำ mockup) · ไม่ชัด/มีหลายทาง ใช้ ticket.py ask ถามคนแจ้งก่อน ห้ามเดา · ทำ mockup ให้เจ้าของเครื่องดูก่อน ห้ามแก้ไฟล์แอปจริงจนกว่าเจ้าของเครื่องจะตอบอนุมัติในแชท · อนุมัติแล้วค่อยแก้จริง bump version push เช็ค live แล้ว close · ticket.py close <id ข้อ> "แก้อะไร vX" "วิธีใช้" · ทำไม่ได้ ticket.py block <id ข้อ> "ติดอะไร" · รายละเอียด/รูป: python "%s" show <T-xxxx>' % SELF)
            return
        print('ให้ Claude: บอก Surat สั้นๆ ว่ามีเรื่องค้างอะไร + เสนอวิธีแก้ทีละเรื่อง (ดูรายละเอียด/รูป: python tools\\ticket.py show <T-xxxx>) · แก้เสร็จ live แล้วปิดด้วย ticket.py close <id ข้อ> · อย่าลงมือแก้เองถ้า Surat ยังไม่สั่ง')
        return
    if cmd == 'join':   # v2.40 เครื่องทีมงานขอ key ของตัวเอง แล้วยืนยันเองด้วย Google อีเมลบริษัท (ไม่ต้องรอ Surat)
        em = a[1].strip().lower() if len(a) > 1 and '@' in a[1] else (open(TEAM_FILE, encoding='utf-8').read().strip() if os.path.exists(TEAM_FILE) else '')
        if os.path.exists(KEY_FILE):
            try:
                r0 = call(params={'action': 'claudePolicies', 'key': key()}, timeout=60)
            except Exception as e:
                sys.exit('เช็ค key ไม่ได้ (เน็ต?): %s' % e)
            if r0.get('ok'):
                print('เครื่องนี้ยืนยันแล้ว ใช้งานได้ · รัน ticket.py brief ได้เลย')
                return
        if not em:
            sys.exit('ใส่อีเมลบริษัทของเจ้าของเครื่อง: ticket.py join you@rattanaphaiboon.com')
        import platform
        import webbrowser
        k = secrets.token_urlsafe(40)
        r = call(body={'action': 'claudeTeamJoin', 'email': em, 'key': k, 'name': a[2] if len(a) > 2 else '', 'pc': platform.node()})
        if not r.get('ok'):
            sys.exit('ขอ key ไม่ได้: ' + str(r.get('error')))
        os.makedirs(os.path.dirname(KEY_FILE), exist_ok=True)
        open(TEAM_FILE, 'w', encoding='utf-8').write(em)
        open(KEY_FILE, 'w', encoding='utf-8').write(k)
        if not os.path.exists(OWNER_FILE):
            open(OWNER_FILE, 'w', encoding='utf-8').write(em + '\n')
        link = 'https://rattanaphaiboon.github.io/app/claude-kit/verify.html?c=%s&e=%s' % (r.get('code', ''), urllib.parse.quote(em))
        try:
            webbrowser.open(link)
        except Exception:
            pass
        print('ขั้นสุดท้าย: เปิดหน้ายืนยันเครื่องให้แล้ว (ถ้าไม่ขึ้น เปิดลิงก์นี้เอง)')
        print('  ' + link)
        print('ให้ Claude: บอกเจ้าของเครื่องให้กด "ลงชื่อเข้าใช้ด้วย Google" ด้วยอีเมล %s ในหน้านั้น (ลิงก์ใช้ได้ 24 ชม.) · ขึ้น "ยืนยันแล้ว" แล้วรัน ticket.py join อีกครั้งเพื่อเช็ค ต้องขึ้น "ยืนยันแล้ว ใช้งานได้" · ไม่ต้องรอ Surat' % em)
        return
    if cmd == 'team':   # v2.39 เครื่อง Surat (key หลัก) ดู/อนุมัติ/ถอน key ทีมงาน
        op = a[1] if len(a) > 1 else 'list'
        r = call(body={'action': 'claudeTeam', 'key': key(), 'op': op, 'email': a[2].strip().lower() if len(a) > 2 else ''})
        if not r.get('ok'):
            sys.exit(str(r.get('error')))
        for nm, xs in (('ใช้อยู่', r['keys']), ('รออนุมัติ', r['pending'])):
            print('%s %d เครื่อง' % (nm, len(xs)))
            for x in xs:
                print('  %s · %s · %s · %s' % (x['email'], x.get('name') or '-', x.get('pc') or '-', x.get('at') or ''))
        return
    if cmd == 'init':
        if os.path.exists(KEY_FILE):
            sys.exit('มี key อยู่แล้ว')
        k = secrets.token_urlsafe(40)
        r = call(body={'action': 'claudeInit', 'key': k})
        if not r.get('ok'):
            sys.exit('ตั้ง key ไม่ได้: ' + str(r.get('error')))
        open(KEY_FILE, 'w', encoding='utf-8').write(k)
        print('ตั้ง key แล้ว', r.get('version'))
    elif cmd == 'list':
        r = open_list(a[1] if len(a) > 1 else None)
        ts = r['tickets']
        print('ยังไม่ปิด', len(ts), 'ข้อ ·', r.get('version'))
        for g, items in groups(ts):
            f = items[0]
            print('\n%s · %s · แจ้งโดย %s · %s · กำหนด %s · ถึง %s' % (g, f['app'], f['repName'], f['createdAt'], f['due'] or '-', f['ownName']))
            for t in items:
                print('  %s [%s] %s · รูป %d' % (t['id'], t['status'], t['title'], len(imgs(t))))
                if t['detail']:
                    print('    ' + t['detail'].replace('\n', '\n    '))
                if t.get('want'):
                    print('    อยากให้เป็น: ' + t['want'].replace('\n', '\n    '))
                if t['blockNote']:
                    print('    ติดปัญหา: ' + t['blockNote'])
    elif cmd == 'show' and len(a) >= 2:
        g = a[1].upper()
        ts = [t for t in open_list()['tickets'] if (t.get('grp') or t['id']) == g or t['id'] == g]
        if not ts:
            sys.exit('ไม่พบ ' + g + ' ในเรื่องที่ยังไม่ปิด')
        os.makedirs(IMG_DIR, exist_ok=True)
        f = ts[0]
        print('%s · %s · แจ้งโดย %s (%s) · %s · กำหนด %s' % (f.get('grp') or f['id'], f['app'], f['repName'], f['repDept'], f['createdAt'], f['due'] or '-'))
        for t in ts:
            print('\n%s [%s] %s' % (t['id'], t['status'], t['title']))
            if t['detail']:
                print('  ' + t['detail'].replace('\n', '\n  '))
            if t.get('want'):
                print('  อยากให้เป็น: ' + t['want'].replace('\n', '\n  '))
            for i, fid in enumerate(imgs(t)):
                path = os.path.join(IMG_DIR, '%s_%d.jpg' % (t['id'], i + 1))
                try:
                    with urllib.request.urlopen('https://drive.google.com/thumbnail?id=%s&sz=w1600' % urllib.parse.quote(fid), timeout=60) as r:
                        open(path, 'wb').write(r.read())
                    print('  รูป: ' + path)
                except Exception as e:
                    print('  รูปโหลดไม่ได้ (%s): %s' % (fid, e))
            if t['blockNote']:
                print('  ติดปัญหา: ' + t['blockNote'])
            if t.get('aiStage'):
                print('  Claude: [%s] %s' % (t['aiStage'], t.get('aiNote') or ''))
                if t.get('aiQ'):
                    qs, ans = json.loads(t['aiQ'] or '[]'), json.loads(t.get('aiA') or '{}')
                    for i, q in enumerate(qs):
                        print('    ถาม %d: %s → ตอบ: %s' % (i + 1, q.get('q'), ans.get(str(i)) or '-'))
                if t.get('aiA') and '"revise"' in t['aiA']:
                    print('    ขอแก้: ' + json.loads(t['aiA']).get('revise', ''))
                if t.get('aiMock'):
                    print('    mockup: ' + t['aiMock'])
                if t.get('aiBy'):
                    print('    ตอบ/คอนเฟิร์มโดย: ' + t['aiBy'])
    elif cmd == 'queue':
        q = ai_queue(open_list()['tickets'])
        print(json.dumps([{k: t.get(k) for k in ('id', 'grp', 'app', 'title', 'todo', 'ownEmail', 'repName', 'createdAt', 'aiStage')} for t in q], ensure_ascii=False, indent=1))
    elif cmd in ('working', 'reset', 'ask', 'propose') and len(a) >= 2:
        b = {'action': 'claudeAi', 'key': key(), 'id': a[1], 'kind': cmd}
        if cmd == 'ask':
            if len(a) < 4:
                sys.exit('ask ID "สรุป" questions.json')
            b['note'] = a[2]
            b['questions'] = json.load(open(a[3], encoding='utf-8'))
        if cmd == 'propose':
            if len(a) < 4:
                sys.exit('propose ID "จะแก้อะไร" mockup_url')
            b['note'], b['mock'] = a[2], a[3]
        r = call(body=b)
        if not r.get('ok'):
            sys.exit(str(r.get('error')))
        line = r.get('line') or {}
        print(cmd, a[1], 'แล้ว', ('· ไลน์: ' + ('ส่งแล้ว' if line.get('sent') else str(line.get('why') or line.get('err') or '-'))) if cmd in ('ask', 'propose') else '')
    elif cmd == 'pending':   # รอเจ้าของแอปตัดสินใจ (ask/propose) ของเจ้าของในเครื่องนี้
        ts = [t for t in open_list()['tickets'] if t.get('aiStage') in ('ask', 'propose') and (not PILOT_OWNERS or (t.get('ownEmail') or '').lower() in PILOT_OWNERS)]
        print(json.dumps([{k: t.get(k) for k in ('id', 'app', 'title', 'aiStage', 'aiNote', 'aiMock', 'aiQ')} for t in ts], ensure_ascii=False, indent=1))
    elif cmd == 'headers':
        print(call(body={'action': 'claudeHeaders', 'key': key()}))
    elif cmd in ('close', 'block') and len(a) >= 3:
        pics = []   # v2.25 --img รูป1.png รูป2.png (รูปผลงานจริงหลังแก้ · ไม่เกิน 4 · ส่งไลน์ถึงคนแจ้งด้วย)
        if '--img' in a:
            i = a.index('--img'); paths = a[i + 1:]; a = a[:i]
            for pth in paths[:4]:
                raw = open(pth, 'rb').read()
                u = call(body={'action': 'claudeUpload', 'key': key(), 'mime': 'image/png' if pth.lower().endswith('.png') else 'image/jpeg', 'data': base64.b64encode(raw).decode()}, timeout=120)
                if not u.get('ok'):
                    sys.exit('อัปรูปไม่ได้ ' + pth + ': ' + str(u.get('error')))
                pics.append(u['id'])
        b = {'action': 'claudeClose' if cmd == 'close' else 'claudeBlock', 'key': key(), 'id': a[1], 'note': a[2], 'howTo': a[3] if len(a) > 3 else '', 'images': pics}
        r = call(body=b)
        if not r.get('ok'):
            sys.exit(str(r.get('error')))
        t = r['ticket']
        line = r.get('line') or {}
        print(('ปิดงาน ' if cmd == 'close' else 'บันทึกติดปัญหา ') + t['id'] + ' แล้ว · ' + t['title'] + (' (ปิดไปก่อนแล้ว)' if r.get('dup') else '') +
              (' · ไลน์: ' + ('ส่งแล้ว' if line.get('sent') else str(line.get('why') or line.get('err') or '-')) if cmd == 'close' and not r.get('dup') else ''))
    elif cmd == 'open' and len(a) >= 4:
        r = call(body={'action': 'claudeCreate', 'key': key(), 'app': a[1], 'items': [{'title': a[2], 'detail': a[3], 'images': []}], 'due': a[4] if len(a) > 4 else '', 'nonce': secrets.token_hex(8)})
        if not r.get('ok'):
            sys.exit(str(r.get('error')))
        t = (r.get('tickets') or [r.get('ticket')])[0]
        print('เปิด ' + (t.get('grp') or t['id']) + ' ถึง ' + t['ownName'])
    else:
        print(__doc__)


if __name__ == '__main__':
    main(sys.argv[1:])
