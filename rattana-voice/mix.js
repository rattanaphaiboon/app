/* Voice For Ads — background music mixer. Runs entirely in the browser.
   Music files stay on this device (IndexedDB); only the finished mix is uploaded, when staff save it. */
(() => {
  'use strict';
  const RATE = 44100;
  const DUCK_DB = 9;                 // how far music drops while the voice speaks
  const MAX_BYTES = 25 * 1024 * 1024, MAX_SEC = 8 * 60, MAX_FILES = 20;
  const db2gain = (d) => 10 ** (d / 20);
  const LAME = new URL('vendor/lamejs.js', document.currentScript.src).href;

  // ───────── songs that come with the app (original, made by scripts/make-music.py) ─────────
  const MUSIC = new URL('music/', document.currentScript.src).href;
  const VER = new URL(document.currentScript.src).search; // same content hash as this file
  const song = (key, name, samples) => ({ id: `app:${key}`, name, samples, seconds: samples / RATE, builtin: true, url: `${MUSIC}${key}.mp3${VER}` });
  const BUILTIN = [
    song('happy', 'สดใส ช้อปเพลิน', 1512000),
    song('pop', 'ป๊อปคึกคัก โปรแรง', 1365677),
    song('hurry', 'เร่งด่วน แฟลชเซล', 1227130),
    song('warm', 'อบอุ่น สุภาพ', 1840696),
    song('chill', 'ชิล ๆ เดินสบาย', 1512000),
    song('thai', 'ไทยร่วมสมัย', 1628308),
  ];
  /** Bytes of a song, from the app or from this device. */
  async function data(s) {
    if (!s.builtin) return s.data.slice(0);
    const r = await fetch(s.url);
    if (!r.ok) throw new Error('โหลดเพลงไม่สำเร็จ');
    return r.arrayBuffer();
  }
  /** Decoded song. App songs are cut to their exact loop length (some browsers keep MP3 padding). */
  async function load(s) {
    const buf = await decode(await data(s));
    if (!s.builtin || buf.length === s.samples) return buf;
    const skip = buf.length - s.samples >= 1105 ? 1105 : 0, out = new AudioBuffer({ numberOfChannels: buf.numberOfChannels, length: s.samples, sampleRate: RATE });
    for (let c = 0; c < buf.numberOfChannels; c++) out.copyToChannel(buf.getChannelData(c).subarray(skip, skip + s.samples), c);
    return out;
  }

  // ───────── music on this device ─────────
  const idb = () => new Promise((ok, no) => {
    const r = indexedDB.open('voice-for-ads', 1);
    r.onupgradeneeded = () => r.result.createObjectStore('music', { keyPath: 'id' });
    r.onsuccess = () => ok(r.result); r.onerror = () => no(r.error);
  });
  async function tx(mode, fn) {
    const d = await idb();
    try {
      return await new Promise((ok, no) => {
        const t = d.transaction('music', mode), q = fn(t.objectStore('music'));
        t.oncomplete = () => ok(q?.result); t.onerror = t.onabort = () => no(t.error);
      });
    } finally { d.close(); }
  }
  const list = async () => (await tx('readonly', (s) => s.getAll())).sort((a, b) => b.added - a.added);
  const remove = (id) => tx('readwrite', (s) => s.delete(id));

  async function decode(arrayBuffer) {
    const ctx = new OfflineAudioContext(2, 1, RATE); // also resamples to 44.1 kHz
    return ctx.decodeAudioData(arrayBuffer);
  }
  async function add(file) {
    if (file.size > MAX_BYTES) throw new Error('ไฟล์ใหญ่เกิน 25 MB');
    if ((await list()).length >= MAX_FILES) throw new Error(`เก็บเพลงได้ ${MAX_FILES} เพลง ลบเพลงที่ไม่ใช้ก่อน`);
    const data = await file.arrayBuffer();
    let buf;
    try { buf = await decode(data.slice(0)); } catch { throw new Error('เปิดไฟล์เพลงนี้ไม่ได้ ใช้ไฟล์ MP3, M4A หรือ WAV'); }
    if (buf.duration > MAX_SEC) throw new Error('เพลงยาวเกิน 8 นาที');
    if (buf.duration < 2) throw new Error('เพลงสั้นเกินไป');
    const row = { id: crypto.randomUUID(), name: file.name.replace(/\.[^.]+$/, '').slice(0, 80) || 'เพลง', data, seconds: buf.duration, added: Date.now() };
    await tx('readwrite', (s) => s.put(row));
    navigator.storage?.persist?.().catch(() => {});
    return row;
  }

  // ───────── levels ─────────
  /** Loudness of the parts that have sound (so silence does not skew the balance). */
  function loudness(buf) {
    const ch = buf.getChannelData(0), n = 2205, v = [];
    for (let i = 0; i + n <= ch.length; i += n) { let e = 0; for (let j = 0; j < n; j++) e += ch[i + j] ** 2; v.push(e / n); }
    const peak = Math.max(...v, 0), live = v.filter((x) => x > peak / 1000 && x > 1e-7);
    return live.length ? Math.sqrt(live.reduce((a, b) => a + b, 0) / live.length) : 0;
  }
  /** Per-50 ms gain that lowers the music while the voice speaks (holds over short pauses). */
  function duckCurve(voice, opts, total) {
    const step = 0.05, n = Math.max(2, Math.ceil(total / step)), low = db2gain(-DUCK_DB), curve = new Float32Array(n).fill(1);
    if (!opts.duck) return curve;
    const ch = voice.getChannelData(0), size = Math.round(RATE * step), thr = loudness(voice) * 0.12, talk = new Uint8Array(n);
    for (let i = 0; i * size < ch.length; i++) {
      let e = 0; const a = i * size, b = Math.min(ch.length, a + size);
      for (let j = a; j < b; j++) e += ch[j] ** 2;
      if (Math.sqrt(e / Math.max(1, b - a)) > thr) talk[Math.min(n - 1, i + Math.round(opts.intro / step))] = 1;
    }
    let g = 1;
    for (let i = 0; i < n; i++) {
      let on = 0; for (let k = -12; k <= 5; k++) if (talk[i + k]) { on = 1; break; } // 0.6 s hold, 0.25 s look-ahead
      g += ((on ? low : 1) - g) * (on ? 0.35 : 0.12);
      curve[i] = g;
    }
    return curve;
  }

  /** Same graph for live listening and for the final file. Levels: 1 = as loud as the voice. */
  function build(ctx, voice, music, opts, at = 0) {
    const total = opts.intro + voice.duration + opts.outro;
    const vs = ctx.createBufferSource(), ms = ctx.createBufferSource();
    const vg = ctx.createGain(), mg = ctx.createGain(), dg = ctx.createGain(), fg = ctx.createGain();
    vs.buffer = voice; ms.buffer = music;
    vg.gain.value = opts.voice; mg.gain.value = opts.music;
    const lv = loudness(voice), lm = loudness(music);
    const match = ctx.createGain(); match.gain.value = lm ? Math.min(8, lv / lm) : 1;
    const start = Math.min(Math.max(0, opts.start || 0), Math.max(0, music.duration - 1));
    ms.loop = true; ms.loopStart = opts.seamless ? 0 : start; ms.loopEnd = music.duration;
    dg.gain.setValueCurveAtTime(duckCurve(voice, opts, total), at, total);
    const fade = Math.max(0.5, Math.min(opts.outro || 0.5, 4)), fin = Math.min(0.6, total / 4);
    fg.gain.setValueAtTime(0.0001, at);
    fg.gain.linearRampToValueAtTime(1, at + fin);
    fg.gain.setValueAtTime(1, at + Math.max(fin, total - fade));
    fg.gain.linearRampToValueAtTime(0.0001, at + total);
    vs.connect(vg).connect(ctx.destination);
    ms.connect(match).connect(mg).connect(dg).connect(fg).connect(ctx.destination);
    vs.start(at + opts.intro); ms.start(at, start); ms.stop(at + total);
    return { total, vs, ms, vg, mg };
  }

  // ───────── live listening ─────────
  function play(voice, music, opts, onEnd) {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    ctx.resume?.();
    const at = ctx.currentTime + 0.08, g = build(ctx, voice, music, opts, at);
    let done = false;
    const stop = () => { if (done) return; done = true; try { g.vs.stop(); g.ms.stop(); } catch { /* ended */ } ctx.close().catch(() => {}); onEnd?.(); };
    g.ms.onended = stop;
    return {
      total: g.total, stop,
      position: () => Math.max(0, Math.min(g.total, ctx.currentTime - at)),
      level(voiceLevel, musicLevel) { g.vg.gain.setTargetAtTime(voiceLevel, ctx.currentTime, 0.03); g.mg.gain.setTargetAtTime(musicLevel, ctx.currentTime, 0.03); },
    };
  }

  // ───────── final MP3 ─────────
  async function render(voice, music, opts) {
    const total = opts.intro + voice.duration + opts.outro;
    const ctx = new OfflineAudioContext(2, Math.ceil(total * RATE), RATE);
    build(ctx, voice, music, opts, 0);
    const out = await ctx.startRendering();
    const L = out.getChannelData(0), R = out.getChannelData(1);
    let peak = 0;
    for (let i = 0; i < L.length; i++) { const a = Math.abs(L[i]), b = Math.abs(R[i]); if (a > peak) peak = a; if (b > peak) peak = b; }
    const scale = peak ? db2gain(-1.5) / peak : 1; // same headroom for every mix, never clips
    for (let i = 0; i < L.length; i++) { L[i] *= scale; R[i] *= scale; }
    return out;
  }
  async function encode(buf, onProgress) {
    const { Mp3Encoder } = await import(LAME);
    const enc = new Mp3Encoder(2, RATE, 128), parts = [], N = 1152;
    const pcm = (c) => { const f = buf.getChannelData(c), o = new Int16Array(f.length); for (let i = 0; i < f.length; i++) o[i] = Math.max(-32768, Math.min(32767, Math.round(f[i] * 32767))); return o; };
    const L = pcm(0), R = pcm(1);
    for (let i = 0, k = 0; i < L.length; i += N, k++) {
      const d = enc.encodeBuffer(L.subarray(i, i + N), R.subarray(i, i + N));
      if (d.length) parts.push(new Uint8Array(d));
      if (k % 150 === 0) { onProgress?.(i / L.length); await new Promise((r) => setTimeout(r)); } // keep the page responsive
    }
    const end = enc.flush();
    if (end.length) parts.push(new Uint8Array(end));
    return new Blob(parts, { type: 'audio/mpeg' });
  }

  /** "เสียงพูดดังกว่าเพลง 12 dB" for the current sliders (while the voice is speaking). */
  function balance(voiceLevel, musicLevel, duck) {
    if (!musicLevel) return 'ไม่มีเพลง';
    if (!voiceLevel) return 'ไม่มีเสียงพูด';
    const d = Math.round(20 * Math.log10(voiceLevel / musicLevel) + (duck ? DUCK_DB : 0));
    return Math.abs(d) < 2 ? 'เสียงพูดกับเพลงดังใกล้กัน' : d > 0 ? `เสียงพูดดังกว่าเพลงราว ${d} dB` : `เพลงดังกว่าเสียงพูดราว ${-d} dB`;
  }

  window.VFAMix = { BUILTIN, data, load, list, add, remove, decode, play, render, encode, balance, loudness };
})();
