/* 小号 Markdown：段落、标题、加粗、斜体、行内代码、链接、列表、引用、代码块（带复制）。先转义再排版，模型写的 HTML 不会被执行 */
(function (INK) {
  const esc = INK.u.esc;
  const inline = s => s.split(/(`[^`\n]+`)/).map((p, i) => i % 2 ? `<code>${esc(p.slice(1, -1))}</code>` : esc(p)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^)\s]+)\)|(https?:\/\/[^\s<>（）()，。！？、；]+)/g, (m, t, u, bare) => `<a href="${u || bare}" target="_blank" rel="noopener noreferrer">${t || bare}</a>`)
    .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
    .replace(/(^|[^*\w])\*([^*\s][^*]*)\*/g, '$1<em>$2</em>')).join('');
  function block(text) {
    let html = '', list = null, para = [];
    const flush = () => {
      if (para.length) { html += '<p>' + para.map(inline).join('<br>') + '</p>'; para = []; }
      if (list) { html += `<${list.t}${list.t === 'ol' ? ` start="${list.n}"` : ''}>` + list.items.map(x => '<li>' + inline(x) + '</li>').join('') + `</${list.t}>`; list = null; }
    };
    const item = (t, x, n) => { if (!list || list.t !== t) { flush(); list = { t, n, items: [] }; } list.items.push(x); };
    for (const l of text.split('\n')) {
      let m;
      if (!l.trim()) flush();
      else if ((m = l.match(/^#{1,6}\s+(.*)/))) { flush(); html += `<h4>${inline(m[1])}</h4>`; }
      else if ((m = l.match(/^\s*(\d+)[.)]\s+(.*)/))) item('ol', m[2], m[1]);
      else if ((m = l.match(/^\s*[-*]\s+(.*)/))) item('ul', m[1]);
      else if ((m = l.match(/^>\s?(.*)/))) { flush(); html += `<blockquote>${inline(m[1])}</blockquote>`; }
      else { if (list) flush(); para.push(l); }
    }
    flush(); return html;
  }
  INK.md = text => String(text || '').split(/```/).map((p, i) => {
    if (!(i % 2)) return block(p);
    const m = p.match(/^([\w+#.-]*)\n([\s\S]*)$/) || [0, '', p];
    return `<div class="code"><span>${esc(m[1] || '代码')}<button type="button" data-copycode>复制</button></span><pre>${esc(m[2].replace(/\n$/, ''))}</pre></div>`;
  }).join('');
})(window.INK);
