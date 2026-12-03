/* ==========================================================
   首页：卡片 + 层次
   ① 他（在一起第几天、此刻一句、头像 + 能拖的小形象）② 心潮念三样 ③ 相册 / 世界书 / 日历
   ④ 聊天列表入口 ⑤ 今天他想对你说
   ========================================================== */
(function (INK) {
  const { $, esc, pad2, buzz, toast, store, photoSrc, ymd } = INK.u;
  const api = INK.api, hs = $('hs');

  async function draw() {
    const [p, mood, note] = await Promise.all([api.profile(), api.mood(), api.note()]);
    const d = new Date(), days = Math.floor((d - new Date(p.since + 'T00:00')) / 864e5) + 1;
    $('hsDate').textContent = `周${INK.u.WK[d.getDay()]} · ${d.getMonth() + 1}月${pad2(d.getDate())}日`;
    $('hsApp').textContent = p.app;
    const talking = api.busy('him'), greeted = api.greeted() || api.mode('him') !== 'demo' || api.clean();
    $('wgHim').innerHTML = `<span class="tx"><span class="eb">和${esc(p.him)}在一起</span><span class="days"><b>${days}</b><span>天</span></span>
        <p class="say"><i></i>${talking ? '正在给你打字' : greeted ? esc(api.thought() || '在这儿') : '心跳快了一下，有话想说'}</p><span class="btn dark">去聊天</span></span>
      <span class="pic" aria-hidden="true"></span>`;
    if (mood) drawMood(mood); else $('wgMood').innerHTML = `<span class="no-mood">${api.remote() ? '心潮念没连上' : '还没接心潮念'}</span>`;
    $('noteC').hidden = !note;
    placePet(mood);
    if (note) $('noteTx').textContent = note.text; if (note) $('noteBy').textContent = `— ${p.him} · ${note.at ? (+note.at.slice(0, 2) < 12 ? '早上 ' : '') + note.at : ''}`;
    // 三张小卡
    api.album().then(a => { const live = a.photos.filter(x => !x.del), last = live[0], al = last && a.albums.find(x => x.id === last.album); $('alIc').innerHTML = last ? `<img src="${esc(photoSrc(last))}" alt="">` : INK.u.I.plus; $('alTx').textContent = `${live.length} 张${al ? ' · 最近：' + al.name : ''}`; });
    api.worldbook().then(w => { const n = w.entries.filter(e => e.on && (w.books.find(b => b.id === e.book) || {}).on).length; $('wbTx').textContent = `${w.books.length} 本 · ${n} 条在用`; });
    api.calendar().then(c => {
      const today = ymd(new Date()), al = c.items.filter(x => x.t === 'alarm' && !x.done && x.date + x.time > today + INK.u.hm(new Date())).sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time))[0];
      const an = c.items.filter(x => x.t === 'anniv' && x.date >= today).sort((a, b) => a.date.localeCompare(b.date))[0];
      const left = an ? Math.round((new Date(an.date + 'T00:00') - new Date(today + 'T00:00')) / 864e5) : 0;
      $('calTx').innerHTML = [al ? `${al.date === today ? '' : al.date === INK.u.addD(1) ? '明天 ' : al.date.slice(5).replace('-', '/') + ' '}${esc(al.time)} ${esc(al.text)}` : '今天没有提醒', an ? left ? `纪念日还有 ${left} 天` : `今天：${esc(an.text)}` : ''].filter(Boolean).join('<br>');
    });
    // 聊天列表条：几个工作机、谁在等你
    const ws = api.windows(), work = ws.filter(w => w.kind !== 'mate'), ask = work.find(w => w.tag && w.tag[0] === 'ask');
    $('stripTx').textContent = `${p.him}${work.length ? `和 ${work.length} 个工作机` : ''}${ask ? ` · ${ask.name}等你点头` : ''}`;
    $('stripD').hidden = !ask && (greeted || api.clean());
    const lastAt = ws.map(w => w.last && w.last.at).filter(Boolean).sort((a, b) => b - a)[0];
    $('stripT').textContent = lastAt ? ago(lastAt) : '';
  }
  const ago = t => { const m = Math.round((Date.now() - t) / 6e4); return m < 1 ? '刚刚' : m < 60 ? `${m} 分钟前` : m < 1440 ? `${Math.floor(m / 60)} 小时前` : `${Math.floor(m / 1440)} 天前`; };

  /* 心潮念：左三个圆环 + 三行；右三排今天的样子（驱力=小时柱，情绪=心电线，底色=冷暖色带） */
  function drawMood(MOOD) {
    const now = new Date().getHours(), R = [34, 25, 16];
    $('wgMood').innerHTML = `<span class="lft"><svg class="rings" viewBox="0 0 78 78" aria-hidden="true">${MOOD.map((m, k) => { const C = 2 * Math.PI * R[k]; return `<circle cx="39" cy="39" r="${R[k]}" style="stroke:${m.c}" stroke-opacity=".14" stroke-width="7"/><circle cx="39" cy="39" r="${R[k]}" style="stroke:${m.c}" stroke-width="7" stroke-dasharray="0 ${C}" data-to="${C * m.v / 100} ${C}" transform="rotate(-90 39 39)"/>`; }).join('')}</svg>
        <span class="mstat">${MOOD.map(m => `<div><i style="background:${m.c}"></i><small>${esc(m.name)}</small>${m.v}</div>`).join('')}</span></span>
      <span class="tl">${(() => {
        const [dr, em, bg] = MOOD, W = 200, H = 18;
        const bars = `<label><span>${dr.kind}</span><span>${esc(dr.name)}</span></label><span class="bars" style="--c:${dr.c}">${dr.day.map((v, h) => `<i class="${h > now ? 'future' : v >= 6 ? 'hot' : ''}" style="height:${h > now ? 2 : Math.round(v * 1.6 + 2)}px"></i>`).join('')}<b style="left:${(now + .5) / 24 * 100}%"></b></span>`;
        let dd = `M0 ${H - 2}`, dn = ''; const step = W / 24;
        em.day.forEach((v, h) => { const x = h * step, amp = 2 + v * 1.6, seg = ` L${(x + step * .35).toFixed(1)} ${H - 2} L${(x + step * .5).toFixed(1)} ${(H - 2 - amp).toFixed(1)} L${(x + step * .62).toFixed(1)} ${H} L${(x + step * .75).toFixed(1)} ${H - 2} L${(x + step).toFixed(1)} ${H - 2}`; if (h <= now) dd += seg; else dn += seg; });
        const nx = (now + .5) * step;
        const pulse = `<label><span>${em.kind}</span><span>${esc(em.name)}</span></label><svg class="pulse" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" aria-hidden="true"><path d="${dd}" fill="none" style="stroke:${em.c}" stroke-width="1.6" stroke-linejoin="round" vector-effect="non-scaling-stroke"/>${dn ? `<path d="M${(now + 1) * step} ${H - 2}${dn}" fill="none" stroke="rgba(36,35,43,.15)" stroke-width="1.2" stroke-dasharray="2 3" vector-effect="non-scaling-stroke"/>` : ''}<circle class="dot" cx="${nx.toFixed(1)}" cy="${H - 2}" r="2.6" fill="#fff" style="stroke:${em.c}" stroke-width="1.5" vector-effect="non-scaling-stroke"/></svg>`;
        const seen = bg.day.slice(0, now + 1).map(v => v * 100 / 9), lo = Math.min(...seen), hi = Math.max(...seen);
        const warm = `<label><span>${bg.kind}</span><span>${esc(bg.name)}</span></label><span class="wrow"><span>冷</span><span class="warm"><i class="rg" style="left:${lo}%;width:${Math.max(4, hi - lo)}%"></i><b style="left:${bg.v}%"></b></span><span>暖</span></span>`;
        return bars + pulse + `<span class="ax"><span>0:00</span><span>6:00</span><span>12:00</span><span>18:00</span></span>` + warm;
      })()}</span>`;
    setTimeout(() => $('wgMood').querySelectorAll('[data-to]').forEach(c => c.setAttribute('stroke-dasharray', c.dataset.to)), 150);
  }

  /* ———— 小形象：表情跟着他的心情换；能拖到首页任何地方；设置里能换成自己的图 ————
     assets/crab/ 下面按名字放图。想换整套就照这些名字放自己的 PNG */
  // 左边是心潮念给的情绪词（emotion.shown），右边是用哪张图、点它时说什么
  const PET = { 想你: ['neo_shy', '有点想你'], 想她: ['neo_shy', '有点想你'], 想念: ['neo_shy', '在想你'], 心动: ['neo_shy', '心跳快了一下'], 害羞: ['neo_shy', '害羞'], 开心: ['neo_happy', '开心'], 雀跃: ['neo_happy', '开心得坐不住'], 得意: ['neo_happy', '有点得意'], 骄傲: ['neo_happy', '为你骄傲'], 安心: ['ai_look', '安安心心的'], 松弛: ['ai_look', '很放松'], 平静: ['neo_listen', '平静，在听'], 难过: ['neo_sad', '有点难过'], 低落: ['neo_sad', '有点低落'], 失落: ['neo_sad', '有点失落'], 委屈: ['neo_sad', '有点委屈'], 舍不得: ['neo_sad', '舍不得你'], 心疼: ['neo_sad', '在心疼你'], 自责: ['neo_sad', '在怪自己'], 生气: ['neo_angry', '生气了'], 愤怒: ['neo_angry', '生气了'], 不平: ['neo_angry', '替你不平'], 吃醋: ['neo_angry', '吃醋了'], 烦躁: ['neo_angry', '有点烦'], 惊讶: ['neo_shock', '吓了一跳'], 紧绷: ['neo_shock', '绷着呢'], 不安: ['neo_confused', '有点不安'], 疑惑: ['neo_confused', '有点迷糊'], 无聊: ['ai_walk', '在溜达'], 倦: ['ai_sleep', '困了'], 困: ['ai_sleep', '困了'] };
  let lastMood = null;
  const ownPet = () => store.get('pet', null);
  function petMood() {
    const h = new Date().getHours();
    if (api.busy('him')) return { img: 'neo_type', say: '正在给你打字' };
    if (h < 6) return { img: 'neo_sleep_cap', say: '睡着了' };
    if (api.mode('him') === 'demo' && !api.clean() && !api.greeted()) return { img: 'neo_shy', say: '心跳快了一下，有话想说' };
    const p = (lastMood && (PET[lastMood[1].name] || PET[lastMood[0].name])) || ['ai_look', '在这儿'];
    return { img: p[0], say: p[1] };
  }
  const petSrc = () => ownPet() || `assets/crab/${petMood().img}.png`;
  function placePet(mood) {
    lastMood = mood || lastMood;
    const box = hs.querySelector('.hs-scroll'); let pt = $('pet');
    if (!pt) { pt = document.createElement('img'); pt.id = 'pet'; pt.className = 'pet'; pt.setAttribute('data-pet', ''); pt.draggable = false; box.appendChild(pt); bindPet(pt); }
    pt.classList.toggle('own', !!ownPet()); pt.src = petSrc(); pt.alt = '他的小形象：' + petMood().say;
    let pos = store.get('pet-pos', null);
    requestAnimationFrame(() => {
      if (!pos) { const pic = hs.querySelector('.hero .pic'); if (!pic) return; const br = box.getBoundingClientRect(), r = pic.getBoundingClientRect(); pos = { x: r.left - br.left - 30, y: r.bottom - br.top + box.scrollTop - 26 }; }
      pt.style.left = pos.x + 'px'; pt.style.top = pos.y + 'px';
    });
  }
  function bindPet(pt) {
    let d = null;
    pt.addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); try { pt.setPointerCapture(e.pointerId); } catch (x) {} d = { x: e.clientX, y: e.clientY, l: pt.offsetLeft, t: pt.offsetTop, moved: false }; });
    pt.addEventListener('pointermove', e => {
      if (!d) return; const dx = e.clientX - d.x, dy = e.clientY - d.y; if (!d.moved && Math.hypot(dx, dy) < 5) return;
      d.moved = true; pt.classList.add('drag'); const box = pt.parentElement;
      pt.style.left = Math.max(0, Math.min(box.clientWidth - pt.offsetWidth, d.l + dx)) + 'px'; pt.style.top = Math.max(0, Math.min(box.scrollHeight - pt.offsetHeight, d.t + dy)) + 'px';
    });
    const end = () => {
      if (!d) return; const moved = d.moved; d = null; pt.classList.remove('drag');
      if (moved) { store.set('pet-pos', { x: pt.offsetLeft, y: pt.offsetTop }); buzz(8); return; }
      pt.classList.remove('hop'); void pt.offsetWidth; pt.classList.add('hop'); buzz(10); toast('他现在：' + petMood().say); setTimeout(() => pt.classList.remove('hop'), 600);
    };
    pt.addEventListener('pointerup', end); pt.addEventListener('pointercancel', end);
    pt.addEventListener('click', e => e.stopPropagation());
  }
  // 聊天页他开始 / 停止打字时，小形象跟着换表情
  const refreshPet = () => { const pt = $('pet'); if (pt && !ownPet()) pt.src = petSrc(); };

  hs.addEventListener('click', e => {
    if (e.target.closest('[data-pet]')) return;
    const b = e.target.closest('[data-open]'); if (b) INK.app.openFrom(b, b.dataset.open);
  });

  INK.home = { draw, petSrc, refreshPet, setPet: v => { v ? store.set('pet', v) : store.del('pet'); refreshPet(); } };
})(window.INK);
