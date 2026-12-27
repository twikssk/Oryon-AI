// Ce qui est écrit n'est pas ce qui se dit : « 3 636,30 $ » devient « trois mille six cent trente-six dollars trente ». Français seulement, juste avant la voix.
const U = 'zéro un deux trois quatre cinq six sept huit neuf dix onze douze treize quatorze quinze seize dix-sept dix-huit dix-neuf'.split(' '), T = ['', '', 'vingt', 'trente', 'quarante', 'cinquante', 'soixante', 'soixante', 'quatre-vingt', 'quatre-vingt'];
const small = (n) => { if (n < 20) return U[n]; const t = Math.floor(n / 10), u = n % 10, odd = t === 7 || t === 9, r = odd ? u + 10 : u; if (!r) return T[t] + (t === 8 ? 's' : ''); return T[t] + (r === 1 && t < 7 || r === 11 && t === 7 ? ' et ' : '-') + U[r]; };
const upTo999 = (n) => { const c = Math.floor(n / 100), r = n % 100; return [c ? (c > 1 ? U[c] + ' ' : '') + 'cent' + (c > 1 && !r ? 's' : '') : '', r || !c ? small(r) : ''].filter(Boolean).join(' '); };
function whole(n) { // jusqu'aux milliards
  if (n < 1000) return upTo999(n); const out = []; for (const [v, w] of [[1e9, 'milliard'], [1e6, 'million']]) { const q = Math.floor(n / v); if (q) { out.push(`${upTo999(q)} ${w}${q > 1 ? 's' : ''}`); n %= v; } } const k = Math.floor(n / 1000), r = n % 1000; if (k) out.push(k === 1 ? 'mille' : upTo999(k).replace(/(cent|vingt)s$/, '$1') + ' mille'); if (r) out.push(upTo999(r)); return out.join(' ');
}
// « 1,1625 » : virgule seize vingt-cinq ; les zéros de fin ne se disent pas, ceux du début oui
function after(d) { d = d.replace(/0+$/, ''); if (!d) return ''; let z = ''; while (d[0] === '0') { z += 'zéro '; d = d.slice(1); } if (d.length <= 3) return z + whole(+d); const p = d.length % 2 ? [...d.slice(0, -3).match(/../g), d.slice(-3)] : d.match(/../g); return z + p.map((x) => (/^0+$/.test(x) ? 'zéro' : x.match(/^0*/)[0].replace(/0/g, 'zéro ') + whole(+x))).join(' '); }
const say = (i, d, sep) => { const a = d ? after(d) : ''; return whole(+i) + (a ? ` ${sep === '.' && d.length === 1 ? 'point' : 'virgule'} ${a}` : ''); };
const MONEY = { '$': 'dollar', '€': 'euro', '£': 'livre' };
function dire(text) {
  let t = text.replace(/(?<=\d)[\u00a0\u202f](?=\d)/g, ' ').replace(/(?<![\d,.])(\d{1,3})((?: \d{3})+)(?![\d])/g, (_m, a, b) => a + b.replace(/ /g, '')).replace(/[\u00a0\u202f]/g, ' ');
  t = t.replace(/\b(\d{1,2})(?::| ?h ?)([0-5]\d)\b(?![:\d])/g, (_m, h, m) => (+h < 25 ? `${h === '1' || h === '01' ? 'une' : whole(+h)} heure${+h > 1 ? 's' : ''}${+m ? ' ' + whole(+m) : ''}` : _m)).replace(/\b(\d{1,2}) ?h\b/g, (_m, h) => `${+h === 1 ? 'une' : whole(+h)} heure${+h > 1 ? 's' : ''}`);
  t = t.replace(/\b[Ss]\.?L\b\.?/g, 'stop loss').replace(/\bT\.?P\b\.?(?= |,|$)/g, 'té pé').replace(/\bRSI\b/g, 'erre esse i').replace(/\bFVG\b/g, 'effe vé gé').replace(/ ?· ?/g, ', ').replace(/(\d) ?oz\b/g, '$1 onces').replace(/(?<=\d) ?min\b/g, ' minutes');
  t = t.replace(/(?<![\p{L}\d.,/-])(\d{4,9})[.,](\d{1,5})(?![\d€£]|[.,/-]\d| ?[€£])/gu, (_m, i, d) => String(Math.round(+`${i}.${d}`))); // au-dessus de mille, les centimes embrouillent : l'écran les garde
  const N = '(\\d+)(?:([.,])(\\d+))?', sign = (s) => (s === '+' ? 'plus ' : s ? 'moins ' : '');
  t = t.replace(new RegExp(`(?<![\\p{L}\\d.,])([+−-])?${N}(?![\\d]|[.,]\\d) ?([$€£])`, 'gu'), (m, s, i, sep, d, c) => { if (i.length > 12) return m; const one = +i < 2 ? '' : 's', cents = d && d.length <= 2 ? +d.padEnd(2, '0') : 0; if (d && d.length > 2 && +d) return `${sign(s)}${say(i, d, sep)} ${MONEY[c]}s`; return `${sign(s)}${i === '1' && c === '£' ? 'une' : whole(+i)} ${/000000$/.test(i) ? 'de ' : ''}${MONEY[c]}${one}${cents ? ' ' + whole(cents) : ''}`; });
  t = t.replace(new RegExp(`(?<![\\p{L}\\d.,/-]|\\d[.,/-])([+−-])?${N}(?![\\p{L}\\d]|[.,/-]\\d)( ?%)?`, 'gu'), (m, s, i, sep, d, p) => (i.length > 12 || i.length > 1 && i[0] === '0' ? (/^0[1-9]$/.test(i) && !d ? 'zéro ' + U[+i] : m) : `${sign(s)}${say(i, d, sep)}${p ? ' pour cent' : ''}`));
  return t.replace(/\bun fois\b/g, 'une fois').replace(/\s+/g, ' ').trim();
}
module.exports = dire;
// La voix multilingue lit lettre par lettre et fait sonner le x : on lui écrit « six cent » comme il se dit, « si cent ». Les autres voix n'en ont pas besoin.
module.exports.oreille = (t) => t.replace(/(?<=\p{L})-(?=\p{L})/gu, ' ').replace(/\bsoixant/gi, (m) => (m[0] === 'S' ? 'Soissant' : 'soissant')).replace(/\bdix (sept|huit|neuf)\b/gi, (_m, b) => (b.toLowerCase() === 'sept' ? 'dis sept' : 'diz ' + b))
  .replace(/(?<![\p{L}])([sd])ix(?![\p{L}])( +)?(\p{L})?/giu, (_m, c, gap, next) => { const n = (next || '').normalize('NFD')[0] || ''; return c + (!gap || !n ? 'isse' : /[aeiouyhœ]/i.test(n) ? 'iz' : 'i') + (gap || '') + (next || ''); });
