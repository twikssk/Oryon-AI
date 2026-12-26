// D'autres façons de dire la même chose. Quand une phrase n'est pas reconnue telle quelle, on la réécrit avec les mots qu'Oryon connaît, puis on réessaie.
// « balance un Urus » → « montre moi un urus », « vire la Terre » → « enleve la terre », « démarre-moi Discord » → « ouvre discord ».
globalThis.synonymes = (() => {
  const flat = (t) => String(t || '').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  const end = '[rsz]?';
  // Mots mal entendus par le micro, argot, et autres noms
  const WORDS = [
    [/\b(?:d|de|des|deux|the) ?(?:mute[sz]?|mutter?|mioute|miout|myute)\b/g, 'demute'], [/\b(?:mutes|mutez|mutte|mutter|mioute|miout|myute|miute|mut|muth|mouth)\b/g, 'mute'], [/\bdis ?corde?s?\b|\bdiscor[dt]e?s?\b|\b(sur|dans|de) disco\b/g, (m, p) => (p ? `${p} discord` : 'discord')], [/\b(?:micros|mikro|mike|micro phone|mic)\b/g, 'micro'],
    [/\b(?:h?urusse?s?|huruse?|ourouss?e?|ourusse?|eurusse?|yurus|u ?russe?|u rus)\b/g, 'urus'], [/\blambor?ghini?s?\b|\blamborgini\b/g, 'lamborghini'], [/\bporshe\b/g, 'porsche'], [/\b(le|mon|ce|un) (?:gamos?|tacot|bolide|fiacre|vago)\b/g, (m, a) => ({ le: 'la', mon: 'ma', ce: 'cette', un: 'une' })[a] + ' voiture'], [/\b(?:gova|gamos|gamo|tuture|titine|charrette|tacot|bolide|vago|fiacre|automobile|gov)\b/g, 'voiture'],
    [/\b(?:notre|la) planete bleue?\b|\bnotre (?:planete|monde)\b|\bla mappemonde\b|\ble globe(?: terrestre)?\b|\bla planete terre\b/g, 'la terre'], [/\bla planete rouge\b/g, 'mars'], [/\bla planete aux anneaux\b/g, 'saturne'], [/\bnotre etoile\b/g, 'le soleil'],
    [/\b(?:becane|machine|laptop|portable|computer)\b(?! a )/g, 'pc'], [/\bnavigateur\b/g, 'chrome'],
  ];
  const FILL = /\b(?:s il te plait|s il vous plait|stp|svp|please|frere|frerot|fre|gros|bro|poto|mon pote|mec|wesh|wallah|hey|eh|euh|hein|bah|ben|du coup|genre|vite fait|un petit peu|un peu|rapidement|vite|direct|directement|juste|tout de suite|maintenant|merci|la maintenant|d ailleurs|oryon|orion)\b/g;
  const ASK = /^(?:(?:ok|bon|allez|alors|et|dis|dis moi|vas y|go|aller) )*(?:(?:est ce que )?(?:tu (?:peux|pourrais|veux bien)|peux tu|pourrais tu|veux tu|vous pouvez|pouvez vous)|(?:je (?:veux|voudrais)|j aimerais|il faut|faut|faudrait) que tu|(?:t as|tu as) qu a|essaie de|essaye de) (?:me |m |nous )?/;
  // Ce que veut dire le premier verbe : plusieurs sens possibles, essayés dans l'ordre
  const v = (s) => `(?:${s.split('|').map((w) => w.trim() + end).join('|')})`;
  const SENSE = [
    [`vire${end}|degage${end}|jette${end}|ote${end}|efface${end}|supprime${end}|enleve${end}|retire${end}|cache${end}|remballe${end}|range${end}|ferme${end}|quitte${end}|quit|close|kill|kille${end}|tue${end}|stop|stoppe${end}|arrete${end}|eteins|eteint|eteindre|coupe${end}|termine${end}|finis|zappe${end}|fai[ts]? (?:partir|disparaitre|degager|sauter)|je veux plus(?: voir)?|j en ai marre d(?:e|u)|plus besoin d(?:e|u)|debarrasse(?: moi)? d(?:e|u)`, ['enleve', 'ferme']],
    [`(?:fai[ts]?|faire|fasses)(?: moi| nous)?(?: a)? (?:voir|venir|apparait?re|apparaitre|paraitre|apparition|spawn|spawner|surgir|decouvrir|admirer|entrer|sortir|peter|tourner)(?: moi)?`, ['montre moi']], [`(?:je|on) (?:veux|veut|voudrais|voudrait|peut|peux|pourrait|aimerait)(?: bien)?(?: me)?(?: voir| revoir| regarder| admirer)|j aimerais(?: bien)?(?: voir| revoir)|j ai envie de voir|laisse moi voir|on regarde|regardons|voyons`, ['montre moi']],
    [`je (?:veux|voudrais)(?: bien)?|j aimerais(?: bien)?|j ai envie d(?:e|u)?|il me faut|donne${end}|file${end}|passe${end}|ramene${end}|amene${end}|apporte${end}|sors|sort|sortir|envoie${end}|envoi|envoyer|balance${end}|lache${end}|place${end}|pose${end}|poser|spawn${end}|invoque${end}|presente${end}|devoile${end}|projette${end}|sers|colle${end}|met[st]?|mettre|remet[st]?|charge${end}|visualise${end}|dessine toi en|prends? la forme d(?:e|u)?|ressemble${end} a|joue${end}`, ['montre moi', 'ouvre', 'mets']],
    [`montre${end}|affiche${end}|display|show me`, ['montre moi', 'ouvre']],
    [`lance${end}|demarre${end}|execute${end}|allume${end}|rallume${end}|active${end}|ouvre${end}|ouvrir|rouvre${end}|start|run|open|go sur|va sur|vas sur|connecte toi a|connecte moi a|mets en route|mets en marche|fai[ts]? tourner|fai[ts]? demarrer|relance${end}|redemarre${end}`, ['lance', 'ouvre', 'montre moi']],
    [`approche(?: toi)?|avance(?: toi)?|viens plus pres|plus pres|grossis|agrandis(?: la| le)?|de plus pres`, ['zoome']], [`eloigne toi|plus loin|dezoome|reduis(?: la| le)?|de plus loin`, ['dezoome']],
  ].map(([s, to]) => [new RegExp(`^(?:${s})(?: (?:moi|nous|me|toi|en))?(?= |$)`), to]);
  const QUESTION = /\b(?:comment|pourquoi|quel|quelle|quels|quelles|combien|c est quoi|qu est ce|explique|raconte|parle|dis moi|cherche|resume|traduis|ecris|code|script|fonction|programme python|recette|photo|photos|image|images|chanson|musique|acheter|vendre|louer|prix)\b|\b(?:ne|n)\b.*\b(?:pas|plus|jamais)\b/;
  // Le micro et le son de Discord se demandent de mille façons
  const DISC = '(?: (?:sur|dans|de) discord| discord)?', TALK = [
    [new RegExp(`^(?:(?:je veux (?:plus )?|j aimerais |faut (?:plus )?|fais en sorte |fai[ts]? )?(?:qu on|que les gens|que personne|qu ils|que plus personne) (?:ne )?m entend(?:e|ent)?(?: (?:plus|pas))|(?:je veux|faut) plus (?:qu on|que les gens|qu ils) m entend(?:e|ent)|(?:je veux |j aimerais )?(?:etre|passer|rester) (?:en )?(?:mute|muet)|mute|me mute|je me mute|mon micro (?:off|coupe|mute)|micro (?:off|coupe|mute)|(?:met[st]?|passe)(?: moi)? (?:sur |en )?(?:mode )?(?:mute|muet|silencieux)|(?:met[st]?|passe) (?:mon |le )?micro (?:sur |en |a )?(?:off|zero|silencieux|silence)|(?:vire|degage|stoppe|stop|range|cache|tue|kill) (?:mon |le )?micro|ferme (?:mon |le )micro|(?:ferme|coupe) ma voix)${DISC}$`), 'coupe mon micro sur discord'],
    [new RegExp(`^(?:(?:je veux |j aimerais |faut |fais en sorte |fai[ts]? )?(?:qu on|que les gens|qu ils) (?:m entend(?:e|ent)?)(?: (?:de nouveau|a nouveau|encore))?|(?:remet[st]?|rend[st]?)(?: moi)? (?:ma voix|la parole|audible)|demute|me demute|je me demute|(?:enleve|retire|vire|arrete|annule|coupe|stop)(?: moi)? (?:le |mon )?mute|(?:mon |le )?micro (?:on|allume|ouvert|actif)|(?:met[st]?|passe) (?:mon |le )?micro (?:sur |en )?on|(?:relance|rebranche|branche|redemarre) (?:mon |le )?micro)${DISC}$`), 'remets mon micro sur discord'],
    [/^(?:deafen|me deafen|deafen moi|mets? moi sourd|(?:je veux |j aimerais )(?:plus|ne plus) (?:rien |les )?entendre(?: les gens| personne)?|coupe les (?:gens|voix)|fais les taire)(?: (?:sur|dans) discord| discord)?$/, 'coupe le son de discord'], [/^(?:undeafen|undeafen moi|je veux (?:les )?re ?entendre(?: les gens)?|remet[st]? les (?:gens|voix))(?: (?:sur|dans) discord| discord)?$/, 'remets le son de discord'],
    [new RegExp(`^(?:(?:quitte|quitter|leave|laisse|lache|coupe|arrete|stoppe|termine|finis|ferme|sors|sort|sortir|casse toi|barre toi|tire toi|deco|deconnecte(?: moi| toi)?|enleve moi|vire moi|fai[ts]? moi sortir)(?: moi)?(?: (?:de|du|d))? (?:l |la |le |cet |ce |mon )?(?:appel|call|vocal|vocale|voc|voice|coup de fil|conversation vocale|salon vocal|conf)|leave|raccrocher|je raccroche|on raccroche|(?:met[st]? )?fin (?:de|a) l appel)${DISC}$`), 'raccroche'],
  ];
  function variants(text) {
    let n = flat(text); if (!n || n.length > 110) return []; for (const [r, to] of WORDS) n = n.replace(r, to); n = n.replace(FILL, ' ').replace(/ +/g, ' ').trim(); const bare = n.replace(ASK, '').replace(/^(?:(?:ok|bon|allez|alors|et|dis|vas y|go|puis|aussi|la) )+/, '').trim(), out = [];
    const add = (t) => { t = t.replace(/ +/g, ' ').trim(); if (t && t !== flat(text) && !out.includes(t)) out.push(t); }; for (const [r, to] of TALK) if (r.test(bare)) add(to); if (QUESTION.test(n)) return out;
    add(n); add(bare); for (const [r, to] of SENSE) { const m = bare.match(r); if (!m) continue; const rest = bare.slice(m[0].length).trim(); for (const t of to) if (rest || /^(?:de)?zoome$/.test(t)) add(`${t} ${rest}`); break; }
    return out.slice(0, 9);
  }
  // Un sens deviné n'est gardé que s'il est sûr : une vraie commande et rien d'autre dans la phrase
  const sure = (o) => !!o && !!o.alone && !o.image && !o.code && !o.demo && !o.plugin && !o.towns && !o.sights && !o.music && !(o.place && !o.place.r && !o.place.z && !((o.place.p || 0) >= 100)) && !(o.pc && (o.pc.seek || ['learn', 'forget'].includes(o.pc.act)));
  return { variants, sure, flat };
})();
if (typeof module !== 'undefined') module.exports = globalThis.synonymes;
