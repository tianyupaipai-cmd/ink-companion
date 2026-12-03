/* ==========================================================
   小工具：各页共用。全挂在 window.INK.u 上（不用打包工具，双击 index.html 就能开）
   ========================================================== */
window.INK = window.INK || {};
(function (INK) {
  const $ = id => document.getElementById(id);
  const pad2 = n => String(n).padStart(2, '0');
  const hm = d => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
  const esc = s => String(s == null ? '' : s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const ymd = d => `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
  const T0 = new Date();
  const addD = n => { const d = new Date(T0); d.setDate(d.getDate() + n); return ymd(d); };
  const WK = '日一二三四五六';
  const dayLabel = k => { const d = new Date(k + 'T00:00'); return `${d.getMonth() + 1}月${d.getDate()}日 周${WK[d.getDay()]}`; };
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const clone = x => JSON.parse(JSON.stringify(x));
  const uid = () => 'm' + Date.now().toString(36) + Math.random().toString(36).slice(2, 6);

  /* 手机上配一点震动（iPhone 浏览器不支持就安静跳过） */
  const buzz = p => { try { navigator.vibrate && navigator.vibrate(p); } catch (e) {} };
  const toast = t => { const e = document.createElement('div'); e.className = 'toast'; e.textContent = t; document.querySelector('.app').appendChild(e); setTimeout(() => e.remove(), 1600); };

  /* 存在这台设备上：键名统一加 ink- 前缀。隐私模式存不了就只放内存 */
  const mem = {};
  const store = {
    get(k, d) { if (k in mem) return clone(mem[k]); try { const v = localStorage.getItem('ink-' + k); return v == null ? d : JSON.parse(v); } catch (e) { return d; } },
    set(k, v) { try { localStorage.setItem('ink-' + k, JSON.stringify(v)); delete mem[k]; return true; } catch (e) { mem[k] = v; return false; } },
    del(k) { delete mem[k]; try { localStorage.removeItem('ink-' + k); } catch (e) {} },
    keys() { try { return Object.keys(localStorage).filter(k => k.startsWith('ink-')).map(k => k.slice(4)); } catch (e) { return Object.keys(mem); } }
  };

  /* 动画小帮手 */
  const anim = (ms, step, end) => { const t0 = performance.now(); const f = now => { const k = Math.min(1, (now - t0) / ms); step(k); k < 1 ? requestAnimationFrame(f) : end && end(); }; requestAnimationFrame(f); };
  const ease = k => 1 - Math.pow(1 - k, 3);

  /* 底部弹层：开 / 关（带一点弹） */
  const sheet = {
    open(id) { const sh = $(id); sh.hidden = false; requestAnimationFrame(() => sh.classList.add('on')); },
    close(id) { const sh = $(id); sh.classList.remove('on'); setTimeout(() => { sh.hidden = true; }, 300); }
  };

  const fmtSize = n => n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB';

  /* 选的图片缩一下再存（长边 max 像素），返回 dataURL。直连模式发给模型、存在本机都用它 */
  function readImage(file, max = 1280) {
    return new Promise((ok, no) => {
      const r = new FileReader();
      r.onerror = no;
      r.onload = () => { const img = new Image(); img.onerror = no; img.onload = () => {
        const k = Math.min(1, max / Math.max(img.width, img.height)), c = document.createElement('canvas');
        c.width = Math.round(img.width * k); c.height = Math.round(img.height * k); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        ok(c.toDataURL(file.type === 'image/png' && max <= 300 ? 'image/png' : 'image/jpeg', .84));
      }; img.src = r.result; };
      r.readAsDataURL(file);
    });
  }

  /* 演示照片：用画布现画，不用外链。接上后端以后用不到 */
  const photoCache = {};
  function makePhoto(kind) {
    if (photoCache[kind]) return photoCache[kind];
    const c = document.createElement('canvas'); c.width = 600; c.height = 450; const g = c.getContext('2d');
    let seed = [...kind].reduce((a, ch) => a + ch.charCodeAt(0), 3); const rnd = () => { seed = (seed * 9301 + 49297) % 233280; return seed / 233280; };
    if (kind === 'snow') {
      let gr = g.createLinearGradient(0, 0, 0, 450); gr.addColorStop(0, '#c9d1e4'); gr.addColorStop(.62, '#eef0f5'); gr.addColorStop(1, '#f8f8fa'); g.fillStyle = gr; g.fillRect(0, 0, 600, 450);
      g.fillStyle = '#5d6478'; for (const [x, h] of [[80, 120], [150, 90], [470, 140], [540, 100]]) { g.beginPath(); g.moveTo(x, 330 - h); g.lineTo(x - h * .32, 330); g.lineTo(x + h * .32, 330); g.fill(); }
      g.fillStyle = '#e9ebf1'; g.fillRect(0, 330, 600, 120); g.fillStyle = 'rgba(255,255,255,.9)';
      for (let i = 0; i < 140; i++) { g.beginPath(); g.arc(rnd() * 600, rnd() * 450, rnd() * 2.4 + .6, 0, 7); g.fill(); }
      g.strokeStyle = 'rgba(60,62,75,.55)'; g.lineWidth = 14; g.strokeRect(7, 7, 586, 436); g.lineWidth = 6; g.beginPath(); g.moveTo(300, 0); g.lineTo(300, 450); g.stroke();
    } else if (kind === 'sky' || kind === 'dusk' || kind === 'night' || kind === 'field') {
      const C = { sky: ['#9fbbe0', '#e6eef7'], dusk: ['#f0a27a', '#f7dcc4'], night: ['#1f2a44', '#3d4a6b'], field: ['#cfe0f0', '#f3f1ea'] }[kind];
      let gr = g.createLinearGradient(0, 0, 0, 450); gr.addColorStop(0, C[0]); gr.addColorStop(1, C[1]); g.fillStyle = gr; g.fillRect(0, 0, 600, 450);
      if (kind === 'night') { g.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { g.globalAlpha = rnd(); g.beginPath(); g.arc(rnd() * 600, rnd() * 300, rnd() * 1.6, 0, 7); g.fill(); } g.globalAlpha = 1; g.fillStyle = '#f6eed8'; g.beginPath(); g.arc(440, 110, 36, 0, 7); g.fill(); g.fillStyle = '#1f2a44'; g.beginPath(); g.arc(456, 100, 32, 0, 7); g.fill(); }
      if (kind === 'dusk') { g.fillStyle = '#fbe3b8'; g.beginPath(); g.arc(300, 300, 70, 0, 7); g.fill(); g.fillStyle = '#7b6a8c'; g.fillRect(0, 330, 600, 120); }
      if (kind === 'sky') { g.fillStyle = 'rgba(255,255,255,.85)'; [[160, 150, 50], [210, 140, 64], [260, 155, 46], [420, 230, 40], [460, 222, 52]].forEach(([x, y, r]) => { g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }); }
      if (kind === 'field') { g.fillStyle = '#9db98a'; g.beginPath(); g.moveTo(0, 300); g.quadraticCurveTo(300, 240, 600, 310); g.lineTo(600, 450); g.lineTo(0, 450); g.fill(); g.fillStyle = '#7fa06d'; g.beginPath(); g.moveTo(0, 360); g.quadraticCurveTo(320, 320, 600, 380); g.lineTo(600, 450); g.lineTo(0, 450); g.fill(); }
    } else {
      let gr = g.createLinearGradient(0, 0, 600, 450); gr.addColorStop(0, '#efe4d6'); gr.addColorStop(1, '#d9c6ae'); g.fillStyle = gr; g.fillRect(0, 0, 600, 450);
      g.fillStyle = 'rgba(255,255,255,.55)'; g.beginPath(); g.ellipse(300, 250, 170, 120, 0, 0, 7); g.fill();
      g.fillStyle = '#f7f3ee'; g.beginPath(); g.ellipse(300, 235, 112, 80, 0, 0, 7); g.fill();
      g.fillStyle = '#7a5038'; g.beginPath(); g.ellipse(300, 230, 88, 60, 0, 0, 7); g.fill();
      g.strokeStyle = '#f1e3d3'; g.lineWidth = 6; g.beginPath(); g.moveTo(275, 222); g.bezierCurveTo(280, 200, 320, 200, 325, 222); g.bezierCurveTo(318, 248, 282, 248, 275, 222); g.stroke();
      g.strokeStyle = '#f7f3ee'; g.lineWidth = 16; g.beginPath(); g.arc(415, 232, 30, -1.2, 1.2); g.stroke();
    }
    return (photoCache[kind] = c.toDataURL('image/jpeg', .85));
  }
  /* 照片对象 → 能放进 <img> 的地址：{ src } 直接用；{ demo: 'snow' } 现画一张 */
  const photoSrc = p => (p && (p.src || (p.demo && makePhoto(p.demo)))) || '';

  const waveOf = (seed, n) => { const s = typeof seed === 'number' ? seed : [...String(seed)].reduce((a, c) => a + c.charCodeAt(0), 0) % 97; return Array.from({ length: n }, (_, i) => 5 + Math.round(16 * Math.abs(Math.sin(s * 9.1 + i * 1.7) * Math.cos(i * .53 + s)))); };

  /* 线条小图标（stroke 跟着 currentColor） */
  const I = {
    play: '<svg class="i" viewBox="0 0 24 24"><path d="M8 5.5v13l10.5-6.5z"/></svg>',
    pause: '<svg class="i" viewBox="0 0 24 24"><rect x="7" y="5.5" width="3.6" height="13" rx="1"/><rect x="13.4" y="5.5" width="3.6" height="13" rx="1"/></svg>',
    chev: '<svg class="i chev" viewBox="0 0 24 24" style="width:10px;height:10px"><path d="m9 6 6 6-6 6"/></svg>',
    search: '<svg class="i" viewBox="0 0 24 24"><circle cx="11" cy="11" r="6"/><path d="m20 20-4.5-4.5"/></svg>',
    sun: '<svg class="i" viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6l1.4 1.4M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/></svg>',
    note: '<svg class="i" viewBox="0 0 24 24"><path d="M6 4.5h12v15H6z"/><path d="M9 9h6M9 12.5h6M9 16h3"/></svg>',
    phone: '<svg class="i" viewBox="0 0 24 24"><path d="M6.6 4.5h2.6l1.4 3.6-1.8 1.2a10 10 0 0 0 5.9 5.9l1.2-1.8 3.6 1.4v2.6a2 2 0 0 1-2.2 2A15.5 15.5 0 0 1 4.6 6.7a2 2 0 0 1 2-2.2z"/></svg>',
    up: '<svg class="i" viewBox="0 0 24 24"><path d="M12 19V5M6 11l6-6 6 6"/></svg>',
    stop: '<svg class="i" viewBox="0 0 24 24"><rect x="5" y="5" width="14" height="14" rx="2.5"/></svg>',
    mic: '<svg class="i" viewBox="0 0 24 24"><rect x="9" y="3.5" width="6" height="11" rx="3"/><path d="M5.5 11.5a6.5 6.5 0 0 0 13 0M12 18v2.5"/></svg>',
    kb: '<svg class="i" viewBox="0 0 24 24"><rect x="3" y="6" width="18" height="12" rx="3"/><path d="M7 10h.01M10.5 10h.01M14 10h.01M17.5 10h.01M8 14h8"/></svg>',
    copy: '<svg class="i" viewBox="0 0 24 24"><rect x="8" y="8" width="11" height="11" rx="2.5"/><path d="M16 8V6.5A2.5 2.5 0 0 0 13.5 4h-7A2.5 2.5 0 0 0 4 6.5v7A2.5 2.5 0 0 0 6.5 16H8"/></svg>',
    quote: '<svg class="i" viewBox="0 0 24 24"><path d="M5 6.5h14v9H11l-4.5 3.5v-3.5H5z"/></svg>',
    speak: '<svg class="i" viewBox="0 0 24 24"><path d="M4.5 9.5h3.5L12.5 5.5v13l-4.5-4H4.5z"/><path d="M16 9a4 4 0 0 1 0 6"/></svg>',
    edit: '<svg class="i" viewBox="0 0 24 24"><path d="M4.5 19.5 5.4 15 15.6 4.8a2 2 0 0 1 2.8 0l.8.8a2 2 0 0 1 0 2.8L9 18.6z"/></svg>',
    redo: '<svg class="i" viewBox="0 0 24 24"><path d="M4.5 12a7.5 7.5 0 1 0 2.2-5.3"/><path d="M4.5 4.5v4h4"/></svg>',
    trash: '<svg class="i" viewBox="0 0 24 24"><path d="M4.5 7h15M9.5 7V4.8h5V7M6.5 7l.9 12.2c.1 1 .9 1.8 1.9 1.8h5.4c1 0 1.8-.8 1.9-1.8L17.5 7"/></svg>',
    save: '<svg class="i" viewBox="0 0 24 24"><path d="M12 4v11M7 10l5 5 5-5M5 19.5h14"/></svg>',
    text: '<svg class="i" viewBox="0 0 24 24"><path d="M5 6h14M5 11h14M5 16h9"/></svg>',
    open: '<svg class="i" viewBox="0 0 24 24"><path d="M14 4.5h5.5V10M19.5 4.5 11 13M18 14v4.5a1 1 0 0 1-1 1H5.5a1 1 0 0 1-1-1V7a1 1 0 0 1 1-1H10"/></svg>',
    term: '<svg class="i" viewBox="0 0 24 24"><rect x="3.5" y="5" width="17" height="14" rx="3"/><path d="m7.5 10 2.5 2-2.5 2M12 15h4.5"/></svg>',
    eye: '<svg class="i" viewBox="0 0 24 24"><path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/><circle cx="12" cy="12" r="2.8"/></svg>',
    left: '<svg class="i" viewBox="0 0 24 24"><path d="m14 6-6 6 6 6"/></svg>',
    right: '<svg class="i" viewBox="0 0 24 24"><path d="m10 6 6 6-6 6"/></svg>',
    plus: '<svg class="i" viewBox="0 0 24 24"><path d="M12 5v14M5 12h14"/></svg>'
  };

  INK.u = { $, pad2, hm, esc, ymd, T0, addD, WK, dayLabel, sleep, clone, uid, buzz, toast, store, anim, ease, sheet, fmtSize, readImage, makePhoto, photoSrc, waveOf, I };
})(window.INK);
