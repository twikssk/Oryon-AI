// TP et SL : on comprend la phrase ici (« achat or à 3636, SL 3630, TP 3650, je risque 50 € »). suivi.js calcule, surveille et prévient. Aucun ordre n'est jamais passé.
globalThis.trade = (() => {
  const N = '(\\d{1,3}(?:[ \\u00a0\\u202f]\\d{3})+(?:[.,]\\d+)?|\\d+(?:[.,]\\d+)?)( ?k\\b)?', val = (a, k) => parseFloat(a.replace(/[ \u00a0\u202f]/g, '').replace(',', '.')) * (k ? 1000 : 1);
  const low = (t) => String(t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim();
  const NAMES = [['or', "gold|xau ?(?:usd)?|(?:l'|d'|once d')?or(?! ?\\w*(?:dinateur|yon))"], ['btc', 'bitcoins?|btc\\w*'], ['eth', 'ethereum|ether|eth(?:usdt?)?'], ['bnb', 'bnb\\w*'], ['sol', 'solana|sol(?:usdt)?'], ['inj', 'injective|inj(?:usdt)?'], ['xrp', 'xrp|ripple'], ['doge', 'dogecoin|doge'], ['argent', "xag(?:usd)?|silver|l'argent"], ['eurusd', 'eur ?/?usd|euro dollar'], ['gbpusd', 'gbp ?/?usd|livre dollar'], ['usdjpy', 'usd ?/?jpy|dollar yen'], ['nasdaq', 'nasdaq|nas ?100|us ?100'], ['sp500', 's&?p ?500|us ?500'], ['dow', 'dow jones|us ?30'], ['tesla', 'action tesla|tsla'], ['apple', "action apple|aapl"], ['nvidia', 'nvidia|nvda']].map(([k, r]) => [k, new RegExp(`(?:^|[ ,.('])(?:${r})(?=$|[ ,.;:!?)])`)]);
  const SL = '\\b(?:s\\.? ?l\\b\\.?|stop[- ]?loss|stop)', TP = '\\b(?:t\\.? ?p\\b\\.?(?: ?1(?= ))?|take[- ]?profit|objectif|cible)', TO = "[ ,:=]*(?:(?:a|de|du|est|sur|vers|jusqu'a|au|en|l'|le|la|ma|mon|cette|trade|position|niveau|prix|mis|place) )*";
  const BUY = /\b(?:achat|achete[rsz]?|acheteur|long|buy)\b/, SELL = /\b(?:vente|vend[sz]?|vendre|vendu|vendeur|short|sell)\b/, ABOUT = /\b(?:sl|tp|s\.l\.?|t\.p\.?|s l|t p|stop[- ]?loss|take[- ]?profit)\b/, THING = /\b(?:positions?|trades?|tp|sl|stop loss|take profit)\b/;
  // La voix écrit « tépé » et « aisselle » pour TP et SL, « mais en » pour « mets un ». Les mots qui veulent dire autre chose ne comptent que si on parle déjà de trading.
  const TPS = "t[ .]?p\\.?|t ?e?[ -]?pe(?:e|es|s)?|tepee?s?|the ?pe|tes? pes?|t'?es pes?|tipis?|teepees?|tee pee", SLS = "s[ .]?l\\.?|ess?elles?|aisselles?|essel|ess? elles?|est?[- ]?ce?[- ]?(?:qu')?elles?|est celles?|es l|s elles?|excel|ecelles?|axelles?|haisselles?", STOPS = "stop[- ]?(?:loss|los|lose|loose|losse|lausse|laus|l'os|l'eau|laisse|lost)|stoploss";
  const W = (r) => `(?<![a-z0-9'])(?:${r})(?![a-z0-9'])`, sure = new RegExp(`${W("t\\.? ?p|s\\.? ?l|tepe|take[- ]?profit|t[ -]pe")}|${W(STOPS)}`);
  function hear(t, ctx) {
    const near = NAMES.some(([, r]) => r.test(t)) || ctx.has || ctx.sym || ctx.ask || /\b(?:trades?|achat|vente|long|short|trading)\b/.test(t), tp = new RegExp(W(TPS)).test(t), sl = new RegExp(W(SLS)).test(t); if (!sure.test(t) && !(tp && sl) && !(near && (tp || sl) && /\b(?:mets?|mais|met|place|pose|calcule|ajoute|change|bouge|deplace|enleve)\b|\d/.test(t))) return t;
    t = t.replace(new RegExp(W(STOPS), 'g'), 'stop loss').replace(new RegExp(W(`(?:take|tec|teck|tek|tech|tete)[- ]?(?:profits?|profil)`), 'g'), 'take profit').replace(new RegExp(W(TPS), 'g'), 'tp').replace(new RegExp(W(SLS), 'g'), 'sl');
    t = t.replace(/\bsur (?:l'eau|leurs?|lors?|laure|l'heure|l'os|l'hors|l'auto)$/, "sur l'or");
    return t.replace(/\b(?:mais|mai|mes|met|m'est|m'es|mets?|maitre)[ ,]+(?:moi )?(?:en|un|hein|une|le|les|des|mon|mes)[ ,]+(?=tp|sl|stop loss|take profit)/g, (x) => (/mon/.test(x) ? 'mets mon ' : 'mets un ')).replace(/\b(?:et|est|ai|hey)[ ,]+(?:en|un|hein|une|le|mon)[ ,]+(?=tp|sl|stop loss|take profit)/g, 'et un ');
  }
  // Rend null, ou { do: 'pose' | 'propose' | 'garde' | 'liste' | 'retire' | 'change', … }. ctx : { sym } marché affiché, has : combien de positions suivies, draft : une proposition attend
  function parse(text, ctx = {}) {
    let t = hear(low(text), ctx).replace(/[?!.]+$/, '').trim(); if (!t || t.length > 200 || /\b(?:mercedes|voiture|script|code|python|c'est quoi|explique|veut dire|signifie|difference entre)\b/.test(t)) return null;
    if (ctx.draft && /^(?:(?:ok|oui|bon|vas-y|allez|c'est bon|parfait)[ ,]*)*(?:garde|suis|surveille|valide|enregistre)[rsz]?(?:[- ](?:les|la|le|ca|cette|proposition|position|niveaux?|moi))*$/.test(t)) return { do: 'garde' };
    const sym = NAMES.find(([, r]) => r.test(t))?.[0] || '';
    if (ctx.ask && t.split(' ').length <= 6 && !ABOUT.test(t)) { // la réponse à « achat ou vente ? » ou à « sur quel marché ? »
      const side = BUY.test(t) || /^(?:(?:un|en|pour|plutot|a) )*(?:achats|chat|acha|hausse|la hausse|a la hausse)$/.test(t) ? 'achat' : SELL.test(t) || /^(?:(?:un|en|pour|plutot|a) )*(?:ventes|vent|vante|baisse|la baisse|a la baisse)$/.test(t) ? 'vente' : ''; if ((side || sym && /^(?:(?:sur|pour|le|la|les|c'est) ?)*\S+(?: \S+)?$/.test(t)) && !(BUY.test(t) && SELL.test(t))) return { do: 'suite', side, sym }; if (/^(?:non|annule|laisse tomber|rien|oublie)$/.test(t)) return { do: 'suite', stop: true };
    }
    if (/\b(?:supprime|enleve|retire|efface|annule|arrete de (?:suivre|surveiller)|oublie|ferme)[rsz]?\b/.test(t) && THING.test(t) && !/\d/.test(t)) return ctx.has || ctx.draft ? { do: 'retire', sym, all: /\b(?:tous|toutes|mes|les)\b/.test(t) && /\b(?:positions|trades)\b/.test(t), only: /\b(?:position|trade)s?\b/.test(t) ? '' : /\b(?:tp|take profit)\b/.test(t) && !/\b(?:sl|stop loss)\b/.test(t) ? 'tp' : /\b(?:sl|stop loss)\b/.test(t) && !/\b(?:tp|take profit)\b/.test(t) ? 'sl' : '' } : null;
    const grab = (re) => { const m = t.match(re); if (m) t = t.replace(m[0], ' ; '); return m; }; const o = { sym };
    let m = grab(new RegExp(`(?:capital|compte|solde)${TO}${N} ?(€|euros?|\\$|dollars?|usdt?)?`)); if (m) { o.cap = val(m[1], m[2]); o.capEur = !/\$|dol|usd/.test(m[3] || ''); }
    m = grab(new RegExp(`\\b(?:risque[rsz]?|perdre|perte|risk)(?: (?:de|max(?:i|imum)?|que|au|a))* ?${N} ?(€|euros?|\\$|dollars?|usdt?|balles|%|pour ?cents?)`)) || grab(new RegExp(`${N} ?(€|euros?|\\$|dollars?|usdt?|balles|%|pour ?cents?) (?:de |max(?:imum)? de )?(?:risque|perte)`)); if (m) { const v = val(m[1], m[2]); if (/%|cent/.test(m[3])) o.pct = v; else { o.risk = v; o.eur = !/\$|dol|usd/.test(m[3]); } }
    m = grab(new RegExp(`\\b(?:ratio|rr|r\\/r)${TO}(?:1 ?(?:pour|/|:|contre) ?)?${N}`)) || grab(/\b1 (?:pour|contre) (\d+(?:[.,]\d+)?)()/); if (m) o.ratio = val(m[1]);
    const level = (word, key) => { if (key === 'sl' && new RegExp(`${word}[ ,:=]*(?:(?:au|a|a l'|sur|mon|le) ?)*(?:break ?even|be\\b|entree|prix d'entree)`).test(t)) { t = t.replace(new RegExp(`${word}[ ,:=]*(?:(?:au|a|a l'|sur|mon|le) ?)*(?:break ?even|be\\b|(?:prix d')?entree)`), ' ; '); o.sl = 'be'; return; } const g = grab(new RegExp(`${word}${TO}${N} ?(pips?|points?)?`)); if (g) o[key] = g[3] ? { far: val(g[1], g[2]), pip: /pip/.test(g[3]) } : val(g[1], g[2]); }; level(SL, 'sl'); level(TP, 'tp');
    t = t.replace(/\b(?:en|sur) (?:\d+ ?(?:m|min|minutes?|h|heures?)|[mh] ?\d+)\b/g, ' '); o.side = BUY.test(t) ? 'achat' : SELL.test(t) ? 'vente' : ''; const said = hear(low(text), ctx), about = ABOUT.test(said);
    m = t.replace(/\b(?:nas|us|s&?p) ?\d+\b/g, ' ').match(new RegExp(`(?:\\ba|entree|@|prix|depuis|\\bau?)? ?${N}(?! ?(?:lots?|%|x\\b))`)); if (m) o.entry = val(m[1], m[2]);
    const levels = o.sl != null || o.tp != null; if (levels && !o.side && typeof o.sl === 'number' && typeof o.tp === 'number' && !ctx.has) o.side = o.tp > o.sl ? 'achat' : 'vente';
    if (levels && (o.side || o.entry)) return { do: 'pose', ...o }; if (levels && ctx.has) return { do: 'change', ...o }; if (levels && (sym || ctx.sym || typeof o.sl === 'number' && typeof o.tp === 'number')) return { do: 'pose', ...o };
    if (about && (sym || ctx.sym) && /^(?:(?:et|mais|alors|oryon|ok|bon|du coup) )*(?:(?:un|en|le|des|les) )?(?:tp|sl|stop loss|take profit)\b/.test(said)) return { do: 'propose', ...o };
    if (about && /\b(?:mets?|mettre|place[rsz]?|pose[rsz]?|calcule[rsz]?|propose[rsz]?|donne[rsz]?|trouve[rsz]?|cherche[rsz]?|ajoute[rsz]?|fixe[rsz]?|ou (?:mettre|placer|je mets)|quels?|il me faut|je veux)\b/.test(said)) return { do: 'propose', ...o };
    if (ctx.has && /^(?:(?:et|oryon|dis|montre|affiche|donne)[- ]?(?:moi )?)*(?:ou en (?:est|sont)|comment (?:va|vont|se porte)|quelles? (?:est|sont)|c'est quoi|voir)? ?(?:mes?|ma|mon|la|les) (?:positions?|trades?|tp|sl)\b/.test(said)) return { do: 'liste' };
    return null;
  }

  // ---------- dans la fenêtre ----------
  let list = [], marks = [], draft = false, ask = false; const el = (t, c = '', x = '') => { const e = document.createElement(t); if (c) e.className = c; if (x) e.textContent = x; return e; };
  const order = (text) => { const b = globalThis.bourse, o = parse(text, { sym: b?.open && !b.shown.four ? b.shown.syms[0] : '', has: list.length, draft, ask }); return o && { ...o, screen: b ? { sym: b.open && !b.shown.four ? b.shown.syms[0] : '', span: b.shown.key } : null }; };
  const heard = new Map(), aloud = (t) => heard.get(t) || t; // la version courte à dire, pour un texte affiché
  function take(r) { if (r?.voice) { heard.clear(); heard.set(r.say || r.alert, r.voice); } if (r?.list) { list = r.list; marks = r.marks || []; draft = !!r.draft; ask = r.ask ?? ask; paint(); globalThis.bourse?.marked?.(); } return r?.say || ''; }
  const run = async (o) => { try { const r = await api.trade('do', o), say = take(r); if (r?.show && globalThis.bourse) { const c = document.getElementById('tradeAlert'); if (c) { c.querySelectorAll('p:not(.ring)').forEach((x) => x.remove()); if (!c.querySelector('p') && c.matches(':popover-open')) c.hidePopover(); } bourse.trace(r.show, o.screen?.span); bourse.say(say); return say; } if (say && bourse?.open) bourse.say(say); if (say && !globalThis.bourse?.open) card(say, true); return say; } catch (e) { console.error(e); return 'Je n’ai pas pu lire les cours. Redemande dans un instant.'; } };
  function paint() {
    const h = document.querySelector('.boPos'); if (!h) return; h.hidden = !list.length;
    h.replaceChildren(...list.map((p) => { const r = el('div', 'boTrade'), b = el('button', '', 'Ne plus suivre'); b.type = 'button'; b.setAttribute('aria-label', `Ne plus suivre : ${p.text}`); b.onclick = () => run({ do: 'retire', id: p.id }); r.append(el('span', '', p.text), ...(p.now ? [el('b', p.good ? 'up' : 'down', p.now)] : []), b); return r; }));
  }
  function ring() { try { const c = new AudioContext(), t = c.currentTime; for (const [i, f] of [660, 880, 660, 880].entries()) { const o = c.createOscillator(), g = c.createGain(); o.frequency.value = f; g.gain.setValueAtTime(0.0001, t + i * 0.22); g.gain.exponentialRampToValueAtTime(0.25, t + i * 0.22 + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.22 + 0.2); o.connect(g).connect(c.destination); o.start(t + i * 0.22); o.stop(t + i * 0.22 + 0.21); } setTimeout(() => c.close(), 1500); } catch { /* pas de son */ } }
  function card(text, fresh) { // par-dessus tout, jusqu'à ce qu'on l'ait lue
    let d = document.getElementById('tradeAlert'); if (!d) { d = el('div'); d.id = 'tradeAlert'; d.popover = 'manual'; d.setAttribute('role', 'alert'); d.append(el('div')); const b = el('button', '', 'Vu'); b.type = 'button'; b.onclick = () => { d.hidePopover(); d.firstChild.replaceChildren(); }; d.append(b); }
    (document.querySelector('dialog[open]') || document.body).append(d); if (fresh) d.firstChild.querySelectorAll('p:not(.ring)').forEach((x) => x.remove()); d.firstChild.append(el('p', fresh ? '' : 'ring', text)); if (d.matches(':popover-open')) d.hidePopover(); d.showPopover();
  }
  function warn(text) { card(text); ring(); if (globalThis.settings?.readAloud || talk.on) talk.read(aloud(text), undefined, undefined, 'fr');
  }
  function mount() { api.onTrade((m) => { take(m); if (m.alert) warn(m.alert); }); api.trade('state').then(take, console.error); }
  return { get marks() { return marks; }, aloud, parse, order, run, paint, mount, ABOUT };
})();
if (typeof module !== 'undefined') module.exports = globalThis.trade;
