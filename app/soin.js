// Avant d'enregistrer du code : on le vérifie (verif.js), et s'il y a des erreurs le modèle les corrige, puis on revérifie. 3 tours au plus.
const { check, say: line } = require('./verif'), creer = require('./creer');
const quote = (f) => { let q = '```'; while (f.text.includes(q)) q += '`'; return `${f.name} :\n${q}${f.name.split('.').pop()}\n${f.text}${f.text.endsWith('\n') ? '' : '\n'}${q}`; };
const ASK = (files, errors, n) => `J'ai vérifié ton code, et il y a ${errors.length > 1 ? `${errors.length} erreurs` : 'une erreur'} :
${errors.map(line).join('\n')}

${files.length > 1 ? 'Les fichiers concernés' : 'Le fichier'} :
${files.map(quote).join('\n\n')}

Corrige ${errors.length > 1 ? 'toutes ces erreurs' : 'cette erreur'} sans rien enlever d'autre et sans changer le reste. ${files.length > 1 ? 'Redonne chaque fichier corrigé EN ENTIER, un bloc de code par fichier, avec son nom juste avant.' : 'Redonne le fichier EN ENTIER, dans un seul bloc de code.'} Pas de « reste du code », pas d'explication.${n > 1 ? ' Ta correction précédente ne suffisait pas : cherche la vraie cause.' : ''}`;
// Range chaque bloc de la réponse dans le bon fichier. Un bloc bien plus court que l'original n'est qu'un morceau : on n'y touche pas.
function merge(files, text, wanted) {
  const l = creer.parts(text), out = files.map((f) => ({ ...f })), ext = (n) => n.split('.').pop().toLowerCase(); let hit = 0;
  for (const f of out) { if (!wanted.has(f.name)) continue; const own = l.filter((b) => b.name && b.name.split('/').pop().toLowerCase() === f.name.split('/').pop().toLowerCase()), same = l.filter((b) => (b.ext ? b.ext === ext(f.name) || (/^html?$/.test(b.ext) && /^html?$/.test(ext(f.name))) : wanted.size === 1)), b = (own.length ? own : wanted.size === 1 || same.length === 1 ? same : []).sort((x, y) => y.code.length - x.code.length)[0]; if (!b || (f.text.length > 200 && b.code.length < f.text.length * 0.55)) continue; if (b.code.trim() !== f.text.trim()) { f.text = b.code; hit++; } }
  return hit ? out : null;
}
// say(messages) rend le texte du modèle. Renvoie { state, files, fixes, errors, first, tried }.
async function heal({ files, question, exist = [], old = null }, { say, step, bulle, signal, max = 3 }) {
  const look = async (l) => { try { return await check(l, { exist, bulle }); } catch (e) { console.error('vérification', e); return { errors: [], tried: false, read: false }; } };
  step('Je vérifie le code…'); let now = await look(files), best = { files, ...now }, fixes = 0; const solved = [], first = now.errors.length; if (!now.read) return { state: 'non' };
  for (let n = 1; n <= max && best.errors.length; n++) {
    if (signal?.aborted) break; step(`${best.errors.length > 1 ? `${best.errors.length} erreurs trouvées` : 'Une erreur trouvée'}, je corrige (${n}/${max})…`);
    const wanted = new Set(best.errors.map((e) => e.file)), sent = best.files.filter((f) => wanted.has(f.name)); let t;
    try { t = await say([{ role: 'user', content: `Ma demande : ${question.slice(0, 3000)}\n\n${ASK(sent, best.errors, n)}` }]); } catch (e) { if (!signal?.aborted) console.error('correction', e.message); break; }
    const next = merge(best.files, t, wanted); if (!next) continue; step('Je revérifie…'); now = await look(next);
    if (now.errors.length < best.errors.length || (now.errors.length === best.errors.length && now.errors.some((e, i) => e.msg !== best.errors[i].msg))) { const left = new Set(now.errors.map((e) => e.msg)), text = (l, f) => l.find((x) => x.name === f)?.text || ''; for (const e of best.errors) if (!left.has(e.msg)) solved.push({ error: e, was: text(best.files, e.file), now: text(next, e.file) }); best = { files: next, ...now }; fixes = n; } // ce qu'il vient d'apprendre
  }
  const left = best.errors.length; let keep = false; if (left && old && files.length === 1 && !signal?.aborted) { step('Je compare avec ton fichier…'); const was = await look([{ name: files[0].name, text: old }]); keep = was.errors.length < left; } // ne jamais remplacer un fichier qui marche par un fichier cassé
  return { ...(keep && { keep }), state: left ? 'ko' : 'ok', files: fixes ? best.files : null, fixes, first, solved, tried: best.tried, errors: best.errors.slice(0, 5).map((e) => ({ file: e.file, line: e.line || 0, msg: e.msg })) };
}
module.exports = { heal, merge };
