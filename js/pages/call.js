/* ==========================================================
   语音通话：盖在整个 App 上，换页不断，他说话时头像外面的光圈跟着声音动；
   收起成一个能拖的圆电话，松手贴边，点一下回到通话；挂断记一行「通话 m:ss」
   现在是演示（字幕是 mock.js 里的 callLines）。
   TODO 接后端：真通话接 PaiVoice（https://github.com/tianyupaipai-cmd/pai-voice），
   把 start() 里的演示换成 PaiVoice 的连接，字幕和 speaking 用它推过来的
   ========================================================== */
(function (INK) {
  const { $, pad2, buzz, sleep } = INK.u;
  const chat = document.querySelector('.app');
  let C = null;

  function start() {
    if (C) return show();
    C = { t0: 0, li: 0, mute: false, win: INK.chat.cur() };
    $('call').hidden = false; $('callPill').hidden = true; $('ct').textContent = '正在接通…'; $('subPrev').textContent = ''; $('subCur').textContent = ''; buzz(15);
    setTimeout(() => { if (!C) return; C.t0 = Date.now(); C.tick = setInterval(tick, 120); lines(); }, 1400);
  }
  const show = () => { $('call').hidden = false; $('callPill').hidden = true; };
  function tick() {
    const s = Math.floor((Date.now() - C.t0) / 1000), tm = `${Math.floor(s / 60)}:${pad2(s % 60)}`; $('ct').textContent = '通话中 ' + tm; $('pillT').textContent = tm;
    const amp = C.speaking === 'him' ? .3 + Math.random() * .7 : C.speaking === 'me' ? .1 + Math.random() * .2 : 0;
    document.querySelectorAll('#call .halo').forEach((h, i) => { h.style.setProperty('--s', 1 + amp * (i ? .42 : .22)); h.style.setProperty('--o', .25 + amp * .6); });
  }
  async function lines() {
    const L = INK.MOCK.callLines;
    while (C) {
      const [who, text] = L[C.li++ % L.length]; C.speaking = who; const cur = $('subCur');
      cur.className = who === 'me' ? 'who-me' : ''; cur.textContent = '';
      for (const ch of text) { if (!C) return; cur.textContent += ch; await sleep(90); }
      if (!C) return; C.speaking = null; await sleep(1300); if (!C) return; $('subPrev').textContent = (who === 'me' ? '我：' : INK.api.prof().him + '：') + text;
    }
  }
  function hangup() {
    if (!C) return; const sec = C.t0 ? Math.round((Date.now() - C.t0) / 1000) : 0, win = C.win; clearInterval(C.tick); C = null;
    $('call').hidden = true; $('callPill').hidden = true; buzz([20, 30, 20]);
    INK.api.logCall(win, sec);
  }
  $('callMin').addEventListener('click', () => { $('call').hidden = true; $('callPill').hidden = false; });
  $('hang').addEventListener('click', hangup);
  $('mute').addEventListener('click', e => { if (C) C.mute = !C.mute; e.currentTarget.classList.toggle('on'); e.currentTarget.lastChild.textContent = C && C.mute ? '已静音' : '静音'; });
  $('spk').addEventListener('click', e => e.currentTarget.classList.toggle('on'));

  /* 收起后的圆电话：能拖，松手贴到最近的一边；点一下回到通话 */
  const pill = $('callPill'); let drag = null;
  pill.addEventListener('pointerdown', e => { const r = pill.getBoundingClientRect(), app = chat.getBoundingClientRect(); drag = { x: e.clientX, y: e.clientY, l: r.left - app.left, t: r.top - app.top, moved: false }; try { pill.setPointerCapture(e.pointerId); } catch (x) {} });
  pill.addEventListener('pointermove', e => {
    if (!drag) return; const dx = e.clientX - drag.x, dy = e.clientY - drag.y; if (!drag.moved && Math.hypot(dx, dy) < 6) return;
    drag.moved = true; pill.classList.add('drag'); const app = chat.getBoundingClientRect();
    pill.style.right = 'auto'; pill.style.left = Math.max(4, Math.min(app.width - 60, drag.l + dx)) + 'px'; pill.style.top = Math.max(60, Math.min(app.height - 140, drag.t + dy)) + 'px';
  });
  pill.addEventListener('pointerup', () => {
    if (!drag) return; const d = drag; drag = null; pill.classList.remove('drag');
    if (!d.moved) return show();
    const app = chat.getBoundingClientRect(), r = pill.getBoundingClientRect(), left = r.left - app.left + 28 < app.width / 2;
    pill.style.left = left ? '14px' : (app.width - 70) + 'px';
  });

  INK.call = { start, hangup, active: () => !!C };
})(window.INK);
