/* ==========================================================
   世界书：一本本书 → 书里的条目 → 改一条
   聊到关键词时，相关条目悄悄带给他；「常驻」的每次都带（直连模式由 api.js 拼进提示词）
   ========================================================== */
(function (INK) {
  const { $, esc, toast, sheet } = INK.u;
  const api = INK.api;
  const POSN = { before: '人设前面', after: '人设后面', chat: '聊天前面' };
  let W = null, book = null, edit = null, kws = [], pos = 'after';

  async function open() { W = await api.worldbook(); book = null; draw(); }
  function draw() {
    const bk = W.books.find(b => b.id === book);
    $('wbTitle').textContent = bk ? bk.name : '世界书'; $('wbNewTx').textContent = bk ? '加一条' : '新建一本';
    if (!bk) {
      $('wbScroll').innerHTML = `<p class="wb-tip">聊到关键词时，相关的条目会悄悄带给他；「常驻」的每次都带。</p>
        <div class="cs-c"><div class="cs-rg"><span class="rt"><span>在最近几条聊天里找关键词</span><b id="vScan">${W.scan}</b></span><input type="range" id="wbScanR" min="1" max="50" value="${W.scan}"></div></div>
        ${W.books.map(b => { const es = W.entries.filter(e => e.book === b.id); return `<div class="wb-bk cl-in${b.on ? '' : ' off'}" data-bk="${b.id}" role="button" tabindex="0"><span class="cv" style="--c:${esc(b.c)}">${esc(b.name[0])}</span><span class="tx"><b>${esc(b.name)}</b><small>${esc(b.desc)}</small><em>${es.length} 条 · ${es.filter(e => e.on).length} 条开着</em></span><label class="tg" aria-label="整本开关"><input type="checkbox" data-bon="${b.id}" ${b.on ? 'checked' : ''}><i></i></label></div>`; }).join('')}`;
    } else {
      const es = W.entries.filter(e => e.book === bk.id);
      $('wbScroll').innerHTML = `<p class="wb-tip">${esc(bk.desc)}${bk.on ? '' : ' · 这本现在关着，他看不到'}</p>
        ${es.map(e => `<div class="wb-en cl-in${e.on ? '' : ' off'}" data-en="${e.id}" role="button" tabindex="0"><span class="hd">${e.cst ? '<span class="chip const">常驻</span>' : e.kw.map(k => `<span class="chip">${esc(k)}</span>`).join('')}<span class="pos">${POSN[e.pos]}</span></span><p>${esc(e.text)}</p><span class="ft"><small>${e.on ? '开着' : '关着'}</small><label class="tg" aria-label="开关"><input type="checkbox" data-eon="${e.id}" ${e.on ? 'checked' : ''}><i></i></label></span></div>`).join('') || '<div class="cl-card cl-empty">这本还是空的</div>'}
        <button class="wb-add" type="button" data-addent>+ 加一条</button>`;
    }
  }
  function openSheet(e) {
    edit = e || null; $('wbShT').textContent = e ? '改一条' : '加一条'; $('wbText').value = e ? e.text : ''; $('wbConst').checked = e ? e.cst : false; $('wbOn').checked = e ? e.on : true;
    kws = e ? e.kw.slice() : []; pos = e ? e.pos : 'after'; drawKw(); $('wbPos').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.v === pos));
    $('wbKwF').hidden = $('wbConst').checked; $('wbDel').hidden = !e;
    sheet.open('wbSh');
  }
  function drawKw() { const box = $('wbKw'), inp = $('wbKwIn'); box.querySelectorAll('.chip').forEach(c => c.remove()); kws.forEach((k, i) => box.insertBefore(Object.assign(document.createElement('span'), { className: 'chip', innerHTML: `${esc(k)}<button type="button" data-kx="${i}" aria-label="删掉">×</button>` }), inp)); }
  $('wbKwIn').addEventListener('keydown', e => { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); const v = e.target.value.trim(); if (v && !kws.includes(v)) { kws.push(v); drawKw(); } e.target.value = ''; } });
  $('wbKw').addEventListener('click', e => { const x = e.target.closest('[data-kx]'); if (x) { kws.splice(+x.dataset.kx, 1); drawKw(); } else $('wbKwIn').focus(); });
  $('wbConst').addEventListener('change', e => { $('wbKwF').hidden = e.target.checked; });
  $('wbPos').addEventListener('click', e => { const b = e.target.closest('[data-v]'); if (!b) return; pos = b.dataset.v; $('wbPos').querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', x === b)); });
  $('wbNo').addEventListener('click', () => sheet.close('wbSh')); $('wbSh').addEventListener('click', e => { if (e.target === e.currentTarget) sheet.close('wbSh'); });
  $('wbOk').addEventListener('click', () => {
    const text = $('wbText').value.trim(), cst = $('wbConst').checked, pend = $('wbKwIn').value.trim(); if (pend && !kws.includes(pend)) kws.push(pend);
    if (!text) return toast('写点他要知道的');
    if (!cst && !kws.length) return toast('不是常驻的话，至少要一个关键词');
    api.saveEntry(Object.assign(edit ? Object.assign({}, edit) : { id: Date.now(), book }, { text, cst, kw: cst ? [] : kws.slice(), pos, on: $('wbOn').checked }));
    sheet.close('wbSh'); draw(); toast('存好了');
  });
  $('wbDel').addEventListener('click', () => { if (!edit) return; api.delEntry(edit.id); sheet.close('wbSh'); draw(); toast('删掉了'); });
  $('wbScroll').addEventListener('input', e => { if (e.target.id === 'wbScanR') $('vScan').textContent = e.target.value; });
  $('wbScroll').addEventListener('change', e => {
    if (e.target.id === 'wbScanR') return api.setScan(+e.target.value);
    const bo = e.target.dataset.bon, eo = e.target.dataset.eon;
    if (bo) { api.saveBook(Object.assign({}, W.books.find(b => b.id === +bo), { on: e.target.checked })); toast(e.target.checked ? '整本打开了' : '整本关了，他看不到'); draw(); }
    if (eo) { api.saveEntry(Object.assign({}, W.entries.find(x => x.id === +eo), { on: e.target.checked })); draw(); }
  });
  $('wbScroll').addEventListener('click', e => {
    if (e.target.closest('.tg')) return;
    const bk = e.target.closest('[data-bk]'); if (bk) { book = +bk.dataset.bk; $('wbScroll').scrollTop = 0; return draw(); }
    const en = e.target.closest('[data-en]'); if (en) return openSheet(W.entries.find(x => x.id === +en.dataset.en));
    if (e.target.closest('[data-addent]')) return openSheet(null);
  });
  $('wbNew').addEventListener('click', () => {
    if (book) return openSheet(null);
    const n = W.books.length + 1;
    api.saveBook({ id: Date.now(), name: `新的一本 ${n}`, desc: '点进去加条目', c: ['#2b3440', '#e8622c', '#8e99a8', '#b5a48f'][n % 4], on: true });
    draw(); toast('建好了，点进去加条目');
  });
  $('wbBack').addEventListener('click', () => { if (book) { book = null; return draw(); } INK.app.back('世界书'); });

  INK.wb = { open };
})(window.INK);
