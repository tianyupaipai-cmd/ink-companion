/* ==========================================================
   日历：月历卡 + 选中那天的卡片（经期 / 闹钟 / 待办 / 备忘 / 纪念日 / 他的日记）
   右上「记一笔」从底下弹出；他的日记点「读全文」整篇升上来
   ========================================================== */
(function (INK) {
  const { $, esc, pad2, ymd, buzz, toast, sheet, dayLabel, WK, I } = INK.u;
  const api = INK.api;
  let data = null, month = null, sel = null, clT = 'todo';

  // 经期：每次的那几天；预计 = 最后一次开始 + 周期
  function periodSets() {
    const per = new Set(), pred = new Set(), add = (s, start, n) => { for (let k = 0; k < n; k++) { const d = new Date(start + 'T00:00'); d.setDate(d.getDate() + k); s.add(ymd(d)); } };
    data.periods.forEach(p => add(per, p.start, p.days || 5));
    const last = data.periods.map(p => p.start).sort().pop();
    if (last) { const d = new Date(last + 'T00:00'); d.setDate(d.getDate() + (data.cycle || 28)); add(pred, ymd(d), 5); }
    return { per, pred };
  }
  async function open() { data = await api.calendar(); const t = new Date(); month = new Date(t.getFullYear(), t.getMonth(), 1); sel = ymd(t); draw(); }
  function draw() {
    const y = month.getFullYear(), m = month.getMonth(), days = new Date(y, m + 1, 0).getDate(), lead = new Date(y, m, 1).getDay(), today = ymd(new Date());
    const { per: PER, pred: PRED } = periodSets(), on = k => data.items.filter(x => x.date === k), diary = k => data.diary.find(x => x.date === k);
    let g = ''; for (let i = 0; i < lead; i++) g += '<button class="out" tabindex="-1"></button>';
    for (let dd = 1; dd <= days; dd++) {
      const k = `${y}-${pad2(m + 1)}-${pad2(dd)}`, prev = `${y}-${pad2(m + 1)}-${pad2(dd - 1)}`, next = `${y}-${pad2(m + 1)}-${pad2(dd + 1)}`;
      const per = PER.has(k) ? 'per' : PRED.has(k) ? 'pred' : '', set = per === 'per' ? PER : PRED;
      const cls = [k === today ? 'today' : '', k === sel ? 'sel' : '', per, per && !set.has(prev) ? 'ps' : '', per && !set.has(next) ? 'pe' : ''].filter(Boolean).join(' ');
      g += `<button class="${cls}" data-day="${k}" aria-label="${dayLabel(k)}"><b>${dd}</b><span class="dots">${on(k).length ? '<i></i>' : ''}${diary(k) ? '<i class="dy"></i>' : ''}</span></button>`;
    }
    const items = on(sel), dy = diary(sel), diff = Math.round((new Date(sel + 'T00:00') - new Date(today + 'T00:00')) / 864e5);
    let list = '';
    if (PER.has(sel)) { const p = data.periods.find(p => { const d = (new Date(sel + 'T00:00') - new Date(p.start + 'T00:00')) / 864e5; return d >= 0 && d < (p.days || 5); }); list += `<div class="cl-card cl-per cl-in">经期第 <b>${Math.round((new Date(sel + 'T00:00') - new Date(p.start + 'T00:00')) / 864e5) + 1}</b> 天 · 他会多照顾你一点</div>`; }
    if (PRED.has(sel)) list += `<div class="cl-card cl-per cl-in">预计经期 · 他会提前提醒你</div>`;
    items.filter(x => x.t === 'alarm').forEach(a => { list += `<div class="cl-card cl-al cl-in${a.done ? ' done' : ''}"><span class="tm">${esc(a.time)}</span><span class="tx"><b>${esc(a.text)}</b><small>${a.done ? '已经叫过你了' : a.call ? '到点他会叫你' : '只提醒，不打扰'}</small></span><label class="tg" aria-label="到点让他叫你"><input type="checkbox" data-call="${a.id}" ${a.call ? 'checked' : ''}><i></i></label></div>`; });
    const todos = items.filter(x => x.t === 'todo');
    if (todos.length) list += `<div class="cl-card cl-list cl-in"><div class="hd">待办 · ${todos.filter(x => x.done).length}/${todos.length}</div>${todos.map(td => `<button class="cl-todo${td.done ? ' done' : ''}" type="button" data-todo="${td.id}"><i></i><span>${esc(td.text)}</span></button>`).join('')}</div>`;
    items.filter(x => x.t === 'memo').forEach(mm => { list += `<div class="cl-card cl-memo cl-in"><span>${esc(mm.text)}</span></div>`; });
    items.filter(x => x.t === 'anniv').forEach(an => { list += `<div class="cl-card cl-an cl-in"><span class="n">${diff > 0 ? diff : diff === 0 ? '今天' : -diff}<small>${diff > 0 ? '天后' : diff === 0 ? '' : '天前'}</small></span><span><b>${esc(an.text)}</b><small>纪念日 · 每年都提醒</small></span></div>`; });
    if (dy) list += `<button class="cl-card cl-dy cl-in" type="button" data-diary><small>他的日记</small><b>${esc(dy.title)}</b><p>${esc(dy.body)}</p><span>读全文 →</span></button>`;
    if (!list) list = `<div class="cl-card cl-empty cl-in">这天还空着<br>点右上角「记一笔」</div>`;
    $('calScroll').innerHTML = `<div class="cl-card cl-month"><div class="cl-mh"><button type="button" data-mo="-1" aria-label="上个月">${I.left}</button><b>${y} 年 ${m + 1} 月</b><button type="button" data-mo="1" aria-label="下个月">${I.right}</button></div>
      <div class="cl-wk">${[...WK].map(w => `<span>${w}</span>`).join('')}</div><div class="cl-grid">${g}</div>
      <div class="cl-lg"><span><i></i>提醒</span><span><i class="dy"></i>他的日记</span><span><i class="per"></i>经期</span></div></div>
      <div class="cl-dh">${dayLabel(sel)}${sel === today ? '<em>今天</em>' : ''}</div>${list}`;
  }
  $('calScroll').addEventListener('click', e => {
    const mo = e.target.closest('[data-mo]'); if (mo) { month = new Date(month.getFullYear(), month.getMonth() + +mo.dataset.mo, 1); return draw(); }
    const dd = e.target.closest('[data-day]'); if (dd) { sel = dd.dataset.day; buzz(6); return draw(); }
    const td = e.target.closest('[data-todo]'); if (td) { const it = data.items.find(x => x.id === td.dataset.todo); api.updateCal(it.id, { done: !it.done }); buzz(it.done ? 12 : 6); if (it.done) toast('做完了，他会夸你'); return draw(); }
    if (e.target.closest('[data-diary]')) {
      const dy = data.diary.find(x => x.date === sel); $('rdDt').textContent = dayLabel(sel); $('rdT').textContent = dy.title;
      $('rdB').innerHTML = dy.body.split(/(?<=。)/).reduce((a, x, k) => { const g = Math.floor(k / 2); (a[g] = a[g] || []).push(x); return a; }, []).map(x => `<p>${esc(x.join(''))}</p>`).join('');
      return sheet.open('calRd');
    }
  });
  $('calScroll').addEventListener('change', e => { const c = e.target.closest('[data-call]'); if (c) { api.updateCal(c.dataset.call, { call: c.checked }); toast(c.checked ? '到点他会叫你' : '只提醒，不让他叫'); draw(); } });
  $('rdClose').addEventListener('click', () => sheet.close('calRd')); $('calRd').addEventListener('click', e => { if (e.target === e.currentTarget) sheet.close('calRd'); });
  $('calBack').addEventListener('click', () => INK.app.back('日历'));

  /* 记一笔：同一条可以「也告诉他」（送进他的窗口），闹钟可以「到点让他叫你」 */
  const PH = { todo: '比如：取快递', memo: '比如：周六三点那家面包店', alarm: '比如：叫我起床', anniv: '比如：第一次见面', period: '可以不写' };
  function setT(t) { clT = t; $('clType').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', b.dataset.t === t)); $('clText').placeholder = PH[t]; $('clTimeF').hidden = t !== 'alarm'; $('clCallRow').hidden = t !== 'alarm'; $('clTextF').firstChild.textContent = t === 'period' ? '备注' : '写点什么'; }
  $('calAdd').addEventListener('click', () => { setT('todo'); $('clText').value = ''; $('clDate').value = sel; sheet.open('calSh'); setTimeout(() => $('clText').focus(), 350); });
  $('clType').addEventListener('click', e => { const b = e.target.closest('[data-t]'); if (b) setT(b.dataset.t); });
  $('clNo').addEventListener('click', () => sheet.close('calSh'));
  $('calSh').addEventListener('click', e => { if (e.target === e.currentTarget) sheet.close('calSh'); });
  $('clOk').addEventListener('click', async () => {
    const text = $('clText').value.trim(), date = $('clDate').value || sel, tell = $('clTell').checked;
    if (!text && clT !== 'period') { $('clText').focus(); return toast('写点什么再记'); }
    const item = clT === 'alarm' ? { t: 'alarm', date, time: $('clTime').value || '08:00', text, call: $('clCall').checked } : clT === 'todo' ? { t: 'todo', date, text, done: false } : { t: clT, date, text };
    await api.addCal(item, tell);
    sel = date; const d = new Date(date + 'T00:00'); month = new Date(d.getFullYear(), d.getMonth(), 1);
    sheet.close('calSh'); draw(); buzz([10, 30, 10]); toast(tell ? '记下了，也告诉他了' : '记下了');
  });

  INK.cal = { open };
})(window.INK);
