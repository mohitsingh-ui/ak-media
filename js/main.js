/* AK Media Studios. No libraries, no trackers. */
(() => {
'use strict';
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const ramp = (v, a, b) => clamp((v - a) / (b - a));
const ease = t => 1 - Math.pow(1 - t, 3);
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;
if (calm) document.documentElement.classList.add('calm');

const INK = '#000', SIGNAL = '#f0642d';

/* ------------------------------------------------------------------
   Particles: grains that hold a shape, shake into noise, and let the
   pointer push them around. Used by the hero and by the process.
------------------------------------------------------------------- */
class Field {
  constructor(canvas, count, draws) {
    this.c = canvas; this.x = canvas.getContext('2d');
    this.n = count; this.draws = draws; this.shapes = [];
    this.now = 0; this.shake = 0; this.mx = -9999; this.my = -9999; this.live = false;
    this.px = new Float32Array(count); this.py = new Float32Array(count);
    this.vx = new Float32Array(count); this.vy = new Float32Array(count);
    this.k = new Float32Array(count); this.hot = new Uint8Array(count);
    for (let i = 0; i < count; i++) this.k[i] = .035 + Math.random() * .05;
    this.size();
    for (let i = 0; i < count; i++) { this.px[i] = Math.random() * this.w; this.py[i] = Math.random() * this.h; }
    new ResizeObserver(() => { this.size(); if (calm) this.still(); }).observe(canvas);
    new IntersectionObserver(([e]) => { const was = this.live; this.live = e.isIntersecting; if (this.live && !was && !calm) this.loop(); }).observe(canvas);
    if (fine && !calm) {
      const host = canvas.parentElement;
      host.addEventListener('pointermove', e => { const r = canvas.getBoundingClientRect(); this.mx = e.clientX - r.left; this.my = e.clientY - r.top; });
      host.addEventListener('pointerleave', () => { this.mx = this.my = -9999; });
    }
    if (calm) this.still();
  }
  size() {
    const r = this.c.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    if (!r.width || !r.height || (this.w === r.width && this.h === r.height)) return;
    this.w = r.width; this.h = r.height; this.f = clamp(r.width / 1300, .2, 1);
    this.c.width = r.width * d; this.c.height = r.height * d; this.x.setTransform(d, 0, 0, d, 0, 0);
    this.shapes = this.draws.map(f => this.sample(f));
  }
  /* Draw a shape off screen, then place grains on an even grid inside it. Red ink marks the orange grains. */
  sample(draw) {
    const W = Math.ceil(this.w), H = Math.ceil(this.h), o = document.createElement('canvas');
    o.width = W; o.height = H;
    const g = o.getContext('2d', { willReadFrequently: true });
    g.fillStyle = g.strokeStyle = '#000'; draw(g, W, H);
    const d = g.getImageData(0, 0, W, H).data;
    let area = 0; for (let i = 3; i < d.length; i += 4) if (d[i] > 127) area++;
    const step = Math.max(1.5, Math.sqrt(area / this.n)), pts = [];
    let odd = 0;
    for (let y = 0; y < H; y += step, odd ^= 1) for (let x = odd ? step / 2 : 0; x < W; x += step) {
      const i = ((y | 0) * W + (x | 0)) * 4;
      if (d[i + 3] > 127) pts.push([x, y, d[i] > 127 ? 1 : 0]);
    }
    for (let i = pts.length - 1; i > 0; i--) { const j = Math.random() * (i + 1) | 0; [pts[i], pts[j]] = [pts[j], pts[i]]; }
    const tx = new Float32Array(this.n), ty = new Float32Array(this.n), hot = new Uint8Array(this.n);
    for (let i = 0; i < this.n && pts.length; i++) { const p = pts[i % pts.length]; tx[i] = p[0]; ty[i] = p[1]; hot[i] = p[2]; }
    return { tx, ty, hot, grain: clamp(step * .74, 1.4, 5) };
  }
  still() {
    const s = this.shapes[this.now]; if (!s) return;
    this.px.set(s.tx); this.py.set(s.ty); this.hot.set(s.hot); this.g = s.grain; this.paint();
  }
  loop() {
    if (!this.live) return;
    this.step(); this.paint(); requestAnimationFrame(() => this.loop());
  }
  step() {
    const s = this.shapes[this.now]; if (!s) return;
    const { px, py, vx, vy, k, n, shake, mx, my } = this, R = 95, R2 = R * R;
    this.g = lerp(this.g || s.grain, s.grain, .08);
    for (let i = 0; i < n; i++) {
      let gx = s.tx[i], gy = s.ty[i];
      if (shake > .01) {
        /* one grain in four leaves the word and becomes static */
        if (i % 4 === 0) { if (Math.random() < .06) { px[i] = lerp(px[i], Math.random() * this.w, shake); py[i] = lerp(py[i], Math.random() * this.h, shake); } gx = px[i]; gy = py[i]; }
        gx += (Math.random() - .5) * 150 * shake * this.f; gy += (Math.random() - .5) * 90 * shake * this.f;
      }
      vx[i] = (vx[i] + (gx - px[i]) * k[i]) * .78;
      vy[i] = (vy[i] + (gy - py[i]) * k[i]) * .78;
      const dx = px[i] - mx, dy = py[i] - my, q = dx * dx + dy * dy;
      if (q < R2) { const l = Math.sqrt(q) || 1, f = (1 - l / R) * 5; vx[i] += dx / l * f; vy[i] += dy / l * f; }
      px[i] += vx[i]; py[i] += vy[i];
      if (this.hot[i] !== s.hot[i] && Math.random() < .08) this.hot[i] = s.hot[i];
    }
  }
  paint() {
    const { x, px, py, hot, n } = this, g = this.g || 2;
    x.clearRect(0, 0, this.w, this.h);
    for (let pass = 0; pass < 2; pass++) {
      x.fillStyle = pass ? SIGNAL : INK;
      for (let i = 0; i < n; i++) if (hot[i] === pass) x.fillRect(px[i], py[i], g, g);
    }
  }
}

/* the AK mark, on the same numbers as the SVG symbol */
const drawMark = (g, x, y, s) => {
  g.save(); g.translate(x, y); g.scale(s, s);
  g.beginPath(); g.arc(70.5, 70.5, 70.5, 0, 7); g.rect(111, 4, 45, 134); g.fill();
  g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(80, 70.5, 32, 0, 7); g.fill();
  g.globalCompositeOperation = 'source-over';
  g.fillStyle = '#f00'; g.beginPath(); g.arc(202, 111, 30, 0, 7); g.fill(); g.restore();
};
const drawWord = (word, dot) => (g, w, h) => {
  const font = s => { g.font = `800 ${s}px Archivo, sans-serif`; try { g.fontStretch = 'expanded'; } catch (e) {} };
  font(100);
  const s = Math.min(100 * w * .9 / g.measureText(word + (dot ? '.' : '')).width, h * .5);
  font(s); g.textBaseline = 'middle';
  const full = g.measureText(word + (dot ? '.' : '')).width, x = (w - full) / 2, y = h * .54;
  g.fillText(word, x, y);
  if (dot) { g.fillStyle = '#f00'; g.fillText('.', x + g.measureText(word).width, y); }
};

/* ---------- scroll: one loop drives everything tied to the page ---------- */
const jobs = [];
let queued = false;
const run = () => { queued = false; for (const j of jobs) j(); };
const ask = () => { if (!queued) { queued = true; requestAnimationFrame(run); } };
addEventListener('scroll', ask, { passive: true });
addEventListener('resize', ask);
/* 0 when the element's top enters at `from` of the screen, 1 when it reaches `to` */
const through = (el, from = 1, to = 0) => { const v = innerHeight; return clamp((v * from - el.getBoundingClientRect().top) / (v * (from - to))); };

/* ---------- hero ---------- */
const start = () => {
  const small = innerWidth < 900, stage = $('.stage'), hero = $('#hero'), A = $('#sayA'), B = $('#sayB');
  const field = new Field($('#field'), small ? 3200 : 7000, [
    (g, w, h) => {
      const nav = 68, room = hero.getBoundingClientRect(), top = nav + 20;
      const free = Math.max(120, h - room.height - Math.max(24, h * .05) - top - 24);
      const s = Math.min(free / 142, w * (w < 900 ? .8 : .62) / 232);
      drawMark(g, w < 900 ? (w - 232 * s) / 2 : room.right - 232 * s, top + (free - 142 * s) / 2, s);
    },
    drawWord('noise', false),
    drawWord('meaning', true)
  ]);
  window.AK = { field };
  if (calm) return;
  jobs.push(() => {
    const p = clamp(-stage.getBoundingClientRect().top / (stage.offsetHeight - innerHeight));
    const out = ramp(p, .06, .2);
    hero.style.opacity = 1 - out; hero.style.transform = `translateY(${-out * 60}px)`;
    hero.style.visibility = out === 1 ? 'hidden' : 'visible';
    A.style.opacity = Math.min(ramp(p, .2, .28), 1 - ramp(p, .53, .58));
    B.style.opacity = ramp(p, .6, .68);
    field.now = p < .17 ? 0 : p < .57 ? 1 : 2;
    field.shake = p < .17 ? 0 : p < .57 ? .25 + .75 * Math.sin(ramp(p, .17, .57) * Math.PI) : 0;
  });

  /* ---------- process ---------- */
  const steps = $$('#steps li');
  const glyphs = new Field($('#glyphs'), small ? 1500 : 3200, [
    /* Listen: sound arriving at a point */
    (g, w, h) => { const r = Math.min(w / 2.2, h / 2.65), cx = w / 2 - r * .87, cy = h / 2; g.lineWidth = r * .15; g.lineCap = 'round';
      for (let i = 1; i <= 4; i++) { g.beginPath(); g.arc(cx, cy, r * (.12 + i * .42), -.72, .72); g.stroke(); }
      g.fillStyle = '#f00'; g.beginPath(); g.arc(cx, cy, r * .2, 0, 7); g.fill(); },
    /* Align: everything on one grid */
    (g, w, h) => { const s = Math.min(w, h) * .92, u = s / 3, x = (w - s) / 2, y = (h - s) / 2;
      for (let i = 0; i < 9; i++) { g.fillStyle = i === 4 ? '#f00' : '#000'; g.fillRect(x + (i % 3) * u + u * .11, y + (i / 3 | 0) * u + u * .11, u * .78, u * .78); } },
    /* Create: the mark itself */
    (g, w, h) => { const s = Math.min(w * .92 / 232, h * .92 / 142); drawMark(g, (w - 232 * s) / 2, (h - 142 * s) / 2, s); },
    /* Deploy: out in every direction */
    (g, w, h) => { const r = Math.min(w, h) * .47; g.translate(w / 2, h / 2); g.lineWidth = r * .13; g.lineCap = 'round';
      for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.beginPath(); g.moveTo(r * .42, 0); g.lineTo(r * (i % 2 ? .72 : .95), 0); g.stroke(); }
      g.fillStyle = '#f00'; g.beginPath(); g.arc(0, 0, r * .24, 0, 7); g.fill(); }
  ]);
  let step = -1;
  jobs.push(() => {
    const line = innerHeight * (innerWidth < 900 ? .78 : .55); let i = 0;
    steps.forEach((s, n) => { if (s.getBoundingClientRect().top < line) i = n; });
    if (i !== step) { step = i; glyphs.now = i; steps.forEach((s, n) => s.classList.toggle('on', n === i)); }
  });
  ask();
};
/* the words are drawn in Archivo, so wait for it (but never for long) */
Promise.race([document.fonts.load('800 100px Archivo'), new Promise(r => setTimeout(r, 1500))]).then(start, start);

/* ---------- nav ---------- */
const nav = $('#nav'), toggle = $('#navToggle');
const setMenu = open => { nav.classList.toggle('open', open); toggle.setAttribute('aria-expanded', open); toggle.textContent = open ? 'Close' : 'Menu'; };
toggle.addEventListener('click', () => setMenu(!nav.classList.contains('open')));
$$('#menu a').forEach(a => a.addEventListener('click', () => setMenu(false)));
addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('open')) { setMenu(false); toggle.focus(); } });
const marks = $$('#menu a').map(a => [a, $(a.getAttribute('href'))]);
jobs.push(() => {
  nav.classList.toggle('stuck', scrollY > 10);
  let cur = null; for (const [a, s] of marks) if (s.getBoundingClientRect().top < innerHeight * .4) cur = a;
  if ($('#start').getBoundingClientRect().top < innerHeight * .4) cur = null;
  marks.forEach(([a]) => a.classList.toggle('on', a === cur));
});

/* ---------- sketch to finished ---------- */
$$('.wipe').forEach(w => {
  const r = $('input', w), set = v => w.style.setProperty('--x', v + '%');
  let touched = false; set(r.value);
  r.addEventListener('input', () => { touched = true; set(r.value); });
  /* it sweeps once as it arrives, so people see that it moves */
  if (!calm) jobs.push(() => { if (touched) return; const v = lerp(96, 38, ease(through(w, .85, .2))); r.value = v; set(v); });
});

if (!calm) {
  /* ---------- Venus: posters unstack like sheets of ply ---------- */
  const plies = $('#plies'), sheets = $$('img', plies);
  jobs.push(() => {
    if (innerWidth <= 900) { sheets.forEach(s => s.style.transform = ''); return; }
    const t = ease(through(plies, 1, .35)), mid = (sheets.length - 1) / 2, step = sheets[1].offsetLeft - sheets[0].offsetLeft;
    sheets.forEach((s, i) => { const o = mid - i; s.style.transform = `translate3d(${o * step * (1 - t)}px,${o * -16 * (1 - t)}px,${-Math.abs(o) * 60 * (1 - t)}px) rotateX(${50 * (1 - t)}deg)`; s.style.zIndex = 5 - Math.abs(o); });
  });

  /* ---------- Monaara: the photo opens through a lotus ---------- */
  const bloom = $('#bloom'), petals = $$('#lotus path');
  jobs.push(() => {
    const t = through(bloom, .95, -.02), s = .55 + Math.pow(t, 2.2) * 6;
    for (const p of petals) p.setAttribute('transform', `translate(644 ${lerp(560, 640, t)}) scale(${s.toFixed(3)})`);
  });

  /* ---------- Rubaroo: two strokes come face to face, the count climbs ---------- */
  const rub = $('#rubaroo'), rA = $('#rA'), rB = $('#rB'), num = $('#count'), bar = $('#bar');
  jobs.push(() => {
    const a = ease(through(rub, .8, .05)), c = ease(through($('.count'), .98, .7));
    rA.setAttribute('transform', `translate(0 ${-430 * (1 - a)})`); rB.setAttribute('transform', `translate(0 ${430 * (1 - a)})`);
    num.textContent = Math.round(lerp(4, 26, c)); bar.style.transform = `scaleX(${lerp(4, 26, c) / 26})`;
  });

  /* ---------- Renaissance: the slide leans with you ---------- */
  const tilt = $('#tilt'), slide = $('img', tilt);
  jobs.push(() => { const t = through(tilt, 1, .1); slide.style.setProperty('--ry', lerp(-34, -8, t) + 'deg'); slide.style.setProperty('--rx', lerp(18, 3, t) + 'deg'); });
  if (fine) $('.renaissance').addEventListener('pointermove', e => {
    const r = tilt.getBoundingClientRect();
    slide.style.setProperty('--ry', clamp((e.clientX - r.left - r.width / 2) / r.width, -1, 1) * 18 + 'deg');
    slide.style.setProperty('--rx', clamp((r.top + r.height / 2 - e.clientY) / r.height, -1, 1) * 12 + 'deg');
  });
}
if (calm) $('#bloom image').removeAttribute('clip-path');

/* ---------- About: a tangle that pulls straight, then behaves like a string ---------- */
{
  const svg = $('#thread'), path = $('path', svg), N = 220;
  let W = 0, H = 0, pull = calm ? 1 : 0, amp = 0, at = .5, t0 = 0, busy = false, lastY = null;
  const draw = now => {
    const box = svg.getBoundingClientRect(); W = box.width; H = box.height;
    const age = (now - t0) / 1000, a = amp * Math.exp(-age * 2.6), wob = Math.sin(age * 34) * a;
    let d = '';
    for (let i = 0; i <= N; i++) {
      const u = i / N, m = Math.sin(u * Math.PI), knot = (1 - pull) * m;
      const x = u * W + knot * (Math.sin(u * 31) * W * .13 + Math.cos(u * 17 + 1) * W * .07);
      const near = u < at ? u / at : (1 - u) / (1 - at);
      const y = H / 2 + knot * (Math.cos(u * 27) * H * .34 + Math.sin(u * 13) * H * .2) + wob * near * m;
      d += (i ? 'L' : 'M') + x.toFixed(1) + ' ' + y.toFixed(1);
    }
    path.setAttribute('d', d);
    if (Math.abs(a) > .4) requestAnimationFrame(draw); else { busy = false; amp = 0; }
  };
  const go = () => { if (!busy) { busy = true; requestAnimationFrame(draw); } };
  const pluck = (x, force) => { at = clamp(x / W, .05, .95); amp = clamp(force, -H * .4, H * .4); t0 = performance.now(); go(); };
  jobs.push(() => { if (!calm) { const p = through(svg, .8, .12); if (p === pull && path.hasAttribute('d')) return; pull = p; } go(); });
  if (!calm) svg.parentElement.addEventListener('pointermove', e => {
    const r = svg.getBoundingClientRect(), y = e.clientY - r.top - r.height / 2;
    if (pull > .9 && lastY !== null && Math.sign(y) !== Math.sign(lastY)) pluck(e.clientX - r.left, (y - lastY) * 4);
    lastY = y;
  });
}

/* ---------- brief: what you type is what we get ---------- */
{
  const f = $('#brief'), S = $('#pvS'), B = $('#pvB'), status = $('#status');
  const read = () => {
    const d = new FormData(f), v = k => (d.get(k) || '').toString().trim(), need = d.getAll('need');
    const who = v('name') || 'Your name', biz = v('biz');
    return { subject: biz || v('name') ? `Project enquiry from ${biz || who}` : 'Project enquiry',
      body: `Hi AK Media Studios,\n\n${v('msg') || 'What you are building goes here.'}\n\n${need.length ? 'We need: ' + need.join(', ') + '\n\n' : ''}${who}${biz ? '\n' + biz : ''}` };
  };
  const show = () => { const m = read(); S.textContent = m.subject; B.textContent = m.body; };
  const check = () => {
    let first = null;
    for (const n of ['name', 'msg']) { const el = f.elements[n], bad = !el.value.trim(); $('#e-' + n).hidden = !bad; el.setAttribute('aria-invalid', bad); if (bad && !first) first = el; }
    if (first) first.focus(); return !first;
  };
  f.addEventListener('input', e => { show(); const m = e.target.name && $('#e-' + e.target.name); if (m && e.target.value.trim()) { m.hidden = true; e.target.removeAttribute('aria-invalid'); } });
  f.addEventListener('submit', e => {
    e.preventDefault(); if (!check()) return; const m = read();
    location.href = `mailto:team@akmediastudios.com?subject=${encodeURIComponent(m.subject)}&body=${encodeURIComponent(m.body)}`;
    status.textContent = 'Your email app should be open. Press send there. If nothing opened, copy the brief instead.';
  });
  $('#copy').addEventListener('click', async () => {
    if (!check()) return; const m = read();
    try { await navigator.clipboard.writeText(`${m.subject}\n\n${m.body}`); status.textContent = 'Brief copied. Paste it into an email to team@akmediastudios.com.'; }
    catch (e) { status.textContent = 'Your browser blocked copying. Select the text in the preview and copy it from there.'; }
  });
  show();
}

/* ---------- footer ---------- */
{
  const clock = $('#clock'), tick = () => clock.textContent = new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: 'numeric', minute: '2-digit' }) + ', India';
  tick(); setInterval(tick, 20000);
  /* letters near the pointer widen, the rest give way */
  const w = $('#wordmark'), text = w.textContent; w.textContent = '';
  const L = [...text].map(c => { const s = document.createElement('span'); s.setAttribute('aria-hidden', 'true'); if (c === ' ') s.className = 'gap'; else s.textContent = c; w.append(s); return s; });
  w.setAttribute('role', 'img');
  if (fine && !calm) {
    let raf = 0;
    const set = f => L.forEach((s, i) => { s.style.fontStretch = f ? f(i) + '%' : ''; });
    L.forEach(s => s.style.transition = 'font-stretch .25s ease-out');
    w.addEventListener('pointermove', e => { cancelAnimationFrame(raf); raf = requestAnimationFrame(() => {
      const c = e.clientX / innerWidth * L.length; set(i => (84 + 41 * Math.exp(-Math.pow((i + .5 - c) / 2.2, 2))).toFixed(1)); }); });
    w.addEventListener('pointerleave', () => { cancelAnimationFrame(raf); set(null); });
  }
}
ask();
})();
