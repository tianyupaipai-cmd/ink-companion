/* ==========================================================
   页面怎么切：点哪块，就从那块放大成整页；返回时缩回那块
   最后加载，负责开机
   ========================================================== */
(function (INK) {
  const { $, buzz } = INK.u;
  const VIEWS = ['hs', 'home', 'chat', 'xc', 'cal', 'wb', 'ab', 'set'];
  const show = v => VIEWS.forEach(id => { $(id).hidden = $(id) !== v; });

  function zoom(el, open, done) {
    const box = document.querySelector('.app'), app = box.getBoundingClientRect(), r = el.getBoundingClientRect(), z = document.createElement('div'); z.className = 'zoomer';
    const at = (x, y, w, h, rad, op) => Object.assign(z.style, { left: x + 'px', top: y + 'px', width: w + 'px', height: h + 'px', borderRadius: rad + 'px', opacity: op });
    const visible = r.width > 0 && r.height > 0;
    const small = visible ? [r.left - app.left, r.top - app.top, r.width, r.height, parseFloat(getComputedStyle(el).borderRadius) || 18, 1] : [app.width / 2 - 30, app.height / 2 - 30, 60, 60, 30, 1], big = [0, 0, app.width, app.height, 0, 1];
    at(...(open ? small : big)); box.appendChild(z); z.getBoundingClientRect();
    if (!open) done();
    at(...(open ? big : small.slice(0, 5).concat(0)));
    setTimeout(() => { if (open) done(); z.style.opacity = 0; setTimeout(() => z.remove(), 260); }, 430);
  }

  const from = {};   // 每一页是从首页哪块点进来的，返回时缩回去
  function goHS(fromLock) {
    INK.chat.leave();
    const hs = $('hs'); show(hs); INK.home.draw();
    hs.classList.remove('show'); if (fromLock) { void hs.offsetWidth; hs.classList.add('show'); }
  }
  function back(key) { const el = from[key] && from[key].isConnected ? from[key] : $('wgHim'); zoom(el, false, () => goHS()); }
  function openFrom(el, key) {
    buzz(8); from[key] = el;
    const go = fn => zoom(el, true, fn);
    if (key === 'call') return go(() => { INK.chat.enter('him', 'hs'); INK.call.start(); });
    if (key === 'him') return go(() => INK.chat.enter('him', 'hs'));
    if (key === 'list') return go(() => { show($('home')); INK.list.draw(); });
    if (key === '日历') return go(() => { show($('cal')); INK.cal.open(); });
    if (key === '世界书') return go(() => { show($('wb')); INK.wb.open(); });
    if (key === '相册') return go(() => { show($('ab')); INK.ab.open(); });
    if (key === '设置') return go(() => { show($('set')); INK.set.open(); });
    if (key === '心潮念') return go(() => { show($('xc')); INK.xc.open(); });
  }

  INK.app = {
    show, zoom, goHS, back, openFrom,
    afterUnlock: () => goHS(true),
    relock(change) { INK.call.hangup(); INK.chat.leave(); VIEWS.forEach(id => { $(id).hidden = true; }); INK.lock.relock(change); }
  };

  // 开机：设过暗号又关了「回来时画」就直接进首页
  if (INK.lock.hasPattern() && !INK.lock.lockOn()) { $('lock').hidden = true; goHS(true); }
})(window.INK);
