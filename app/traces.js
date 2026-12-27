// Le graphique d'Oryon : les mêmes bougies que celles que lit l'IA, avec l'entrée, le SL et le TP tracés dessus. Le module de TradingView ne laisse rien dessiner dans le sien.
globalThis.traces = (() => {
  const L = () => globalThis.LightweightCharts, el = (t, c = '', x = '') => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
  let host = null, chart = null, series = null, over = null, at = null, timer = 0, raf = 0, first = 0, last = 0, digits = 2, lines = [], drag = null, turn = 0;
  const local = (t) => (/^\d+$/.test(at.span) ? t - new Date(t * 1000).getTimezoneOffset() * 60 : t), num = (v) => v.toLocaleString('fr-FR', { minimumFractionDigits: digits, maximumFractionDigits: digits });
  const mine = () => (at ? (globalThis.trade?.marks || []).filter((m) => m.sym === at.sym) : []);
  function close() { turn++; clearTimeout(timer); cancelAnimationFrame(raf); chart?.remove(); chart = series = host = over = at = drag = null; lines = []; first = last = 0; }
  function open(box, sym, span) {
    close(); host = box; at = { sym, span }; const css = getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() || '#4db8ff'; at.accent = css;
    const pane = el('div', 'trPane'), note = el('p', 'trNote', 'Je charge les bougies…'); over = el('div', 'trOver'); host.replaceChildren(pane, over, note);
    chart = L().createChart(pane, { autoSize: true, layout: { background: { color: '#07090c' }, textColor: '#9aa6b2', fontFamily: 'inherit' }, grid: { vertLines: { color: '#141a21' }, horzLines: { color: '#141a21' } }, rightPriceScale: { borderColor: '#222a33' }, timeScale: { borderColor: '#222a33', timeVisible: /^\d+$/.test(span), rightOffset: 14 }, crosshair: { mode: 0 }, localization: { locale: 'fr-FR' } });
    series = chart.addSeries(L().CandlestickSeries, { upColor: '#26a69a', downColor: '#ef5350', wickUpColor: '#26a69a', wickDownColor: '#ef5350', borderVisible: false,
      autoscaleInfoProvider: (base) => { const r = base(); if (!r?.priceRange) return r; const { minValue: a, maxValue: b } = r.priceRange, v = mine().flatMap((m) => [m.entry, m.sl, m.tp]).filter((x) => x != null && Math.abs(x - (a + b) / 2) < Math.max((b - a) * 6, b * 0.12)); return { ...r, priceRange: { minValue: Math.min(a, ...v), maxValue: Math.max(b, ...v) } }; } }); // les lignes restent visibles, même loin du prix
    fill(turn); const loop = () => { place(); raf = requestAnimationFrame(loop); }; raf = requestAnimationFrame(loop);
  }
  async function fill(mark) {
    const note = host.querySelector('.trNote'); let wait = 10000;
    try {
      const r = await api.cours('candles', { sym: at.sym, span: at.span }); if (mark !== turn) return; wait = r.live ? 5000 : 10000; digits = r.digits; const l = r.l.map((k) => ({ time: local(k.t), open: k.o, high: k.h, low: k.l, close: k.c })).filter((k, i, a) => !i || k.time > a[i - 1].time);
      if (!last || l[0].time > last) { series.applyOptions({ priceFormat: { type: 'price', precision: digits, minMove: 10 ** -digits } }); series.setData(l); if (!first) { first = 1; chart.timeScale().setVisibleLogicalRange({ from: l.length - 110, to: l.length + 14 }); } } else for (const k of l.filter((x) => x.time >= last)) series.update(k); last = l.at(-1).time; note.textContent = r.note || ''; marks();
    } catch (e) { if (mark !== turn) return; console.error('traces', e); note.textContent = 'Je n’arrive pas à lire les bougies en ce moment. Je réessaie.'; }
    timer = setTimeout(() => fill(mark), wait);
  }
  function marks() { // une zone verte jusqu'au TP, une rouge jusqu'au SL, et trois lignes
    if (!series || drag) return; for (const x of lines) for (const p of Object.values(x.price)) series.removePriceLine(p); over.replaceChildren();
    lines = mine().map((m) => {
      const soft = m.id === 'draft', add = (v, color, title) => v == null ? null : series.createPriceLine({ price: v, color, lineWidth: 2, lineStyle: soft ? 2 : 0, axisLabelVisible: true, title: '' }), price = Object.fromEntries(Object.entries({ entry: add(m.entry, at.accent), sl: add(m.sl, '#ef5350'), tp: add(m.tp, '#26a69a') }).filter(([, p]) => p)), x = { m, price, box: {}, tag: {} };
      for (const k of ['tp', 'sl']) if (m[k] != null) { over.append(x.box[k] = el('div', `trZone ${k}`)); }
      for (const k of Object.keys(price)) { const t = el('div', `trTag ${k}`); t.append(el('b', '', k === 'entry' ? `${m.side === 'achat' ? 'Achat' : 'Vente'}${soft ? ' (proposition)' : ''}` : k.toUpperCase()), el('span', '', num(m[k]))); if (k !== 'entry') { t.title = 'Fais glisser pour changer ce niveau dans Oryon'; hold(t, x, k); } over.append(x.tag[k] = t); } return x;
    }); place();
  }
  function hold(t, x, k) {
    t.onpointerdown = (e) => { e.preventDefault(); t.setPointerCapture(e.pointerId); drag = { x, k, v: x.m[k] }; t.classList.add('held'); };
    t.onpointermove = (e) => { if (drag?.x !== x || drag.k !== k) return; const v = series.coordinateToPrice(e.clientY - over.getBoundingClientRect().top); if (v == null) return; drag.v = +v.toFixed(digits); x.price[k].applyOptions({ price: drag.v }); t.lastChild.textContent = num(drag.v); };
    t.onpointerup = t.onpointercancel = async (e) => { if (!drag) return; const d = drag; drag = null; t.classList.remove('held'); if (e.type === 'pointerup' && d.v !== x.m[k]) { const say = await trade.run({ do: 'change', id: x.m.id, [k]: d.v }); if (say) bourse.say(say); } marks(); };
  }
  function place() {
    if (!series || !over || !last) return; const w = chart.timeScale().width(); let used = [];
    for (const x of lines) {
      const born = local(x.m.born), c = chart.timeScale().timeToCoordinate(last), step = chart.timeScale().options().barSpacing || 6, bars = /^\d+$/.test(at.span) ? (last - born) / (at.span * 60) : 0, left = Math.max(0, Math.min(w - 40, (c ?? w * 0.8) - Math.max(0, bars) * step)), y = Object.fromEntries(Object.keys(x.price).map((k) => [k, series.priceToCoordinate(drag?.x === x && drag.k === k ? drag.v : x.m[k])]));
      for (const [k, b] of Object.entries(x.box)) { const ok = y[k] != null && y.entry != null; b.hidden = !ok; if (ok) Object.assign(b.style, { left: `${left}px`, width: `${Math.max(0, w - left)}px`, top: `${Math.min(y[k], y.entry)}px`, height: `${Math.abs(y[k] - y.entry)}px` }); }
      for (const [k, t] of Object.entries(x.tag)) { t.hidden = y[k] == null || y[k] < 0 || y[k] > over.clientHeight; if (t.hidden) continue; let side = 8; while (used.some((u) => Math.abs(u.y - y[k]) < 24 && u.side === side) && side < w - 200) side += 190; used.push({ y: y[k], side }); t.style.transform = `translate(${side}px, ${y[k] - 12}px)`; }
    }
  }
  return { open, close, marks, get on() { return !!at; }, get count() { return lines.length; } };
})();
