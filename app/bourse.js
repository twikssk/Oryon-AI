// Les vrais graphiques de trading, en direct, avec le module officiel et gratuit de TradingView. « ouvre les graphiques », « montre le bitcoin en 5 minutes ».
globalThis.bourse = (() => {
  const LIST = { or: ['Or', 'OANDA:XAUUSD', 'l’or'], btc: ['Bitcoin', 'BINANCE:BTCUSDT', 'le Bitcoin'], eth: ['Ethereum', 'BINANCE:ETHUSDT', 'l’Ethereum'], bnb: ['BNB', 'BINANCE:BNBUSDT', 'le BNB'], sol: ['Solana', 'BINANCE:SOLUSDT', 'Solana'], inj: ['Injective', 'BINANCE:INJUSDT', 'Injective'], xrp: ['XRP', 'BINANCE:XRPUSDT', 'le XRP'], doge: ['Dogecoin', 'BINANCE:DOGEUSDT', 'le Dogecoin'], argent: ['Argent', 'OANDA:XAGUSD', 'l’argent'], eurusd: ['Euro / Dollar', 'FX:EURUSD', 'l’euro dollar'], gbpusd: ['Livre / Dollar', 'FX:GBPUSD', 'la livre dollar'], usdjpy: ['Dollar / Yen', 'FX:USDJPY', 'le dollar yen'], nasdaq: ['Nasdaq', 'FOREXCOM:NSXUSD', 'le Nasdaq'], sp500: ['S&P 500', 'FOREXCOM:SPXUSD', 'le S&P 500'], dow: ['Dow Jones', 'FOREXCOM:DJI', 'le Dow Jones'], tesla: ['Tesla', 'NASDAQ:TSLA', 'l’action Tesla'], apple: ['Apple', 'NASDAQ:AAPL', 'l’action Apple'], nvidia: ['Nvidia', 'NASDAQ:NVDA', 'l’action Nvidia'] };
  const list = (o) => Object.fromEntries(Object.entries(o).flatMap(([k, v]) => v.split('|').map((w) => [w, k])));
  const NAME = list({ or: 'or|gold|xau|xauusd|xau usd|once d or|lingot', btc: 'bitcoin|bitcoins|btc|btcusd|btcusdt|bit coin', eth: 'ethereum|eth|ether|ethusd|ethusdt|eterium|etherium|ethereom', bnb: 'bnb|binance coin|bnbusdt', sol: 'solana|sol|solusdt', inj: 'injective|inj|injusdt', xrp: 'xrp|ripple', doge: 'dogecoin|doge|doge coin', argent: 'argent|silver|xag|xagusd', eurusd: 'eurusd|eur usd|euro dollar|euro', gbpusd: 'gbpusd|gbp usd|livre dollar|livre sterling', usdjpy: 'usdjpy|usd jpy|dollar yen', nasdaq: 'nasdaq|nas100|nas 100|us100|us 100', sp500: 'sp500|sp 500|s p 500|s and p 500|us500|us 500', dow: 'dow jones|dow|us30|us 30', tesla: 'action tesla|actions tesla|tsla', apple: 'action apple|actions apple|aapl', nvidia: 'nvidia|action nvidia|actions nvidia|nvda' });
  const CLEAR = new Set('gold xau xauusd bitcoin bitcoins btc btcusd btcusdt ethereum eth ether ethusd ethusdt eterium etherium bnb solana injective xrp ripple dogecoin eurusd gbpusd usdjpy nasdaq nas100 us100 sp500 us30'.split(' ')); // ces noms-là ne veulent rien dire d'autre
  const NUM = { une: 1, un: 1, deux: 2, trois: 3, cinq: 5, dix: 10, quinze: 15, trente: 30, quatre: 4, quarante: 45 }, SPAN = { 1: '1 minute', 3: '3 minutes', 5: '5 minutes', 15: '15 minutes', 30: '30 minutes', 45: '45 minutes', 60: '1 heure', 120: '2 heures', 240: '4 heures', D: 'journalier', W: 'hebdomadaire' };
  const WORD = '(?:graphiques?|graphes?|graphs?|charts?|chartes?|bougies|courbes)', VERB = '(?:ouvre|ouvrir|montre|affiche|mets|met|lance|voir|fais voir|je veux voir|je veux|sors|balance|va sur|vas sur|passe sur|passe a|regarde|donne)[rsz]?';
  const FILL = new Set('moi nous voir le la les l un une des du de d mon ma mes sur en au aux a et vrai vrais vraie vraies trading trade bourse bourses crypto cryptos marche marches direct live temps reel maintenant stp s il te plait please oryon orion tradingview trading view prix cours cote unite'.split(' ')), LEAD = '^(?:(?:ok|bon|allez|et|maintenant|oryon|orion|tu peux|peux tu|est ce que tu peux|vas y|stp) )*';
  let box = null, four = false, tv = false, drawn = '', last = { sym: 'or', span: '5' }; try { const v = JSON.parse(localStorage.bourse || 'null'); if (v && LIST[v.sym] && SPAN[v.span]) last = v; } catch { /* premier passage */ }
  const isOpen = () => !!box?.open;

  function span(n) { // « en 5 minutes », « h4 », « m15 », « en journalier »
    let m = n.match(/\b(?:(?:en|sur|unite(?: de temps)?(?: de)?) )?(\d{1,3}|une?|deux|trois|quatre|cinq|dix|quinze|trente) ?(m|mn|min|mins|minutes?|h|heures?)\b/); if (m) { const k = +m[1] || NUM[m[1]], v = /^h/.test(m[2]) ? k * 60 : k; return SPAN[v] ? [String(v), n.replace(m[0], ' ')] : null; }
    m = n.match(/\b(?:en |sur )?([mh]) ?(\d{1,2})\b/); if (m) { const v = m[1] === 'h' ? m[2] * 60 : +m[2]; if (SPAN[v]) return [String(v), n.replace(m[0], ' ')]; }
    m = n.match(/\b(?:en |sur )?(?:une? )?(journaliere?|daily|jours?|hebdomadaire|hebdo|weekly|semaines?)\b/); return m ? [/^(?:j|d)/.test(m[1]) ? 'D' : 'W', n.replace(m[0], ' ')] : ['', n];
  }
  // La voix écrit « graphites », « graphistes », « graphics » pour « graphiques » : après un verbe d'ouverture, en fin de phrase ou devant un marché
  const HEARD = /\b(?:graphites?|graphistes?|graphi(?:c|cs|e|es|que|ks?|x)|grafiques?|graffitis?|graffiques?|traffiques?|gra fiques?|graph iques?|graphique s)\b(?= *(?:$|de |d |du |des |en |sur |stp|trading|maintenant))/;
  function order(n) {
    if (HEARD.test(n) && !/\bgraphiques?\b/.test(n)) n = n.replace(HEARD, 'graphiques');
    if (n.length > 90) return null; const up = isOpen();
    if (new RegExp(`${LEAD}(?:ferme|quitte|enleve|cache|vire|retire|degage|stop)[rsz]?(?: moi)? (?:(?:le|les|mes|ces|ce|tous les) )?(?:${WORD}|trading|bourse)(?: (?:de trading|stp))*$`).test(n) || (up && /^(?:ferme|quitte|retour|stop|enleve ca|ferme ca)$/.test(n))) return { close: true };
    const said = n.replace(new RegExp(LEAD), ''), v = said.match(new RegExp(`^${VERB}(?= |$)`)); const bare = !v && new RegExp(`^(?:le |les |un )?${WORD}\\b`).test(said); if (!v && !up && !bare) return null; const t = span(v ? said.slice(v[0].length).trim() : said); if (!t) return null; let rest = t[1].replace(/ +/g, ' ').trim(), chart = false, many = false;
    if (/\bcarte graphique\b|\bgraphiques? (?:de|des|du) (?:jeu|jeux|vente|ventes)\b/.test(rest)) return null; rest = rest.replace(new RegExp(`\\b${WORD}\\b`, 'g'), () => { chart = true; return ' '; }); if (/\b(?:de trading|le trading|la bourse|les marches|en bourse|tradingview graphique)\b/.test(rest)) chart = true;
    if (/\b(?:quatre|4|tous|plusieurs|toutes)\b/.test(rest) && (chart || up)) { many = true; rest = rest.replace(/\b(?:quatre|4|tous|plusieurs|toutes|ensemble|en meme temps|a la fois)\b/g, ' '); }
    const price = /\b(?:cours|cote|prix)\b/.test(rest), words = rest.split(' ').filter(Boolean); let sym = '', word = '';
    for (let i = 0; i < words.length;) { let hit = 0; for (let k = Math.min(4, words.length - i); k > 0 && !hit; k--) { const w = words.slice(i, i + k).join(' '); if (Object.hasOwn(NAME, w)) { if (sym) return null; sym = NAME[w]; word = w; hit = k; } } if (hit) { i += hit; continue; } if (!FILL.has(words[i])) return null; i++; }
    if (!chart && !many && !(sym && (CLEAR.has(word) || t[0] || price || up)) && !(up && t[0])) return null; if (!sym && price && !chart) return null;
    if (bare && !up && !sym && !/\b(?:trading|bourse)\b/.test(n)) return null; return { sym, span: t[0], four: many, ...(price && sym && { price: true }) };
  }

  // ---------- à l'écran ----------
  const el = (t, c = '', x = '') => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; }, btn = (t, f, c = '') => { const b = el('button', c, t); b.type = 'button'; b.onclick = f; return b; };
  const FAV = ['or', 'btc', 'eth', 'bnb', 'sol', 'inj', 'eurusd', 'nasdaq'], SPANS = ['1', '5', '15', '60', '240', 'D'], SHORT = { 1: '1 min', 5: '5 min', 15: '15 min', 60: '1 h', 240: '4 h', D: 'Jour' };
  const address = (sym, small) => 'https://www.tradingview-widget.com/embed-widget/advanced-chart/?locale=fr#' + encodeURIComponent(JSON.stringify({ autosize: true, width: '100%', height: '100%', symbol: LIST[sym][1], interval: last.span, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Paris', theme: 'dark', style: '1', backgroundColor: '#07090c', allow_symbol_change: true, hide_side_toolbar: !!small, save_image: false, calendar: false }));
  function frame(sym, small) { const f = el('iframe'); f.title = `Graphique ${LIST[sym][0]}, par TradingView`; f.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-popups allow-forms'); f.referrerPolicy = 'origin'; f.src = address(sym, small); return f; }
  // Une question sur ce qu'on voit, sans quitter le graphique ; l'échange reste dans la discussion
  function asker() {
    const f = el('form', 'boAsk'), i = el('input'), b = el('button', '', 'Demander'), out = el('div', 'boSay'), wrap = el('div', 'boTalk'); i.placeholder = 'Demande à l’IA ce qu’elle voit : prix, tendance, dernières bougies…'; i.setAttribute('aria-label', 'Question sur le graphique'); i.maxLength = 500; b.type = 'submit'; out.setAttribute('aria-live', 'polite'); out.hidden = true;
    const say = (t) => { out.hidden = !t; out.textContent = t.replace(/\*\*|__|^#+ /gm, ''); out.scrollTop = out.scrollHeight; };
    f.onsubmit = async (e) => {
      e.preventDefault(); const t = i.value.trim(); if (!t) return; if (busy) return say('Je réponds déjà, une seconde.'); i.value = ''; const g = await ouie.hear(t, { wait: () => say('Je cherche ce que tu veux dire…') }).catch(() => ({ text: t })); if (g.say) return say(g.say); const said = g.text, o = scene.order(said); if (o?.alone) { const r = await scene.run(said); say(r?.say || ''); return; }
      if (!canSend()) return say('Le modèle n’est pas encore prêt.'); say('Je lis les cours…'); let all = ''; const rd = settings.readAloud && !talk.on ? talk.reader() : null, r = await sendMessage(t, { onText: (x) => { all += x; say(all); rd?.push(x); } }); say(r || 'Pas de réponse. Réessaie.'); rd?.end(); if (isOpen()) i.focus();
    };
    f.append(i, b); wrap.append(out, f); return wrap;
  }
  function build() {
    box = el('dialog'); box.id = 'bourse'; box.setAttribute('aria-label', 'Graphiques de trading'); box.append(el('div', 'boBar'), el('div', 'boPos'), el('div', 'boGrid'), el('p', 'boOff', 'Pas d’Internet : les graphiques en direct ne peuvent pas s’afficher.'), asker());
    box.addEventListener('close', () => { globalThis.traces?.close(); drawn = ''; box.querySelector('.boGrid').replaceChildren(); }); document.body.append(box); addEventListener('online', () => isOpen() && draw()); addEventListener('offline', () => isOpen() && draw());
  }
  function draw() {
    const bar = box.querySelector('.boBar'), pick = (on, b) => { b.setAttribute('aria-pressed', on); return b; }, a = el('div', 'boSet'), t = el('div', 'boSet'), end = el('div', 'boSet boEnd');
    for (const k of FAV.includes(last.sym) ? FAV : [last.sym, ...FAV]) a.append(pick(!four && k === last.sym, btn(LIST[k][0], () => run({ sym: k })))); for (const k of SPANS) t.append(pick(k === last.span, btn(SHORT[k], () => run({ span: k, four }))));
    const own = !four && marked1(); if (own || !tv && drawn === 'own') end.append(btn(tv ? 'Voir mes TP et SL' : 'Voir TradingView', () => { tv = !tv; draw(); }));
    end.append(pick(four, btn('4 à la fois', () => run({ four: !four }))), btn('Mon TradingView', () => api.pc('do', { act: 'site', site: 'tradingview' })), btn('Fermer', () => box.close())); bar.replaceChildren(a, t, end);
    globalThis.trade?.paint(); const grid = box.querySelector('.boGrid'), off = !navigator.onLine; box.querySelector('.boOff').hidden = !off; grid.hidden = off; grid.classList.toggle('four', four); globalThis.traces?.close(); drawn = own && !tv && !off ? 'own' : 'tv'; if (drawn === 'own') { const h = el('div', 'trBox'); grid.replaceChildren(h); traces.open(h, last.sym, last.span); return; } grid.replaceChildren(...(off ? [] : four ? ['or', 'btc', 'eth', 'bnb'].map((k) => frame(k, true)) : [frame(last.sym)]));
  }
  const marked1 = () => (globalThis.trade?.marks || []).some((m) => m.sym === last.sym);
  function marked() { if (!isOpen() || four) return; if ((marked1() && !tv) !== (drawn === 'own')) draw(); else if (drawn === 'own') traces.marks(); } // une ligne vient d'arriver, de bouger ou de partir
  function trace(sym, s) { if (isOpen() && !four && last.sym === sym && !tv && drawn === 'own') return traces.marks(); tv = false; run({ sym, span: SPAN[s] ? s : '' }); }
  const tell = (t) => { const s = box?.querySelector('.boSay'); if (s) { s.hidden = !t; s.textContent = t; s.scrollTop = 0; } };
  function run(o) {
    if (o.close) { if (isOpen()) box.close(); return 'C’est fermé.'; } if (!box) build(); if (o.sym) last.sym = o.sym; if (o.span) last.span = o.span; four = !!o.four; try { localStorage.bourse = JSON.stringify(last); } catch { /* le choix reste jusqu'à la fermeture */ }
    for (const d of document.querySelectorAll('dialog[open]')) if (d !== box) d.close(); if (!box.open) box.showModal(); draw(); if (!navigator.onLine) return 'Il me faut Internet pour les graphiques en direct.';
    if (o.price) return api.cours('price', last.sym).then((p) => `${LIST[last.sym][2][0].toUpperCase() + LIST[last.sym][2].slice(1)} est à ${p}.`, () => `Voilà ${LIST[last.sym][2]}, mais je n’arrive pas à lire son prix.`);
    return four ? `Voilà les quatre graphiques, en ${SPAN[last.span]}.` : `Voilà ${LIST[last.sym][2]}, en ${SPAN[last.span]}.`;
  }
  return { order, run, trace, marked, say: tell, close: () => isOpen() && box.close(), get open() { return isOpen(); }, get shown() { return { syms: four ? ['or', 'btc', 'eth', 'bnb'] : [last.sym], key: last.span, four, name: LIST[last.sym][0], span: SPAN[last.span] }; } };
})();
if (typeof module !== 'undefined') module.exports = globalThis.bourse;
