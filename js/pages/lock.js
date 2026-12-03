/* ==========================================================
   暗号：第一次随手画个图案、画两遍记住；以后每次进来画一遍，像六成就开门
   图案只存在这台设备上（ink-lock-v1），不上传
   ========================================================== */
(function (INK) {
  const { $, buzz, anim, ease, store } = INK.u;
  const load = () => store.get('lock-v1', null), save = v => store.set('lock-v1', v), clear = () => store.del('lock-v1');

  /* ———————— 认图案：形状像不像（大小、位置不管，正着反着画都认，歪 ±15° 也认） ———————— */
  const N = 64, HALF = 0.5, PASS = 0.6;   // HALF 越小越严；PASS = 像几成算对
  const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  function resample(pts) {
    let L = 0; for (let i = 1; i < pts.length; i++) L += dist(pts[i - 1], pts[i]);
    const I = L / (N - 1), out = [pts[0].slice()]; let D = 0; const p = pts.map(q => q.slice());
    for (let i = 1; i < p.length; i++) {
      const d = dist(p[i - 1], p[i]);
      if (D + d >= I && d > 0) { const t = (I - D) / d, q = [p[i - 1][0] + t * (p[i][0] - p[i - 1][0]), p[i - 1][1] + t * (p[i][1] - p[i - 1][1])]; out.push(q); p.splice(i, 0, q); D = 0; }
      else D += d;
    }
    while (out.length < N) out.push(p[p.length - 1].slice());
    return out.slice(0, N);
  }
  function normalize(pts) {
    const r = resample(pts); let cx = 0, cy = 0; r.forEach(q => { cx += q[0]; cy += q[1]; }); cx /= N; cy /= N;
    let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    r.forEach(q => { minX = Math.min(minX, q[0]); maxX = Math.max(maxX, q[0]); minY = Math.min(minY, q[1]); maxY = Math.max(maxY, q[1]); });
    const s = Math.max(maxX - minX, maxY - minY) || 1;
    return r.map(q => [(q[0] - cx) / s, (q[1] - cy) / s]);
  }
  const rot = (pts, a) => { const c = Math.cos(a), s = Math.sin(a); return pts.map(q => [q[0] * c - q[1] * s, q[0] * s + q[1] * c]); };
  const pathDist = (a, b) => { let d = 0; for (let i = 0; i < N; i++) d += dist(a[i], b[i]); return d / N; };
  function similarity(a, b) {
    let best = Infinity;
    for (const cand of [a, a.slice().reverse()]) for (let deg = -15; deg <= 15; deg += 3) best = Math.min(best, pathDist(rot(cand, deg * Math.PI / 180), b));
    return Math.max(0, 1 - best / HALF);
  }

  /* ———————— 画板：墨迹，快的地方细、慢的地方粗，边缘有一点晕 ———————— */
  const lock = $('lock'), pad = $('pad'), cv = $('cv'), ctx = cv.getContext('2d');
  let W = 0, H = 0, dpr = 1, strokes = [], cur = null, timer = null, busy = false;
  let fade = 1, glow = 0, particles = null;
  function size() { const r = pad.getBoundingClientRect(); dpr = Math.min(3, window.devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * dpr; cv.height = H * dpr; ctx.setTransform(dpr, 0, 0, dpr, 0, 0); }
  window.addEventListener('resize', size); size();
  function drawStroke(s) {
    if (s.length < 2) { if (s.length === 1) { ctx.beginPath(); ctx.arc(s[0].x, s[0].y, 2.6, 0, 7); ctx.fill(); } return; }
    for (let i = 1; i < s.length; i++) {
      const a = s[i - 1], b = s[i], m = i < s.length - 1 ? { x: (b.x + s[i + 1].x) / 2, y: (b.y + s[i + 1].y) / 2 } : b;
      const sp = Math.hypot(b.x - a.x, b.y - a.y) / Math.max(8, b.t - a.t);
      ctx.lineWidth = b.w = (b.w || a.w || 4.6) * .7 + Math.max(2, 6.2 - sp * 3.2) * .3;
      ctx.beginPath(); ctx.moveTo(i === 1 ? a.x : (a.x + b.x) / 2, i === 1 ? a.y : (a.y + b.y) / 2); ctx.quadraticCurveTo(b.x, b.y, m.x, m.y); ctx.stroke();
    }
  }
  function render() {
    const G = glow ? getComputedStyle(document.documentElement).getPropertyValue('--glow-rgb').split(',').map(Number) : [];
    ctx.clearRect(0, 0, W, H); ctx.lineCap = ctx.lineJoin = 'round';
    if (particles) particles.forEach(p => { ctx.globalAlpha = Math.max(0, p.a); ctx.fillStyle = '#24232b'; ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, 7); ctx.fill(); });
    else {
      ctx.globalAlpha = fade;
      ctx.strokeStyle = ctx.fillStyle = glow ? `rgb(${[36, 35, 43].map((c, i) => c + glow * (G[i] - c))})` : '#24232b';
      ctx.shadowColor = glow ? `rgba(${G},${.9 * glow})` : 'rgba(36,35,43,.28)';
      ctx.shadowBlur = glow ? 6 + 18 * glow : 3;
      strokes.forEach(s => drawStroke(s.map(p => Object.assign({}, p))));
      ctx.shadowBlur = 0;
    }
    ctx.globalAlpha = 1;
  }
  const at = e => { const r = cv.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top, t: performance.now() }; };
  pad.addEventListener('pointerdown', e => {
    if (busy) return; e.preventDefault(); clearTimeout(timer); pad.setPointerCapture(e.pointerId); pad.classList.add('touched');
    if (particles || fade < 1) { strokes = []; particles = null; fade = 1; }
    cur = [at(e)]; strokes.push(cur); render(); scoreEl.textContent = '';
  });
  pad.addEventListener('pointermove', e => {
    if (!cur) return; const evs = e.getCoalescedEvents ? e.getCoalescedEvents() : [e];
    evs.forEach(ev => { const p = at(ev), l = cur[cur.length - 1]; if (Math.hypot(p.x - l.x, p.y - l.y) > 1.5) cur.push(p); }); render();
  });
  const up = () => { if (!cur) return; cur = null; clearTimeout(timer); timer = setTimeout(done, 650); };   // 停笔 0.65 秒算画完（可以画好几笔）
  pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);

  /* ———————— 流程：设两遍 → 解锁 ———————— */
  const titleEl = $('title'), subEl = $('sub'), scoreEl = $('score'), forget = $('forget'), dots = $('dots').children;
  let mode = 'set1', first = null;
  function setMode(m) {
    mode = m;
    const T = { set1: ['给我们定个暗号', '画什么都行，我会记住它的样子', '重新画'], set2: ['再画一遍', '让我记牢一点', '重新画'], unlock: ['画给我看', '我认得你的笔迹', '忘了暗号'] }[m];
    titleEl.textContent = T[0]; subEl.textContent = T[1]; forget.textContent = T[2];
    dots[0].classList.toggle('on', m !== 'set1'); dots[1].classList.toggle('on', m === 'unlock');
    $('dots').hidden = m === 'unlock';
  }
  const pts = () => strokes.flat().map(p => [p.x, p.y]);
  function enough() { const p = pts(); if (p.length < 6) return false; let L = 0; for (let i = 1; i < p.length; i++) L += dist(p[i - 1], p[i]); return L > 60; }
  function done() {
    if (!enough()) { scoreEl.textContent = '再画大一点'; dissolve(); return; }
    const shape = normalize(pts());
    if (mode === 'set1') { first = shape; fadeOut(() => setMode('set2')); buzz(15); return; }
    if (mode === 'set2') {
      const s = similarity(shape, first);
      if (s >= PASS) { save({ t: [first, shape] }); scoreEl.textContent = '记住了，下次画给我看'; buzz([20, 40, 20]); shine(() => { setMode('unlock'); scoreEl.textContent = ''; }); }
      else { scoreEl.textContent = '两次不太一样，重新来一遍'; fail(); first = null; setTimeout(() => setMode('set1'), 500); }
      return;
    }
    const saved = load(); if (!saved) { setMode('set1'); return; }
    const s = Math.max(...saved.t.map(t => similarity(shape, t)));
    if (s >= PASS) { scoreEl.textContent = '是你。'; buzz(25); unlock(); }
    else { scoreEl.textContent = `好像不是这一笔 · ${Math.round(s * 100)}%`; fail(); }
  }

  /* ———————— 动效 ———————— */
  function fadeOut(cb) { busy = true; anim(380, k => { fade = 1 - k; render(); }, () => { strokes = []; fade = 1; render(); busy = false; cb && cb(); }); }
  function shine(cb) { busy = true; anim(420, k => { glow = Math.sin(k * Math.PI); render(); }, () => { glow = 0; fadeOut(cb); }); }
  function dissolve() {   // 墨迹散成颗粒飘走
    busy = true; const all = strokes.flat();
    particles = all.filter((_, i) => i % 2 === 0).map(p => ({ x: p.x, y: p.y, vx: (Math.random() - .5) * 1.6, vy: -Math.random() * 1.4 - .2, r: 1 + Math.random() * 1.8, a: .9 }));
    anim(620, k => { particles.forEach(p => { p.x += p.vx; p.y += p.vy; p.a = .9 * (1 - k); }); render(); }, () => { particles = null; strokes = []; render(); busy = false; });
  }
  function fail() { pad.classList.remove('shake'); void pad.offsetWidth; pad.classList.add('shake'); buzz([40, 60, 40]); dissolve(); }
  function unlock() {
    busy = true;
    anim(380, k => { glow = Math.min(1, k * 1.6); render(); }, () => {
      // 墨迹收成一个光点，飞进他的头像
      const all = strokes.flat(); let cx = 0, cy = 0; all.forEach(p => { cx += p.x; cy += p.y; }); cx /= all.length; cy /= all.length;
      const src = all.map(p => ({ x: p.x, y: p.y }));
      anim(420, k => { const e = ease(k); strokes = [src.map(p => ({ x: p.x + (cx - p.x) * e, y: p.y + (cy - p.y) * e, t: 0, w: 4 * (1 - e) + .5 }))]; fade = 1 - e * .6; render(); }, () => {
        strokes = []; fade = 1; glow = 0; render();
        const box = document.querySelector('.app'), app = box.getBoundingClientRect(), pr = pad.getBoundingClientRect(), av = $('lockAv').getBoundingClientRect();
        const sp = document.createElement('div'); sp.className = 'spark'; box.appendChild(sp);
        const x0 = pr.left - app.left + cx, y0 = pr.top - app.top + cy, x1 = av.left - app.left + av.width / 2, y1 = av.top - app.top + av.height / 2;
        anim(520, k => { const e = ease(k), arc = Math.sin(k * Math.PI) * 60; sp.style.left = (x0 + (x1 - x0) * e + arc * .4) + 'px'; sp.style.top = (y0 + (y1 - y0) * e - arc) + 'px'; sp.style.transform = `scale(${1 - k * .4})`; }, () => {
          sp.remove(); const a = $('lockAv'); a.classList.remove('pulse'); void a.offsetWidth; a.classList.add('pulse'); buzz(20);
          setTimeout(() => { lock.classList.add('leave'); setTimeout(() => { lock.hidden = true; lock.classList.remove('leave'); busy = false; INK.app.afterUnlock(); }, 520); }, 380);
        });
      });
    });
  }
  forget.addEventListener('click', () => {
    if (mode === 'unlock') { clear(); first = null; setMode('set1'); scoreEl.textContent = '清掉了，重新定一个'; }
    else { first = null; setMode('set1'); scoreEl.textContent = ''; }
    strokes = []; particles = null; render(); pad.classList.remove('touched');
  });

  /* 回到 App 时再画一遍（离开超过 5 秒才算；设置里能关，存 ink-lock-on） */
  const lockOn = () => { const v = store.get('lock-on', true); return v !== false && v !== 0; };
  function relock(change) {   // change = 换一个暗号（旧的留到新的画好）
    busy = false; particles = null; fade = 1; glow = 0; strokes = []; clearTimeout(timer);
    lock.hidden = false; setMode(load() && !change ? 'unlock' : 'set1'); scoreEl.textContent = ''; render(); pad.classList.remove('touched');
    lock.style.animation = 'drop .6s var(--spring) both'; setTimeout(() => { lock.style.animation = ''; }, 650); size();
  }
  let leftAt = 0;
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) { leftAt = Date.now(); return; }
    if (lock.hidden && lockOn() && load() && Date.now() - leftAt > 5000) INK.app.relock();
  });

  setMode(load() ? 'unlock' : 'set1');
  INK.lock = { relock, lockOn, setLockOn: v => store.set('lock-on', !!v), hasPattern: () => !!load(), similarity, normalize, strokes: () => strokes };
})(window.INK);
