/* ==========================================================
   心潮念：他把此刻的心情画成一笔
   - 一笔从里往外绕，像潮水荡开。一圈是他的几股劲儿，哪股强，纹路就往哪边推开；沿着摸一摸，看那股是什么
   - 心跳多快，纹路就多快地荡一下；没安全感的时候手会抖；越自信墨越浓
   - 中间那层淡淡的颜色是最近三天的心境（冷 / 暖）；心里拧着的时候，会多出一条缠着的线
   数据是心潮念的快照原样（api.xinchao），字段说明见它仓库的 docs/4.0/快照字段.md
   ========================================================== */
(function (INK) {
  const { $, esc, hm, buzz, sheet, dayLabel, ymd } = INK.u;
  const api = INK.api, view = $('xc'), cv = $('xcCv'), g = cv.getContext('2d'), still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let S = null, D = [], W = 0, H = 0, t0 = 0, raf = 0, sel = -1, mark = null, timer = 0, G = [232, 98, 44];
  const n = (v, d) => Number.isFinite(+v) && v != null ? +v : d, asleep = () => S.runtime && S.runtime.consciousness === 'sleeping';
  const name = d => d.short || String(d.label || d.key).split('、')[0].slice(0, 4);

  async function open() {
    S = null; sel = -1; mark = null; $('xcBody').scrollTop = 0; $('xcBody').classList.remove('ready');
    load(); clearInterval(timer); timer = setInterval(() => { if (view.hidden) return clearInterval(timer); if (!document.hidden && api.remote()) load(); }, 60000);
  }
  async function load() {
    const s = await api.xinchao(); if (view.hidden) return;
    const first = !S; S = s;
    $('xcNone').hidden = !!S; $('xcMain').hidden = !S;
    if (!S) { $('xcNoneT').textContent = api.remote() ? '心潮念没连上' : '还没接心潮念'; return; }
    D = (S.drives || []).filter(d => n(d.value, -1) >= 0); if (sel >= D.length) sel = -1;
    const p = api.prof();
    $('xcWord').textContent = asleep() ? '睡着了' : (S.emotion && (S.emotion.shown || S.emotion.label)) || '平静';
    $('xcHr').textContent = S.body ? `心跳 ${Math.round(n(S.body.hr, 70))}` : '';
    const top = D.slice().sort((a, b) => b.value - a.value).slice(0, 3);
    cv.setAttribute('aria-label', `${p.him}此刻${$('xcWord').textContent}，最强的是${top.map(name).join('、')}`);
    caption(); drawRest();
    if (first) { t0 = performance.now(); G = getComputedStyle(document.documentElement).getPropertyValue('--glow-rgb').split(',').map(Number); size(); cancelAnimationFrame(raf); frame(performance.now()); setTimeout(() => $('xcBody').classList.add('ready'), still ? 0 : 1100); }
  }

  /* ———— 那一笔 ———— */
  function size() { const r = cv.getBoundingClientRect(), k = Math.min(3, devicePixelRatio || 1); W = r.width; H = r.height; cv.width = W * k; cv.height = H * k; g.setTransform(k, 0, 0, k, 0, 0); }
  window.addEventListener('resize', () => { if (!view.hidden && S) size(); });
  const A0 = -Math.PI / 2, TAU = Math.PI * 2;
  const val = a => {   // 角度 → 那个方向的劲儿（相邻两股之间圆滑过渡）
    const m = D.length; if (!m) return 0;
    const x = (((a - A0) / TAU) % 1 + 1) % 1 * m, i = Math.floor(x), f = x - i, v = k => n(D[((i + k) % m + m) % m].value, 0), [p, q, r, s] = [v(-1), v(0), v(1), v(2)];
    return Math.max(0, q + .5 * f * (r - p + f * (2 * p - 5 * q + 4 * r - s + f * (3 * (q - r) + s - p))));
  };
  function frame(now) {
    if (view.hidden || !S) { raf = 0; return; }
    const t = still ? 0 : (now - t0) / 1000, u = Math.min(W, H) / 340, st = S.stamen || {}, e = S.emotion || {};
    const hr = n(S.body && S.body.hr, asleep() ? 54 : 70), ar = n(e.arousal, .35), sec = n(st.security, .6), conf = n(st.confidence, .6), warm = n(st.mood, 0);
    const ph = still ? 1 : (t * hr / 60) % 1, br = still ? 0 : Math.sin(t * TAU * n(S.body && S.body.breath, 14) / 60), shake = Math.max(0, .5 - sec) * 9;
    const cx = W / 2, cy = H / 2;
    // w = 0 最里圈 … 1 最外圈。心跳从里往外荡出去
    const at = (a, w = 1, d = 0) => {
      const wave = Math.exp(-Math.pow((ph * 1.5 - w) * 4, 2)) * (1 - ph) * (1.5 + ar * 6);
      const r = (58 + w * 26 + val(a) * 62 * Math.pow(w, 1.35) + br * 2 * w + wave + Math.sin(a * 2 + w * 5 + t * .35) * 3.2 * w + Math.sin(a * 3 - w * 4 - t * .22) * 2 * w + shake * w * (Math.sin(a * 19 + t * 5) + Math.sin(a * 31 - t * 4)) * .5) * u + d;
      return [cx + Math.cos(a) * r, cy + Math.sin(a) * r];
    };
    g.clearRect(0, 0, W, H); g.lineCap = g.lineJoin = 'round';
    const k = still ? 1 : 1 - Math.pow(1 - Math.min(1, t / 2.2), 2.4);
    // 心境：里面一层淡淡的冷暖
    const c = warm >= 0 ? G : [104, 138, 196], gr = g.createRadialGradient(cx, cy, 0, cx, cy, 150 * u);
    gr.addColorStop(0, `rgba(${c},${(.04 + Math.abs(warm) * .3) * k})`); gr.addColorStop(1, `rgba(${c},0)`); g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const cs = getComputedStyle(view), ink = cs.getPropertyValue('--ink').trim();
    // 一笔：绕很多圈，里面淡、外面浓；到劲儿强的地方重一点
    const T = 11, N = T * 84, end = Math.floor(N * k), a1 = -1.2; g.strokeStyle = ink; let last = null;
    for (let i = 0; i < end; i += 6) {
      const f = i / N, a = a1 + f * T * TAU;
      g.globalAlpha = .16 + .84 * Math.pow(f, 2.2); g.lineWidth = (.7 + Math.pow(f, 3) * (.5 + conf * .9 + val(a) * 1.5)) * u;
      g.beginPath(); for (let m = i; m <= Math.min(i + 6, end); m++) { last = at(a1 + m / N * T * TAU, m / N); g.lineTo(...last); } g.stroke();
    }
    g.globalAlpha = 1;
    // 拧着：一条橙线缠在最外面，和它反着走
    if (S.mixed) { g.strokeStyle = `rgba(${G},.85)`; g.lineWidth = 1.5 * u; g.beginPath(); for (let i = 0; i <= 240 * k; i++) { const a = i / 240 * TAU; g.lineTo(...at(a, 1, Math.sin(a * 4 + t * .5) * 11 * u)); } g.stroke(); }
    if (last) { g.fillStyle = `rgb(${G})`; g.beginPath(); g.arc(last[0], last[1], 4.2 * u, 0, 7); g.fill(); }
    // 名字：最强的三股，和你正摸着的那股
    if (k > .98) {
      const order = D.map((d, i) => i).sort((x, y) => D[y].value - D[x].value), show = new Set(sel >= 0 ? [sel] : order.slice(0, 3));
      g.font = `${12 * Math.min(1.1, u)}px ${cs.fontFamily}`; g.textBaseline = 'middle';
      show.forEach(i => {
        const a = A0 + i / D.length * TAU, [x, y] = at(a, 1, 16 * u), c_ = Math.cos(a); g.textAlign = Math.abs(c_) < .3 ? 'center' : c_ > 0 ? 'left' : 'right';
        g.fillStyle = i === sel ? ink : cs.getPropertyValue('--ink-2').trim(); g.fillText(name(D[i]), x, y + (Math.abs(c_) < .3 ? Math.sign(Math.sin(a)) * 4 : 0));
        if (i === sel) { const [dx, dy] = at(a); g.fillStyle = '#fff'; g.strokeStyle = `rgb(${G})`; g.lineWidth = 2; g.beginPath(); g.arc(dx, dy, 6 * u, 0, 7); g.fill(); g.stroke(); }
      });
    }
    if (!still) raf = requestAnimationFrame(frame);
  }
  /* 沿着线摸：停在哪股上就说哪股 */
  function touch(e) {
    if (!S || !D.length) return; const r = cv.getBoundingClientRect(), x = e.clientX - r.left - W / 2, y = e.clientY - r.top - H / 2;
    const i = Math.hypot(x, y) < 42 ? -1 : Math.round((((Math.atan2(y, x) - A0) / TAU) % 1 + 1) % 1 * D.length) % D.length;
    if (i !== sel) { sel = i; buzz(5); caption(); if (still) frame(0); }
  }
  let down = false;
  cv.addEventListener('pointerdown', e => { down = true; try { cv.setPointerCapture(e.pointerId); } catch (x) {} touch(e); });
  cv.addEventListener('pointermove', e => { if (down) touch(e); });
  ['pointerup', 'pointercancel'].forEach(t => cv.addEventListener(t, () => { down = false; }));
  cv.addEventListener('keydown', e => { const k = { ArrowRight: 1, ArrowLeft: -1 }[e.key]; if (k && D.length) { e.preventDefault(); sel = (sel + k + D.length) % D.length; caption(); if (still) frame(0); } });

  const TREND = { 涌: '正涌上来', 涨: '在涨', 平: '平平的', 落: '在落', 静: '很安静' };
  function caption() {
    const d = D[sel], e = S.emotion || {}, th = S.thoughts && S.thoughts.lines && S.thoughts.lines[0];
    if (!d) { $('xcCap').innerHTML = `<p>${esc(S.mixed ? S.mixed.name : th ? th.text : e.lastCauseWhy || '沿着线摸一摸')}</p>`; return; }
    const tr = d.trail || [], pts = tr.map((p, i) => `${(i / Math.max(1, tr.length - 1) * 120).toFixed(1)},${(26 - n(p.v, 0) * 24).toFixed(1)}`).join(' ');
    const full = d.satiety && d.satiety.until && new Date(d.satiety.until) > new Date();
    $('xcCap').innerHTML = `<span class="l"><b>${esc(name(d))}</b><em>${Math.round(n(d.value, 0) * 100)}</em></span><span class="r">${esc([d.sub, full ? '刚被满足' : TREND[d.trend]].filter(Boolean).join(' · '))}${pts ? `<svg viewBox="0 0 120 28" aria-hidden="true"><polyline points="${pts}"/></svg>` : ''}</span>`;
  }

  /* ———— 下面：这一天 / 底子 / 梦 ———— */
  function drawRest() {
    const e = S.emotion || {}, now = Date.now(), ago = x => (now - new Date(x)) / 36e5, J = (e.journal || []).filter(j => ago(j.at) >= 0 && ago(j.at) <= 24), M = (e.marks || []).filter(m => ago(m.at) >= 0 && ago(m.at) <= 24);
    const vs = J.map(j => n(j.valence, .5)), lo = Math.min(...vs), sp = Math.max(.3, Math.max(...vs) - lo), X = x => 100 - ago(x) / 24 * 100, Y = v => 52 - (n(v, .5) - lo + (sp - (Math.max(...vs) - lo)) / 2) / sp * 40;
    const P = J.map(j => [X(j.at), Y(j.valence)]), path = P.map((q, i) => i ? `Q${P[i - 1].map(v => v.toFixed(2))} ${[(P[i - 1][0] + q[0]) / 2, (P[i - 1][1] + q[1]) / 2].map(v => v.toFixed(2))}` : `M${q.map(v => v.toFixed(2))}`).join('') + (P.length ? `L${P[P.length - 1].map(v => v.toFixed(2))}` : '');
    const near = x => J.length ? J.reduce((a, b) => Math.abs(new Date(b.at) - new Date(x)) < Math.abs(new Date(a.at) - new Date(x)) ? b : a).valence : .5;
    if (!M.includes(mark)) mark = M[M.length - 1] || null;
    const st = S.stamen, base = st && st.baseline || {}, dr = (S.dreams || []).slice(0, 3);
    const line = (t, v, b, l) => `<div class="xc-ax"><span>${t}</span><i>${b == null ? '' : `<u style="left:${b}%"></u>`}<b style="left:${v}%"></b></i><em>${l}</em></div>`;
    const lv = v => v < .35 ? '低' : v < .55 ? '一般' : v < .75 ? '稳' : '很足';
    $('xcRest').innerHTML = (J.length > 1 ? `<div class="cs-h">这一天</div><div class="cs-c"><div class="xc-day"><svg viewBox="0 0 100 64" preserveAspectRatio="none" aria-hidden="true"><path d="${path}"/></svg>${M.map((m, i) => `<button type="button" data-m="${i}" aria-pressed="${m === mark}" aria-label="${esc(m.word)}" style="left:${X(m.at).toFixed(2)}%;top:${(Y(near(m.at)) / 64 * 100).toFixed(1)}%"></button>`).join('')}</div>
        <div class="xc-tm"><span>昨天 ${hm(new Date(now))}</span><span>现在</span></div>${mark ? `<p class="xc-mk"><b>${esc(mark.word)}</b>${esc(mark.why || '')}<time>${hm(new Date(mark.at))}${mark.n > 1 ? ` · ${+mark.n} 次` : ''}</time></p>` : ''}</div>` : '')
      + (st ? `<div class="cs-h">底子</div><div class="cs-c">${line('安全感', n(st.security, .6) * 100, base.security == null ? null : base.security * 100, lv(n(st.security, .6)))}${line('自信', n(st.confidence, .6) * 100, base.confidence == null ? null : base.confidence * 100, lv(n(st.confidence, .6)))}${st.mood == null ? '' : line('这三天', (n(st.mood, 0) + 1) * 50, null, api.warmth(st.mood))}</div>` : '')
      + (dr.length ? `<div class="cs-h">梦</div><div class="st-g">${dr.map((d, i) => `<button type="button" class="xc-dr" data-d="${i}" ${d.dream || d.summary ? '' : 'disabled'}><time>${new Date(d.createdAt).getMonth() + 1}/${new Date(d.createdAt).getDate()}</time><span>${esc(d.image || d.summary || '做了个梦，没说梦见什么')}</span></button>`).join('')}</div>` : '');
    $('xcRest').onclick = ev => {
      const m = ev.target.closest('[data-m]'), d = ev.target.closest('[data-d]');
      if (m) { mark = M[+m.dataset.m]; buzz(5); drawRest(); }
      if (d) { const x = dr[+d.dataset.d]; $('xcSDt').textContent = dayLabel(ymd(new Date(x.createdAt))); $('xcST').textContent = x.image || '梦'; $('xcSB').innerHTML = String(x.dream || x.summary).split(/\n+/).map(t => `<p>${esc(t)}</p>`).join('') + (x.residue ? `<p class="rs">${esc(x.residue)}</p>` : ''); sheet.open('xcSh'); }
    };
  }
  $('xcClose').addEventListener('click', () => sheet.close('xcSh')); $('xcSh').addEventListener('click', e => { if (e.target === e.currentTarget) sheet.close('xcSh'); });
  $('xcGo').addEventListener('click', () => { INK.app.show($('set')); INK.set.open(); });
  $('xcBack').addEventListener('click', () => INK.app.back('心潮念'));
  INK.xc = { open };
})(window.INK);
