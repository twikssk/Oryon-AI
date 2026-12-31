// Avant d'enregistrer du code : on le vérifie (verif.js), et s'il y a des erreurs le modèle les corrige, puis on revérifie. 3 tours au plus.
const { check, say: line } = require('./verif'), creer = require('./creer'), troisd = require('./troisd');
const net3 = (l) => l.map((f) => { if (!/\.html?$/i.test(f.name)) return f; const t = troisd.tidy(f.text); return t === f.text ? f : { ...f, text: t }; });
const quote = (f) => { let q = '```'; while (f.text.includes(q)) q += '`'; return `${f.name} :\n${q}${f.name.split('.').pop()}\n${f.text}${f.text.endsWith('\n') ? '' : '\n'}${q}`; };
const ASK = (files, errors, n, old) => `J'ai vérifié ton code, et il y a ${errors.length > 1 ? `${errors.length} erreurs` : 'une erreur'} :
${errors.map(line).join('\n')}

${files.length > 1 ? 'Les fichiers concernés' : 'Le fichier'} :
${files.map(quote).join('\n\n')}

Corrige ${errors.length > 1 ? 'toutes ces erreurs' : 'cette erreur'} sans rien enlever d'autre et sans changer le reste. ${old ? old + '\n' : ''}${files.length === 1 && files[0].text.length > LONG && n < 3 ? PATCH + '\n' : files.length > 1 ? 'Redonne chaque fichier corrigé EN ENTIER, un bloc de code par fichier, avec son nom juste avant.' : 'Redonne le fichier EN ENTIER, dans un seul bloc de code.'} Pas de « reste du code », pas d'explication.${n > 1 ? ' Ta correction précédente ne suffisait pas : cherche la vraie cause.' : ''}`;
// Un long fichier : le modèle donne seulement les morceaux à changer, il risque moins d'en abîmer le reste
const LONG = 7000, PATCH = `Le fichier est long : ne le redonne pas. Donne seulement les morceaux à changer, sous cette forme exacte, autant de fois qu'il faut :
<<<<<<< AVANT
(les lignes actuelles, recopiées à l'identique, assez pour être uniques)
=======
(les lignes corrigées)
>>>>>>> APRES`;
const loose = (t) => t.split('\n').map((l) => l.trim()).join('\n').trim();
function patch(text, reply) { // rien n'est changé si un morceau n'est pas retrouvé une seule fois
  const l = [...String(reply).matchAll(/<{5,}[^\n]*\n([\s\S]*?)\n?={5,}[^\n]*\n([\s\S]*?)\n?>{5,}[^\n]*/g)]; if (!l.length) return null; let out = text;
  for (const [, a, b] of l) {
    if (!a.trim()) return null; const n = out.split(a).length - 1; if (n === 1) { const i = out.indexOf(a); out = out.slice(0, i) + b + out.slice(i + a.length); continue; } if (n > 1) return null;
    const src = out.split('\n'), want = loose(a).split('\n'), at = []; for (let i = 0; i + want.length <= src.length; i++) if (want.every((w, j) => src[i + j].trim() === w)) at.push(i); if (at.length !== 1) return null; src.splice(at[0], want.length, ...b.split('\n')); out = src.join('\n');
  } return out !== text ? out : null;
}
// Une demande d'ajout ne doit pas faire disparaître ce qui existait
const DROP = /\b(?:enl[eèé]v\w*|supprim\w*|retir\w*|vir(?:e|er|es)|efface\w*|simplifi\w*|raccourci\w*|refai[st]\w*|refaire|r[eé][eé]cri\w*|remplac\w*|nettoi\w*|recommenc\w*|z[eé]ro|optimis\w*|r[eé]organis\w*)\b/i;
const named = (t) => new Set([...String(t).matchAll(/\bfunction\s*\*?\s*([\w$]+)|\b(?:const|let|var)\s+([\w$]+)\s*=\s*(?:async\s*)?(?:function\b|\([^()]*\)\s*=>|[\w$]+\s*=>)|\bclass\s+([\w$]+)|^\s*(?:async\s+)?def\s+(\w+)/gm)].map((m) => m[1] || m[2] || m[3] || m[4]));
function lost(old, file, question) { if (!old || DROP.test(question) || old.length < 400) return []; const now = named(file.text), gone = [...named(old)].filter((n) => !now.has(n)); if (gone.length < 2 && file.text.length > old.length * 0.8) return []; if (!gone.length || file.text.length > old.length * 1.05 + 200 && gone.length < 3) return []; return [{ file: file.name, line: 0, code: '', msg: `du code qui existait a disparu : ${gone.slice(0, 6).map((n) => `« ${n} »`).join(', ')}. La demande ne parle pas de l’enlever : remets-le`, lost: gone.slice(0, 6) }]; }
// Range chaque bloc de la réponse dans le bon fichier. Un bloc bien plus court que l'original n'est qu'un morceau : on n'y touche pas.
function merge(files, text, wanted) {
  const l = creer.parts(text), out = files.map((f) => ({ ...f })), ext = (n) => n.split('.').pop().toLowerCase(); let hit = 0;
  for (const f of out) { if (!wanted.has(f.name)) continue; const own = l.filter((b) => b.name && b.name.split('/').pop().toLowerCase() === f.name.split('/').pop().toLowerCase()), same = l.filter((b) => (b.ext ? b.ext === ext(f.name) || (/^html?$/.test(b.ext) && /^html?$/.test(ext(f.name))) : wanted.size === 1)), b = (own.length ? own : wanted.size === 1 || same.length === 1 ? same : []).sort((x, y) => y.code.length - x.code.length)[0]; if (!b || (f.text.length > 200 && b.code.length < f.text.length * 0.55)) continue; if (b.code.trim() !== f.text.trim()) { f.text = b.code; hit++; } }
  return hit ? out : null;
}
// Le code d'origine des fonctions disparues, pour que le modèle les remette telles quelles
function bring(errors, old) { const l = errors.flatMap((e) => e.lost || []); if (!l.length || !old) return ''; const src = old.split('\n'), out = []; for (const n of l) { const i = src.findIndex((x) => new RegExp(`(?:function\\s*\\*?|const|let|var|class|def)\\s+${n.replace(/\$/g, '\\$')}\\b`).test(x)); if (i < 0) continue; const pad = src[i].match(/^\s*/)[0].length; let j = i + 1; while (j < src.length && j - i < 60 && (!src[j].trim() || src[j].match(/^\s*/)[0].length > pad)) j++; out.push(src.slice(i, j + (/^\s*[})\]]/.test(src[j] || '') ? 1 : 0)).join('\n')); } return out.length ? `Voici ce qui a disparu, à remettre :\n${out.join('\n\n').slice(0, 6000)}\n` : ''; }
// say(messages, autre) rend le texte du modèle. Renvoie { state, files, fixes, errors, first, tried }.
async function heal({ files, question, exist = [], old = null }, { say, step, bulle, signal, max = 5 }) {
  const look = async (l) => { try { const r = await check(l, { exist, bulle }); if (old && l.length === 1) r.errors = [...lost(old, l[0], question), ...r.errors]; return r; } catch (e) { console.error('vérification', e); return { errors: [], tried: false, read: false }; } };
  const sent0 = files; files = net3(files); const tidied = files.some((f, i) => f !== sent0[i]);
  step('Je vérifie le code…'); let now = await look(files), best = { files, ...now }, fixes = 0; const solved = [], first = now.errors.length, tale = new Map(); let same = 0; if (!now.read) return { state: 'non' };
  for (let n = 1; n <= max && best.errors.length; n++) {
    if (signal?.aborted || same > 2) break; step(`${best.errors.length > 1 ? `${best.errors.length} erreurs trouvées` : 'Une erreur trouvée'}, je corrige (${n}/${max})…`);
    const wanted = new Set(best.errors.map((e) => e.file)), sent = best.files.filter((f) => wanted.has(f.name)); let t;
    try { t = await say([{ role: 'user', content: `Ma demande : ${question.slice(0, 3000)}\n\n${ASK(sent, best.errors, n, bring(best.errors, old))}` }], same > 0); } catch (e) { if (!signal?.aborted) console.error('correction', e.message); break; }
    const cut = sent.length === 1 && patch(sent[0].text, t), made = cut ? best.files.map((f) => (f.name === sent[0].name ? { ...f, text: cut } : f)) : merge(best.files, t, wanted), next = made && net3(made); if (!next || tale.has(next.map((f) => f.text).join('\0'))) { same++; continue; } tale.set(next.map((f) => f.text).join('\0'), 1); step('Je revérifie…'); now = await look(next);
    if (now.errors.length < best.errors.length || (now.errors.length === best.errors.length && now.errors.some((e, i) => e.msg !== best.errors[i].msg))) { const left = new Set(now.errors.map((e) => e.msg)), text = (l, f) => l.find((x) => x.name === f)?.text || ''; for (const e of best.errors) if (!left.has(e.msg)) solved.push({ error: e, was: text(best.files, e.file), now: text(next, e.file) }); best = { files: next, ...now }; fixes = n; same = 0; } else same++; // ce qu'il vient d'apprendre
  }
  const left = best.errors.length; let keep = false; if (left && old && files.length === 1 && !signal?.aborted) { step('Je compare avec ton fichier…'); const was = await look([{ name: files[0].name, text: old }]); keep = was.errors.length < left; } // ne jamais remplacer un fichier qui marche par un fichier cassé
  return { ...(keep && { keep }), state: left ? 'ko' : 'ok', files: fixes || tidied ? best.files : null, fixes, first, solved, tried: best.tried, ...(best.game && { game: best.game }), errors: best.errors.slice(0, 5).map((e) => ({ file: e.file, line: e.line || 0, msg: e.msg })) };
}
module.exports = { heal, merge, patch, lost };
