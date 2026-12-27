// La sphère fait apparaître tout ce qui existe : on cherche, on télécharge si c'est en 3D, sinon on montre la vraie image dans un cadre. apparition.js fait les recherches.
globalThis.invoque = (() => {
  const say = (t) => { if (!talk.tale) $('hint').textContent = t; }, plain = (e) => String(e?.message || e).replace(/^Error invoking remote method '[^']*': (?:\w*Error: )?/, ''), known = new Map(); let last = null, seq = 0, busy = '', label = '';
  api.onGarage((p) => { if (p.uid && p.uid === busy && !last?.r?.text) say(p.done ? `J’installe : ${label}…` : `Je télécharge : ${label}${p.size ? `, ${Math.min(99, Math.round(p.got / p.size * 100))} %` : '…'}`); });
  const tell = (r) => { const t = about(r); say(t); setTimeout(() => { if ($('hint').textContent === t) say(''); }, r.text ? 45000 : 25000); };
  const about = (r) => r.text || `${r.title}${r.desc ? ` : ${r.desc}` : ''}.`;
  // Personne n'a de photo libre : une carte à son nom, plutôt que la photo d'un autre
  async function card(r) { const c = document.createElement('canvas'), g = c.getContext('2d'); c.width = 900; c.height = 1100; const b = g.createLinearGradient(0, 0, 900, 1100); b.addColorStop(0, '#2b1650'); b.addColorStop(1, '#0c1526'); g.fillStyle = b; g.fillRect(0, 0, 900, 1100); g.textAlign = 'center'; g.fillStyle = '#ffffff20'; g.font = '800 520px Inter, "Segoe UI", sans-serif'; g.fillText(r.title[0].toUpperCase(), 450, 640); g.fillStyle = '#fff'; let z = 110; do { g.font = `800 ${z}px Inter, "Segoe UI", sans-serif`; z -= 6; } while (g.measureText(r.title).width > 780 && z > 30); g.fillText(r.title, 450, 880); g.font = '500 36px Inter, "Segoe UI", sans-serif'; g.fillStyle = '#ffffffb0'; let d = r.desc || ''; while (g.measureText(d).width > 800 && d.includes(' ')) d = d.slice(0, d.lastIndexOf(' ')).replace(/(?:,| et| de| du)$/, ''); g.fillText(d, 450, 950); const bytes = new Uint8Array(await (await new Promise((ok) => c.toBlob(ok, 'image/png'))).arrayBuffer()); return api.apparition('cadre', { bytes, ratio: 900 / 1100 }); }
  async function frame(r, was) { if (!r.glb && r.human && r.title) Object.assign(r, await card(r).catch(() => ({}))); if (!r.glb) return false; if (was !== scene.turn()) return true; const o = shelf.lend({ name: r.title, author: r.author, license: r.license, source: r.source }, r.glb); await scene.display(o); last.shown = o.id; tell(r); if (r.text) from(''); return true; }
  async function step(was) { // le modèle suivant ; un fichier illisible laisse sa place au prochain
    const mine = seq, r = last.r; for (let n = 0; n < 4 && ++last.i < r.list.length; n++) {
      const m = r.list[last.i]; let o = shelf.all().find((t) => t.source.endsWith(m.uid)); label = r.title;
      try { if (!o) { busy = m.uid; if (!r.text) say(`Je télécharge : ${label}…`); o = await api.garage('get', { uid: m.uid, name: m.name, author: m.author, license: m.license, ask: last.q, any: true }); await shelf.refresh(); } if (mine !== seq || was !== scene.turn()) return true; const t = await scene.display(o); if (!/^Voilà/.test(t)) throw new Error(t); last.shown = o.id; tell(r); if (r.text) from(''); return true; } catch (e) { if (o?.temp) { await api.objects('remove', o.id); await shelf.refresh(); } if (mine !== seq) return true; console.error('apparition', m.name, e); if (/Annulé/.test(plain(e))) return true; } finally { busy = ''; }
    } return false;
  }
  async function go(q, mode, lone) {
    const mine = ++seq, was = scene.turn(), key = q.toLowerCase() + '|' + (mode || ''); let r = known.get(key); try { r ||= await api.apparition('find', { q, mode, lone }); } catch (e) { if (mine === seq) say(plain(e)); return; } if (mine !== seq || was !== scene.turn()) return; if (r.refused) return say(r.refused);
    if (r.list?.length || r.glb) { if (known.size > 12) known.delete(known.keys().next().value); known.set(key, r); } last = { q, r, i: -1, shown: '' }; if (r.list?.length && await step(was)) return; if (mine !== seq) return;
    if (!r.glb && r.list?.length) Object.assign(r, await api.apparition('picture', { q }).catch(() => ({}))); if (await frame(r, was)) return; say(r.off ? 'Il me faut Internet pour aller chercher ça.' : `Je n’ai rien trouvé pour « ${q} ». Essaie avec un nom plus simple.`);
  }
  // « C'est quoi la Joconde ? » : elle apparaît, et Oryon raconte. Rien trouvé : la question part au modèle de discussion, comme avant
  const from = (t) => { const c = $('credit'), s = `Texte : ${last?.r?.from || topic?.from || 'Wikipédia (CC BY-SA)'}`; setTimeout(() => { if (!c.textContent.includes(s)) c.textContent = [c.textContent, s].filter(Boolean).join(' · '); }, 1500); setTimeout(() => { if (c.textContent === s) c.textContent = ''; }, 45000); return t; };
  const voice = (t) => t.replace(/\bIer\b/g, 'premier').replace(/\bIre\b/g, 'première').replace(/\s*×\s*/g, ' sur ').replace(/\s*[–—]\s*/g, ', ').replace(/&/g, ' et ');
  // Ce qui vient d'être raconté : la suite de l'article pour « dis-m'en plus », et de quoi répondre juste aux questions suivantes
  let topic = null; const told = new Map(), fresh = () => !!topic && Date.now() - topic.at < 9e5;
  const learn = (c, r) => { topic = { q: c.ask || `C’est ${c.who ? 'qui' : 'quoi'} ${c.said} ?`, title: r.title, said: [r.text], more: [...(r.more || [])], facts: [r.text, ...(r.more || [])].join(' ').slice(0, 3500), at: Date.now(), from: r.from || 'Wikipédia (CC BY-SA)' }; return { say: from(r.text), spoken: voice(r.text) }; };
  function further() { if (!fresh() || !topic.more.length) return { none: true }; const t = topic.more.shift(); topic.said.push(t); topic.at = Date.now(); return { say: from(t), spoken: voice(t) }; }
  // Une discussion qui commence juste après garde la présentation dans son fil
  function past(id) { if (!fresh()) return []; const t = topic, h = $('hint'); topic = null; told.set(id, t); if (told.size > 20) told.delete(told.keys().next().value); if (h.textContent === t.said.at(-1) && !talk.tale) h.textContent = ''; return [{ role: 'user', content: t.q, at: t.at }, { role: 'assistant', content: t.said.join(' '), at: t.at }]; }
  const facts = (id) => { const t = told.get(id); return t ? `On parle de « ${t.title} ». Extrait de ${t.from.replace(/ \(.*/, '')}, à prendre comme référence : ${t.facts} — Les mots « il », « elle », « en », « ça » renvoient sans doute à ce sujet ; si la personne parle clairement d’autre chose, ignore cet extrait. Si tu n’es pas sûr d’une information, dis-le au lieu d’inventer.` : ''; };
  async function explain(c) {
    if (c.more) return further(); topic = null;
    const mine = ++seq, was = scene.turn(), ask = (about) => api.apparition('find', { q: c.q, about, who: !!c.who, names: c.who && c.said !== c.q ? [c.said] : [], lone: c.said === c.q, ...(c.who && { mode: 'photo' }) }); say(`Je cherche : ${c.q}…`);
    if (!c.who) { const o = scene.order(`montre-moi ${c.said}`); if (o?.alone && !o.any && !o.seek && (o.dive || o.place || o.car?.thing || o.car?.want || (o.body && !o.towns))) { const r = await ask('texte').catch(() => ({ none: true })); if (mine !== seq || was !== scene.turn()) return { say: '' }; const said = (await scene.run(`montre-moi ${c.said}`))?.say || ''; if (!r.text) return { say: said }; return learn(c, r); } }
    const r = await ask(true).catch((e) => { console.error('apparition', e); return { none: true }; }); if (mine !== seq || was !== scene.turn()) return { say: '' }; if (r.none || r.refused || !r.text) { say(''); return { none: true }; }
    last = { q: c.q, r, i: -1, shown: '' }; if (r.list?.length) step(was).then(async (ok) => { if (ok || mine !== seq) return; await frame(Object.assign(r, await api.apparition('picture', { q: c.q }).catch(() => ({}))), was); }).catch(console.error); else await frame(r, was); // la voix commence pendant que l'objet arrive
    return learn(c, r);
  }
  function run(c) {
    if (c.next) { if (!last) return ''; const was = scene.turn(); seq++; if (last.r.list?.length && last.i + 1 < last.r.list.length) { step(was).then((ok) => { if (!ok) say('Je n’en ai pas d’autre.'); }); return 'J’en cherche un autre.'; } return 'Je n’en ai pas d’autre.'; }
    go(c.q, c.mode, c.lone).catch((e) => { console.error(e); say(plain(e)); }); return `Je cherche : ${c.q}…`;
  }
  const words = (t) => String(t).replace(/œ/g, 'oe').normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().split(/[^a-z0-9]+/).filter((w) => w.length > 2);
  return { run, explain, past, facts, get more() { return fresh() && topic.more.length > 0; }, named: (t) => !!last && words(t).some((w) => words(last.q + ' ' + last.r.title).includes(w)), get here() { return !!last?.shown && orb.vehicle?.seed === last.shown; } };
})();
