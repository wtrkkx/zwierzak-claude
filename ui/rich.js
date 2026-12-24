// Zamienia odpowiedź (prosty Markdown albo wynik /usage) na listy, paski, tabele i kod. Tekst nigdy nie trafia do innerHTML.
((root) => {
  const METER = /^(.{1,60}?)\s*[:–-]\s*(\d{1,3}(?:[.,]\d+)?)\s?%(?:\s+used)?(?:\s*[·,(]\s*(.+?)\)?)?$/;
  const ITEM = /^(\s*)(?:[-*+•]|(\d{1,3})[.)])\s+(.*)$/;
  const cells = (line) => line.trim().replace(/^\||\|$/g, '').split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, '|'));
  const isRule = (line) => /^\s*\|?\s*:?-+:?\s*(\|\s*:?-+:?\s*)*\|?\s*$/.test(line ?? '') && line.includes('|');

  function meter(text) {
    const m = METER.exec(text.replace(/\*\*/g, ''));
    if (!m) return null;
    const value = Number(m[2].replace(',', '.'));
    return value <= 100 ? { type: 'meter', label: m[1].trim(), value, note: m[3] ?? '' } : null;
  }

  function parse(text) {
    const lines = String(text).replace(/\r/g, '').split('\n');
    const out = [];
    let para = [];
    const flush = () => { if (para.length) out.push({ type: 'text', text: para.join('\n') }); para = []; };
    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      const fence = /^\s*```\s*([\w+-]*)/.exec(line);
      if (fence) {
        flush();
        const code = [];
        while (++i < lines.length && !/^\s*```\s*$/.test(lines[i])) code.push(lines[i]);
        out.push({ type: 'code', text: code.join('\n') });
        continue;
      }
      if (!line.trim()) { flush(); continue; }
      if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) { flush(); continue; }
      const heading = /^\s{0,3}#{1,6}\s+(.*?)\s*#*$/.exec(line);
      if (heading) { flush(); out.push({ type: 'heading', text: heading[1] }); continue; }
      if (line.includes('|') && isRule(lines[i + 1])) {
        flush();
        const head = cells(line);
        const rows = [];
        for (i += 2; i < lines.length && lines[i].includes('|') && lines[i].trim(); i++) rows.push(head.map((_, n) => cells(lines[i])[n] ?? ''));
        i -= 1;
        out.push({ type: 'table', head, rows });
        continue;
      }
      const item = ITEM.exec(line);
      if (item) {
        flush();
        const check = /^\[([ xX])\]\s+(.*)$/.exec(item[3]);
        const bar = check ? null : meter(item[3]);
        if (bar) { out.push(bar); continue; }
        const type = check ? 'checks' : item[2] ? 'numbers' : 'bullets';
        const row = { text: check ? check[2] : item[3], deep: item[1].length >= 2, ...(check ? { done: check[1] !== ' ' } : {}) };
        const last = out.at(-1);
        if (last?.type === type || (row.deep && ['numbers', 'bullets'].includes(last?.type) && !check)) last.items.push({ ...row, ...(last.type !== type ? { plain: true } : {}) });
        else out.push({ type, start: Number(item[2] ?? 1), items: [row] });
        continue;
      }
      const bar = /%\s+used\b/.test(line) ? meter(line) : null;
      if (bar) { flush(); out.push(bar); continue; }
      para.push(line.replace(/^\s*>\s?/, ''));
    }
    flush();
    return out;
  }

  // Wynik /usage jest po angielsku i dla terminala.
  const MONTHS = { jan: 'sty', feb: 'lut', mar: 'mar', apr: 'kwi', may: 'maj', jun: 'cze', jul: 'lip', aug: 'sie', sep: 'wrz', oct: 'paź', nov: 'lis', dec: 'gru' };
  const NAMES = { 'Top skills': 'Najczęstsze skille', 'Top subagents': 'Najczęstsi agenci', 'Top plugins': 'Najczęstsze wtyczki', 'Top MCP servers': 'Najczęstsze połączenia' };
  function when(text) {
    const m = /^(?:([a-z]{3})[a-z]*\s+(\d{1,2})(?:,|\s+at)?\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)/i.exec(text);
    if (!m) return text.replace(/\s*\([^)]*\)\s*$/, '');
    const hour = (Number(m[3]) % 12) + (m[5].toLowerCase() === 'pm' ? 12 : 0);
    const day = m[1] ? `${m[2]} ${MONTHS[m[1].toLowerCase()] ?? m[1]}, ` : '';
    return `${day}${hour}:${m[4] ?? '00'}`;
  }
  function usage(text) {
    const blocks = [{ type: 'heading', text: 'Zużycie Claude' }];
    for (const raw of String(text).replace(/\r/g, '').split('\n')) {
      const line = raw.trim();
      if (!line || /^You are currently using/i.test(line)) continue;
      const limit = /^(.+?):\s*(\d{1,3})% used(?:\s*\S?\s*resets\s+(.+))?$/i.exec(line);
      const part = /^[-•]?\s*(\d{1,3})%\s+of your usage\s+(.+?)\.?$/i.exec(line);
      const period = /^Last (\d+)([hd])\b/i.exec(line);
      const top = /^(Top [\w ]+?):\s*(.+)$/.exec(line);
      if (limit) {
        const label = limit[1].replace(/^Current session$/i, 'Obecna sesja').replace(/^Current week \(all models\)$/i, 'Ten tydzień, wszystkie modele').replace(/^Current week \((.+?)(?: only)?\)$/i, 'Ten tydzień, $1').replace(/^Spend limit$/i, 'Limit wydatków');
        blocks.push({ type: 'meter', label, value: Math.min(100, Number(limit[2])), note: limit[3] ? `Odnowi się ${when(limit[3])}` : '' });
      } else if (/^What.s contributing/i.test(line)) blocks.push({ type: 'heading', text: 'Co zużywa limit' });
      else if (/^Approximate/i.test(line)) blocks.push({ type: 'quiet', text: 'W przybliżeniu, tylko sesje z tego komputera' });
      else if (period) blocks.push({ type: 'heading', text: `Ostatnie ${period[1]} ${period[2].toLowerCase() === 'h' ? 'godz.' : 'dni'}` });
      else if (part) blocks.push({ type: 'meter', label: part[2].replace(/^was at >(\S+) context$/i, 'Rozmowy dłuższe niż $1').replace(/^came from subagent-heavy sessions$/i, 'Sesje z wieloma agentami').replace(/^was while (\d+)\+ sessions ran in parallel$/i, 'Co najmniej $1 sesje naraz'), value: Number(part[1]), note: '' });
      else if (top) blocks.push({ type: 'heading', text: NAMES[top[1]] ?? top[1] }, ...top[2].split(/,\s+(?=[^,]*\d+%)/).map((t) => /^(.+?)\s+(\d{1,3})%$/.exec(t.trim())).filter(Boolean).map((m) => ({ type: 'meter', label: m[1], value: Number(m[2]), note: '' })));
      else blocks.push(...parse(line));
    }
    return blocks.some((b) => b.type === 'meter') ? blocks : parse(text);
  }

  function inline(text) {
    const parts = [];
    let rest = text.replace(/!?\[([^\]]*)\]\(([^)]*)\)/g, '$1');
    for (let m = /\*\*(.+?)\*\*|__(.+?)__|`([^`]+)`/.exec(rest); m; m = /\*\*(.+?)\*\*|__(.+?)__|`([^`]+)`/.exec(rest)) {
      if (m.index) parts.push(['', rest.slice(0, m.index)]);
      parts.push(m[3] ? ['code', m[3]] : ['strong', m[1] ?? m[2]]);
      rest = rest.slice(m.index + m[0].length);
    }
    if (rest) parts.push(['', rest]);
    return parts.map(([tag, t]) => [tag, tag === 'code' ? t : t.replace(/(^|[\s(])\*(\S(?:.*?\S)?)\*(?=[\s).,!?:;]|$)/g, '$1$2')]);
  }

  const PIXELS = 20;
  function render(blocks, icon) {
    const el = (tag, className, text) => {
      const node = document.createElement(tag);
      if (className) node.className = className;
      if (text !== undefined) node.append(...inline(text).map(([t, s]) => (t ? Object.assign(document.createElement(t), { textContent: s }) : s)));
      return node;
    };
    const pixels = (states) => {
      const box = el('div', 'pixels');
      box.setAttribute('aria-hidden', 'true');
      box.append(...states.map((s) => el('i', s)));
      return box;
    };
    const draw = {
      heading: (b) => el('h3', '', b.text),
      text: (b) => el('p', '', b.text),
      quiet: (b) => el('p', 'quiet', b.text),
      code: (b) => { const pre = el('pre'); pre.textContent = b.text; return pre; },
      bullets: (b) => { const ul = el('ul'); ul.append(...b.items.map((i) => el('li', i.deep ? 'deep' : '', i.text))); return ul; },
      numbers: (b) => { const ol = el('ol'); ol.start = b.start; ol.append(...b.items.map((i) => el('li', i.plain ? 'deep plain' : i.deep ? 'deep' : '', i.text))); return ol; },
      meter: (b) => {
        const box = el('div', `meter${b.value >= 80 ? ' high' : ''}`);
        const head = el('div', 'meter-head');
        head.append(el('span', '', b.label), el('span', 'count', `${String(b.value).replace('.', ',')}%`));
        const on = b.value > 0 ? Math.max(1, Math.round((b.value / 100) * PIXELS)) : 0;
        box.append(head, pixels(Array.from({ length: PIXELS }, (_, i) => (i < on ? 'on' : ''))));
        if (b.note) box.append(el('p', 'quiet', b.note));
        return box;
      },
      checks: (b) => {
        const box = el('div', 'checks');
        const show = () => {
          const head = el('div', 'progress');
          head.append(pixels(b.items.map((i) => (i.done ? 'completed' : ''))), el('span', 'count', `${b.items.filter((i) => i.done).length} z ${b.items.length}`));
          box.replaceChildren(head, ...b.items.map((i, n) => {
            const row = el('button', `check${i.done ? ' completed' : ''}`);
            row.type = 'button';
            row.setAttribute('role', 'checkbox');
            row.setAttribute('aria-checked', String(i.done));
            row.append(icon(i.done), el('span', '', i.text));
            row.onclick = () => { i.done = !i.done; show(); box.querySelectorAll('.check')[n].focus(); };
            return row;
          }));
        };
        show();
        return box;
      },
      table: (b) => {
        const box = el('div', 'table');
        const table = el('table');
        const row = (tag, list) => { const tr = el('tr'); tr.append(...list.map((c) => el(tag, /^[-+]?[\d\s.,]+\s?(%|zł|€|\$|MB|GB)?$/.test(c) ? 'number' : '', c))); return tr; };
        table.append(row('th', b.head), ...b.rows.map((r) => row('td', r)));
        box.append(table);
        return box;
      },
    };
    return blocks.map((b) => draw[b.type](b));
  }

  const api = { parse, usage, inline, render };
  if (typeof module === 'object') module.exports = api;
  else root.rich = api;
})(this);
