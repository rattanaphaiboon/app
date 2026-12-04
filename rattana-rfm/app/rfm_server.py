# Rattana RFM v1.0 — อ่าน Excel ในเครื่อง จำข้อมูล และเปิดแอป (อ่าน Excel อย่างเดียว ไม่แก้ไฟล์)
import gzip, hashlib, io, json, os, re, sys, threading, traceback, webbrowser
from datetime import datetime
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
import numpy as np
import openpyxl
import pandas as pd

APP = Path(__file__).resolve().parent
ROOT = APP.parent
DATA = APP / 'data'
META, CONTACTS = DATA / 'meta.json', DATA / 'contacts.jsonl'
PORT = 8765
COLS = ['DI_DATE', 'DI_REF', 'AR_CODE', 'AR_NAME', 'SLMN_CODE', 'SLMN_NAME', 'SKU_NAME', 'EX_Vat', 'CH']
MIXED = {'7500000000'}  # รหัส "หน้าร้าน" รวมลูกค้าหลายคน จึงไม่เตือนว่าหาย
RESULTS = ['สั่งแล้ว', 'ของยังเหลือ', 'ราคาแพง', 'มีคู่แข่ง', 'ปัญหาบริการ', 'ปิดร้าน', 'ติดต่อไม่ได้']

state = {'busy': True, 'msg': 'กำลังเริ่ม', 'error': None, 'version': 0}
result = {'payload': None, 'shops': None, 'pairs': None}
job, file_lock = threading.Lock(), threading.Lock()

def say(m):
    state['msg'] = m
    print(m, flush=True)

def write_atomic(path, text):
    tmp = path.with_suffix('.tmp')
    tmp.write_text(text, encoding='utf-8')
    os.replace(tmp, path)

def load_meta():
    return json.loads(META.read_text(encoding='utf-8')) if META.exists() else {}

def cache_path(name):
    return DATA / (hashlib.sha1(name.encode()).hexdigest()[:16] + '.pkl')

def code(v):
    return re.sub(r'\.0$', '', str(v).strip())

def read_excel(p):
    wb = openpyxl.load_workbook(p, read_only=True, data_only=True)
    try:
        it = wb.worksheets[0].iter_rows(values_only=True)
        head = [str(h).strip() if h is not None else '' for h in next(it)]
        miss = [c for c in COLS if c not in head]
        if miss:
            raise ValueError('ไม่มีคอลัมน์ ' + ', '.join(miss))
        pos = [head.index(c) for c in COLS]
        d = pd.DataFrame([[r[i] for i in pos] for r in it if any(x is not None for x in r)], columns=COLS)
    finally:
        wb.close()
    d['DI_DATE'] = pd.to_datetime(d.DI_DATE, errors='coerce')
    d['EX_Vat'] = pd.to_numeric(d.EX_Vat, errors='coerce')
    bad = int((d.DI_DATE.isna() | d.EX_Vat.isna() | d.AR_CODE.isna() | d.DI_REF.isna()).sum())
    if bad:
        raise ValueError(f'มี {bad:,} แถวที่วันที่ เลขบิล รหัสลูกค้า หรือยอดเงินไม่ถูกต้อง')
    for c in ('DI_REF', 'AR_CODE', 'SLMN_CODE'):
        d[c] = d[c].map(code)
    for c in ('AR_NAME', 'SLMN_NAME', 'SKU_NAME', 'CH'):
        d[c] = d[c].fillna('').astype(str).str.strip()
    return d

def load_all():
    DATA.mkdir(exist_ok=True)
    meta, warn = load_meta(), []
    found = {str(p.relative_to(ROOT)).replace('\\', '/'): p for p in sorted(ROOT.glob('ยอดขาย*/Bplus*.xlsx')) if not p.name.startswith('~$')}
    for i, (name, p) in enumerate(found.items(), 1):
        st = p.stat()
        sig = [st.st_size, st.st_mtime_ns]
        old = meta.get(name)
        if old and old['sig'] == sig and cache_path(name).exists():
            continue
        say(f'กำลังอ่าน {p.name} ({i}/{len(found)})')
        try:
            d = read_excel(p)
        except Exception as e:
            warn.append(f'อ่าน {p.name} ไม่ได้: {e}' + (' — ใช้ข้อมูลเดิมที่จำไว้' if old else ''))
            continue
        tmp = cache_path(name).with_suffix('.tmp')
        d.to_pickle(tmp)
        os.replace(tmp, cache_path(name))
        meta[name] = {'sig': sig, 'rows': len(d)}
        write_atomic(META, json.dumps(meta, ensure_ascii=False))
    missing = [n for n in meta if n not in found]
    frames = []
    for n in sorted(meta):
        if cache_path(n).exists():
            f = pd.read_pickle(cache_path(n))
            f['file'] = n
            frames.append(f)
    if not frames:
        raise ValueError('ไม่พบไฟล์ Bplus*.xlsx ที่อ่านได้ ในโฟลเดอร์ ยอดขาย...')
    d = pd.concat(frames, ignore_index=True)
    overlap = int((d.groupby('DI_REF').file.nunique() > 1).sum())
    if overlap:
        warn.append(f'มีเลขบิล {overlap:,} ใบซ้ำข้ามไฟล์ ยอดอาจถูกนับซ้ำ กรุณาตรวจไฟล์')
    have = set(d.DI_DATE.dt.strftime('%Y-%m'))
    gap = [m for m in pd.period_range(d.DI_DATE.min(), d.DI_DATE.max(), freq='M').strftime('%Y-%m') if m not in have]
    if gap:
        warn.append('ข้อมูลขาดเดือน ' + ', '.join(gap))
    return d, warn, missing, len(meta)

def score(x):
    return np.ceil(x.rank(pct=True) * 5).astype(int)

def compute(d):
    d = d[d.CH != 'E-commerce'].copy()
    ret = d.DI_REF.str.startswith('IS')
    ref = d.DI_DATE.max()
    def rfm(keys):
        b = d[~ret].groupby(keys + ['DI_REF']).agg(dt=('DI_DATE', 'min'), v=('EX_Vat', 'sum')).reset_index()
        b = b[b.v > 0]
        r = b.groupby(keys).agg(first=('dt', 'min'), last=('dt', 'max'), F=('DI_REF', 'nunique'), nd=('dt', 'nunique'))
        r['R'] = (ref - r['last']).dt.days
        r['M'] = d.groupby(keys).EX_Vat.sum()
        return b, r
    b, r = rfm(['AR_CODE'])
    r['r'], r['f'], r['m'] = score(-r.R), score(r.F), score(r.M)
    new = ((ref - r['first']).dt.days < 60) & (r.F < 5)
    r['seg'] = np.select([new, (r.r >= 4) & (r.f >= 4) & (r.m >= 4), (r.r <= 2) & (r.f >= 3), r.r <= 2, r.f >= 3],
                         ['New', 'Champions', 'At Risk', 'Lost', 'Loyal'], 'Occasional')
    u = b.drop_duplicates(['AR_CODE', 'dt']).sort_values(['AR_CODE', 'dt']).copy()
    u['gap'] = u.groupby('AR_CODE').dt.diff().dt.days
    r['cycle'] = u.groupby('AR_CODE').gap.median().where(r.nd >= 5)
    r['idx'] = r.R / r.cycle
    r['st'] = np.select([r.idx.isna(), r.idx <= 1.2, r.idx <= 2, r.idx <= 4], ['na', 'ok', 'late', 'risk'], 'losing')
    r.loc[r.index.isin(MIXED), 'st'] = 'na'
    span = (r['last'].dt.year - r['first'].dt.year) * 12 + r['last'].dt.month - r['first'].dt.month + 1
    r['mm'] = r.M / span
    r['buy'] = d[~ret].groupby('AR_CODE').EX_Vat.sum()
    r['rv'] = -d[ret].groupby('AR_CODE').EX_Vat.sum()
    r['rn'] = d[ret].groupby('AR_CODE').DI_REF.nunique()
    r['rl'] = d[ret].groupby('AR_CODE').DI_DATE.max()
    r[['rv', 'rn']] = r[['rv', 'rn']].fillna(0)
    latest = d.sort_values('DI_DATE', kind='stable')
    r['name'] = latest.groupby('AR_CODE').AR_NAME.last()
    r['ch'] = latest[~ret.loc[latest.index]].groupby('AR_CODE').CH.last()
    _, p = rfm(['AR_CODE', 'SLMN_CODE'])
    reps = latest.groupby('SLMN_CODE').SLMN_NAME.last().to_dict()
    # เซลส์ที่มีแต่บิลคืนกับร้านนั้น ก็ยังต้องหักยอดของเซลส์คนนั้น
    net = d.groupby(['AR_CODE', 'SLMN_CODE']).EX_Vat.sum()
    p = p.reindex(net.index)
    p['M'] = net
    months = list(pd.period_range(d.DI_DATE.min(), ref, freq='M').strftime('%Y-%m'))
    mon = d.assign(mo=d.DI_DATE.dt.strftime('%Y-%m')).pivot_table(index='AR_CODE', columns='mo', values='EX_Vat', aggfunc='sum', fill_value=0).reindex(columns=months, fill_value=0)
    it = d[(~ret) & (d.EX_Vat > 0)].groupby(['AR_CODE', 'SKU_NAME']).DI_REF.nunique().reset_index(name='n').sort_values('n', ascending=False)
    top = it.groupby('AR_CODE').head(5).groupby('AR_CODE')[['SKU_NAME', 'n']].apply(lambda g: g.values.tolist()).to_dict()
    pr = {}
    for (c, s), x in zip(p.index, p.itertuples()):
        pr.setdefault(c, []).append([s, None if pd.isna(x.R) else int(x.R), 0 if pd.isna(x.F) else int(x.F), round(float(x.M), 2)])
    ds = lambda v: None if pd.isna(v) else v.strftime('%Y-%m-%d')
    num = lambda v, n=2: None if pd.isna(v) else round(float(v), n)
    shops = [dict(id=c, name=x.name, ch=x.ch, R=int(x.R), F=int(x.F), M=num(x.M), r=int(x.r), f=int(x.f), m=int(x.m), seg=x.seg, nd=int(x.nd),
                  cycle=num(x.cycle, 1), idx=num(x.idx, 2), st=x.st, mm=num(x.mm), first=ds(x.first), last=ds(x.last), buy=num(x.buy), rv=num(x.rv),
                  rn=int(x.rn), rl=ds(x.rl), reps=sorted(pr.get(c, []), key=lambda z: (z[1] is None, z[1])), mon=[round(float(v)) for v in mon.loc[c]],
                  top=top.get(c, []), mixed=c in MIXED) for c, x in zip(r.index, r.itertuples(index=False))]
    return dict(ref=ds(ref), start=ds(d.DI_DATE.min()), months=months, shops=shops, reps=reps,
                total=num(d.EX_Vat.sum()), excluded=num(net[~net.index.get_level_values(0).isin(r.index)].sum()))

def rebuild():
    if not job.acquire(blocking=False):
        return
    state.update(busy=True, error=None)
    try:
        d, warn, missing, n = load_all()
        say('กำลังคำนวณ RFM')
        out = compute(d)
        out.update(warn=warn, missing=missing, files=n, rows=len(d), results=RESULTS)
        result['payload'] = out
        state['version'] += 1
        say(f"พร้อมใช้ {len(out['shops']):,} ร้าน ข้อมูลถึง {out['ref']}")
    except Exception as e:
        traceback.print_exc()
        state['error'] = str(e)
    finally:
        state['busy'] = False
        job.release()

def contacts():
    if not CONTACTS.exists():
        return []
    out = []
    for line in CONTACTS.read_text(encoding='utf-8').splitlines():
        try:
            out.append(json.loads(line))
        except ValueError:
            pass
    return out

def export_xlsx():
    o = result['payload']
    wb = openpyxl.Workbook()
    names = {'ok': 'ปกติ', 'late': 'เริ่มช้า', 'risk': 'เสี่ยง', 'losing': 'กำลังหาย', 'na': 'วัดไม่ได้'}
    def sheet(ws, head, rows):
        for i, row in enumerate([head] + rows, 1):
            for j, v in enumerate(row, 1):
                c = ws.cell(i, j, v)
                if isinstance(v, str):
                    c.data_type = 's'  # ชื่อที่ขึ้นต้น = จะไม่กลายเป็นสูตร
                    c.number_format = '@'
                elif isinstance(v, float):
                    c.number_format = '#,##0.00'
        ws.freeze_panes, ws.auto_filter.ref = 'C2', ws.dimensions
        for j in range(1, len(head) + 1):
            ws.column_dimensions[openpyxl.utils.get_column_letter(j)].width = 32 if 'ชื่อ' in head[j - 1] else 15
            ws.cell(1, j).font = openpyxl.styles.Font(bold=True)
    sheet(wb.active, ['รหัสลูกค้า', 'ชื่อร้าน', 'ช่องทาง', 'กลุ่ม', 'R (วัน)', 'F (บิล)', 'M (สุทธิ)', 'คะแนน R', 'คะแนน F', 'คะแนน M', 'รหัส RFM', 'สถานะ', 'รอบซื้อ (วัน)', 'ดัชนีหาย', 'ซื้อล่าสุด', 'ยอดคืน', 'ใบคืน'],
          [[s['id'], s['name'], s['ch'], s['seg'], s['R'], s['F'], s['M'], s['r'], s['f'], s['m'], f"{s['r']}{s['f']}{s['m']}", names[s['st']], s['cycle'], s['idx'], s['last'], s['rv'], s['rn']] for s in o['shops']])
    wb.active.title = 'RFM ร้าน'
    sheet(wb.create_sheet('ร้านตามเซลส์'), ['รหัสเซลส์', 'ชื่อเซลส์', 'รหัสลูกค้า', 'ชื่อร้าน', 'R ของเซลส์ (วัน)', 'F (บิล)', 'M (สุทธิ)', 'กลุ่มทั้งร้าน', 'สถานะทั้งร้าน'],
          [[q[0], o['reps'].get(q[0], ''), s['id'], s['name'], q[1], q[2], q[3], s['seg'], names[s['st']]] for s in o['shops'] for q in s['reps']])
    f = io.BytesIO()
    wb.save(f)
    return f.getvalue()

class H(BaseHTTPRequestHandler):
    def log_message(self, *a):
        pass
    def send(self, body, ctype='application/json; charset=utf-8', status=200, extra=()):
        if not isinstance(body, bytes):
            body = json.dumps(body, ensure_ascii=False, allow_nan=False).encode()
        gz = len(body) > 2000 and 'gzip' in self.headers.get('Accept-Encoding', '') and 'sheet' not in ctype
        if gz:
            body = gzip.compress(body, 5)
        self.send_response(status)
        for k, v in [('Content-Type', ctype), ('Content-Length', str(len(body))), ('Cache-Control', 'no-store'), ('X-Content-Type-Options', 'nosniff')] + ([('Content-Encoding', 'gzip')] if gz else []) + list(extra):
            self.send_header(k, v)
        self.end_headers()
        self.wfile.write(body)
    def local(self):  # รับเฉพาะเครื่องนี้ กันเว็บอื่นแอบเรียก
        ok = self.headers.get('Host') in (f'localhost:{PORT}', f'127.0.0.1:{PORT}')
        o = self.headers.get('Origin')
        if not ok or (o and o not in (f'http://localhost:{PORT}', f'http://127.0.0.1:{PORT}')):
            self.send({'error': 'forbidden'}, status=403)
            return False
        return True
    def do_GET(self):
        if not self.local():
            return
        path = self.path.split('?')[0]
        if path == '/':
            return self.send((APP / 'rattana-rfm.html').read_bytes(), 'text/html; charset=utf-8')
        if path == '/api/status':
            return self.send(state)
        if path == '/api/data':
            return self.send({**result['payload'], 'contacts': contacts()} if result['payload'] else {'error': state['error']}, status=200 if result['payload'] else 503)
        if path == '/api/export' and result['payload']:
            fn = f"Rattana-RFM-{result['payload']['ref']}.xlsx"
            return self.send(export_xlsx(), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', extra=[('Content-Disposition', f'attachment; filename="{fn}"')])
        self.send({'error': 'not found'}, status=404)
    def do_POST(self):
        if not self.local():
            return
        try:
            n = int(self.headers.get('Content-Length', 0))
            if n > 10000 or not self.headers.get('Content-Type', '').startswith('application/json'):
                return self.send({'error': 'bad request'}, status=400)
            q = json.loads(self.rfile.read(n) or b'{}')
        except ValueError:
            return self.send({'error': 'bad request'}, status=400)
        if self.path == '/api/contact':
            if q.get('result') not in RESULTS or not any(s['id'] == q.get('id') for s in (result['payload'] or {}).get('shops', [])):
                return self.send({'error': 'ข้อมูลไม่ถูกต้อง'}, status=400)
            row = {'id': q['id'], 'result': q['result'], 'rep': str(q.get('rep', ''))[:40], 'at': datetime.now().isoformat(timespec='seconds')}
            with file_lock, open(CONTACTS, 'a', encoding='utf-8') as f:
                f.write(json.dumps(row, ensure_ascii=False) + '\n')
            return self.send(row)
        if self.path == '/api/refresh':
            threading.Thread(target=rebuild, daemon=True).start()
            return self.send({'ok': True})
        if self.path == '/api/forget':
            name = q.get('file')
            if name not in (result['payload'] or {}).get('missing', []) or not job.acquire(blocking=False):
                return self.send({'error': 'ทำไม่ได้ตอนนี้'}, status=400)
            try:
                meta = load_meta()
                meta.pop(name, None)
                write_atomic(META, json.dumps(meta, ensure_ascii=False))
                cache_path(name).unlink(missing_ok=True)
            finally:
                job.release()
            threading.Thread(target=rebuild, daemon=True).start()
            return self.send({'ok': True})
        self.send({'error': 'not found'}, status=404)

class Server(ThreadingHTTPServer):
    allow_reuse_address = False  # บน Windows กันเปิดซ้อนสองตัว

if __name__ == '__main__':
    if sys.stdout:
        sys.stdout.reconfigure(encoding='utf-8', errors='replace')
    url = f'http://localhost:{PORT}/'
    quiet = '--no-open' in sys.argv
    try:
        srv = Server(('127.0.0.1', PORT), H)
    except OSError:
        print('แอปเปิดอยู่แล้ว')
        if not quiet:
            webbrowser.open(url)
        sys.exit(0)
    threading.Thread(target=rebuild, daemon=True).start()
    if not quiet:
        webbrowser.open(url)
    print('Rattana RFM เปิดที่', url, '— ปิดหน้าต่างนี้เพื่อปิดแอป', flush=True)
    srv.serve_forever()
