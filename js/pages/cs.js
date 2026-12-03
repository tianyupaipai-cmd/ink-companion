/* ==========================================================
   每个聊天窗口自己的设置（右上角齿轮，从右边滑进来）
   API 窗口：接入方式（演示 / 直连 API / 后端桥）→ 服务商、地址、Key、模型、测一下 → 思考强度、温度、长度、上下文 → 他是谁
   tmux 工作机：接入方式（演示 / 后端桥）→ tmux 位置、工作目录、里面跑的是什么、后端桥地址、测一下 → 它自己能做主的
   存在这台设备上（ink-cfg-<窗口id>）；API Key 只存在这台设备，不上传
   ========================================================== */
(function (INK) {
  const { $, esc, toast, I } = INK.u;
  const api = INK.api;
  let win = null, c = null;
  const MODE = { demo: '演示', direct: '直连 API', bridge: '后端桥' }, RMODE = { 演示: 'demo', '直连 API': 'direct', 后端桥: 'bridge' };
  const seg = (name, opts, cur) => `<div class="cl-seg" data-seg="${name}">${opts.map(o => `<button type="button" data-v="${esc(o)}" aria-pressed="${o === cur}">${esc(o)}</button>`).join('')}</div>`;
  const steps = names => `<div class="cs-test"><button type="button" data-test>测一下</button><span class="cs-steps" id="csSteps">${names.map(n => `<span>${esc(n)}</span>`).join('')}</span></div>`;
  const bridgeFields = () => `<label class="cs-f">后端桥地址<input data-k="bridge" value="${esc(c.bridge)}" placeholder="${esc(api.conn().bridge || 'https://你的后端')}" autocomplete="off" spellcheck="false"></label>
    <label class="cs-f cs-key">令牌<input data-k="token" type="password" value="${esc(c.token)}" placeholder="后端要的话填" autocomplete="off" spellcheck="false"><button type="button" data-eye aria-label="显示 / 隐藏">${I.eye}</button></label>`;

  function draw() {
    const w = api.meta(win), name = w.kind === 'mate' ? api.prof().him : w.name;
    $('csTitle').textContent = `${name} · 设置`;
    let h = '';
    if (c.kind === 'term') {
      h = `<div class="cs-h">接入方式</div>
        <div class="cs-c">${seg('mode', ['演示', '后端桥'], MODE[c.mode] || '演示')}<p class="cs-note">后端桥把这个 tmux 窗口接到手机上：你说的话打进终端，它的回复、用的工具传回来。部署方法见接入说明。</p></div>
        <div class="cs-h">tmux</div>
        <div class="cs-c"><label class="cs-f">tmux 位置<input data-k="tmux" value="${esc(c.tmux)}" placeholder="会话:窗口，比如 main:1"></label>
          <label class="cs-f">工作目录<input data-k="dir" value="${esc(c.dir)}"></label>
          <div class="cs-f">里面跑的是${seg('agent', ['Claude Code', 'Codex', '其他'], c.agent)}</div>
          ${c.mode === 'bridge' ? bridgeFields() + steps(['后端桥通了', '令牌对了', `找到 ${c.tmux}`]) : ''}</div>
        <div class="cs-h">它自己能做主的</div>
        <div class="cs-c"><div class="cs-row"><span>读文件<small>不用问我</small></span><label class="tg"><input type="checkbox" data-b="autoRead" ${c.autoRead ? 'checked' : ''}><i></i></label></div>
          <div class="cs-row"><span>改文件<small>关着 = 每次都来问我</small></span><label class="tg"><input type="checkbox" data-b="autoEdit" ${c.autoEdit ? 'checked' : ''}><i></i></label></div>
          <div class="cs-row"><span>跑命令<small>关着 = 每次都来问我</small></span><label class="tg"><input type="checkbox" data-b="autoBash" ${c.autoBash ? 'checked' : ''}><i></i></label></div></div>`;
    } else {
      const V = api.VENDORS[c.vendor] || api.VENDORS['自定义'];
      h = `<div class="cs-h">接入方式</div>
        <div class="cs-c">${seg('mode', ['演示', '直连 API', '后端桥'], MODE[c.mode])}<p class="cs-note">${c.mode === 'demo' ? '演示 = 回的都是写好的话，不用填任何东西。' : c.mode === 'direct' ? '直连 = 这台设备直接连模型，Key 只存在这台设备上，聊天记录也只在这台设备。' : '后端桥 = 走你自己的服务器，他的记忆、心潮念都在服务器那边。'}</p></div>`;
      if (c.mode === 'direct') h += `<div class="cs-h">API</div>
        <div class="cs-c"><div class="cs-f">服务商${seg('vendor', Object.keys(api.VENDORS), c.vendor)}</div>
          <label class="cs-f">接口地址<input data-k="base" value="${esc(c.base)}" placeholder="https://…" autocomplete="off" spellcheck="false"></label>
          <p class="cs-note">用中转站：它是 Claude 格式就选 Claude 改地址；是 OpenAI 格式就选「OpenAI 兼容」改地址。</p>
          <label class="cs-f cs-key">API Key<input data-k="key" type="password" value="${esc(c.key)}" placeholder="sk-…（只存在这台设备）" autocomplete="off" spellcheck="false"><button type="button" data-eye aria-label="显示 / 隐藏">${I.eye}</button></label>
          <label class="cs-f">模型<input data-k="model" value="${esc(c.model)}" list="csModels" autocomplete="off" spellcheck="false"><datalist id="csModels">${V.models.map(m => `<option value="${esc(m)}">`).join('')}</datalist></label>
          ${steps(['地址能连上', 'Key 有效', '模型能回话'])}</div>
        <div class="cs-h">回话</div>
        <div class="cs-c"><div class="cs-f">思考强度${seg('effort', api.EFFORTS, c.effort)}</div>
          ${V.format === 'openai' ? `<div class="cs-rg"><span class="rt"><span>温度<small style="color:var(--ink-2)"> 越高越活泼</small></span><b id="vTemp">${c.temp}</b></span><input type="range" data-r="temp" min="0" max="1.5" step="0.1" value="${c.temp}"></div>` : ''}
          <div class="cs-rg"><span class="rt"><span>最多回多长（含思考）</span><b id="vMaxTok">${c.maxTok}</b></span><input type="range" data-r="maxTok" min="1024" max="32768" step="1024" value="${c.maxTok}"></div>
          <div class="cs-rg"><span class="rt"><span>上下文上限（k）</span><b id="vCtx">${c.ctx}</b></span><input type="range" data-r="ctx" min="16" max="1000" step="8" value="${c.ctx}"></div></div>
        <div class="cs-h">${w.kind === 'mate' ? '他是谁' : '常驻提示'}<small>每次都会带上</small></div>
        <div class="cs-c"><label class="cs-f"><textarea data-k="prompt">${esc(c.prompt)}</textarea></label>${w.kind === 'mate' ? '<p class="cs-note">世界书里开着的条目、日历里「也告诉他」的事，会自动跟在后面。</p>' : ''}</div>`;
      if (c.mode === 'bridge') h += `<div class="cs-h">后端桥</div><div class="cs-c">${bridgeFields()}<p class="cs-note">不填就用设置页里那个总的后端地址。</p>${steps(['后端桥通了', '令牌对了', '他在线'])}</div>`;
    }
    h += `<button class="cs-danger" type="button" data-clear>清空这个窗口的聊天</button>`;
    if (w.kind !== 'mate') h += `<button class="cs-danger" type="button" data-del>删掉这个窗口</button>`;
    $('csBody').innerHTML = h;
  }

  function open(id) { win = id; c = api.cfg(id); draw(); const el = $('cs'); el.classList.add('on'); el.setAttribute('aria-hidden', 'false'); }
  function close(save) {
    const el = $('cs'); if (!el.classList.contains('on')) return;
    if (save && c) { c.base = (c.base || '').trim(); c.key = (c.key || '').trim(); c.model = (c.model || '').trim(); api.saveCfg(win, c); INK.chat.reload(); toast('存好了'); }
    el.classList.remove('on'); el.setAttribute('aria-hidden', 'true');
  }
  $('csBack').addEventListener('click', () => close(false));
  $('csDone').addEventListener('click', () => close(true));
  $('csBody').addEventListener('input', e => {
    const k = e.target.dataset.k, r = e.target.dataset.r;
    if (k) c[k] = e.target.value;
    if (r) { c[r] = +e.target.value; const v = $('v' + r[0].toUpperCase() + r.slice(1)); if (v) v.textContent = e.target.value; }
  });
  $('csBody').addEventListener('change', e => { const b = e.target.dataset.b; if (b) c[b] = e.target.checked; });
  $('csBody').addEventListener('click', async e => {
    const sb = e.target.closest('[data-seg] button');
    if (sb) {
      const g = sb.parentElement.dataset.seg, v = sb.dataset.v; sb.parentElement.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === sb));
      if (g === 'mode') { c.mode = RMODE[v]; draw(); }
      else if (g === 'vendor') { c.vendor = v; const V = api.VENDORS[v]; if (V.base || v === '自定义') { c.base = V.base; c.model = V.model; } draw(); }
      else { c[g] = v; if (g === 'agent') draw(); }
      return;
    }
    const ey = e.target.closest('[data-eye]'); if (ey) { const inp = ey.parentElement.querySelector('input'); inp.type = inp.type === 'password' ? 'text' : 'password'; return; }
    const tb = e.target.closest('[data-test]');
    if (tb) {
      const st = [...$('csSteps').children]; st.forEach(x => { x.className = 'run'; x.removeAttribute('title'); }); tb.disabled = true;
      const res = await api.test(win, Object.assign({}, c, { base: (c.base || '').trim(), key: (c.key || '').trim(), model: (c.model || '').trim() }));
      for (let k = 0; k < st.length; k++) {
        await new Promise(r => setTimeout(r, 260));
        st[k].className = res[k].ok === true ? 'ok' : res[k].ok === false ? 'no' : '';
        if (res[k].msg) st[k].title = res[k].msg;
      }
      tb.disabled = false;
      const bad = res.find(x => x.ok === false); toast(bad ? bad.msg : '都通了');
      return;
    }
    const del = e.target.closest('[data-del]');
    if (del) { if (!del.dataset.sure) { del.dataset.sure = 1; del.textContent = '再点一次就删掉'; return; } const id = win; close(false); $('back').click(); api.removeWindow(id); INK.list.draw(); toast('删掉了'); return; }
    const clr = e.target.closest('[data-clear]'); if (clr && !clr.dataset.sure) { clr.dataset.sure = 1; clr.textContent = '再点一次就清空，找不回来'; return; }
    if (clr) { api.clear(win); close(false); INK.chat.reload(); toast('这个窗口清空了'); }
  });

  INK.cs = { open, close };
})(window.INK);
