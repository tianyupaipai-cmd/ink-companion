/* ==========================================================
   聊天列表：上面一张「他」（伴侣，只有一个），下面是工作机
   ========================================================== */
(function (INK) {
  const { $, esc, hm, toast, sheet } = INK.u;
  const api = INK.api;
  const prev = m => !m ? '' : m.kind === 'text' ? m.text : m.kind === 'voice' ? `[语音] ${m.voice.sec}″` : m.kind === 'photo' ? '[照片]' : m.kind === 'file' ? `[文件] ${m.file.name}` : m.ask ? m.ask.title : '';

  async function draw() {
    const ws = api.windows(), him = ws.find(w => w.kind === 'mate'), p = await api.profile(), last = him.last || {};
    const fresh = him.mode === 'demo' && !api.clean() && !api.greeted();
    $('hlist').innerHTML = `<button class="mate" data-win="${him.id}"><div class="av" aria-hidden="true"></div><span class="tx"><b>${esc(p.him)}</b><span class="mood">${esc(api.thought())}</span><p>${esc((last.who === 'me' ? '我：' : '') + prev(last))}</p></span><time>${last.at ? hm(last.at) : ''}</time>${fresh ? '<i class="dot" aria-label="有新消息"></i>' : ''}</button>
      ${ws.length > 1 ? '<div class="ls-h">工作机</div>' : ''}
      ${ws.filter(w => w.kind !== 'mate').map(w => `<button class="win" data-win="${w.id}"><div class="av glyph" style="width:40px;height:40px" aria-hidden="true">${esc(w.g)}</div><span class="tx"><span class="hd"><b>${esc(w.name)}</b><span class="tag ${w.tag[0]}">${esc(w.tag[1])}</span></span><small>${esc(w.where)}</small><p>${esc(prev(w.last))}</p></span><time>${w.last ? hm(w.last.at) : ''}</time></button>`).join('')}`;
  }
  $('hlist').addEventListener('click', e => { const b = e.target.closest('[data-win]'); if (b) INK.chat.enter(b.dataset.win, 'list'); });
  $('listBack').addEventListener('click', () => INK.app.back('list'));

  /* 接一个新窗口：起个名、选类型，接着就打开它的设置 */
  let kind = 'term';
  const setK = k => { kind = k; $('nwKind').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.k === k)); $('nwTmuxF').hidden = k !== 'term'; };
  $('listAdd').addEventListener('click', () => { setK('term'); $('nwName').value = $('nwTmux').value = ''; sheet.open('nwSh'); });
  $('nwKind').addEventListener('click', e => { const b = e.target.closest('[data-k]'); if (b) setK(b.dataset.k); });
  $('nwNo').addEventListener('click', () => sheet.close('nwSh'));
  $('nwSh').addEventListener('click', e => { if (e.target === e.currentTarget) sheet.close('nwSh'); });
  $('nwOk').addEventListener('click', async () => {
    const name = $('nwName').value.trim(); if (!name) { $('nwName').focus(); return toast('先起个名字'); }
    const w = api.addWindow(kind === 'term' ? { name, kind, tmux: $('nwTmux').value.trim() || 'main:1', dir: '~' } : { name, kind });
    sheet.close('nwSh'); await INK.chat.enter(w.id, 'list'); INK.cs.open(w.id);
  });

  INK.list = { draw };
})(window.INK);
