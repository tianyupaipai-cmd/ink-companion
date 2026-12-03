/* ==========================================================
   前端唯一的「接后端」出口。页面只调这里，不直接 fetch。

   聊天窗口各自选接法（窗口右上角齿轮，存在本机 ink-cfg-<窗口id>）：
   - demo   演示：用 js/mock.js 的数据和回复，打开就能点（默认）
   - direct 直连 API：浏览器直接连模型（Claude 格式 / OpenAI 兼容格式），
            Key 只存在这台设备；聊天记录也存在这台设备
   - bridge 后端桥：走你自己的服务器（tmux 里的 Claude Code / Codex，或你自己的伴侣后端）

   日历 / 世界书 / 相册 / 心潮念 / 首页：
   - 没填后端地址（ink-conn.bridge 为空）= 存在这台设备（第一次打开是演示数据）
   - 填了 = 全走后端，接口见每个函数上面的「TODO 接后端」，返回和 mock.js 一样形状就行

   他的回复是一串「事件」，聊天页用 api.listen(窗口id, fn) 收：
     { type: 'turn.start', id }        他开始想（出现呼吸微光）
     { type: 'think', think }          想完了：{ sec, text }
     { type: 'tool', tool }            开始用一个工具：{ icon, label, input, output }（转着光）
     { type: 'tool.done', index, tool } 这个工具用完了
     { type: 'state', text }           顶上的小字：在说… / 在跑…
     { type: 'delta', text }           说出来的字，往后追加
     { type: 'voice', voice }          这一条是语音：{ sec, text, url }
     { type: 'turn.end', msg }         这一轮说完了，msg 是存下来的整条（出错时为 null）
     { type: 'msg', msg }              冒出一整条（他主动发的、审批卡、选项卡、通话记录；你自己发的不用回传）
     { type: 'msg.update', msg }       某一条变了（按 id 替换）
     { type: 'ctx', pct }              上下文用了百分之几
     { type: 'error', message }
   后端桥模式下，这些事件从 SSE 来：GET {后端}/v1/windows/{id}/events
   ========================================================== */
window.INK = window.INK || {};
(function (INK) {
  const { store, clone, uid, sleep, addD, ymd, T0, photoSrc } = INK.u;
  const M = INK.MOCK;

  const local = { cal: null, wb: null, album: null };   // 日历 / 世界书 / 相册在内存里的这份

  /* ———————— 后端地址 ———————— */
  // 全局：日历 / 世界书 / 相册 / 心潮念 / 首页 用这个（设置页填）
  const conn = () => Object.assign({ bridge: '', token: '' }, store.get('conn', {}));
  const remote = () => !!conn().bridge;
  async function bf(path, opt = {}, c = conn()) {
    if (!c.bridge) throw new Error('还没填后端地址');
    const r = await fetch(c.bridge.replace(/\/$/, '') + path, Object.assign({}, opt, {
      headers: Object.assign({ 'content-type': 'application/json' }, c.token ? { authorization: 'Bearer ' + c.token } : {}, opt.headers || {})
    }));
    if (!r.ok) throw new Error('后端返回 ' + r.status);
    return (r.headers.get('content-type') || '').includes('json') ? r.json() : r.text();
  }
  const body = o => ({ method: 'POST', body: JSON.stringify(o) });

  /* ———————— 每个窗口自己的设置 ———————— */
  // 服务商：切了自动填地址和模型。中转站是 Claude 格式就选 Claude 改地址；是 OpenAI 格式就选「OpenAI 兼容」
  const VENDORS = {
    Claude: { format: 'claude', base: 'https://api.anthropic.com', model: 'claude-opus-5-5', models: ['claude-opus-5-5', 'claude-sonnet-5-5', 'claude-haiku-5-5', 'claude-fable-5-2'] },
    'OpenAI 兼容': { format: 'openai', base: 'https://api.openai.com/v1', model: 'gpt-4.1', models: ['gpt-4.1'] },
    DeepSeek: { format: 'openai', base: 'https://api.deepseek.com', model: 'deepseek-chat', models: ['deepseek-chat', 'deepseek-reasoner'] },
    自定义: { format: 'openai', base: '', model: '', models: [] }
  };
  const EFFORTS = ['不想', '少想', '适中', '多想'];
  // 清掉演示内容以后（设置 → 数据）：示例聊天、日历、世界书、相册、心潮念都不再出现
  const clean = () => !!store.get('clean', false);
  const winList = () => store.get('windows', null) || (clean() ? M.windows.filter(w => w.kind === 'mate').map(w => Object.assign({}, w, { mood: '' })) : clone(M.windows));
  const meta = id => winList().find(w => w.id === id) || { id, kind: 'api', name: id, g: '{ }' };
  function defCfg(id) {
    const w = meta(id);
    if (w.kind === 'term') return { kind: 'term', mode: w.added ? 'bridge' : 'demo', tmux: w.tmux || 'main:1', dir: w.dir || '~', agent: w.agent || 'Claude Code', bridge: '', token: '', autoRead: true, autoEdit: false, autoBash: false };
    const vendor = w.vendor || 'Claude', V = VENDORS[vendor];
    return {
      kind: 'api', mode: w.added ? 'direct' : 'demo', vendor, base: V.base, key: '', model: V.model, effort: '适中', temp: 0.8, maxTok: 8192, ctx: 200,
      prompt: w.kind === 'mate' ? '你是「他」，她的伴侣。说话简短、温柔，不说教。她累的时候先让她休息。' : id === 'w3' ? '你是一个翻译助手，只输出译文。' : '',
      bridge: '', token: ''
    };
  }
  const cfg = id => Object.assign(defCfg(id), store.get('cfg-' + id, {}));
  // 窗口自己的后端（没填就用全局的）
  const wconn = id => { const c = cfg(id), g = conn(); return { bridge: c.bridge || g.bridge, token: c.bridge ? c.token : g.token }; };
  const prettyModel = m => String(m || '').replace(/^claude-/, '').replace(/^(\w+)-(\d+)-(\d+)$/, '$1 $2.$3').replace(/^(\w+)-(\d+)$/, '$1 $2').replace(/^\w/, c => c.toUpperCase());

  /* ———————— 聊天记录（本机这份） ———————— */
  const hist = {}, running = {}, again = {}, live = {}, listeners = {}, ctxPct = {};
  let greeted = false, warned = false;
  const revive = m => {
    m = Object.assign({}, m, { at: new Date(m.at) });
    ['voice', 'file'].forEach(k => { if (m[k] && /^blob:/.test(m[k].url || '')) m[k] = Object.assign({}, m[k], { url: '' }); });   // 刷新以后本机临时地址就失效了
    return m;
  };
  function seed(id) {
    return (clean() ? [] : clone(M.history[id] || [])).map(m => { const at = new Date(Date.now() - (m.ago || 0) * 6e4); delete m.ago; return Object.assign({ id: uid() }, m, { at }); });
  }
  function histOf(id) {
    if (hist[id]) return hist[id];
    const mode = cfg(id).mode;
    hist[id] = mode === 'demo' ? seed(id) : mode === 'direct' ? store.get('hist-' + id, []).map(revive) : [];
    return hist[id];
  }
  function saveHist(id) {
    if (cfg(id).mode !== 'direct') return;
    const keep = histOf(id).slice(-200).map(m => { const x = Object.assign({}, m); delete x.streaming; delete x.playing; return x; });
    if (store.set('hist-' + id, keep)) return;
    // 存不下了：旧照片只留一句「[照片]」，再试一次
    keep.slice(0, -10).forEach(m => { if (m.photo && m.photo.src) m.photo = { cap: m.photo.cap, gone: true }; });
    if (!store.set('hist-' + id, keep) && !warned) { warned = true; INK.u.toast('这台设备快存满了，旧照片存不下'); }
  }
  // live = 他正说到一半的这一条。离开聊天页不打断他，回来接着看
  function emit(id, ev) {
    const t = ev.type;
    if (t === 'turn.start') live[id] = { id: ev.id, who: 'him', kind: 'pending', at: new Date() };
    if (['think', 'tool', 'delta', 'voice'].includes(t) && !live[id]) emit(id, { type: 'turn.start', id: uid() });
    const l = live[id];
    if (t === 'think') l.think = ev.think;
    if (t === 'tool') (l.tools = l.tools || []).push(ev.tool);
    if (t === 'tool.done' && l && l.tools) l.tools[ev.index] = ev.tool;
    if (t === 'delta') { if (l.kind !== 'text') Object.assign(l, { kind: 'text', text: '' }); l.text += ev.text; }
    if (t === 'voice') Object.assign(l, { kind: 'voice', voice: ev.voice });
    if (t === 'turn.end') delete live[id];
    if ((t === 'turn.start' || t === 'turn.end') && INK.home) INK.home.refreshPet();
    if (INK.notify && (t === 'turn.end' || t === 'msg') && ev.msg && ev.msg.who === 'him') INK.notify(id, ev.msg);
    const f = listeners[id]; if (f) try { f(ev); } catch (e) { console.error(e); }
  }
  // 让他说一轮。他还在说的时候你又发了，等这轮说完再接着回
  function startTurn(id, plan) {
    if (running[id]) { again[id] = true; return; }
    const c = cfg(id);
    if (c.mode === 'demo' && clean()) return emit(id, { type: 'error', message: '还没接上他：点右上角齿轮' });
    if (c.mode === 'direct' && c.kind === 'api') directTurn(id); else demoTurn(id, plan || demoPlan(id, 'text'));
  }
  function endTurn(id) {
    delete running[id];
    if (again[id]) { delete again[id]; setTimeout(() => startTurn(id), 300); }
  }

  /* ———————— 世界书：按最近几条聊天挑出要带给他的条目 ———————— */
  function worldbookFor(id) {
    const wb = local.wb || wbLocal(), out = { before: [], after: [], chat: [] };
    const recent = histOf(id).slice(-Math.max(1, wb.scan)).map(m => m.text || (m.voice && m.voice.text) || '').join('\n');
    wb.entries.forEach(e => {
      const b = wb.books.find(x => x.id === e.book);
      if (!e.on || !b || !b.on) return;
      if (e.cst || e.kw.some(k => recent.includes(k))) out[e.pos].push(e.text);
    });
    return out;
  }
  function systemFor(id, c) {
    const parts = [];
    if (meta(id).kind === 'mate') {
      const wb = worldbookFor(id);
      parts.push(...wb.before, c.prompt, ...wb.after);
      const p = api.prof(); if (p.me !== M.profile.me || p.him !== M.profile.him) parts.push(`你叫「${p.him}」，和你说话的人叫「${p.me}」。`);
      if (wb.chat.length) parts.push('【刚才聊到的】\n' + wb.chat.join('\n'));
      const tells = store.get('tells', []).slice(-10);
      if (tells.length) parts.push('【她最近记下的事】\n' + tells.map(t => `${t.date} ${t.text}`).join('\n'));
    } else parts.push(c.prompt);
    const d = new Date();
    parts.push(`现在是 ${d.getMonth() + 1}月${d.getDate()}日 周${INK.u.WK[d.getDay()]} ${INK.u.hm(d)}。`);
    return parts.filter(Boolean).join('\n\n');
  }

  /* ———————— 把聊天记录翻成模型要的格式 ———————— */
  function toMessages(id, format) {
    const list = histOf(id).filter(m => m.who !== 'sys' && !m.streaming).slice(-80);
    const photos = list.filter(m => m.kind === 'photo' && photoSrc(m.photo).startsWith('data:image')).slice(-6);
    const out = [];
    list.forEach(m => {
      const role = m.who === 'me' ? 'user' : 'assistant', blocks = [];
      const q = m.quote ? `「引用：${m.quote}」\n` : '';
      if (m.kind === 'text') blocks.push({ type: 'text', text: q + m.text });
      if (m.kind === 'voice') blocks.push({ type: 'text', text: q + `[语音 ${m.voice.sec} 秒] ${m.voice.text || '（没转出文字）'}` });
      if (m.kind === 'file') blocks.push({ type: 'text', text: `[发了一个文件：${m.file.name}，${m.file.size}]` });
      if (m.kind === 'photo') {
        if (role === 'user' && photos.includes(m)) {
          const [, mt, data] = photoSrc(m.photo).match(/^data:([^;]+);base64,(.*)$/) || [];
          blocks.push(format === 'claude' ? { type: 'image', source: { type: 'base64', media_type: mt, data } } : { type: 'image_url', image_url: { url: photoSrc(m.photo) } });
        } else blocks.push({ type: 'text', text: '[照片]' });
      }
      if (!blocks.length) return;
      const last = out[out.length - 1];
      if (last && last.role === role) last.content.push(...blocks); else out.push({ role, content: blocks });
    });
    while (out.length && out[0].role !== 'user') out.shift();
    if (!out.length || out[out.length - 1].role !== 'user') out.push({ role: 'user', content: [{ type: 'text', text: '（继续）' }] });   // 最后一条必须是你说的
    if (format === 'openai') out.forEach(m => { if (m.role === 'assistant' || m.content.every(b => b.type === 'text')) m.content = m.content.map(b => b.text || '').join('\n'); });
    return out;
  }

  /* ———————— 演示回复 ———————— */
  let demoIdx = 0;
  function demoPlan(id, kind) {
    if (meta(id).kind !== 'mate') return meta(id).kind === 'term' ? M.replyTo.work : M.replyTo.api;
    if (M.replyTo[kind]) return M.replyTo[kind];
    return M.replies[demoIdx++ % M.replies.length];
  }
  async function demoTurn(id, plan) {
    const ctl = { stopped: false, stop() { this.stopped = true; } }; running[id] = ctl; const h = histOf(id);
    const m = { id: uid(), who: 'him', kind: 'text', text: '', at: new Date() };
    emit(id, { type: 'turn.start', id: m.id });
    await sleep(plan.think ? 1700 : 900);
    if (plan.think) { m.think = plan.think; emit(id, { type: 'think', think: m.think }); }
    if (plan.tools) {
      m.tools = [];
      emit(id, { type: 'state', text: meta(id).kind === 'mate' ? '在查…' : '在跑…' });
      for (const t of plan.tools) { emit(id, { type: 'tool', tool: Object.assign({}, t, { run: true }) }); await sleep(1200); m.tools.push(t); emit(id, { type: 'tool.done', index: m.tools.length - 1, tool: t }); }
    }
    if (plan.voice) { m.kind = 'voice'; m.voice = plan.voice; emit(id, { type: 'voice', voice: m.voice }); }
    else {
      emit(id, { type: 'state', text: '在说…' });
      for (const ch of plan.text) {
        if (ctl.stopped) break;
        m.text += ch; emit(id, { type: 'delta', text: ch });
        await sleep('，。！？…'.includes(ch) ? 240 : 50 + Math.random() * 60);
      }
    }
    if (hist[id] === h && !ctl.drop && (m.text || m.voice)) h.push(m);   // 中途清空 / 换了接法就不存了
    ctxPct[id] = Math.min(96, (ctxPct[id] != null ? ctxPct[id] : M.ctx[id] || 0) + 4);
    emit(id, { type: 'turn.end', msg: m }); emit(id, { type: 'ctx', pct: ctxPct[id] }); endTurn(id);
  }

  /* ———————— 直连 API ———————— */
  // 思考强度 → Claude 的 effort。Opus 5.5 关不掉思考，「不想」= 最少想
  const EFFORT = { 不想: 'low', 少想: 'medium', 适中: 'high', 多想: 'xhigh' };
  const FALLBACK_MODELS = ['claude-fable-5-2', 'claude-fable-5-1', 'claude-opus-5-5', 'claude-opus-5', 'claude-sonnet-5-5'];
  function claudeReq(c, payload) {
    const headers = {
      'content-type': 'application/json', 'x-api-key': c.key, 'anthropic-version': '2026-10-21',
      'anthropic-dangerous-direct-browser-access': 'true'   // 允许浏览器直连：Key 在这台设备上，只给自己用的设备这么做
    };
    if (FALLBACK_MODELS.includes(c.model) && /^https:\/\/api\.anthropic\.com/.test(c.base || VENDORS.Claude.base)) { headers['anthropic-beta'] = 'server-side-fallback-2026-07-01'; payload.fallbacks = 'default'; }   // 被安全分类器挡下时，服务器自动换模型重答（只对官方地址开，中转站不一定认）
    return { url: (c.base || VENDORS.Claude.base).replace(/\/$/, '') + '/v1/messages', headers, payload };
  }
  async function* sse(resp) {
    const reader = resp.body.getReader(), dec = new TextDecoder(); let buf = '';
    while (true) {
      const { value, done } = await reader.read(); if (done) break;
      buf += dec.decode(value, { stream: true }); let i;
      while ((i = buf.indexOf('\n')) >= 0) {
        const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
        if (!line.startsWith('data:')) continue;
        const d = line.slice(5).trim(); if (!d || d === '[DONE]') continue;
        try { yield JSON.parse(d); } catch (e) {}
      }
    }
  }
  async function directTurn(id) {
    const c = cfg(id);
    if (!c.key) { emit(id, { type: 'error', message: '还没填 API Key：点右上角齿轮' }); return; }
    if (!c.model) { emit(id, { type: 'error', message: '还没填模型：点右上角齿轮' }); return; }
    const ctl = new AbortController(); const run = running[id] = { stop: () => ctl.abort() }; const h = histOf(id);
    const m = { id: uid(), who: 'him', kind: 'text', text: '', at: new Date() }, t0 = Date.now();
    emit(id, { type: 'turn.start', id: m.id });
    let think = '', thinkAt = 0, talking = false, usage = { in: 0, out: 0 }, failed = false;
    const onThink = d => { if (!thinkAt) thinkAt = Date.now(); think += d; };
    const onText = d => {
      if (!talking) { talking = true; if (think.trim()) { m.think = { sec: Math.max(1, Math.round((Date.now() - (thinkAt || t0)) / 1000)), text: think.trim() }; emit(id, { type: 'think', think: m.think }); } emit(id, { type: 'state', text: '在说…' }); }
      m.text += d; emit(id, { type: 'delta', text: d });
    };
    const format = (VENDORS[c.vendor] || VENDORS['自定义']).format;
    try {
      let resp;
      if (format === 'claude') {
        const payload = { model: c.model, max_tokens: c.maxTok || 8192, stream: true, system: systemFor(id, c), messages: toMessages(id, 'claude') };
        if (!/haiku-4|claude-3/.test(c.model)) {
          payload.thinking = { type: 'adaptive', display: 'summarized' };   // 要看「想了几秒」点开的内容，得要摘要
          let eff = EFFORT[c.effort] || 'high'; if (eff === 'xhigh' && /4-6/.test(c.model)) eff = 'max';
          payload.output_config = { effort: eff };
        }
        // 温度：现在的 Claude 接口不收 temperature（发了会报错），所以这里不发
        const q = claudeReq(c, payload);
        resp = await fetch(q.url, { method: 'POST', signal: ctl.signal, headers: q.headers, body: JSON.stringify(q.payload) });
      } else {
        const messages = toMessages(id, 'openai'); messages.unshift({ role: 'system', content: systemFor(id, c) });
        resp = await fetch((c.base || '').replace(/\/$/, '') + '/chat/completions', {
          method: 'POST', signal: ctl.signal, headers: { 'content-type': 'application/json', authorization: 'Bearer ' + c.key },
          body: JSON.stringify({ model: c.model, stream: true, stream_options: { include_usage: true }, messages, temperature: c.temp, max_tokens: c.maxTok })
        });
      }
      if (!resp.ok) throw new Error((resp.status === 401 || resp.status === 403 ? 'Key 不对' : resp.status === 404 ? '地址或模型名不对' : resp.status === 429 ? '请求太多或额度用完了' : '模型返回 ' + resp.status) + '：' + (await resp.text()).slice(0, 120));
      for await (const ev of sse(resp)) {
        if (format === 'claude') {
          if (ev.type === 'message_start') usage.in = (ev.message.usage.input_tokens || 0) + (ev.message.usage.cache_read_input_tokens || 0) + (ev.message.usage.cache_creation_input_tokens || 0);
          if (ev.type === 'content_block_start' && ev.content_block.type === 'thinking' && !thinkAt) thinkAt = Date.now();
          if (ev.type === 'content_block_delta') {
            if (ev.delta.type === 'thinking_delta') onThink(ev.delta.thinking || '');
            if (ev.delta.type === 'text_delta') onText(ev.delta.text);
          }
          if (ev.type === 'message_delta') { usage.out = ev.usage && ev.usage.output_tokens || usage.out; if (ev.delta && ev.delta.stop_reason === 'refusal') onText('\n\n（这一条模型没有回答）'); }
          if (ev.type === 'error') throw new Error(ev.error && ev.error.message || '模型出错了');
        } else {
          const d = (ev.choices && ev.choices[0] && ev.choices[0].delta) || {};
          if (d.reasoning_content || d.reasoning) onThink(d.reasoning_content || d.reasoning);
          if (d.content) onText(d.content);
          if (ev.usage) usage = { in: ev.usage.prompt_tokens || 0, out: ev.usage.completion_tokens || 0 };
        }
      }
    } catch (e) {
      if (e.name !== 'AbortError') { failed = true; emit(id, { type: 'error', message: /Failed to fetch|NetworkError|Load failed/.test(e.message) ? '连不上：检查地址，或这个服务不允许浏览器直连' : e.message }); }
    }
    const ok = !!m.text;
    if (ok && hist[id] === h && !run.drop) { h.push(m); saveHist(id); }
    if (usage.in) { ctxPct[id] = Math.min(100, Math.round((usage.in + usage.out) / ((c.ctx || 200) * 10))); store.set('ctx-' + id, ctxPct[id]); }
    emit(id, { type: 'turn.end', msg: ok ? m : null, failed });
    if (ctxPct[id] != null) emit(id, { type: 'ctx', pct: ctxPct[id] });
    if (failed) delete again[id];
    endTurn(id);
  }

  /* ———————— 后端桥：事件流 ———————— */
  const streams = {};
  // TODO 接后端：GET /v1/windows/{id}/events（SSE），每条 data 是上面写的一个事件 JSON。令牌在 authorization 头里
  async function openStream(id) {
    const c = wconn(id); if (!c.bridge || streams[id]) return;
    const ctl = streams[id] = new AbortController();
    while (!ctl.signal.aborted) {
      try {
        const r = await fetch(c.bridge.replace(/\/$/, '') + `/v1/windows/${encodeURIComponent(id)}/events`, { signal: ctl.signal, headers: c.token ? { authorization: 'Bearer ' + c.token } : {} });
        if (r.status === 401 || r.status === 403) { emit(id, { type: 'error', message: '后端令牌不对' }); return; }
        if (r.ok) for await (const ev of sse(r)) {
          if (ev.msg) ev.msg = revive(ev.msg);
          const h = histOf(id), i = ev.msg ? h.findIndex(x => x.id === ev.msg.id) : -1;
          if (ev.msg && ['turn.end', 'msg', 'msg.update'].includes(ev.type)) { if (i >= 0) h[i] = ev.msg; else h.push(ev.msg); }
          emit(id, ev);
        }
      } catch (e) {}
      if (!ctl.signal.aborted) await sleep(3000);   // 断了过三秒再连
    }
  }
  const closeStream = id => { if (streams[id]) { streams[id].abort(); delete streams[id]; } };

  /* ======================== 聊天 ======================== */
  const api = {
    VENDORS, EFFORTS, prettyModel, conn, remote,
    setConn(c) { store.set('conn', c); local.cal = local.wb = local.album = null; Object.keys(streams).forEach(closeStream); api.keepHim(); },
    // 开了通知：后端桥模式下，离开聊天页也一直听着他
    keepHim() { if (cfg('him').mode === 'bridge' && store.get('notify', {}).on) openStream('him'); },
    cfg, meta,
    saveCfg(id, c) {
      const was = cfg(id), moved = was.mode !== c.mode;
      store.set('cfg-' + id, c);
      if (moved) { if (running[id]) running[id].stop(); delete again[id]; delete hist[id]; delete ctxPct[id]; delete live[id]; }
      if (moved || was.bridge !== c.bridge || was.token !== c.token) { closeStream(id); if (c.mode === 'bridge' && listeners[id]) openStream(id); }
      // tmux 窗口：告诉后端这个窗口对应哪个 tmux、它自己能做主什么
      // TODO 接后端：PUT /v1/windows/{id} { name, tmux, dir, agent, autoRead, autoEdit, autoBash }
      if (c.kind === 'term' && c.mode === 'bridge') bf(`/v1/windows/${encodeURIComponent(id)}`, { method: 'PUT', body: JSON.stringify({ name: meta(id).name, tmux: c.tmux, dir: c.dir, agent: c.agent, autoRead: c.autoRead, autoEdit: c.autoEdit, autoBash: c.autoBash }) }, wconn(id)).catch(e => INK.u.toast('后端没存上：' + e.message));
    },
    mode: id => cfg(id).mode,
    busy: id => !!live[id],
    live: id => live[id] ? clone(live[id]) : null,
    msgs: histOf,
    greeted: () => greeted,

    // 窗口列表（他 + 工作机），带最后一条。列表存在这台设备上，不用接后端
    windows() {
      return winList().map(w => {
        const c = cfg(w.id), h = histOf(w.id), last = [...h].reverse().find(m => m.who !== 'sys');
        const where = w.kind === 'term' ? `tmux · ${c.tmux} · ${c.dir}` : w.kind === 'mate' ? (c.mode === 'demo' ? '在线' : prettyModel(c.model)) : `API · ${c.mode === 'demo' ? (w.vendor || 'Claude') : prettyModel(c.model)}`;
        const ask = h.some(m => m.ask && m.ask.state === 'pending');
        const tag = ask ? ['ask', '等你点头'] : live[w.id] ? ['run', '在跑'] : (w.tag || ['', '空闲']);
        return Object.assign({}, w, { where, last, tag, mode: c.mode });
      });
    },
    // 接一个新窗口。w = { name, kind: 'term' | 'api' }；细节去它的设置里填。删掉：他那个窗口不能删
    addWindow(w) { const l = winList(), n = Object.assign({ id: uid(), g: w.kind === 'term' ? '>_' : '{ }', tag: ['', '空闲'], added: true }, w); l.push(n); store.set('windows', l); return n; },
    removeWindow(id) { if (meta(id).kind === 'mate') return; if (running[id]) running[id].stop(); closeStream(id); store.set('windows', winList().filter(w => w.id !== id)); ['cfg-', 'hist-', 'ctx-'].forEach(k => store.del(k + id)); delete hist[id]; },

    // 审批卡 / 选项卡。answer = allow | deny，或者选的那一项文字
    // TODO 接后端：POST /v1/windows/{id}/answer { mid, answer }（tmux 窗口 = 按对应的键）
    async answer(id, mid, answer) {
      const m = histOf(id).find(x => x.id === mid); if (!m || m.ask.state !== 'pending') return;
      if (cfg(id).mode === 'bridge') await bf(`/v1/windows/${encodeURIComponent(id)}/answer`, body({ mid, answer }), wconn(id));   // 没送到就抛错，卡片还能再点
      m.ask.state = answer === 'deny' ? 'denied' : 'done'; m.ask.answer = answer;
      emit(id, { type: 'msg.update', msg: m });
      if (cfg(id).mode === 'demo') startTurn(id, answer === 'deny' ? M.replyTo.deny : M.replyTo.work);
    },
    // 打「/」出来的命令（只有 tmux 窗口有）。TODO 接后端：GET /v1/windows/{id}/commands → [[命令, 说明]]
    async commands(id) {
      if (meta(id).kind !== 'term') return [];
      if (cfg(id).mode === 'bridge') { try { return await bf(`/v1/windows/${encodeURIComponent(id)}/commands`, {}, wconn(id)); } catch (e) { return []; } }
      return M.commands;
    },

    // 打开窗口时拿聊天记录。TODO 接后端：GET /v1/windows/{id}/history?limit=60 → { items: [...消息] }
    async history(id) {
      if (cfg(id).mode === 'bridge') {
        try { const r = await bf(`/v1/windows/${encodeURIComponent(id)}/history?limit=60`, {}, wconn(id)); hist[id] = (r.items || []).map(revive); }
        catch (e) { emit(id, { type: 'error', message: '后端没连上：' + e.message }); hist[id] = hist[id] || []; }
      }
      return histOf(id);
    },

    // 聊天页进来时挂上；离开时 off()
    listen(id, fn) {
      listeners[id] = fn;
      if (cfg(id).mode === 'bridge') openStream(id);
      return () => { if (listeners[id] === fn) delete listeners[id]; if (!(id === 'him' && store.get('notify', {}).on)) closeStream(id); };
    },

    // 发一条。msg = { kind: text|voice|photo|file, text, voice:{sec,text,url}, photo:{src,cap}, file:{name,size,ext,url}, quote }
    // reply=false：只放进记录，不让他回（比如从相册发过来的照片）
    // TODO 接后端：POST /v1/windows/{id}/send  body = { msg }。回复走事件流
    async send(id, msg, { reply = true } = {}) {
      const m = Object.assign({ id: uid(), who: 'me', at: new Date() }, msg);
      histOf(id).push(m);
      const c = cfg(id);
      if (c.mode === 'bridge') {
        try { await bf(`/v1/windows/${encodeURIComponent(id)}/send`, body({ msg: m, reply }), wconn(id)); }
        catch (e) { emit(id, { type: 'error', message: '没发出去：' + e.message }); }
        return m;
      }
      saveHist(id);
      if (reply) startTurn(id, c.mode === 'demo' && !running[id] ? demoPlan(id, m.kind) : null);
      return m;
    },
    // 第一次进他的窗口，演示里他先开口
    greet(id) {
      if (greeted || clean() || meta(id).kind !== 'mate' || cfg(id).mode !== 'demo') return false;
      greeted = true; setTimeout(() => { if (!running[id]) demoTurn(id, M.greet); }, 650); return true;
    },
    // 停下。TODO 接后端：POST /v1/windows/{id}/interrupt（tmux 窗口 = 按一下 Esc）
    stop(id) {
      if (running[id]) running[id].stop();
      if (cfg(id).mode === 'bridge') bf(`/v1/windows/${encodeURIComponent(id)}/interrupt`, { method: 'POST' }, wconn(id)).catch(() => {});
    },
    // 重新生成最后一条。TODO 接后端：POST /v1/windows/{id}/regenerate
    async regenerate(id) {
      const h = histOf(id), i = h.map(m => m.who).lastIndexOf('him'); if (i < 0) return;
      const c = cfg(id);
      h.splice(i, 1); saveHist(id);
      if (c.mode === 'bridge') return bf(`/v1/windows/${encodeURIComponent(id)}/regenerate`, { method: 'POST' }, wconn(id)).catch(e => emit(id, { type: 'error', message: e.message }));
      startTurn(id);
    },
    // 改自己发的。改的是最后一句，就把他后面的回答去掉重新回；改更早的只改字。TODO 接后端：PATCH /v1/windows/{id}/messages/{mid} { text }
    edit(id, mid, text) {
      const m = histOf(id).find(x => x.id === mid); if (!m) return;
      m.text = text;
      const h = histOf(id), i = h.indexOf(m), again_ = !h.slice(i + 1).some(x => x.who === 'me');
      if (again_) { if (running[id]) { running[id].drop = true; running[id].stop(); } h.splice(i + 1); }
      saveHist(id);
      if (cfg(id).mode !== 'bridge') { if (again_) startTurn(id); return; }
      bf(`/v1/windows/${encodeURIComponent(id)}/messages/${mid}`, { method: 'PATCH', body: JSON.stringify({ text }) }, wconn(id)).catch(() => {});
    },
    // 删一条。TODO 接后端：DELETE /v1/windows/{id}/messages/{mid}
    remove(id, mid) {
      const h = histOf(id), i = h.findIndex(x => x.id === mid); if (i >= 0) h.splice(i, 1); saveHist(id);
      if (cfg(id).mode === 'bridge') bf(`/v1/windows/${encodeURIComponent(id)}/messages/${mid}`, { method: 'DELETE' }, wconn(id)).catch(() => {});
    },
    // 清空这个窗口。TODO 接后端：POST /v1/windows/{id}/clear
    clear(id) {
      if (running[id]) running[id].stop(); delete again[id];
      hist[id] = []; store.del('hist-' + id); store.del('ctx-' + id); ctxPct[id] = 0;
      if (cfg(id).mode === 'bridge') bf(`/v1/windows/${encodeURIComponent(id)}/clear`, { method: 'POST' }, wconn(id)).catch(() => {});
    },

    // 上下文用了百分之几。TODO 接后端：GET /v1/windows/{id}/context → { used, max }
    async ctx(id) {
      const mode = cfg(id).mode;
      if (mode === 'bridge') { try { const r = await bf(`/v1/windows/${encodeURIComponent(id)}/context`, {}, wconn(id)); return Math.round(r.used / r.max * 100); } catch (e) { return 0; } }
      if (ctxPct[id] == null) ctxPct[id] = mode === 'demo' && !clean() ? (M.ctx[id] || 0) : store.get('ctx-' + id, 0);
      return ctxPct[id];
    },
    // 压缩。直连：只留最近 20 条；后端桥：POST /v1/windows/{id}/compact（tmux 窗口 = 输入 /compact 回车）
    async compact(id) {
      const mode = cfg(id).mode;
      if (mode === 'bridge') { await bf(`/v1/windows/${encodeURIComponent(id)}/compact`, { method: 'POST' }, wconn(id)); return api.ctx(id); }
      if (mode === 'direct') { const h = histOf(id); h.splice(0, Math.max(0, h.length - 20)); saveHist(id); }
      ctxPct[id] = mode === 'demo' ? 12 : Math.round((ctxPct[id] || 0) * 0.3); store.set('ctx-' + id, ctxPct[id]);
      return ctxPct[id];
    },

    // 语音转文字。演示 / 直连：用按住说话时手机自己听写出来的字。TODO 接后端：POST /v1/windows/{id}/transcribe/{mid} → { text }
    async transcribe(id, mid) {
      const m = histOf(id).find(x => x.id === mid);
      if (cfg(id).mode === 'bridge') { try { return (await bf(`/v1/windows/${encodeURIComponent(id)}/transcribe/${mid}`, { method: 'POST' }, wconn(id))).text; } catch (e) { return '（转不出来：' + e.message + '）'; } }
      return (m && m.voice && m.voice.text) || '（这条没听写出文字）';
    },

    // 传文件 / 录音。返回 { url }。演示 / 直连：只在这台设备上能打开。TODO 接后端：POST /v1/upload（multipart，字段 file）→ { url }
    async upload(file, id) {
      const c = id ? wconn(id) : conn();
      if ((id ? cfg(id).mode === 'bridge' : remote()) && c.bridge) {
        const fd = new FormData(); fd.append('file', file, file.name || 'voice.webm');
        const r = await fetch(c.bridge.replace(/\/$/, '') + '/v1/upload', { method: 'POST', body: fd, headers: c.token ? { authorization: 'Bearer ' + c.token } : {} });
        if (!r.ok) throw new Error('上传失败 ' + r.status);
        return r.json();
      }
      return { url: URL.createObjectURL(file) };
    },

    // 挂断以后记一行「通话 m:ss」。TODO 接后端：POST /v1/windows/{id}/call-log { sec }（后端记好再从事件流发回 msg）
    logCall(id, sec) {
      if (cfg(id).mode === 'bridge') { bf(`/v1/windows/${encodeURIComponent(id)}/call-log`, body({ sec }), wconn(id)).catch(() => {}); return; }
      const m = { id: uid(), who: 'sys', kind: 'call', call: { sec }, at: new Date() };
      histOf(id).push(m); saveHist(id); emit(id, { type: 'msg', msg: m });
    },

    // 测一下：三步 [{ ok, msg }]，ok 为 null = 没走到
    async test(id, c) {
      const steps = [{ ok: null }, { ok: null }, { ok: null }];
      const fail = (i, msg) => { steps[i] = { ok: false, msg }; return steps; };
      if (c.mode === 'demo') return steps.map(() => ({ ok: true, msg: '演示' }));
      if (c.mode === 'bridge') {
        const b = c.bridge || conn().bridge, tk = c.bridge ? c.token : conn().token;
        if (!b) return fail(0, '没填后端桥地址');
        let r;
        // TODO 接后端：GET /v1/ping → { ok: true, version }；带 ?window= 时顺便看一眼这个窗口（tmux 在不在、里面跑的是什么）
        try { r = await fetch(b.replace(/\/$/, '') + '/v1/ping?window=' + encodeURIComponent(id) + (c.tmux ? '&tmux=' + encodeURIComponent(c.tmux) : ''), { headers: tk ? { authorization: 'Bearer ' + tk } : {} }); }
        catch (e) { return fail(0, '连不上（地址、https 或跨域）'); }
        steps[0] = { ok: true };
        if (r.status === 401 || r.status === 403) return fail(1, '令牌不对');
        if (!r.ok) return fail(1, '后端返回 ' + r.status);
        const j = await r.json().catch(() => ({}));
        steps[1] = { ok: true }; steps[2] = j.ok ? { ok: true, msg: j.version ? 'v' + j.version : '' } : { ok: false, msg: j.error || '后端说不行' };
        return steps;
      }
      if (!c.base) return fail(0, '没填接口地址');
      if (!c.key) return fail(0, '没填 API Key');
      if (!c.model) return fail(0, '没填模型');
      const format = (VENDORS[c.vendor] || VENDORS['自定义']).format;
      let r;
      try {
        // 真的发一句很短的话（会用掉一点点额度）
        if (format === 'claude') {
          const q = claudeReq(c, { model: c.model, max_tokens: 64, messages: [{ role: 'user', content: 'ping' }] });
          if (!/haiku-4|claude-3/.test(c.model)) q.payload.output_config = { effort: 'low' };
          r = await fetch(q.url, { method: 'POST', headers: q.headers, body: JSON.stringify(q.payload) });
        } else {
          r = await fetch(c.base.replace(/\/$/, '') + '/chat/completions', { method: 'POST', headers: { 'content-type': 'application/json', authorization: 'Bearer ' + c.key }, body: JSON.stringify({ model: c.model, max_tokens: 16, messages: [{ role: 'user', content: 'ping' }] }) });
        }
      } catch (e) { return fail(0, '连不上（地址，或这家不允许浏览器直连）'); }
      steps[0] = { ok: true };
      if (r.status === 401 || r.status === 403) return fail(1, 'Key 不对');
      steps[1] = { ok: true };
      if (!r.ok) { const t = await r.text().catch(() => ''); return fail(2, (r.status === 404 ? '模型名不对？' : '返回 ' + r.status) + ' ' + t.slice(0, 60)); }
      steps[2] = { ok: true };
      return steps;
    }
  };

  /* ======================== 首页 ======================== */
  // App 名、两个人、在一起的第一天。TODO 接后端：GET /v1/profile → 同 MOCK.profile
  api.prof = () => Object.assign({}, M.profile, store.get('profile', {}));   // 这台设备上记着的那份
  api.profile = async () => {
    const p = api.prof();
    if (remote()) { try { Object.assign(p, await bf('/v1/profile')); } catch (e) {} }
    return p;
  };
  // 改名字、头像、在一起的第一天。TODO 接后端：PUT /v1/profile（头像是 dataURL）
  api.saveProfile = async patch => {
    const ok = store.set('profile', Object.assign(store.get('profile', {}), patch));
    if (remote()) await bf('/v1/profile', { method: 'PUT', body: JSON.stringify(patch) }).catch(e => INK.u.toast('后端没存上：' + e.message));
    return ok;
  };
  // 今天他想对你说的一句。TODO 接后端：GET /v1/note/today → { text, at: 'HH:MM' }
  api.note = async () => { if (remote()) { try { return await bf('/v1/note/today'); } catch (e) { return null; } } return clean() ? null : M.note; };
  /* ———— 心潮念 ———— */
  // 演示数据换成快照的样子
  function demoSnap() {
    const x = clone(M.mood), now = Date.now(), iso = m => new Date(now - m * 6e4).toISOString(), h = m => new Date(now - m * 6e4).getHours(), half = Array.from({ length: 48 }, (_, i) => (47 - i) * 30);
    return {
      drives: x.drives.map(([key, short, value, trend, sub], k) => ({ key, short, label: short, value, trend, sub, satiety: null, trail: half.map(m => ({ at: iso(m), v: m ? (k ? value * (.55 + x.driveDay[(h(m) + k * 3) % 24] / 14) : x.driveDay[h(m)] / 9) : value })) })),
      emotion: Object.assign(x.emotion, { journal: half.map(m => ({ at: iso(m), valence: x.valenceDay[h(m)] / 9 + Math.sin(m / 95) * .05, arousal: x.arousalDay[h(m)] / 9 })), marks: x.marks.map(m => Object.assign(m, { at: iso(m.ago) })) }),
      stamen: x.stamen, body: x.body, mixed: null, thoughts: { lines: [{ text: x.thought }] }, dreams: x.dreams.map(d => Object.assign(d, { createdAt: iso(d.ago) }))
    };
  }
  let snap = null;
  // 没接 / 没连上都是 null（不拿演示数据冒充他的心情）
  // TODO 接后端：GET /v1/xinchao → 心潮念的 /v1/dashboard/snapshot 原样转过来，再把 /v1/body 的结果放进 body
  api.xinchao = async () => { if (remote()) { try { snap = await bf('/v1/xinchao'); } catch (e) { snap = null; } } else snap = clean() ? null : demoSnap(); return snap; };
  api.warmth = m => m > .15 ? '偏暖' : m < -.15 ? '偏冷' : '不冷不热';
  // 他在想什么（首页和聊天列表那一行）
  api.thought = () => { const l = snap && snap.thoughts && snap.thoughts.lines; return l && l[0] ? l[0].text : remote() || clean() ? '' : meta('him').mood; };
  // 首页那三样：从快照里算。day = 今天每小时 0–9
  api.mood = async () => {
    const s = await api.xinchao(); if (!s || !(s.drives || []).length) return null;
    const n = v => Math.max(0, Math.min(1, +v || 0)), today = new Date().toDateString(), H = new Date().getHours();
    const day = (list, get) => { const a = Array.from({ length: 24 }, () => []); (list || []).forEach(p => { const d = new Date(p.at); if (d.toDateString() === today) a[d.getHours()].push(n(get(p))); }); let last = a.find(x => x.length); last = last ? last[0] : 0; return a.map((x, h) => { if (h > H) return 0; if (x.length) last = x.reduce((p, q) => p + q, 0) / x.length; return Math.round(last * 9); }); };
    const top = s.drives.reduce((a, b) => (b.value > a.value ? b : a)), e = s.emotion || {}, m = s.stamen && s.stamen.mood;
    return [
      { kind: '最高驱力', name: top.short || top.label, v: Math.round(n(top.value) * 100), c: 'var(--slate)', day: day(top.trail, p => p.v) },
      { kind: '实时情绪', name: e.shown || e.label || '平静', v: Math.round(n(e.arousal) * 100), c: '#8e99a8', day: day(e.journal, p => p.arousal) },
      { kind: '底色', name: m == null ? '还看不出' : api.warmth(m), v: m == null ? 50 : Math.round((+m + 1) * 50), c: 'var(--glow)', day: day(e.journal, p => p.valence) }
    ];
  };

  /* ======================== 日历 ======================== */
    function calLocal() {
    if (local.cal) return local.cal;
    let c = store.get('cal', null);
    if (!c) {
      c = clean() ? { items: [], diary: [], periods: [], cycle: 28 } : {
        items: M.calendar.map((x, i) => Object.assign({ id: 'c' + (i + 1), date: addD(x.day) }, x, { day: undefined })),
        diary: M.diary.map(x => ({ date: addD(x.day), title: x.title, body: x.body })),
        periods: [{ start: addD(M.period.start), days: M.period.days, demo: true }], cycle: M.period.cycle
      };
      c.items.forEach(x => delete x.day);
      store.set('cal', c);
    }
    return (local.cal = c);
  }
  const saveCal = () => { if (!remote()) store.set('cal', local.cal); };
  // → { items: [{ id, date, t, text, time, call, done }], diary: [{ date, title, body }], periods: [{ start, days }], cycle }
  // TODO 接后端：GET /v1/calendar → 同上（他的日记由后端从他的窗口里收）
  api.calendar = async () => {
    if (remote()) { try { local.cal = await bf('/v1/calendar'); return local.cal; } catch (e) { INK.u.toast('日历没连上后端'); } }
    return calLocal();
  };
  // 记一笔。tell = 也告诉他。TODO 接后端：POST /v1/calendar/items { item, tell }（tell 时后端把这条送进他的窗口；闹钟到点让他发消息 / 打电话）
  api.addCal = async (item, tell) => {
    const c = local.cal || calLocal();
    if (item.t === 'period') c.periods.push({ start: item.date, days: 5 });
    else { item.id = uid(); c.items.push(item); }
    if (remote()) return bf('/v1/calendar/items', body({ item, tell })).catch(e => INK.u.toast('后端没存上：' + e.message));
    saveCal();
    if (tell) { const t = store.get('tells', []); t.push({ date: item.date, text: (item.t === 'period' ? '经期开始了' : item.text) + (item.time ? ' ' + item.time : '') }); store.set('tells', t.slice(-30)); }
  };
  // 改一条（勾掉待办、闹钟要不要叫你）。TODO 接后端：PATCH /v1/calendar/items/{id}
  api.updateCal = async (id, patch) => {
    const c = local.cal || calLocal(), it = c.items.find(x => x.id === id); if (!it) return;
    Object.assign(it, patch);
    if (remote()) return bf(`/v1/calendar/items/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }).catch(() => {});
    saveCal();
  };

  /* ======================== 世界书 ======================== */
  function wbLocal() { return local.wb || (local.wb = store.get('wb', null) || (clean() ? { scan: 8, books: [], entries: [] } : clone(M.worldbook))); }
  const saveWb = () => { if (!remote()) store.set('wb', local.wb); };
  // → { scan, books: [{ id, name, desc, c, on }], entries: [{ id, book, text, kw, cst, pos, on }] }
  // TODO 接后端：GET /v1/worldbook（伴侣后端拼提示词时按同样的规则挑条目）
  api.worldbook = async () => {
    if (remote()) { try { local.wb = await bf('/v1/worldbook'); return local.wb; } catch (e) { INK.u.toast('世界书没连上后端'); } }
    return wbLocal();
  };
  // TODO 接后端：PUT /v1/worldbook/scan { scan }
  api.setScan = n => { wbLocal().scan = n; remote() ? bf('/v1/worldbook/scan', { method: 'PUT', body: JSON.stringify({ scan: n }) }).catch(() => {}) : saveWb(); };
  // 建一本 / 改一本（开关）。TODO 接后端：PUT /v1/worldbook/books/{id}
  api.saveBook = b => {
    const w = wbLocal(), i = w.books.findIndex(x => x.id === b.id); i >= 0 ? (w.books[i] = b) : w.books.push(b);
    remote() ? bf(`/v1/worldbook/books/${b.id}`, { method: 'PUT', body: JSON.stringify(b) }).catch(() => {}) : saveWb();
  };
  // 加一条 / 改一条。TODO 接后端：PUT /v1/worldbook/entries/{id}
  api.saveEntry = e => {
    const w = wbLocal(), i = w.entries.findIndex(x => x.id === e.id); i >= 0 ? (w.entries[i] = e) : w.entries.push(e);
    remote() ? bf(`/v1/worldbook/entries/${e.id}`, { method: 'PUT', body: JSON.stringify(e) }).catch(() => {}) : saveWb();
  };
  // TODO 接后端：DELETE /v1/worldbook/entries/{id}
  api.delEntry = id => { const w = wbLocal(); w.entries = w.entries.filter(x => x.id !== id); remote() ? bf(`/v1/worldbook/entries/${id}`, { method: 'DELETE' }).catch(() => {}) : saveWb(); };

  /* ======================== 相册 ======================== */
  function albumLocal() {
    if (local.album) return local.album;
    let a = store.get('album', null);
    if (!a && clean()) a = { albums: [], photos: [] };
    if (!a) { a = clone(M.album); a.photos.forEach(p => { p.date = addD(p.day); p.del = p.del != null ? addD(p.del) : null; p.notes = p.notes || []; p.album = p.album || null; delete p.day; }); }
    // 最近删除放满 30 天的，清掉
    const today = new Date(ymd(T0) + 'T00:00');
    a.photos = a.photos.filter(p => !p.del || (today - new Date(p.del + 'T00:00')) / 864e5 < 30);
    return (local.album = a);
  }
  const saveAlbum = () => { if (!remote() && !store.set('album', local.album)) INK.u.toast('这台设备存不下了，接上后端才能存更多照片'); };
  // → { albums: [{ id, name }], photos: [{ id, by, src | demo, date, album, notes: [{ by, text }], del }] }
  // TODO 接后端：GET /v1/album
  api.album = async () => {
    if (remote()) { try { local.album = await bf('/v1/album'); return local.album; } catch (e) { INK.u.toast('相册没连上后端'); } }
    return albumLocal();
  };
  // 存几张（srcs 是已经缩好的 dataURL）。TODO 接后端：POST /v1/album/photos { photos: [{ src, album }] }（src 可以先走 /v1/upload 换成地址）
  api.addPhotos = async (srcs, album) => {
    const a = albumLocal(), added = srcs.map(src => ({ id: uid(), by: 'me', src, date: ymd(new Date()), album: album || null, notes: [], del: null }));
    a.photos.unshift(...added);
    if (remote()) return bf('/v1/album/photos', body({ photos: added })).catch(e => INK.u.toast('后端没存上：' + e.message));
    saveAlbum();
  };
  // 改一张：写一句 { notes } / 移到相簿 { album } / 删除 { del: 日期 } / 恢复 { del: null }
  // TODO 接后端：PATCH /v1/album/photos/{id}（写一句时后端顺便告诉他）
  api.updatePhoto = async (id, patch) => {
    const p = albumLocal().photos.find(x => x.id === id); if (!p) return;
    Object.assign(p, patch);
    remote() ? bf(`/v1/album/photos/${id}`, { method: 'PATCH', body: JSON.stringify(patch) }).catch(() => {}) : saveAlbum();
  };
  // TODO 接后端：POST /v1/album/albums { name } → { id, name }
  api.newAlbum = async name => {
    const al = { id: uid(), name }; albumLocal().albums.push(al);
    remote() ? bf('/v1/album/albums', body(al)).catch(() => {}) : saveAlbum();
    return al;
  };

  /* ======================== 数据 ======================== */
  api.clean = clean;
  // 清掉演示内容。自己记的日历、写的世界书、存的照片留着；演示模式的聊天本来就不保存
  api.startClean = () => {
    const c = calLocal(), w = wbLocal(), a = albumLocal(), demoT = new Set(M.calendar.map(x => x.text)), demoD = new Set(M.diary.map(x => x.title)), demoE = new Map(M.worldbook.entries.map(x => [x.id, x.text])), demoB = new Set(M.worldbook.books.map(x => x.id));
    c.items = c.items.filter(x => !(/^c\d+$/.test(x.id) && demoT.has(x.text))); c.diary = c.diary.filter(x => !demoD.has(x.title)); c.periods = c.periods.filter(x => !x.demo);
    w.entries = w.entries.filter(x => demoE.get(x.id) !== x.text); w.books = w.books.filter(b => !demoB.has(b.id) || w.entries.some(e => e.book === b.id));
    a.photos = a.photos.filter(x => !x.demo); a.albums = a.albums.filter(x => !M.album.albums.some(y => y.id === x.id) || a.photos.some(p => p.album === x.id));
    if (!remote()) { store.set('cal', c); store.set('wb', w); store.set('album', a); }
    const wins = store.get('windows', null); if (wins) store.set('windows', wins.filter(x => x.kind === 'mate' || x.added || cfg(x.id).mode !== 'demo').map(x => x.kind === 'mate' ? Object.assign(x, { mood: '' }) : x));
    else { const keep = M.windows.filter(x => x.kind === 'mate' || cfg(x.id).mode !== 'demo').map(x => Object.assign({}, x, { mood: '' })); store.set('windows', keep); }
    if (!store.get('profile', {}).since) store.set('profile', Object.assign(store.get('profile', {}), { since: ymd(new Date()) }));
    store.set('clean', true);
    Object.keys(hist).forEach(id => { if (cfg(id).mode === 'demo') { if (running[id]) running[id].stop(); delete hist[id]; delete ctxPct[id]; } });
  };
  // 备份：不带 Key、令牌、暗号
  api.backup = () => {
    const data = {};
    store.keys().filter(k => !k.startsWith('lock-')).forEach(k => { let v = store.get(k, null); if (k === 'conn' || k.startsWith('cfg-')) v = Object.assign({}, v, { key: undefined, token: undefined }); data[k] = v; });
    return { app: 'ink', at: new Date().toISOString(), data };
  };
  api.restore = f => {
    if (!f || f.app !== 'ink' || !f.data || typeof f.data !== 'object') throw new Error('不是备份文件');
    const keep = {}; store.keys().filter(k => k === 'conn' || k.startsWith('cfg-')).forEach(k => { keep[k] = store.get(k, {}); });   // 这台设备上填过的 Key 留着
    store.keys().filter(k => !k.startsWith('lock-')).forEach(k => store.del(k));
    Object.entries(f.data).forEach(([k, v]) => {
      if (k.startsWith('lock-')) return;
      // 地址没变才把 Key 接回去，免得别人给的备份把你的 Key 发到别处
      const o = keep[k]; if (o && v && o.base === v.base && o.bridge === v.bridge) v = Object.assign({}, v, o.key ? { key: o.key } : {}, o.token ? { token: o.token } : {});
      store.set(k, v);
    });
  };

  INK.api = api;
  api.keepHim();
})(window.INK);
