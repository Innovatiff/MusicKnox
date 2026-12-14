/* DJ Services — scroll engine, nano assembly, rig */
(() => {
  'use strict';

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeIO = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);

  let vw = innerWidth, vh = innerHeight;
  let sy = scrollY, vel = 0, time = 0;

  /* ---------- headings sized to span their container ---------- */
  function fit() {
    $$('[data-fit]').forEach(el => {
      const box = el.closest('.big').clientWidth;
      el.style.fontSize = '100px';
      const w = el.getBoundingClientRect().width || 1;
      el.style.fontSize = Math.min((100 * box) / w, vh * 0.42).toFixed(2) + 'px';
    });
  }

  /* ---------- reveal on enter ---------- */
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
    });
  }, { threshold: 0.18, rootMargin: '0px 0px -6% 0px' });
  $$('[data-reveal], .big, .illo').forEach(el => io.observe(el));

  /* ---------- scroll-scrubbed elements (--p: 0 entering → 1 leaving) ---------- */
  const scrubs = $$('[data-scrub]').map(el => ({ el, top: 0, h: 1 }));
  const docTop = el => el.getBoundingClientRect().top + scrollY;

  /* ---------- hero ---------- */
  const heroCore = $('.hero__core'), streaks = $('.streaks'), heroFoot = $('.hero__foot');
  const navEl = $('.nav'), bar = $('.progress');
  function hero() {
    if (sy > vh * 1.3) return;
    const p = sy / vh;
    heroCore.style.transform = `translate3d(0,${(-p * vh * 0.12).toFixed(1)}px,0) scale(${(1 + p * 0.5).toFixed(4)})`;
    heroCore.style.opacity = clamp(1 - p * 1.5).toFixed(3);
    streaks.style.transform = `translate3d(0,${(p * vh * 0.16).toFixed(1)}px,0) scale(${(1 + p * 0.3).toFixed(4)}) rotate(${(p * 5).toFixed(2)}deg)`;
    heroFoot.style.opacity = clamp(1 - p * 3).toFixed(3);
  }

  /* ---------- marquee ---------- */
  const rows = $$('.mq__row').map(r => ({ track: $('.mq__track', r), dir: +r.dataset.dir, half: 1 }));
  function marquee() {
    rows.forEach((r, i) => {
      const v = (sy * 0.55 + time * 26) * r.dir + (i ? 300 : 0);
      const x = ((v % r.half) + r.half) % r.half;
      r.track.style.transform = `translate3d(${-x.toFixed(1)}px,0,0)`;
    });
  }

  /* ---------- wave dividers (amplitude follows scroll speed) ---------- */
  const waves = $$('.wave').map(cv => ({ cv, ctx: cv.getContext('2d'), on: false, w: 0, h: 0, amp: 0 }));
  const waveIO = new IntersectionObserver(es => es.forEach(e => {
    const w = waves.find(o => o.cv === e.target); if (w) w.on = e.isIntersecting;
  }));
  waves.forEach(w => waveIO.observe(w.cv));
  function sizeWaves() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    waves.forEach(o => {
      o.w = o.cv.clientWidth; o.h = o.cv.clientHeight;
      o.cv.width = o.w * dpr; o.cv.height = o.h * dpr;
      o.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      o.grad = o.ctx.createLinearGradient(0, 0, o.w, 0);
      o.grad.addColorStop(0, 'rgba(106,28,255,0)');
      o.grad.addColorStop(0.25, '#8a2bff');
      o.grad.addColorStop(0.5, '#ffd9ff');
      o.grad.addColorStop(0.75, '#f04bff');
      o.grad.addColorStop(1, 'rgba(106,28,255,0)');
    });
  }
  function drawWaves() {
    const want = 5 + Math.min(40, Math.abs(vel) * 0.02);
    waves.forEach(o => {
      o.amp += (want - o.amp) * 0.08;
      if (!o.on) return;
      const { ctx, w, h } = o, mid = h / 2;
      ctx.clearRect(0, 0, w, h);
      for (let pass = 0; pass < 2; pass++) {
        ctx.beginPath();
        for (let x = 0; x <= w; x += 4) {
          const u = x / w, env = Math.sin(Math.PI * u) ** 2;
          const y = mid + env * o.amp * (
            Math.sin(u * 38 + time * 3.2 + pass * 1.3) * 0.6 +
            Math.sin(u * 91 - time * 5.1) * 0.3 +
            Math.sin(u * 13 + time * 1.1 + pass) * 0.5);
          x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        }
        ctx.strokeStyle = o.grad;
        ctx.globalAlpha = pass ? 0.35 : 1;
        ctx.lineWidth = pass ? 1 : 1.6;
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    });
  }

  /* ---------- rig: platters scratch with the scroll ---------- */
  const rigEl = $('.rig');
  const rig = {
    on: false, p: 0,
    pl: $('#platterL'), pr: $('#platterR'),
    fa: $('#fadA'), fb: $('#fadB'), xf: $('#xfade'), pa: $('#pitchL'), pb: $('#pitchR'),
    vuL: $$('#vuL rect'), vuR: $$('#vuR rect'), lv: [-1, -1]
  };
  new IntersectionObserver(es => { rig.on = es[0].isIntersecting; }).observe(rigEl);
  function drawRig() {
    if (!rig.on) return;
    const a = sy * 0.42 + time * 46;
    rig.pl.setAttribute('transform', `rotate(${a.toFixed(2)} 210 190)`);
    rig.pr.setAttribute('transform', `rotate(${(-a * 0.9 + 40).toFixed(2)} 690 190)`);
    const p = rig.p;
    rig.fa.setAttribute('y', lerp(252, 150, clamp(p * 1.3)).toFixed(1));
    rig.fb.setAttribute('y', lerp(150, 252, clamp(p * 1.3)).toFixed(1));
    rig.xf.setAttribute('x', lerp(394, 490, clamp(p * 1.2 - 0.1)).toFixed(1));
    rig.pa.setAttribute('y', lerp(120, 250, p).toFixed(1));
    rig.pb.setAttribute('y', lerp(250, 120, p).toFixed(1));
    const kick = Math.min(3, Math.abs(vel) / 500);
    const l0 = Math.round(3 + 5 * Math.abs(Math.sin(time * 5.3) * Math.sin(time * 1.7 + 1)) + kick);
    const l1 = Math.round(3 + 5 * Math.abs(Math.sin(time * 4.7 + 2) * Math.sin(time * 2.1)) + kick);
    [[rig.vuL, l0], [rig.vuR, l1]].forEach(([rects, lv], i) => {
      if (rig.lv[i] === lv) return;
      rig.lv[i] = lv;
      rects.forEach((r, j) => r.classList.toggle('on', j < lv));
    });
  }

  /* =====================================================================
     NANO ASSEMBLY — hex cells that fly out of the dust and lock into shape,
     scrubbed by scroll. Shapes are rasterised offscreen, then sampled on a
     hexagonal lattice so every form is built from the same cell.
     ===================================================================== */
  const nano = (() => {
    const sec = $('#signal'), cv = $('.nano__canvas'), ctx = cv.getContext('2d');
    const gcv = $('.nano__glow'), gctx = gcv.getContext('2d');
    const steps = $$('.nano__step'), ticks = $$('.nano__tick');
    const countEl = $('.nano__count b'), totalEl = $('.nano__count em'), frameEl = $('.nano__frame');
    const S = 512;
    const TR = [[0.03, 0.18], [0.27, 0.42], [0.51, 0.66], [0.75, 0.9]];
    const HX = [], HY = [];
    for (let i = 0; i < 6; i++) { const a = (Math.PI / 180) * (60 * i - 90); HX.push(Math.cos(a)); HY.push(Math.sin(a)); }

    let N = 0, W = 0, H = 0, cx = 0, cy = 0, size = 1, top = 0, span = 1;
    let on = false, stage = -1, lastCount = -1, lastCountAt = 0, grad = null;
    let ux, uy, ph, dl, curl;
    const T = [null]; // T[k] for k = 1..4 : { x, y, has, b, r }
    let px = 0, py = 0;

    function rng(seed) {
      return () => { seed |= 0; seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    }
    const rr = (c, x, y, w, h, r) => { c.beginPath(); c.roundRect ? c.roundRect(x, y, w, h, r) : c.rect(x, y, w, h); c.fill(); };

    const EQ_H = [0.1, 0.2, 0.34, 0.5, 0.7, 0.92, 0.7, 0.5, 0.34, 0.2, 0.1], EQ_X0 = 46, EQ_P = 42, EQ_W = 30;
    const SHAPES = [
      { min: 6.5, draw(c) { // equaliser
        EQ_H.forEach((h, i) => rr(c, EQ_X0 + i * EQ_P - EQ_W / 2, S / 2 - (h * S) / 2, EQ_W, h * S, EQ_W / 2));
      } },
      { min: 7, draw(c) { // record
        [[250, 212], [200, 166], [154, 122], [108, 62]].forEach(([o, i]) => {
          c.beginPath(); c.arc(S / 2, S / 2, (o + i) / 2, 0, Math.PI * 2); c.lineWidth = o - i; c.stroke();
        });
        c.beginPath(); c.arc(S / 2, S / 2, 20, 0, Math.PI * 2); c.fill();
      } },
      { min: 6.5, draw(c) { // headphones
        c.lineWidth = 42; c.lineCap = 'butt';
        c.beginPath(); c.arc(S / 2, 262, 182, Math.PI, 0); c.stroke();
        rr(c, 30, 250, 88, 196, 32); rr(c, S - 118, 250, 88, 196, 32);
        rr(c, 128, 284, 26, 128, 11); rr(c, S - 154, 284, 26, 128, 11);
      } },
      { min: 5.5, draw(c) { // DJ mark + orbit
        c.save(); c.translate(S / 2, S / 2); c.rotate(-0.19);
        c.lineWidth = 9;
        c.beginPath(); c.ellipse(0, 0, 250, 92, 0, Math.PI * 0.55, Math.PI * 1.12); c.stroke();
        c.beginPath(); c.ellipse(0, 0, 250, 92, 0, Math.PI * 1.55, Math.PI * 2.12); c.stroke();
        c.restore();
        c.save(); c.transform(1, 0, -0.287, 1, 59.5, 181);
        c.lineWidth = 36; c.lineJoin = 'miter';
        c.stroke(new Path2D('M0 18H168Q214 18 214 62V88Q214 132 168 132H18V64'));
        c.stroke(new Path2D('M276 18H418V88Q418 132 372 132H250'));
        c.restore();
      } }
    ];

    function sample(data, sp) {
      const pts = [], rowH = sp * 0.866;
      let row = 0;
      for (let y = sp / 2; y < S; y += rowH, row++) {
        for (let x = sp / 2 + (row % 2 ? sp / 2 : 0); x < S; x += sp) {
          if (data[(((y | 0) * S + (x | 0)) << 2) + 3] > 120) pts.push(x / S - 0.5, y / S - 0.5);
        }
      }
      return pts;
    }

    function build() {
      N = innerWidth < 700 ? 1500 : 2600;
      const rnd = rng(7);
      ux = new Float32Array(N); uy = new Float32Array(N); ph = new Float32Array(N); dl = new Float32Array(N); curl = new Float32Array(N);
      for (let i = 0; i < N; i++) {
        ux[i] = rnd() * 1.1 - 0.05; uy[i] = rnd() * 1.1 - 0.05;
        ph[i] = rnd() * 6.283; dl[i] = rnd(); curl[i] = (rnd() - 0.5) * 0.7;
      }
      const oc = document.createElement('canvas'); oc.width = oc.height = S;
      const c = oc.getContext('2d', { willReadFrequently: true });
      SHAPES.forEach((sh, k) => {
        c.clearRect(0, 0, S, S); c.fillStyle = c.strokeStyle = '#fff';
        sh.draw(c);
        const data = c.getImageData(0, 0, S, S).data;
        let sp = sh.min, pts = sample(data, sp);
        while (pts.length / 2 > N * 0.9) { sp += 0.25; pts = sample(data, sp); }
        const m = pts.length / 2;
        // shuffle which particle owns which lattice cell
        const order = new Uint32Array(N); for (let i = 0; i < N; i++) order[i] = i;
        for (let i = N - 1; i > 0; i--) { const j = (rnd() * (i + 1)) | 0; const t = order[i]; order[i] = order[j]; order[j] = t; }
        const o = { x: new Float32Array(N), y: new Float32Array(N), has: new Uint8Array(N), b: new Int8Array(N), r: (sp / S) * 0.5, n: m };
        for (let j = 0; j < m; j++) {
          const i = order[j];
          o.x[i] = pts[j * 2]; o.y[i] = pts[j * 2 + 1]; o.has[i] = 1;
          if (k === 0) o.b[i] = Math.round(((o.x[i] + 0.5) * S - EQ_X0) / EQ_P);
        }
        T[k + 1] = o;
      });
      totalEl.textContent = String(N).padStart(4, '0');
    }

    function measure() {
      const dpr = Math.min(devicePixelRatio || 1, 2);
      W = cv.clientWidth; H = cv.clientHeight;
      cv.width = W * dpr; cv.height = H * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      gcv.width = Math.ceil(W / 6); gcv.height = Math.ceil(H / 6);
      gctx.setTransform(1 / 6, 0, 0, 1 / 6, 0, 0);
      if ('filter' in gctx) gctx.filter = 'blur(2.4px)';   // blurred while tiny, then upscaled
      else gcv.classList.add('css-blur');
      top = docTop(sec); span = Math.max(1, sec.offsetHeight - H);
      if (W >= 900) { size = Math.min(W * 0.42, H * 0.68); cx = W * 0.7; cy = H * 0.52; }
      else { size = Math.min(W * 0.86, H * 0.44); cx = W * 0.5; cy = H * 0.36; }
      grad = ctx.createLinearGradient(cx - size / 2, cy - size / 2, cx + size / 2, cy + size / 2);
      grad.addColorStop(0, '#ffe3ff'); grad.addColorStop(0.35, '#c462ff'); grad.addColorStop(0.7, '#8a2bff'); grad.addColorStop(1, '#5a1cff');
      const m = size * 0.54;
      Object.assign(frameEl.style, { left: cx - m + 'px', top: cy - m + 'px', width: m * 2 + 'px', height: m * 2 + 'px' });
    }

    // position of particle i at stage k → px, py ; returns true when it has a cell there
    function pos(k, i) {
      if (k === 0 || !T[k].has[i]) {
        px = ux[i] * W + Math.sin(time * 0.3 + ph[i]) * 16;
        py = uy[i] * H + Math.cos(time * 0.24 + ph[i] * 1.7) * 16;
        return false;
      }
      const o = T[k];
      let x = o.x[i], y = o.y[i];
      if (k === 1) { const b = o.b[i]; y *= 0.74 + 0.26 * Math.sin(time * (2.2 + (b % 4) * 0.6) + b * 1.9); }
      else if (k === 2) { const a = time * 0.35, c = Math.cos(a), s = Math.sin(a), t = x * c - y * s; y = x * s + y * c; x = t; }
      else if (k === 3) { const s = 1 + 0.022 * Math.sin(time * 4.2); x *= s; y *= s; }
      px = cx + x * size; py = cy + y * size;
      return true;
    }

    function hex(p, x, y, r) {
      p.moveTo(x + HX[0] * r, y + HY[0] * r);
      for (let j = 1; j < 6; j++) p.lineTo(x + HX[j] * r, y + HY[j] * r); // fill() closes each cell
    }

    function draw(now) {
      if (!on || !N) return;
      const p = clamp((sy - top) / span);
      let k = 4, t = 0;
      for (let j = 0; j < 4; j++) {
        if (p < TR[j][0]) { k = j; t = 0; break; }
        if (p <= TR[j][1]) { k = j; t = (p - TR[j][0]) / (TR[j][1] - TR[j][0]); break; }
      }
      const st = t > 0.5 ? k + 1 : k;
      if (st !== stage) {
        stage = st;
        steps.forEach((el, i) => { el.classList.toggle('is-on', i === st); el.classList.toggle('is-past', i < st); });
        ticks.forEach((el, i) => el.classList.toggle('is-on', i === st));
      }

      const rA = (k ? T[k].r : T[1].r) * size, rB = t > 0 ? T[k + 1].r * size : rA;
      const rLock = lerp(rA, rB, easeIO(t)) * 1.08;

      const dust = new Path2D(), move = new Path2D(), lock = new Path2D(), flash = new Path2D();
      let locked = 0;

      for (let i = 0; i < N; i++) {
        const hasA = pos(k, i), ax = px, ay = py;
        if (t === 0) {
          if (hasA) {
            locked++;
            hex(Math.sin(ax * 0.012 + ay * 0.008 - time * 1.6) > 0.985 ? flash : lock, ax, ay, rLock);
          } else dust.rect(ax, ay, 1.6, 1.6);
          continue;
        }
        const hasB = pos(k + 1, i), bx = px, by = py;
        if (!hasA && !hasB) { dust.rect(ax, ay, 1.6, 1.6); continue; }
        const e = easeIO(clamp((t - dl[i] * 0.45) / 0.55));
        const dx = bx - ax, dy = by - ay, arc = Math.sin(Math.PI * e) * curl[i];
        const x = ax + dx * e - dy * arc, y = ay + dy * e + dx * arc;
        if (hasB && e > 0.995) { locked++; hex(lock, x, y, rLock); }
        else if (hasA && e < 0.004) { locked++; hex(lock, x, y, rLock); }
        else if (hasB && e > 0.93) hex(flash, x, y, rLock);
        else hex(move, x, y, Math.max(1.4, rLock * (hasB ? 0.45 + 0.4 * e : 0.85 - 0.5 * e)));
      }

      ctx.clearRect(0, 0, W, H);
      ctx.fillStyle = 'rgba(170,130,240,.38)'; ctx.fill(dust);
      ctx.fillStyle = 'rgba(176,112,255,.72)'; ctx.fill(move);
      ctx.fillStyle = grad; ctx.fill(lock);
      ctx.fillStyle = '#fff'; ctx.fill(flash);

      // glow: the same cells on a small, blurred layer stretched under the sharp one
      gctx.clearRect(0, 0, W, H);
      gctx.fillStyle = '#8a2bff'; gctx.fill(lock);
      gctx.fillStyle = '#f3d9ff'; gctx.fill(flash);

      if (locked !== lastCount && now - lastCountAt > 90) {
        lastCount = locked; lastCountAt = now;
        countEl.textContent = String(locked).padStart(4, '0');
      }
    }

    new IntersectionObserver(es => { on = es[0].isIntersecting; }).observe(sec);
    return { build, measure, draw };
  })();

  /* ---------- layout ---------- */
  function measure() {
    vw = innerWidth; vh = innerHeight;
    fit();
    scrubs.forEach(o => { o.top = docTop(o.el); o.h = o.el.offsetHeight; });
    rows.forEach(r => { r.half = r.track.scrollWidth / 2 || 1; });
    sizeWaves();
    nano.measure();
  }

  /* ---------- frame loop ---------- */
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (!reduce) time += dt;
    const target = scrollY, prev = sy;
    sy = reduce ? target : sy + (target - sy) * (1 - Math.exp(-dt * 10));
    if (Math.abs(target - sy) < 0.1) sy = target;
    vel = (sy - prev) / Math.max(dt, 0.001);

    bar.style.transform = `scaleX(${clamp(sy / Math.max(1, document.documentElement.scrollHeight - vh)).toFixed(4)})`;
    navEl.classList.toggle('is-stuck', sy > 40);

    scrubs.forEach(o => {
      const p = clamp((sy + vh - o.top) / (vh + o.h));
      if (Math.abs(p - (o.p ?? -1)) > 0.0005) { o.p = p; o.el.style.setProperty('--p', p.toFixed(4)); }
      if (o.el === rigEl) rig.p = p;
    });

    hero(); marquee(); drawWaves(); drawRig(); nano.draw(now);
    requestAnimationFrame(frame);
  }

  /* ---------- boot ---------- */
  let nanoWide = innerWidth >= 700;
  nano.build();
  measure();
  let rt;
  addEventListener('resize', () => {
    clearTimeout(rt);
    rt = setTimeout(() => {
      if ((innerWidth >= 700) !== nanoWide) { nanoWide = innerWidth >= 700; nano.build(); }
      measure();
    }, 120);
  });
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(measure);
  addEventListener('load', measure);
  requestAnimationFrame(frame);
})();
