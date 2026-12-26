// Langue de la conversation : repère « parle-moi en anglais », « réponds en espagnol », « reviens en français »…
const tongue = (() => {
  const CODES = 'af ar az be bg bn bs ca cs cy da de el en es et eu fa fi fr ga gl gu he hi hr hu hy id is it ja ka kk km kn ko la lb lt lv mk ml mn mr ms mt ne nl no pa pl ps pt ro ru sk sl so sq sr sv sw ta te th tl tr uk ur uz vi yo zh zu'.split(' ');
  const flat = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
  const names = new Map(Object.entries({ mandarin: 'zh', bresilien: 'pt', americain: 'en', british: 'en', hollandais: 'nl', flamand: 'nl', castillan: 'es', farsi: 'fa', persan: 'fa', norvegien: 'no', norwegian: 'no', philippin: 'tl', tagalog: 'tl', moldave: 'ro' }));
  for (const l of ['fr', 'en', 'es', 'de', 'it', 'pt']) { const d = new Intl.DisplayNames(l, { type: 'language' }); for (const c of CODES) names.set(flat(d.of(c)), c); }
  for (const c of CODES) { const n = flat(new Intl.DisplayNames(c, { type: 'language' }).of(c)); if (/^[a-z ]{4,}$/.test(n)) names.set(n, c); }
  const english = new Intl.DisplayNames('en', { type: 'language' });
  const L = `(${[...names.keys()].sort((a, b) => b.length - a.length).join('|')})\\b`, IN = '(?:en|in|auf|em)';
  const TALK = '(?:parl(?:e|es|er|ez|ons|ait|ais|iez|a|ami)|repond(?:s|re|ez|es|e)?|rispondi|continu(?:e|es|er|ons)|discut(?:e|es|er|ons)|exprim(?:e|es|er)|pass(?:e|es|er|ons)|repass(?:e|es|er|ons)|revien(?:s|t)|revenir|revenons|speak|speaking|talk|reply|answer|respond|switch(?: back)?|go back|habla|hablame|hablemos|responde|sprich|rede|antworte|fala|fale|responda)';
  const OFF = new RegExp(`\\b(?:arrete|arreter|cesse|stop|ne|n)\\b(?: \\w+){0,5}? (?:parle[rsz]?|repond\\w*|speaking|talking)(?: (?:plus|pas|moi|me|to))*(?: ${IN})? ${L}`);
  const ABOUT = ' (?:de|du|des|d|sur|about|von|sobre|di)\\b';
  const FAR = new RegExp(`(?:(\\S+) )?\\b${TALK}((?: \\w+){0,8}?) (?:${IN}|to|au|a l|vers l) ${L}(.*)`);
  const NEAR = new RegExp(`(?:(\\S+) )?\\b${TALK}(?: (?:moi|me|avec moi|to me|with me|plutot|maintenant|only|que|uniquement))* ${L}`);
  const ALONE = new RegExp(`^(?:(?:non|ok|et|allez|oui|maintenant|now|no|and|plutot|desormais) )*${IN} ${L}(?: (?:maintenant|stp|svp|s il te plait|please|now|cette fois|desormais|a partir de maintenant|from now on|por favor|bitte))*$`);
  const EVER = new RegExp(`\\b(?:desormais|dorenavant|a partir de maintenant|from now on|toujours|tout le temps|always)\\b.* ${IN} ${L}|${IN} ${L}.*\\b(?:desormais|dorenavant|a partir de maintenant|from now on|tout le temps)\\b`);
  const MISHEARD = new RegExp(`^(?:pars?|part|parlent|parlant|parlait|parlais|parlez) (?:(?:le |la )?moi |le |l )?(?:${IN} )?${L}`); // « parle-moi en anglais » mal entendu au micro
  const ONCE = new RegExp(` ${IN} ${L}`);
  // Qui parle ? « je parle anglais », « il parle en anglais », « apprendre à parler anglais » ne demandent rien.
  const NOTME = new Set('je j il elle ils elles qui te i he she they we sais savoir sait sachant ca comment how'.split(' '));

  // { set } : langue à garder pour la suite ; { set: null } : retour à la langue de la personne ; { once } : seulement cette réponse.
  function request(text) {
    const n = flat(text); let m;
    if (n.length > 400 || /\b(?:je|il|elle|ils|elles) (?:ne |n )?(?:me |te )?parl(?:e|es|ent)\b|\bcomprends? (?:pas|rien)\b|\b(?:quand|pourquoi) (?:tu|est ce)\b/.test(n)) return {};
    if (/\b(?:apprendre|apprends|learn|learning)\b/.test(n)) return (m = n.match(ONCE)) ? { once: names.get(m[1]) } : {};
    if (OFF.test(n)) {
      const rest = n.replace(OFF, ''); // « arrête de parler anglais, parle en espagnol »
      return (m = rest.match(new RegExp(`${IN} ${L}`))) ? { set: names.get(m[1]) } : { set: null };
    }
    if ((m = n.match(ALONE) || n.match(MISHEARD))) return { set: names.get(m[1]) };
    if ((m = n.match(FAR)) && !NOTME.has(m[1])) {
      const object = /^ (?:a|au|aux|to) (?:ce|cet|cette|ces|mon|ma|mes|son|sa|the|this|my|mail|message|client|prof)\b/.test(m[4]);
      return { [object || new RegExp(ABOUT).test(m[2]) ? 'once' : 'set']: names.get(m[3]) };
    }
    if ((m = n.match(NEAR)) && !NOTME.has(m[1]) && !/^(?:est ce que )?(?:tu|vous) parle[sz] |^do you /.test(n)) return { set: names.get(m[2]) };
    if ((m = n.match(EVER))) return { set: names.get(m[1] || m[2]) };
    if ((m = n.match(ONCE))) return { once: names.get(m[1]) };
    return {};
  }
  // Décide de la langue de la réponse et mémorise le choix dans la discussion. « heard » : langue entendue au micro.
  function plan(chat, text, heard) {
    const r = request(text); let now = chat.lang || '';
    if (r.set) {
      now = r.set;
      if (now === settings.lang && (!heard || heard === now)) delete chat.lang; else chat.lang = now; // retour à sa langue : on suit à nouveau la personne
    } else if (r.set === null) { delete chat.lang; now = settings.lang || heard || ''; }
    return { now, once: r.once || '' };
  }
  return { request, plan, name: (c) => english.of(c) };
})();
if (typeof module !== 'undefined') module.exports = tongue;
