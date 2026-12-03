/* ==========================================================
   聊天页：他 / 工作机共用
   - 他的回复从 api.listen 的事件里来（演示 / 直连 / 后端桥都一样）
   - 想：一层呼吸的微光 → 收成「想了 N 秒」；用工具时那一行扫光；字一个一个流出来
   - 同一个人连着说的，头像只出一次，最后一条下面一个小时间；隔 30 分钟出一行「今天 HH:MM」
   - 长按：其它地方糊掉，气泡浮起来，旁边一排按钮
   ========================================================== */
(function (INK) {
  const { $, esc, pad2, hm, buzz, toast, sleep, I, photoSrc, waveOf, fmtSize, readImage } = INK.u;
  const srcOf = p => esc(photoSrc(p));
  const api = INK.api;
  const chat = $('chat'), list = $('list'), ta = $('ta'), state = $('state'), chatAv = $('chatAv'), act = $('act');

  let curWin = 'him', pending = null, talking = false, off = null, from = 'hs', srcKey = 'him', ctxPct = 0, entering = 0;
  const msgs = () => api.msgs(curWin);
  const open = new Set(), seen = new Set();
  let quote = null, editing = null, voiceMode = false;
  const W = () => api.meta(curWin), isWork = () => W().kind !== 'mate';

  /* —— 画消息列表 —— */
  function bodyOf(m) {
    const q = m.quote ? `<div class="q">${esc(m.quote)}</div>` : '';
    if (m.kind === 'text') return m.who === 'him' && !m.streaming ? `<div class="msg him md" data-id="${m.id}">${INK.md(m.text)}</div>`
      : `<div class="msg ${m.who}" data-id="${m.id}">${q}${esc(m.text)}${m.streaming ? '<span class="cur"></span>' : ''}</div>`;
    if (m.kind === 'approve' || m.kind === 'choice') return card(m);
    if (m.kind === 'voice') {
      const n = Math.round(Math.min(26, 10 + m.voice.sec * 1.2));
      return `<div class="msg ${m.who} voice" data-id="${m.id}" data-play role="button" aria-label="播放语音 ${m.voice.sec} 秒"><span class="pl">${m.playing ? I.pause : I.play}</span><span class="wave">${waveOf(m.id, n).map(h => `<i style="height:${h}px"></i>`).join('')}</span><span class="sec">${m.voice.sec}″</span></div>
        ${open.has('v' + m.id) ? `<div class="vtx">${esc(m.voice.shown || m.voice.text || '…')}</div>` : `<button class="vtx-btn" data-vtx="${m.id}">转文字</button>`}`;
    }
    if (m.kind === 'photo') return m.photo.gone ? `<div class="msg ${m.who}" data-id="${m.id}">[照片]</div>` : `<button class="photo" data-id="${m.id}" data-view aria-label="看大图"><img src="${srcOf(m.photo)}" alt="${esc(m.photo.cap || '照片')}"></button>`;
    if (m.kind === 'file') return `<div class="msg ${m.who} file" data-id="${m.id}" role="button"><span class="ext">${esc(m.file.ext)}</span><span class="nm"><b>${esc(m.file.name)}</b><small>${esc(m.file.size)}</small></span></div>`;
    if (m.kind === 'pending') return `<div class="thinking" aria-label="他在想"></div>`;
    return '';
  }
  /* 审批卡：允许 / 不行；选项卡：点一个，或者自己写一句发出去 */
  function card(m) {
    const a = m.ask, on = a.state === 'pending';
    return `<div class="askc${on ? '' : ' past'}" data-ask="${m.id}"><b>${esc(a.title)}</b>${a.cmd ? `<code>${esc(a.cmd)}</code>` : ''}${a.why ? `<small>${esc(a.why)}</small>` : ''}${!on ? `<em>${a.state === 'denied' ? '没同意' : m.kind === 'approve' ? '同意了' : '选了：' + esc(a.answer)}</em>`
      : m.kind === 'approve' ? '<span class="bt"><button type="button" data-ans="deny">不行</button><button type="button" class="ok" data-ans="allow">可以</button></span>'
      : `<span class="op">${a.opts.map(o => `<button type="button" data-ans="${esc(o)}">${esc(o)}</button>`).join('')}</span>`}</div>`;
  }
  function extras(m) {
    let h = '';
    if (m.think) { const o = open.has('t' + m.id); h += `<button class="think${o ? ' open' : ''}" data-think="${m.id}">想了 ${m.think.sec} 秒${I.chev}</button>${o ? `<div class="think-body">${esc(m.think.text)}</div>` : ''}`; }
    (m.tools || []).forEach((t, k) => { const o = open.has(`x${m.id}-${k}`); h += `<button class="tool${t.run ? ' run' : ''}${o ? ' open' : ''}" data-tool="${m.id}-${k}">${I[t.icon] || I.search}<span>${esc(t.label)}</span>${t.run ? '' : I.chev}</button>${o ? `<div class="tool-body"><b>调用</b>  ${esc(t.input)}\n<b>结果</b>  ${esc(t.output)}</div>` : ''}`; });
    return h;
  }
  const all = () => pending ? msgs().filter(m => m.id !== pending.id).concat(pending) : msgs();
  const find = id => all().find(x => String(x.id) === id);
  function render(keep) {
    const L = all(), stick = list.scrollHeight - list.scrollTop - list.clientHeight < 80, w = W();
    let h = '', prev = null;
    L.forEach((m, i) => {
      if (!prev || m.at - prev.at > 30 * 6e4) h += `<div class="day">${m.at.toDateString() === new Date().toDateString() ? '今天' : `${m.at.getMonth() + 1}月${m.at.getDate()}日`} ${hm(m.at)}</div>`;
      if (m.who === 'sys') { h += `<div class="sys${seen.has(m.id) ? '' : ' in'}">${I.phone}通话 ${Math.floor(m.call.sec / 60)}:${pad2(m.call.sec % 60)}</div>`; prev = m; return; }
      const nx = L[i + 1], first = !prev || prev.who !== m.who || m.at - prev.at > 30 * 6e4, last = !nx || nx.who !== m.who || nx.at - m.at > 30 * 6e4;
      const av = m.who === 'him' && w.kind !== 'mate' ? `<div class="av glyph" aria-hidden="true">${esc(w.g)}</div>` : '<div class="av" aria-hidden="true"></div>';
      h += `<div class="row ${m.who}${first ? ' first' : ''}${seen.has(m.id) ? '' : ' in'}">${first ? av : '<span class="sp"></span>'}<div class="col">${extras(m)}${bodyOf(m)}${last && m.kind !== 'pending' ? `<time class="t">${hm(m.at)}</time>` : ''}</div></div>`;
      prev = m;
    });
    list.innerHTML = h; L.forEach(m => seen.add(m.id));
    if (!keep || stick) list.scrollTop = list.scrollHeight;
  }

  /* —— 他回话：收 api 的事件 —— */
  const busyUI = on => {
    talking = on; INK.home.refreshPet();
    state.textContent = on ? (isWork() ? '在跑…' : '在想…') : api.windows().find(w => w.id === curWin).where;
    state.classList.toggle('think', on); chatAv.classList.toggle('bob', on); syncAct();
  };
  // 打字机：后端一次给一大段也一个字一个字放出来；演示本来就是一个字一个字来的，不额外慢
  let queue = [], dripping = false;
  async function drip() {
    if (dripping) return; dripping = true;
    while (queue.length) {
      const n = Math.max(1, Math.ceil(queue.length / 14)), chunk = queue.splice(0, n).join('');
      const e = pending && list.querySelector(`.msg[data-id="${pending.id}"]`), cur = e && e.querySelector('.cur');
      if (e) { const s = document.createElement('span'); s.className = 'ch'; s.textContent = chunk; e.insertBefore(s, cur); list.scrollTop = list.scrollHeight; }
      if (pending) pending.text += chunk;
      await sleep(28);
    }
    dripping = false;
  }
  function adopt() { const l = api.live(curWin); if (!l) return; pending = Object.assign(l, { at: new Date(l.at), streaming: l.kind === 'text' }); queue = []; busyUI(true); }
  async function onEv(ev) {
    if (ev.type === 'turn.start') { pending = { id: ev.id, who: 'him', kind: 'pending', at: new Date() }; busyUI(true); render(); return; }
    // 半路接上的（刚进页面、后端桥重连）：先把他正说的那条接过来
    if (!pending && ['think', 'tool', 'delta', 'voice'].includes(ev.type)) { adopt(); return render(true); }
    if (ev.type === 'think' && pending) { pending.think = ev.think; return render(true); }
    if (ev.type === 'tool' && pending) { (pending.tools = pending.tools || []).push(ev.tool); return render(true); }
    if (ev.type === 'tool.done' && pending) { pending.tools[ev.index] = ev.tool; return render(true); }
    if (ev.type === 'state') { state.textContent = ev.text; return; }
    if (ev.type === 'delta' && pending) {
      if (pending.kind !== 'text') { Object.assign(pending, { kind: 'text', text: '', streaming: true }); render(true); }
      queue.push(...ev.text); drip(); return;
    }
    if (ev.type === 'voice' && pending) { Object.assign(pending, { kind: 'voice', voice: ev.voice }); seen.delete(pending.id); return render(); }
    if (ev.type === 'turn.end') {
      const win = curWin, p = pending;
      while (pending === p && (queue.length || dripping)) await sleep(30);
      if (curWin !== win || pending !== p) return;   // 等字放完的时候已经换页了
      pending = null; render(true); busyUI(false); return;
    }
    if (ev.type === 'msg') return render();
    if (ev.type === 'msg.update') return render(true);
    if (ev.type === 'ctx') { ctxPct = ev.pct; return ring(); }
    if (ev.type === 'error') { toast(ev.message); }
  }

  /* —— 发东西 —— */
  async function send(m) {
    if (quote) { m.quote = quote.text; setQuote(null); }
    buzz(8);
    const p = api.send(curWin, m); render(); await p; render(true);
  }
  function syncAct() {
    const has = ta.value.trim().length > 0 && !voiceMode;
    act.hidden = !(has || talking); act.classList.toggle('stop', talking && !has);
    act.innerHTML = talking && !has ? I.stop : I.up; act.setAttribute('aria-label', talking && !has ? '停下' : '发送');
  }
  /* 一行时和「按住 说话」一样高（36），真的换行了才长高 */
  const fit = () => { ta.style.height = '36px'; const h = ta.scrollHeight; if (h > 40) ta.style.height = Math.min(120, h) + 'px'; ta.classList.toggle('multi', h > 120); };
  ta.addEventListener('input', () => { fit(); syncAct(); drawSlash(); });
  /* 工作机里打「/」：出命令列表，点一条就发 */
  let cmds = [];
  function drawSlash() {
    const v = ta.value, l = v[0] === '/' && !v.includes(' ') ? cmds.filter(c => c[0].startsWith(v)) : [], box = $('slash');
    box.hidden = !l.length; box.innerHTML = l.map(c => `<button type="button" data-cmd="${esc(c[0])}"><b>${esc(c[0])}</b>${esc(c[1])}</button>`).join('');
  }
  $('slash').addEventListener('click', e => { const b = e.target.closest('[data-cmd]'); if (!b) return; ta.value = ''; fit(); drawSlash(); syncAct(); send({ kind: 'text', text: b.dataset.cmd }); });
  ta.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) { e.preventDefault(); $('form').requestSubmit(); } });
  $('form').addEventListener('submit', e => {
    e.preventDefault(); const v = ta.value.trim();
    if (!v) { if (talking) { api.stop(curWin); toast('让他先停下'); } return; }
    ta.value = ''; fit(); drawSlash();
    if (editing) { const m = editing; editing = null; api.edit(curWin, m.id, v); render(true); toast('改好了'); syncAct(); return; }
    send({ kind: 'text', text: v }); syncAct();
  });
  function setQuote(m) { quote = m; $('quote').hidden = !m; if (m) { $('quote').querySelector('span').textContent = '引用：' + m.text; ta.focus(); } }
  $('unquote').addEventListener('click', () => setQuote(null));

  /* ＋ 附件：照片 / 拍照 / 文件 / 通话 */
  const tray = $('tray');
  $('plus').addEventListener('click', () => { tray.hidden = !tray.hidden; });
  document.addEventListener('pointerdown', e => { if (!tray.hidden && !e.target.closest('#tray,#plus')) tray.hidden = true; });
  tray.addEventListener('click', e => {
    const b = e.target.closest('[data-pick]'); if (!b) return; tray.hidden = true;
    const k = b.dataset.pick; if (k === 'call') return INK.call.start();
    $({ photo: 'fPhoto', camera: 'fCam', file: 'fFile' }[k]).click();
  });
  ['fPhoto', 'fCam'].forEach(id => $(id).addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    try { send({ kind: 'photo', photo: { src: await readImage(f, 1280), cap: f.name } }); } catch (x) { toast('这张图打不开'); }
  }));
  $('fFile').addEventListener('change', async e => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    const ext = (f.name.split('.').pop() || 'FILE').slice(0, 4).toUpperCase();
    let url = ''; try { url = (await api.upload(f, curWin)).url; } catch (x) { return toast(x.message); }
    send({ kind: 'file', file: { name: f.name, size: fmtSize(f.size), ext, url } });
  });

  /* 模型 / 思考强度 / 上下文（输入框下面那一行） */
  let veil = null, menu = null;
  function listMenu(anchor, rows, pick) {
    closeMenu(); const app = document.querySelector('.app').getBoundingClientRect(), r = anchor.getBoundingClientRect();
    veil = document.createElement('div'); veil.className = 'veil'; chat.appendChild(veil); requestAnimationFrame(() => veil.classList.add('on'));
    menu = document.createElement('div'); menu.className = 'menu list-menu';
    menu.innerHTML = rows.map(([k, t, sub]) => `<button type="button" data-k="${esc(k)}">${esc(t)}${sub ? `<em>${esc(sub)}</em>` : ''}</button>`).join('');
    chat.appendChild(menu); menu.style.right = Math.max(12, app.right - r.right) + 'px'; menu.style.bottom = (app.bottom - r.top + 8) + 'px';
    menu.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) { pick(b.dataset.k); closeMenu(); } });
    veil.addEventListener('click', closeMenu);
  }
  function syncMeta() {
    const c = api.cfg(curWin);
    $('model').textContent = c.kind === 'term' ? c.agent : c.mode === 'demo' ? '演示' : api.prettyModel(c.model) || '选模型';
    $('effort').hidden = c.kind === 'term'; $('effort').innerHTML = `思考<em>${esc(c.effort || '适中')}</em>`;
  }
  $('model').addEventListener('click', e => {
    const c = api.cfg(curWin);
    if (c.kind === 'term' || c.mode === 'demo') return toast(c.kind === 'term' ? '在右上角设置里换' : '演示模式，右上角设置里换成直连');
    const V = api.VENDORS[c.vendor] || { models: [] }, ms = [...new Set([...V.models, c.model].filter(Boolean))];
    if (!ms.length) return toast('右上角设置里填模型名');
    listMenu(e.currentTarget, ms.map(m => [m, api.prettyModel(m), m === c.model ? '正在用' : '']), k => { c.model = k; api.saveCfg(curWin, c); syncMeta(); refreshState(); toast('换成 ' + api.prettyModel(k)); });
  });
  $('effort').addEventListener('click', e => { const c = api.cfg(curWin); listMenu(e.currentTarget, api.EFFORTS.map(x => [x, '思考 · ' + x, x === c.effort ? '正在用' : '']), k => { c.effort = k; api.saveCfg(curWin, c); syncMeta(); }); });
  $('ctx').addEventListener('click', e => listMenu(e.currentTarget, [['x', `上下文用了 ${ctxPct}%`, `${Math.round((api.cfg(curWin).ctx || 200) * ctxPct / 100)}k / ${api.cfg(curWin).ctx || 200}k`], ['c', '压缩一下', '把旧的聊天收成摘要']], async k => { if (k === 'c') { try { ctxPct = await api.compact(curWin); ring(); render(); toast('压缩好了'); } catch (x) { toast('没压成：' + x.message); } } }));
  function ring() { const C = 2 * Math.PI * 6.2; $('ringFg').setAttribute('stroke-dasharray', `${C * ctxPct / 100} ${C}`); $('ctx').setAttribute('aria-label', `上下文 ${ctxPct}%`); }

  /* —— 长按：气泡浮起来、其它地方糊掉，旁边一排按钮 —— */
  let lpT = null, lpXY = null, lpFired = false;
  function closeMenu() { if (veil) { const v = veil; v.classList.remove('on'); setTimeout(() => v.remove(), 250); veil = null; } if (menu) { menu.remove(); menu = null; } list.querySelectorAll('.lifted').forEach(x => x.classList.remove('lifted')); }
  function openMenu(el, m) {
    closeMenu(); buzz(12); el.classList.add('lifted');
    veil = document.createElement('div'); veil.className = 'veil'; chat.appendChild(veil); requestAnimationFrame(() => veil.classList.add('on'));
    const lastHim = [...msgs()].reverse().find(x => x.who === 'him'), rows = [];
    if (m.kind === 'text') rows.push(['copy', '复制'], ['quote', '引用']);
    if (m.kind === 'text' && m.who === 'him') rows.push(['speak', '朗读']);
    if (m.kind === 'text' && m.who === 'me') rows.push(['edit', '编辑']);
    if (m.kind === 'voice') rows.push(['text', '转文字'], ['quote', '引用']);
    if (m.kind === 'photo') rows.push(['save', '存相册'], ['quote', '引用']);
    if (m.kind === 'file') rows.push(['open', '打开']);
    if (m === lastHim && !talking) rows.push(['redo', '重新生成']);
    rows.push(['trash', '删除']);
    menu = document.createElement('div'); menu.className = 'menu'; menu.setAttribute('role', 'menu');
    menu.innerHTML = rows.map(([k, t]) => `<button type="button" role="menuitem" data-k="${k}" class="${k === 'trash' ? 'warn' : ''}">${I[k]}${t}</button>`).join('');
    chat.appendChild(menu);
    const app = chat.getBoundingClientRect(), r = el.getBoundingClientRect(), mw = menu.offsetWidth, mh = menu.offsetHeight;
    let top = r.top - app.top - mh - 10; if (top < 70) top = r.bottom - app.top + 10;
    let left = m.who === 'me' ? r.right - app.left - mw : r.left - app.left; left = Math.max(10, Math.min(left, app.width - mw - 10));
    menu.style.top = top + 'px'; menu.style.left = left + 'px';
    veil.addEventListener('click', closeMenu);
    menu.addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (!b) return; doAct(b.dataset.k, m); closeMenu(); });
  }
  async function doAct(k, m) {
    const txt = m.text || (m.voice && m.voice.text) || (m.photo && '[照片]') || '';
    if (k === 'copy') { try { navigator.clipboard.writeText(txt).then(() => toast('复制了'), () => toast('复制不了，长按文字选')); } catch (e) { toast('复制不了'); } }
    if (k === 'quote') setQuote({ text: txt.length > 30 ? txt.slice(0, 30) + '…' : txt });
    if (k === 'speak') { try { const u = new SpeechSynthesisUtterance(m.text); u.lang = 'zh-CN'; speechSynthesis.cancel(); speechSynthesis.speak(u); toast('在读给你听'); } catch (e) { toast('这台设备不能朗读'); } }
    if (k === 'edit') { editing = m; ta.value = m.text; fit(); ta.focus(); syncAct(); toast('改好以后点发送'); }
    if (k === 'text') showText(m);
    if (k === 'save') { await api.addPhotos([photoSrc(m.photo)], null); toast('存进相册了'); }
    if (k === 'open') openFile(m);
    if (k === 'redo') { api.regenerate(curWin); render(true); }
    if (k === 'trash') { const row = list.querySelector(`[data-id="${m.id}"]`); const go = () => { api.remove(curWin, m.id); render(true); }; if (row) { row.closest('.row').classList.add('gone'); setTimeout(go, 300); } else go(); }
  }
  async function showText(m) { open.add('v' + m.id); render(true); if (!m.voice.shown) { m.voice.shown = await api.transcribe(curWin, m.id); render(true); } }
  const openFile = m => m.file.url ? window.open(m.file.url, '_blank') : toast('演示里打不开文件');
  list.addEventListener('pointerdown', e => {
    const el = e.target.closest('.msg, .photo'); lpFired = false; if (!el) return; lpXY = [e.clientX, e.clientY];
    const m = find(el.dataset.id); if (!m || m.kind === 'pending' || m === pending) return;
    lpT = setTimeout(() => { lpFired = true; openMenu(el, m); }, 450);
  });
  list.addEventListener('pointermove', e => { if (lpT && lpXY && Math.hypot(e.clientX - lpXY[0], e.clientY - lpXY[1]) > 8) { clearTimeout(lpT); lpT = null; } });
  ['pointerup', 'pointercancel'].forEach(ev => list.addEventListener(ev, () => { clearTimeout(lpT); lpT = null; }));
  list.addEventListener('contextmenu', e => { if (e.target.closest('.msg, .photo')) e.preventDefault(); });

  /* 点一下：展开思考 / 工具、放语音、转文字、看大图、打开文件 */
  list.addEventListener('click', e => {
    if (lpFired) { lpFired = false; return; }
    const an = e.target.closest('[data-ans]');
    if (an) { const id = an.closest('[data-ask]').dataset.ask; an.disabled = true; buzz(12); api.answer(curWin, id, an.dataset.ans).catch(x => { an.disabled = false; toast('没送到：' + x.message); }); return; }
    const cc = e.target.closest('[data-copycode]'); if (cc) { const t = cc.closest('.code').querySelector('pre').textContent; try { navigator.clipboard.writeText(t).then(() => toast('复制了'), () => toast('复制不了')); } catch (x) { toast('复制不了'); } return; }
    const th = e.target.closest('[data-think]'); if (th) { const k = 't' + th.dataset.think; open.has(k) ? open.delete(k) : open.add(k); return render(true); }
    const tl = e.target.closest('[data-tool]'); if (tl) { const k = 'x' + tl.dataset.tool; open.has(k) ? open.delete(k) : open.add(k); return render(true); }
    const vt = e.target.closest('[data-vtx]'); if (vt) return showText(find(vt.dataset.vtx));
    const pv = e.target.closest('[data-play]'); if (pv) return play(find(pv.dataset.id));
    const ph = e.target.closest('[data-view]'); if (ph) { const m = find(ph.dataset.id); const v = document.createElement('div'); v.className = 'viewer'; v.innerHTML = `<img src="${srcOf(m.photo)}" alt=""><p>点一下关掉 · 长按图片可以存相册</p>`; v.onclick = () => v.remove(); document.querySelector('.app').appendChild(v); return; }
    const fl = e.target.closest('.file'); if (fl) openFile(find(fl.dataset.id));
  });
  /* 放语音：有录音就真放；演示里没有声音，声纹跟着时间走（最长 6 秒） */
  let playing = null;
  function play(m) {
    if (playing) { const p = playing; clearInterval(p.t); p.audio && p.audio.pause(); p.m.playing = false; playing = null; render(true); if (p.m === m) return; }
    m.playing = true; render(true);
    let audio = null; if (m.voice.url) { audio = new Audio(m.voice.url); audio.play().catch(() => toast('放不出来')); }
    const dur = Math.min(6, m.voice.sec) * 1000, t0 = Date.now();
    playing = { m, audio, t: setInterval(() => {
      const k = audio && audio.duration ? audio.currentTime / audio.duration : (Date.now() - t0) / dur, el = list.querySelector(`.msg[data-id="${m.id}"]`); if (!el) return;
      const bars = el.querySelectorAll('.wave i'); bars.forEach((b, i) => b.classList.toggle('on', i / bars.length < k));
      if (k >= 1 || (audio && audio.ended)) { clearInterval(playing.t); m.playing = false; playing = null; render(true); }
    }, 60) };
  }

  /* —— 按住说话：真的录音（MediaRecorder），手机支持的话顺便听写成字 —— */
  $('mic').addEventListener('click', () => {
    voiceMode = !voiceMode; ta.hidden = voiceMode; $('hold').hidden = !voiceMode;
    $('mic').innerHTML = voiceMode ? I.kb : I.mic; $('mic').setAttribute('aria-label', voiceMode ? '切到打字' : '切到语音'); syncAct(); if (!voiceMode) ta.focus();
  });
  const hold = $('hold'), rec = $('rec');
  rec.querySelector('.bars').innerHTML = '<i></i>'.repeat(9);
  let R = null;
  async function startRec(r) {
    try {
      if (!navigator.mediaDevices || !window.MediaRecorder) return;
      r.stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (R !== r) { r.stream.getTracks().forEach(t => t.stop()); return; }   // 权限弹窗的时候手已经松开了
      r.rec = new MediaRecorder(r.stream); r.chunks = []; r.rec.ondataavailable = e => e.data.size && r.chunks.push(e.data); r.rec.start();
      const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (SR) { r.sr = new SR(); r.sr.lang = 'zh-CN'; r.sr.continuous = true; r.text = ''; r.sr.onresult = e => { r.text = [...e.results].map(x => x[0].transcript).join(''); }; try { r.sr.start(); } catch (x) {} }
    } catch (e) { r.denied = true; }
  }
  async function stopRec(r) {
    const out = { url: '', text: r.text || '' };
    if (r.sr) { await new Promise(ok => { r.sr.onend = ok; try { r.sr.stop(); } catch (x) { ok(); } setTimeout(ok, 900); }); out.text = r.text || ''; }
    if (r.rec) {
      await new Promise(ok => { r.rec.onstop = ok; r.rec.stop(); });
      const blob = new Blob(r.chunks, { type: r.rec.mimeType || 'audio/webm' });
      try { out.url = (await api.upload(new File([blob], 'voice.' + ((r.rec.mimeType || '').includes('mp4') ? 'm4a' : 'webm'), { type: blob.type }), curWin)).url; } catch (x) {}
    }
    if (r.stream) r.stream.getTracks().forEach(t => t.stop());
    return out;
  }
  hold.addEventListener('pointerdown', e => {
    e.preventDefault(); try { hold.setPointerCapture(e.pointerId); } catch (x) {}
    R = { t0: Date.now(), y0: e.clientY, cancel: false }; startRec(R);
    hold.classList.add('on'); hold.textContent = '松开 发送'; rec.hidden = false; rec.classList.remove('cancel'); buzz(10);
    R.tick = setInterval(() => { const s = (Date.now() - R.t0) / 1000; rec.querySelector('b').textContent = `0:${pad2(Math.floor(s))}`; rec.querySelectorAll('.bars i').forEach(b => { b.style.height = (6 + Math.random() * 26) + 'px'; }); if (s >= 60) end(); }, 110);
  });
  hold.addEventListener('pointermove', e => { if (!R) return; const c = R.y0 - e.clientY > 60; if (c !== R.cancel) { R.cancel = c; rec.classList.toggle('cancel', c); rec.querySelector('small').textContent = c ? '松开手指，取消发送' : '松开发送 · 上滑取消'; hold.textContent = c ? '松开 取消' : '松开 发送'; } });
  async function end(drop) {
    if (!R) return; const r = R; R = null; clearInterval(r.tick); rec.hidden = true; hold.classList.remove('on'); hold.textContent = '按住 说话';
    const s = (Date.now() - r.t0) / 1000;
    if (drop || r.cancel || s < 1) { stopRec(r); return toast(s < 1 && !r.cancel ? '说话时间太短' : '取消了'); }
    const got = await stopRec(r);
    if (r.denied) toast('没拿到麦克风，这条是演示语音');
    const text = got.text || (api.mode(curWin) === 'demo' ? '（演示）语音转出来的文字会在这里。' : '');
    send({ kind: 'voice', voice: { sec: Math.round(s), text, url: got.url } });
  }
  hold.addEventListener('pointerup', () => end()); hold.addEventListener('pointercancel', () => end(true));

  /* —— 进出 —— */
  function refreshState() { if (!talking) state.textContent = api.windows().find(w => w.id === curWin).where; }
  async function enter(id, fromWhere, key) {
    leave(); const tk = ++entering;
    curWin = id; from = fromWhere || 'list'; srcKey = key || 'him'; pending = null; queue = [];
    const w = W();
    chatAv.className = w.kind === 'mate' ? 'av' : 'av glyph'; chatAv.textContent = w.kind === 'mate' ? '' : w.g;
    $('callBtn').hidden = w.kind !== 'mate';
    INK.app.show(chat); chat.classList.remove('enter', 'push'); void chat.offsetWidth; chat.classList.add(from === 'list' ? 'push' : 'enter');
    off = api.listen(id, onEv);
    const name = w.kind === 'mate' ? (await api.profile()).him : w.name; if (tk !== entering) return;
    $('chatName').textContent = name; ta.placeholder = w.kind === 'term' ? '说点什么，打 / 出命令' : '说点什么…';
    await api.history(id); if (tk !== entering) return;
    msgs().forEach(m => seen.add(m.id));
    if (!pending) adopt();
    if (!pending) busyUI(false);
    syncMeta(); render();
    const pct = await api.ctx(id), cl = await api.commands(id); if (tk !== entering) return;
    ctxPct = pct; cmds = cl; ring();
    api.greet(id);
  }
  function leave() {
    entering++; if (off) { off(); off = null; }   // 不打断他：说到一半离开，他接着说完，回来能看到
    if (playing) play(playing.m);
    talking = false; editing = null; cmds = []; $('slash').hidden = true; pending = null; queue = [];
    closeMenu(); INK.cs.close(false);
  }
  async function reload() { await api.history(curWin); pending = null; queue = []; if (!api.busy(curWin)) busyUI(false); else adopt(); syncMeta(); refreshState(); ctxPct = await api.ctx(curWin); ring(); render(); }
  $('back').addEventListener('click', () => {
    leave();
    if (from === 'list') { const home = $('home'); INK.app.show(home); INK.list.draw(); home.classList.remove('pop'); void home.offsetWidth; home.classList.add('pop'); return; }
    if (from === 'set') { INK.app.show($('set')); return INK.set.open(); }
    INK.app.back(srcKey);
  });
  $('callBtn').addEventListener('click', () => INK.call.start());
  $('chatSet').addEventListener('click', () => { closeMenu(); INK.cs.open(curWin); });

  INK.chat = { enter, leave, reload, render, closeMenu, cur: () => curWin, talking: () => talking };
})(window.INK);
