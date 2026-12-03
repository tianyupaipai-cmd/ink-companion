/* ==========================================================
   相册：两个人一起存。分栏（全部 / 我存的 / 他存的）→ 相簿 → 按日期三列；点开看大图
   看大图：两个人写的话、写一句、存到手机、移到相簿、发到聊天、删除（进最近删除，30 天能找回）
   ========================================================== */
(function (INK) {
  const { $, esc, ymd, toast, sheet, dayLabel, photoSrc, readImage, I } = INK.u;
  const api = INK.api;
  let A = null, tab = 'all', album = null, trash = false, cur = null;
  const relDay = k => { const n = Math.round((new Date(ymd(new Date()) + 'T00:00') - new Date(k + 'T00:00')) / 864e5); return n === 0 ? '今天' : n === 1 ? '昨天' : `${n} 天前`; };

  async function open() { A = await api.album(); tab = 'all'; album = null; trash = false; draw(); }
  function draw() {
    const live = A.photos.filter(p => !p.del), al = A.albums.find(a => a.id === album);
    $('abTitle').textContent = trash ? '最近删除' : al ? al.name : '相册'; $('abAdd').hidden = trash;
    if (trash) {
      const del = A.photos.filter(p => p.del);
      $('abScroll').innerHTML = `<p class="wb-tip">删掉的照片在这里放 30 天，谁删的都能找回来。</p><div class="ab-grid">${del.map(p => { const left = 30 - Math.round((new Date(ymd(new Date())) - new Date(p.del)) / 864e5); return `<button class="ab-ph" type="button" data-ph="${p.id}"><img src="${esc(photoSrc(p))}" alt=""><span class="left">还剩 ${left} 天</span></button>`; }).join('')}</div>${del.length ? '' : '<div class="cl-card cl-empty">这里是空的</div>'}`;
      return;
    }
    const list = live.filter(p => (tab === 'all' || p.by === tab) && (!album || p.album === album));
    const days = [...new Set(list.map(p => p.date))].sort().reverse();
    const albums = al ? '' : `<div class="ab-albums">${A.albums.map(a => { const ps = live.filter(p => p.album === a.id); return `<button class="ab-al" type="button" data-al="${esc(a.id)}"><span class="cv" style="background-image:url('${ps[0] ? photoSrc(ps[0]) : ''}')"></span><b>${esc(a.name)}</b><small>${ps.length} 张</small></button>`; }).join('')}
      <button class="ab-al new" type="button" data-newal><span class="cv">${I.plus}</span><b>新相簿</b><small>两个人都能放</small></button>
      <button class="ab-al trash" type="button" data-trash><span class="cv">${I.trash}</span><b>最近删除</b><small>${A.photos.filter(p => p.del).length} 张</small></button></div>`;
    $('abScroll').innerHTML = `<div class="ab-tabs" role="tablist">${[['all', '全部'], ['me', '我存的'], ['him', '他存的']].map(([k, n]) => `<button type="button" role="tab" data-tab="${k}" aria-pressed="${tab === k}">${n}<small style="margin-left:4px;color:var(--ink-2);font-weight:400">${live.filter(p => (k === 'all' || p.by === k) && (!album || p.album === album)).length}</small></button>`).join('')}</div>
      ${albums}${days.map(dk => `<div class="ab-day">${dayLabel(dk)}<small>${relDay(dk)}</small></div><div class="ab-grid">${list.filter(p => p.date === dk).map(p => `<button class="ab-ph cl-in" type="button" data-ph="${p.id}" aria-label="${p.by === 'me' ? '我' : '他'}存的照片"><img src="${esc(photoSrc(p))}" alt=""><span class="by ${p.by}">${p.by === 'me' ? '我' : '他'}</span>${p.notes.length ? `<span class="nt">${I.quote}</span>` : ''}</button>`).join('')}</div>`).join('') || '<div class="cl-card cl-empty">这里还没有照片<br>右上角「存一张」</div>'}`;
  }
  function view(p) {
    cur = p; $('abVImg').src = photoSrc(p); $('abVT').textContent = `${p.by === 'me' ? '我' : '他'}存的`;
    const al = A.albums.find(a => a.id === p.album); $('abVS').textContent = `${dayLabel(p.date)}${al ? ' · 相簿「' + al.name + '」' : ''}`;
    $('abVN').innerHTML = p.del ? `<div class="ln">在最近删除里，点下面「恢复」放回去</div>` : `${p.notes.map(n => `<div class="ln"><b class="${n.by}">${n.by === 'me' ? '我' : '他'}</b>${esc(n.text)}</div>`).join('')}<form id="abNoteF"><input id="abNoteIn" placeholder="${p.notes.some(n => n.by === 'me') ? '再写一句…' : '写一句…'}" autocomplete="off"><button>写上</button></form>`;
    const va = $('abV').querySelector('.ab-va'); va.querySelector('[data-va="del"]').lastChild.textContent = p.del ? '恢复' : '删除';
    va.querySelectorAll('[data-va="move"],[data-va="send"]').forEach(b => { b.hidden = !!p.del; });
    $('abV').hidden = false;
  }
  $('abScroll').addEventListener('click', e => {
    const t = e.target.closest('[data-tab]'); if (t) { tab = t.dataset.tab; return draw(); }
    const a = e.target.closest('[data-al]'); if (a) { album = a.dataset.al; $('abScroll').scrollTop = 0; return draw(); }
    if (e.target.closest('[data-trash]')) { trash = true; return draw(); }
    if (e.target.closest('[data-newal]')) { api.newAlbum(`新相簿 ${A.albums.length + 1}`).then(() => { toast('建好了，看大图时能移进去'); draw(); }); return; }
    const ph = e.target.closest('[data-ph]'); if (ph) view(A.photos.find(p => String(p.id) === ph.dataset.ph));
  });
  $('abV').addEventListener('submit', e => { e.preventDefault(); const v = $('abNoteIn').value.trim(); if (!v) return; api.updatePhoto(cur.id, { notes: cur.notes.concat({ by: 'me', text: v }) }); view(cur); draw(); toast('写上了，他会看到'); });
  $('abVClose').addEventListener('click', () => { $('abV').hidden = true; });
  $('abV').querySelector('.ab-va').addEventListener('click', e => {
    const b = e.target.closest('[data-va]'); if (!b) return; const k = b.dataset.va, p = cur;
    if (k === 'save') { const a = document.createElement('a'); a.href = photoSrc(p); a.download = `photo-${p.date}.jpg`; a.click(); toast('存到手机了'); }
    if (k === 'send') { api.send('him', { kind: 'photo', photo: p.src ? { src: p.src, cap: '相册' } : { demo: p.demo, cap: '相册' } }, { reply: false }); toast('发到聊天了'); }
    if (k === 'move') { $('abPick').innerHTML = A.albums.map(a => `<button type="button" data-mv="${esc(a.id)}">${esc(a.name)}${p.album === a.id ? ' ✓' : ''}</button>`).join(''); sheet.open('abSh'); }
    if (k === 'del') { if (p.del) { api.updatePhoto(p.id, { del: null }); toast('放回去了'); } else { api.updatePhoto(p.id, { del: ymd(new Date()) }); toast('移到最近删除了，30 天内能找回'); } $('abV').hidden = true; draw(); }
  });
  $('abShNo').addEventListener('click', () => sheet.close('abSh')); $('abSh').addEventListener('click', e => { if (e.target === e.currentTarget) sheet.close('abSh'); });
  $('abPick').addEventListener('click', e => { const b = e.target.closest('[data-mv]'); if (!b) return; api.updatePhoto(cur.id, { album: b.dataset.mv }); sheet.close('abSh'); view(cur); draw(); toast('移好了'); });
  $('abAdd').addEventListener('click', () => $('abFile').click());
  $('abFile').addEventListener('change', async e => {
    const fs = [...e.target.files]; e.target.value = ''; if (!fs.length) return;
    const srcs = []; for (const f of fs) { try { srcs.push(await readImage(f, 1080)); } catch (x) {} }
    await api.addPhotos(srcs, album); toast(`存了 ${srcs.length} 张`); draw();
  });
  $('abBack').addEventListener('click', () => { if (trash) { trash = false; return draw(); } if (album) { album = null; return draw(); } INK.app.back('相册'); });

  INK.ab = { open };
})(window.INK);
