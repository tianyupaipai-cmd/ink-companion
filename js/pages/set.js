/* ==========================================================
   设置：上面是你们俩，下面几行，点哪行从底下升起那一项
   全存在这台设备上（ink-profile / ink-look / ink-conn / ink-notify）
   ========================================================== */
(function (INK) {
  const { $, esc, ymd, toast, store, buzz, sheet, readImage, fmtSize, I } = INK.u;
  const api = INK.api, body = $('stBody'), pn = $('stPn');

  /* ———— 外观：换颜色和字号就是改 tokens.css 里那几个变量 ———— */
  const ACC = [['橙', '#e8622c'], ['雾蓝', '#4f73c9'], ['松绿', '#34866a'], ['梅', '#b84a78'], ['赭黄', '#b07a1e']];
  const SLA = [['深石板', '#2b3440'], ['墨绿', '#2a4038'], ['酒红', '#4e2a35'], ['藏蓝', '#253a5e'], ['咖', '#463930']];
  const SIZE = [['小', 14], ['标准', 15], ['大', 17]];
  const look = () => Object.assign({ acc: ACC[0][1], sla: SLA[0][1], fs: 15 }, store.get('look', {}));
  function apply() {
    const l = look(), p = api.prof(), s = document.documentElement.style;
    s.setProperty('--glow', l.acc); s.setProperty('--glow-rgb', [1, 3, 5].map(i => parseInt(l.acc.slice(i, i + 2), 16)).join(','));
    s.setProperty('--slate', l.sla); s.setProperty('--fs', l.fs + 'px');
    [['--avatar', p.himAv], ['--avatar-me', p.meAv]].forEach(([k, v]) => v ? s.setProperty(k, `url("${String(v).replace(/["\\\n]/g, '')}")`) : s.removeProperty(k));
    document.title = p.app; $('callName').textContent = p.him;
  }

  /* ———— 通知：他说完话、工作机等你点头，而你没在看的时候提醒 ———— */
  const notify = () => Object.assign({ on: false, text: false, quiet: true, from: '23:00', to: '07:30' }, store.get('notify', {}));
  const inQuiet = n => { if (!n.quiet) return false; const t = INK.u.hm(new Date()); return n.from <= n.to ? t >= n.from && t < n.to : t >= n.from || t < n.to; };
  INK.notify = async (id, m) => {
    const n = notify(); if (!n.on || !document.hidden || inQuiet(n) || !('Notification' in window) || Notification.permission !== 'granted') return;
    const w = api.meta(id), name = w.kind === 'mate' ? api.prof().him : w.name;
    const t = m.ask ? '等你点头：' + m.ask.title : m.kind === 'voice' ? '[语音]' : m.text || '';
    const opt = { body: n.text ? t.slice(0, 80) : m.ask ? '等你点头' : '有新消息', tag: id, icon: 'assets/icon-192.png' };
    let r = null; try { r = await navigator.serviceWorker.getRegistration(); } catch (e) {}
    try { if (r) await r.showNotification(name, opt); else new Notification(name, opt); } catch (e) {}   // 手机上要靠 sw.js 弹
  };
  try { if (location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {}); } catch (e) {}   // 有的网页外壳里不让用

  /* ———— 页面 ———— */
  const size = () => store.keys().reduce((n, k) => { try { return n + (localStorage.getItem('ink-' + k) || '').length; } catch (e) { return n; } }, 0);
  const days = p => Math.max(1, Math.floor((new Date() - new Date(p.since + 'T00:00')) / 864e5) + 1);
  const row = (k, ic, t, v) => `<button type="button" class="st-row" data-st="${k}"><span class="ic">${ic}</span><b>${t}</b><em>${v}</em>${I.right}</button>`;
  const dot = c => `<i class="st-dot" style="background:${c}"></i>`;
  const link = '<svg class="i" viewBox="0 0 24 24"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3A4 4 0 0 0 11 18.700l1-1"/></svg>';
  const drop = '<svg class="i" viewBox="0 0 24 24"><path d="M12 3.500c3.500 4 6 7 6 10a6 6 0 0 1-12 0c0-3 2.500-6 6-10z"/></svg>';
  const bell = '<svg class="i" viewBox="0 0 24 24"><path d="M6 16.500V11a6 6 0 0 1 12 0v5.500l1.500 1.500h-15zM10 20.500h4"/></svg>';
  const key = '<svg class="i" viewBox="0 0 24 24"><path d="M12 20c-5-3.800-8-6.800-8-10.300A4.200 4.200 0 0 1 12 7.600a4.200 4.200 0 0 1 8 2.100C20 13.200 17 16.200 12 20z"/></svg>';
  const info = '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="8"/><path d="M12 11v5M12 8h.01"/></svg>';
  const box = '<svg class="i" viewBox="0 0 24 24"><path d="M4.500 8.500h15V19h-15zM4.500 8.500 7 5h10l2.500 3.500M10 12h4"/></svg>';
  function draw() {
    const p = api.prof(), l = look(), c = api.cfg('him'), n = notify();
    body.innerHTML = `<button type="button" class="st-us" data-st="us"><span class="p"><span class="av"></span><b>${esc(p.him)}</b></span><span class="d"><b>${days(p)}</b><small>天</small></span><span class="p"><span class="av me"></span><b>${esc(p.me)}</b></span></button>
      <div class="st-g">${row('him', I.quote, '他怎么回你', c.mode === 'demo' ? '演示' : c.mode === 'direct' ? esc(api.prettyModel(c.model)) : '后端桥')}${row('conn', link, '后端', api.remote() ? '接着' : '没接')}</div>
      <div class="st-g">${row('look', drop, '外观', dot(l.sla) + dot(l.acc))}${row('pet', `<img src="${esc(INK.home.petSrc())}" alt="">`, '小形象', store.get('pet', null) ? '你的图' : '默认')}${row('notify', bell, '通知', n.on ? '开着' : '关着')}${row('lock', key, '暗号', INK.lock.lockOn() ? '回来时画' : '不用画')}</div>
      <div class="st-g">${row('data', box, '数据', fmtSize(size() * 2))}${row('about', info, '关于', '')}</div>`;
  }

  const head = t => `<span class="grip"></span><h3>${t}</h3>`, done = '<div class="cl-btns"><button type="button" class="no" data-x>好了</button></div>';
  const tg = (k, on, t, s) => `<div class="cl-sw"><span>${t}${s ? `<small>${s}</small>` : ''}</span><label class="tg"><input type="checkbox" data-tg="${k}" ${on ? 'checked' : ''}><i></i></label></div>`;
  const pick = (k, list, cur) => `<div class="st-sw">${list.map(([n, c]) => `<button type="button" data-${k}="${c}" aria-pressed="${c === cur}"><i style="background:${c}"></i>${n}</button>`).join('')}</div>`;
  let cur = null, edit = {};
  const PANES = {
    us() {
      const p = api.prof(); edit = {};
      return head('你们') + `<div class="st-av">${[['himAv', '他的头像', ''], ['meAv', '我的头像', 'me']].map(([k, t, c]) => `<button type="button" data-av="${k}"><span class="av ${c}"></span>${t}</button>`).join('')}</div>
        <div class="cl-two"><label class="cl-f">他叫<input data-p="him" value="${esc(p.him)}" maxlength="12"></label><label class="cl-f">我叫<input data-p="me" value="${esc(p.me)}" maxlength="12"></label></div>
        <div class="cl-two"><label class="cl-f">App 名<input data-p="app" value="${esc(p.app)}" maxlength="16"></label><label class="cl-f">从哪天在一起<input data-p="since" type="date" value="${esc(p.since)}" max="${ymd(new Date())}"></label></div>
        <div class="cl-btns"><button type="button" class="no" data-x>算了</button><button type="button" class="ok" data-save="us">存好</button></div>`;
    },
    conn() {
      const c = api.conn();
      return head('后端') + `<p class="st-p">日历、世界书、相册、心潮念走这里。没有就空着，都存在这台设备上。</p>
        <label class="cl-f">地址<input id="stB" value="${esc(c.bridge)}" placeholder="https://你的后端" autocomplete="off" spellcheck="false" inputmode="url"></label>
        <label class="cl-f">令牌<input id="stT" type="password" value="${esc(c.token)}" placeholder="后端要的话填" autocomplete="off"></label>
        <div class="cs-test"><button type="button" data-test>测一下</button><span class="cs-steps" id="stSteps"><span>连得上</span><span>令牌对</span><span>能用</span></span></div>
        <div class="cl-btns"><button type="button" class="no" data-x>算了</button><button type="button" class="ok" data-save="conn">存好</button></div>`;
    },
    look() { const l = look(); return head('外观') + `<div class="st-t">按钮和我的气泡</div>${pick('sla', SLA, l.sla)}<div class="st-t">点缀色</div>${pick('acc', ACC, l.acc)}<div class="st-t">聊天字号</div><div class="cl-seg">${SIZE.map(([n, s]) => `<button type="button" data-fs="${s}" aria-pressed="${s === l.fs}">${n}</button>`).join('')}</div>${done}`; },
    pet() { return head('小形象') + `<div class="st-pet"><img src="${esc(INK.home.petSrc())}" alt=""></div><p class="st-p">默认的会跟着他的心情换表情。换成自己的图，就一直是那张。</p><div class="cl-btns"><button type="button" class="no" data-petx>用默认的</button><button type="button" class="ok" data-petup>选一张图</button></div>`; },
    notify() { const n = notify(); return head('通知') + tg('on', n.on, '他找我的时候提醒', 'App 开着或放在后台时有用') + (n.on ? tg('text', n.text, '显示说了什么', '关着只显示「有新消息」') + tg('quiet', n.quiet, '晚上安静', '这段时间不提醒') + (n.quiet ? `<div class="cl-two"><label class="cl-f">从<input type="time" data-nt="from" value="${n.from}"></label><label class="cl-f">到<input type="time" data-nt="to" value="${n.to}"></label></div>` : '') : '') + done; },
    lock() { return head('暗号') + tg('lock', INK.lock.lockOn(), '回来时画一遍', '离开 App 超过 5 秒再回来') + `<p class="st-p">暗号是你们的小默契，不是密码锁，挡不住想翻手机的人。</p><div class="cl-btns"><button type="button" class="no" data-x>好了</button><button type="button" class="ok" data-relock>换一个暗号</button></div>`; },
    data() { return head('数据') + `<div class="st-l"><button type="button" data-do="out"><b>备份</b><small>存成一个文件。不带 API Key、令牌和暗号</small></button><button type="button" data-do="in"><b>从备份恢复</b><small>会盖掉这台设备现在的内容</small></button>${api.clean() ? '' : '<button type="button" data-do="demo"><b>清掉演示内容，正式开始</b><small>聊天、日历、世界书、相册里的示例都拿走</small></button>'}<button type="button" data-do="all" class="warn"><b>全部清空</b><small>这台设备上的东西都删掉，找不回来</small></button></div>${done}`; },
    about() { return head('关于') + `<p class="st-p">免费开源的伴侣前端。可以自己改、自己用，不能拿去卖。</p><div class="st-l"><a href="https://github.com/tianyupaipai-cmd/xinchao-nian" target="_blank" rel="noopener"><b>心潮念</b><small>他的情绪和念头</small></a><a href="https://github.com/tianyupaipai-cmd/pai-voice" target="_blank" rel="noopener"><b>PaiVoice</b><small>真的语音通话</small></a></div>${done}`; }
  };
  const pane = k => { cur = k; pn.innerHTML = PANES[k](); };
  const close = () => { cur = null; sheet.close('stSh'); draw(); };
  body.addEventListener('click', e => {
    const b = e.target.closest('[data-st]'); if (!b) return; buzz(6);
    if (b.dataset.st === 'him') return INK.chat.enter('him', 'set').then(() => INK.cs.open('him'));   // 他怎么回，就在他窗口的设置里
    pane(b.dataset.st); pn.scrollTop = 0; sheet.open('stSh');
  });
  $('stSh').addEventListener('click', e => { if (e.target === e.currentTarget) close(); });

  pn.addEventListener('input', e => { const p = e.target.dataset.p; if (p) edit[p] = e.target.value.trim(); });
  pn.addEventListener('change', async e => {
    const t = e.target.dataset.tg, nt = e.target.dataset.nt, on = e.target.checked;
    if (nt) return store.set('notify', Object.assign(notify(), { [nt]: e.target.value }));
    if (!t) return;
    if (t === 'lock') { INK.lock.setLockOn(on); return toast(on ? '回来时要画暗号' : '回来就直接进'); }
    if (t === 'on' && on) {
      if (!('Notification' in window)) { e.target.checked = false; return toast('iPhone 要先「添加到主屏幕」再开'); }
      if (await Notification.requestPermission() !== 'granted') { e.target.checked = false; return toast('浏览器没允许通知'); }
    }
    store.set('notify', Object.assign(notify(), { [t]: on })); api.keepHim(); pane('notify');
  });
  const sure = (b, t) => { if (b.dataset.sure) return true; b.dataset.sure = 1; b.querySelector('b').textContent = t; return false; };
  pn.addEventListener('click', async e => {
    const q = s => e.target.closest(s); let b;
    if (q('[data-x]')) return close();
    for (const k of ['sla', 'acc', 'fs']) if ((b = q(`[data-${k}]`))) { store.set('look', Object.assign(look(), { [k]: k === 'fs' ? +b.dataset.fs : b.dataset[k] })); apply(); buzz(6); return pane('look'); }
    if ((b = q('[data-av]'))) { file('image/*', async f => { try { edit[b.dataset.av] = await readImage(f, 420); b.querySelector('.av').style.backgroundImage = `url("${edit[b.dataset.av]}")`; } catch (x) { toast('这张图打不开'); } }); return; }
    if (q('[data-petup]')) return file('image/*', async f => { try { INK.home.setPet(await readImage(f, 240)); pane('pet'); toast('换好了'); } catch (x) { toast('这张图打不开'); } });
    if (q('[data-petx]')) { INK.home.setPet(null); return pane('pet'); }
    if (q('[data-relock]')) { sheet.close('stSh'); return INK.app.relock(true); }
    if ((b = q('[data-test]'))) {
      const st = [...$('stSteps').children]; st.forEach(x => { x.className = 'run'; }); b.disabled = true;
      const r = await api.test('', { mode: 'bridge', bridge: $('stB').value.trim(), token: $('stT').value.trim() });
      st.forEach((x, i) => { x.className = r[i].ok ? 'ok' : r[i].ok === false ? 'no' : ''; }); b.disabled = false;
      const bad = r.find(x => x.ok === false); return toast(bad ? bad.msg : '都通了');
    }
    if ((b = q('[data-save]'))) {
      if (b.dataset.save === 'conn') { api.setConn({ bridge: $('stB').value.trim(), token: $('stT').value.trim() }); toast('存好了'); return close(); }
      Object.keys(edit).forEach(k => { if (!edit[k]) delete edit[k]; });   // 空着的不改
      const ok = await api.saveProfile(edit); apply(); close(); return toast(ok ? '存好了' : '图太大，这台设备存不下了');
    }
    if ((b = q('[data-do]'))) {
      const k = b.dataset.do;
      if (k === 'out') { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(api.backup())], { type: 'application/json' })); a.download = `备份-${ymd(new Date())}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); return toast('备份好了'); }
      if (k === 'in') { if (!sure(b, '再点一次，选备份文件')) return; return file('.json,application/json', async f => { try { api.restore(JSON.parse(await f.text())); location.reload(); } catch (x) { toast('这不是备份文件'); } }); }
      if (k === 'demo') { if (!sure(b, '再点一次就清掉')) return; api.startClean(); apply(); close(); return toast('干净了，从今天开始'); }
      if (k === 'all') { if (!sure(b, '再点一次就全删掉')) return; store.keys().forEach(x => store.del(x)); location.reload(); }
    }
  });
  function file(accept, fn) { const i = $('stFile'); i.accept = accept; i.value = ''; i.onchange = () => i.files[0] && fn(i.files[0]); i.click(); }
  $('setBack').addEventListener('click', () => INK.app.back('设置'));

  apply();
  INK.set = { open: draw, apply };
})(window.INK);
