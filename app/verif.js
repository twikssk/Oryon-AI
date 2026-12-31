// Relit et essaie le code écrit par un modèle, avant d'en faire un fichier : fautes de syntaxe, noms inventés, morceaux manquants, erreurs au lancement.
// Tout ce qui est signalé ici est une vraie erreur, constatée sans modèle. Le code n'est lancé que dans la bulle isolée (bulle.js).
const { parse, analyze, NODE, WEB } = require('./vendor/lecteur.js');
const troisd = require('./troisd');
const ext = (n) => n.split('.').pop().toLowerCase(), JS = /^(?:js|mjs|cjs)$/, builtin = new Set(require('module').builtinModules);
const lineOf = (t, i) => t.slice(0, i).split('\n').length, show = (t, l) => (t.split('\n')[l - 1] || '').trim().slice(0, 160);
// Des mots à la place du code : « // le reste du code ici »
const HOLE = /(?:\/\/|#|<!--|\/\*|--)\s*(?:(?:\.{3}|…)\s*(?:\*\/|-->)?\s*$|(?:\.{3}|…)\s*(?:reste|suite|rest|autres?|other|existing|remaining|même|same|code)\b.{0,80}$|\[?\(?(?:le |la |the )?(?:reste|suite|rest)\s+(?:du|de|of)\b.{0,60}(?:code|fichier|script|fonctions?|file)|(?:ton|votre|your|le|the)\s+(?:code|existing code)\s+(?:existant|ici|here)|(?:code|fonctions?)\s+(?:existante?s?|précédente?s?|inchangée?s?|identiques?)\b|(?:existing|previous|same) code|(?:à|a) (?:compléter|completer|implémenter|implementer)\b|(?:implement|add your)\b.{0,30}\bhere)/i;
function holes(name, text) { const out = []; text.split('\n').forEach((l, i) => { if (HOLE.test(l)) out.push({ file: name, line: i + 1, code: l.trim().slice(0, 160), msg: 'le code est incomplet ici : il manque la vraie suite' }); }); return out.slice(0, 3); }

// ---------- JavaScript ----------
function js(name, text, { web = false, known = new Set(), shift = 0, module: mod } = {}) {
  const src = text.replace(/^#!.*/, ''), esm = mod ?? (/\.mjs$/.test(name) || /^\s*(?:import\s*(?:[\w{*'"]|\{)|export\s)/m.test(src)); let tree; const at = (n) => ({ file: name, line: n + shift, code: show(text, n) });
  const read = (type) => parse(src, { ecmaVersion: 'latest', sourceType: type, locations: true, ranges: true, allowReturnOutsideFunction: !web && type === 'script', allowAwaitOutsideFunction: type === 'module' });
  try { tree = read(esm ? 'module' : 'script'); } catch (e) { return { errors: [{ ...at(e.loc?.line || 1), msg: `faute de syntaxe : ${e.message.replace(/ \(\d+:\d+\)$/, '')}` }], names: new Set() }; }
  const errors = [], scopes = analyze(tree, { ecmaVersion: 2024, sourceType: esm ? 'module' : 'script', nodejsScope: !web && !esm, ignoreEval: true }), base = new Set((web ? WEB : NODE).split(' ')), top = scopes.globalScope, mine = new Set(top.set.keys()), given = new Set(), seen = new Set();
  // Ce qui est créé sans déclaration compte aussi : window.x = …, globalThis.x = …, x = …
  const walk = (n) => { if (!n || typeof n.type !== 'string') return; if (n.type === 'AssignmentExpression') { const l = n.left; if (l.type === 'Identifier') given.add(l.name); if (l.type === 'MemberExpression' && /^(?:window|globalThis|self|global)$/.test(l.object.name || '') && !l.computed) given.add(l.property.name); } for (const k in n) { const v = n[k]; if (k === 'loc' || k === 'range') continue; if (Array.isArray(v)) v.forEach(walk); else if (v && typeof v === 'object') walk(v); } }; walk(tree);
  for (const n of given) mine.add(n);
  const typeofs = new Set(), find = (n) => { if (!n || typeof n.type !== 'string') return; if (n.type === 'UnaryExpression' && n.operator === 'typeof' && n.argument.type === 'Identifier') typeofs.add(n.argument.name); for (const k in n) { const v = n[k]; if (k === 'loc' || k === 'range') continue; if (Array.isArray(v)) v.forEach(find); else if (v && typeof v === 'object') find(v); } }; find(tree);
  const loose = top.through.filter((r) => { const n = r.identifier.name; return !base.has(n) && !known.has(n) && !mine.has(n) && !typeofs.has(n) && n !== 'undefined' && n !== 'arguments'; }).map((r) => ({ n: r.identifier.name, line: r.identifier.loc.start.line }));
  for (const s of scopes.scopes) for (const v of s.variables) if (v.defs.some((d) => d.type === 'Variable' && d.parent?.kind === 'const')) for (const r of v.references) if (r.isWrite() && !r.init) { const l = r.identifier.loc.start.line; errors.push({ ...at(l), msg: `« ${v.name} » est une constante (const), on ne peut pas changer sa valeur` }); }
  for (const { n, line } of loose) if (!seen.has(n)) { seen.add(n); errors.push({ ...at(line), msg: `« ${n} » n’existe pas : ni variable, ni fonction, ni import de ce nom`, undef: n }); }
  return { errors, names: mine, tree };
}
function needs(name, text, all, exist) { // fichiers demandés mais absents
  const out = [], dir = name.includes('/') ? name.slice(0, name.lastIndexOf('/') + 1) : '', has = (p) => { const q = []; for (const s of (dir + p).split('/')) { if (s === '..') q.pop(); else if (s && s !== '.') q.push(s); } const f = q.join('/'); return ['', '.js', '.mjs', '.cjs', '.json', '/index.js'].some((e) => all.has(f + e) || exist.has(f + e)); };
  for (const m of text.matchAll(/(?:\brequire\s*\(\s*|\bfrom\s+|\bimport\s+|\bimport\s*\(\s*)(['"])(\.{1,2}\/[^'"\n]+)\1/g)) if (!has(m[2])) out.push({ file: name, line: lineOf(text, m.index), code: show(text, lineOf(text, m.index)), msg: `le fichier « ${m[2]} » est demandé, mais il n’existe pas` });
  return out;
}
const packages = new Map(); // un paquet inventé par le modèle ferait échouer l'installation
async function invented(name, text) {
  const out = []; for (const m of text.matchAll(/(?:\brequire\s*\(\s*|\bfrom\s+|^\s*import\s+)(['"])([^'"./\n][^'"\n]*)\1/gm)) {
    const p = m[2].replace(/^node:/, ''), n = p.startsWith('@') ? p.split('/').slice(0, 2).join('/') : p.split('/')[0]; if (m[2].startsWith('node:') || builtin.has(p) || builtin.has(n) || !/^(?:@[\w.-]+\/)?[\w.-]+$/.test(n) || /^https?:/.test(p)) continue;
    if (!packages.has(n)) { let ok = true; try { const r = await fetch(`${process.env.TWIKS_NPM_TEST || 'https://registry.npmjs.org'}/${n.replace('/', '%2f')}`, { method: 'HEAD', signal: AbortSignal.timeout(5000) }); ok = r.status !== 404; } catch { continue; } packages.set(n, ok); }
    if (packages.get(n) === false) { const l = lineOf(text, m.index); out.push({ file: name, line: l, code: show(text, l), msg: `le paquet npm « ${n} » n’existe pas` }); }
  } return out;
}
// ---------- page web ----------
const attr = (t, a) => t.match(new RegExp(`\\b${a}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s>]+))`, 'i'))?.slice(1).find((x) => x != null);
function html(name, text, files, exist) {
  const errors = [], by = new Map(files.map((f) => [f.name.replace(/^\.\//, ''), f])), dir = name.includes('/') ? name.slice(0, name.lastIndexOf('/') + 1) : '', scripts = [], three = troisd.local(text); let far = false; const bare = text.replace(/<!--[\s\S]*?-->/g, (c) => c.replace(/[^\n]/g, ' '));
  for (const m of bare.matchAll(/<script\b([^>]*)>([\s\S]*?)<\/script\s*>/gi)) {
    const type = attr(m[1], 'type') || '', src = attr(m[1], 'src'); if (type && !/javascript|module|babel|jsx/i.test(type)) continue; if (/babel|jsx/i.test(type)) { far = true; continue; }
    if (src) { if (three && /^(?:\.\/)?three\.js$/i.test(src)) continue; if (/^(?:\.\/)?modele-[a-z0-9-]+\.js$/i.test(src)) { if (!troisd.connu(src.replace('./', ''))) errors.push({ file: name, line: lineOf(bare, m.index), code: show(text, lineOf(bare, m.index)), msg: `il n’y a pas de modèle « ${src} » dans le garage. Il y a : ${troisd.objets().slice(0, 12).map((o) => `modele-${o.slug}.js`).join(', ') || 'aucun'}. Sinon, utilise O3D.voiture()` }); continue; } if (/^(?:https?:)?\/\//i.test(src)) { far = true; continue; } const f = by.get(dir + src.replace(/^\.\//, '').split('?')[0]); if (f) scripts.push({ name: f.name, text: f.text, shift: 0, mod: /module/i.test(type) }); else if (!exist.has(dir + src.replace(/^\.\//, '').split('?')[0])) errors.push({ file: name, line: lineOf(bare, m.index), code: show(text, lineOf(bare, m.index)), msg: `le fichier « ${src} » est demandé, mais il n’existe pas : mets ce code directement dans la page` }); else far = true; continue; }
    const start = m.index + m[0].indexOf('>') + 1; scripts.push({ name, text: m[2], shift: lineOf(bare, start) - 1, mod: /module/i.test(type) });
  }
  for (const m of bare.matchAll(/<link\b([^>]*)>/gi)) { const h = attr(m[1], 'href') || '', p = dir + h.replace(/^\.\//, '').split('?')[0]; if (/stylesheet/i.test(attr(m[1], 'rel') || '') && h && !/^(?:https?:)?\/\/|^data:/i.test(h) && !by.has(p) && !exist.has(p)) errors.push({ file: name, line: lineOf(bare, m.index), code: show(text, lineOf(bare, m.index)), msg: `le fichier « ${h} » est demandé, mais il n’existe pas : mets ce style directement dans la page` }); }
  if (/<script\b/i.test(bare) && (bare.match(/<script\b/gi) || []).length > (bare.match(/<\/script\s*>/gi) || []).length) errors.push({ file: name, line: lineOf(bare, bare.toLowerCase().lastIndexOf('<script')), msg: 'une balise <script> n’est jamais fermée : la page est coupée' });
  // Les scripts d'une page partagent leurs noms
  const names = new Set([...bare.matchAll(/\bid\s*=\s*["']?([\w-]+)/g)].map((m) => m[1])), read = scripts.map((s) => ({ s, r: js(s.name, s.text, { web: true, shift: s.shift, ...(s.mod && { module: true }) }) })); if (three) { names.add('THREE'); names.add('O3D'); for (const { s } of read) for (const u of troisd.unknown(s.text)) { const l = lineOf(s.text, u.i); errors.push({ file: s.name, line: l + s.shift, code: show(s.text, l), msg: u.msg }); } } for (const { s, r } of read) if (!s.mod) for (const n of r.names) names.add(n);
  for (const { r } of read) errors.push(...r.errors.filter((e) => !e.undef || (!names.has(e.undef) && !far)));
  // Un élément demandé qui n'est ni dans la page, ni créé par le code
  const code = scripts.map((s) => s.text).join('\n'), ids = new Set([...bare.matchAll(/\bid\s*=\s*["']?([\w-]+)/g), ...code.matchAll(/\bid\s*[=:]\s*\\?["'`]([\w-]+)/g), ...code.matchAll(/setAttribute\(\s*["']id["']\s*,\s*["'`]([\w-]+)/g)].map((m) => m[1])), free = /\.id\s*=\s*[^"'`\s]|\bid\s*=\s*\\?["']?\$\{|setAttribute\(\s*["']id["']\s*,\s*[^"'`\s]/.test(code), gone = new Set();
  if (!free) for (const { s } of read) for (const m of s.text.matchAll(/getElementById\(\s*(["'`])([\w-]+)\1\s*\)|querySelector\(\s*(["'`])#([\w-]+)\3\s*\)/g)) { const id = m[2] || m[4]; if (ids.has(id) || gone.has(id) || /^\s*(?:\?\.|&&|\|\|)/.test(s.text.slice(m.index + m[0].length))) continue; gone.add(id); const l = lineOf(s.text, m.index); errors.push({ file: s.name, line: l + s.shift, code: show(s.text, l), msg: `aucun élément n’a l’identifiant « ${id} » dans la page` }); }
  if (!far) for (const m of bare.replace(/<script\b[\s\S]*?<\/script\s*>/gi, (c) => c.replace(/[^\n]/g, ' ')).matchAll(/\son\w+\s*=\s*(["'])\s*([A-Za-z_$][\w$]*)\s*\(/g)) if (!names.has(m[2]) && !WEB.split(' ').includes(m[2]) && !/^(?:if|return|for|while|event|this|void|var|let|const)$/.test(m[2])) { const l = lineOf(bare, m.index); errors.push({ file: name, line: l, code: show(text, l), msg: `ce bouton appelle « ${m[2]}() », qui n’existe pas${read.some(({ s, r }) => s.mod && r.names.has(m[2])) ? ' pour la page (script de type module)' : ''}` }); }
  return { errors, far };
}
// ---------- le reste ----------
const braces = (t) => { const s = t.replace(/\/\*[\s\S]*?\*\//g, '').replace(/"(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'/g, ''); return (s.match(/\{/g) || []).length - (s.match(/\}/g) || []).length; };
const REAL = /\b(?:NameError|TypeError|AttributeError|SyntaxError|IndentationError|TabError|UnboundLocalError|ImportError|IndexError|KeyError|ZeroDivisionError|RecursionError|ReferenceError|RangeError|ValueError)\b/;
// files : [{ name, text }] ; exist : noms déjà dans le dossier. Renvoie { errors, tried } ; tried : le code a vraiment été lancé.
async function check(files, { exist = [], bulle } = {}) {
  const errors = [], all = new Set(files.map((f) => f.name.replace(/^\.\//, ''))), here = new Set(exist), pages = files.filter((f) => /^html?$/.test(ext(f.name))), used = new Set(); let tried = false, read = false, game = 0;
  for (const f of files) errors.push(...holes(f.name, f.text));
  for (const p of pages) { read = true; const r = html(p.name, p.text, files, here); errors.push(...r.errors); for (const f of files) if (JS.test(ext(f.name)) && p.text.includes(f.name.split('/').pop())) used.add(f.name);
    if (!r.errors.length && !r.far && bulle) { const t = await bulle.page(p.name, files); if (!t.skip) tried = true; if (t.game) game = t.game; for (const e of t.errors || []) errors.push({ file: p.name, ...e }); } }
  for (const f of files) {
    const e = ext(f.name);
    if (JS.test(e) && !used.has(f.name)) { read = true; const web = !/\brequire\s*\(|\bprocess\.|\bmodule\.exports|^\s*import\s/m.test(f.text) && /\b(?:document|window)\./.test(f.text), known = new Set(web ? files.filter((x) => JS.test(ext(x.name)) && x !== f).flatMap((x) => [...js(x.name, x.text, { web: true }).names]) : []), r = js(f.name, f.text, { web, known }); errors.push(...r.errors, ...needs(f.name, f.text, all, here)); if (!r.errors.length) errors.push(...await invented(f.name, f.text));
      if (!r.errors.length && !web && bulle && !/\brequire\s*\(|^\s*import\s/m.test(f.text)) { const t = await bulle.run('js', f.text, 6000); if (!t.skip && (t.ok || REAL.test(t.out))) tried = true; if (!t.ok && !t.skip && REAL.test(t.out.split('\n').pop())) errors.push({ file: f.name, msg: `au lancement : ${t.out.trim().split('\n').pop().slice(0, 300)}` }); } }
    else if (/^pyw?$/.test(e) && bulle) { read = true; const mods = files.filter((x) => /^pyw?$/.test(ext(x.name)) && x !== f), t = await bulle.run('pyverif', JSON.stringify({ name: f.name.split('/').pop(), code: f.text, mods: mods.map((x) => ({ name: x.name.split('/').pop(), code: x.text })) }), 8000); let r = null; try { r = JSON.parse(t.out.slice(t.out.lastIndexOf('\n@@') + 3)); } catch { /* arrêté avant la fin : le code tourne en boucle, ce n'est pas une erreur */ }
      if (r) { for (const x of r.list) errors.push({ file: f.name, line: x.line, code: x.line ? show(f.text, x.line) : '', msg: x.msg }); if (r.tried) tried = true; } }
    else if (e === 'json') { read = true; try { JSON.parse(f.text); } catch (x) { errors.push({ file: f.name, msg: `ce fichier JSON est mal écrit : ${x.message.slice(0, 160)}` }); } }
    else if (e === 'css') { read = true; const n = braces(f.text); if (n) errors.push({ file: f.name, msg: n > 0 ? `il manque ${n} accolade${n > 1 ? 's' : ''} fermante${n > 1 ? 's' : ''}` : 'il y a une accolade fermante en trop' }); }
  }
  const seen = new Set(); return { errors: errors.map(({ undef, ...e }) => e).filter((e) => { const k = `${e.file}|${e.line || ''}|${e.msg}`; return !seen.has(k) && seen.add(k); }).slice(0, 12), tried, read, ...(game && { game }) };
}
const say = (e) => `- ${e.file}${e.line ? `, ligne ${e.line}` : ''} : ${e.msg}${e.code ? `\n  ${e.code}` : ''}`;
module.exports = { check, js, html, say };
