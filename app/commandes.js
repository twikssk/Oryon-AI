// Les commandes / du bot Discord (processus principal) : /clear, /question, /sondage, /lent, /version, /telecharger, /aide.
// Celles qui changent le serveur demandent la permission Discord qui va avec : elle est vérifiée ici aussi, à chaque clic.
const crypto = require('crypto'), discord = require('./discord.js'), repondeur = require('./repondeur.js');
const SITE = 'https://github.com/twikssk/oryon-ai', ADMIN = 1n << 3n, CHANNELS = 1n << 4n, MESSAGES = 1n << 13n, ID = /^\d{15,22}$/, DAYS14 = 14 * 864e5, wait = (ms) => new Promise((r) => setTimeout(r, ms));
const opt = (type, name, description, more = {}) => ({ type, name, description, ...more }), LIST = [
  { name: 'clear', description: 'Efface les messages de ce salon. Sans nombre : tout le salon.', default_member_permissions: String(MESSAGES), options: [opt(4, 'nombre', 'Combien de messages, en partant du plus récent', { min_value: 1, max_value: 5000 }), opt(6, 'membre', 'Seulement les messages de cette personne')] },
  { name: 'question', description: 'Pose une question au bot', options: [opt(3, 'texte', 'Ta question', { required: true, max_length: 1500 })] },
  { name: 'sondage', description: 'Lance un sondage dans ce salon', options: [opt(3, 'question', 'La question du sondage', { required: true, max_length: 300 }), ...[1, 2, 3, 4, 5, 6].map((n) => opt(3, 'choix' + n, `Choix ${n}`, { required: n < 3, max_length: 55 })), opt(4, 'heures', 'Combien de temps il reste ouvert (24 h par défaut)', { min_value: 1, max_value: 168 })].sort((a, b) => !!b.required - !!a.required) },
  { name: 'lent', description: 'Règle le mode lent de ce salon', default_member_permissions: String(CHANNELS), options: [opt(4, 'secondes', 'Attente entre deux messages. 0 pour l’enlever', { required: true, min_value: 0, max_value: 21600 })] },
  { name: 'version', description: 'La dernière version d’Oryon et ses nouveautés' },
  { name: 'telecharger', description: 'Le lien pour télécharger Oryon' },
  { name: 'aide', description: 'Ce que sait faire le bot' },
].map((c) => ({ type: 1, ...c })), NAMES = new Set(LIST.map((c) => c.name)), HASH = crypto.createHash('sha1').update(JSON.stringify(LIST)).digest('hex').slice(0, 12);
let io = null; const jobs = new Map();
const can = (i, b) => { let p = 0n; try { p = BigInt(i.member?.permissions || 0); } catch { /* rien */ } return (p & ADMIN) === ADMIN || (p & b) === b; };
const born = (id) => Number((BigInt(id) >> 22n) + 1420070400000n), many = (n) => `${n.toLocaleString('fr-FR')} message${n > 1 ? 's' : ''}`, QUIET = { parse: [] };
const answer = (i, type, data) => discord.raw('POST', `/interactions/${i.id}/${i.token}/callback`, { type, ...(data && { data: { allowed_mentions: QUIET, ...data } }) }), hush = (i, content, more = {}) => answer(i, 4, { content, flags: 64, ...more }), edit = (i, data) => discord.raw('PATCH', `/webhooks/${i.application_id}/${i.token}/messages/@original`, { allowed_mentions: QUIET, ...data });
const button = (label, id, style) => ({ type: 2, style, label, custom_id: id }), row = (...b) => [{ type: 1, components: b }];

// ---------- mettre les commandes sur le serveur ----------
// Une par une : les commandes que ce bot aurait déjà d'un autre programme restent en place
async function sync(guild, on, fresh = true) { // fresh : tout renvoyer ; sinon, seulement celles qui ont disparu de Discord
  const app = await discord.app(), url = `/applications/${app}/guilds/${guild}/commands`, there = await discord.raw('GET', url); if (on) { const seen = new Set(there.filter((c) => c.type === 1 || !c.type).map((c) => c.name)); for (const c of LIST) if (fresh || !seen.has(c.name)) await discord.raw('POST', url, c); const now = await discord.raw('GET', url), n = LIST.filter((c) => now.some((x) => x.name === c.name)).length; if (n < LIST.length) throw new Error(`Discord n’en a gardé que ${n} sur ${LIST.length}.`); return HASH; } for (const c of there) if (NAMES.has(c.name)) await discord.raw('DELETE', `${url}/${c.id}`); return '';
}

// ---------- /clear ----------
const old = (id) => Date.now() - born(id) > DAYS14 - 6e5;
async function wipe(job, ch, max, who, from) { // Discord n'efface par paquets que les messages de moins de 14 jours ; les autres partent un par un
  let before = from; const drop = async (ids) => { if (!ids.length) return; try { if (ids.length > 1) await discord.raw('POST', `/channels/${ch}/messages/bulk-delete`, { messages: ids }, true); else await discord.raw('DELETE', `/channels/${ch}/messages/${ids[0]}`, null, true); job.n += ids.length; } catch (e) { if (e.code === 10008) return; if (e.code === 50021) { job.kept++; return; } if (ids.length > 1 && e.status === 400) { for (const id of ids) await drop([id]); return; } throw e; } };
  while (!job.stop && job.n < max) {
    if (Date.now() > job.end) { job.late = true; return; } const l = await discord.raw('GET', `/channels/${ch}/messages?limit=100&before=${before}`); if (!l?.length) return; before = l.at(-1).id; const ids = l.filter((m) => !who || m.author?.id === who).map((m) => m.id).slice(0, max - job.n), recent = ids.filter((id) => !old(id));
    if (recent.length) { await drop(recent); await wait(recent.length > 1 ? 700 : 300); } for (const id of ids.filter(old)) { if (job.stop) return; if (Date.now() > job.end) { job.late = true; return; } job.slow = true; await drop([id]); }
  }
}
async function clear(i, max, who) {
  const ch = i.channel_id; if (jobs.has(ch)) return answer(i, 7, { content: 'Un nettoyage est déjà en cours dans ce salon.', components: [] }); const job = { n: 0, kept: 0, stop: false, end: Date.now() + 13 * 60e3 }; jobs.set(ch, job);
  try {
    await answer(i, 7, { content: 'Je nettoie…', components: row(button('Arrêter', 'or:stop', 2)) }); const show = setInterval(() => edit(i, { content: `Je nettoie… ${many(job.n)} en moins.${job.slow ? ' Les messages de plus de 14 jours partent un par un, c’est plus long.' : ''}` }).catch(() => {}), 4000); let bad = null;
    try { await wipe(job, ch, max, who, i.message?.interaction_metadata?.id || i.message?.id || i.id); } catch (e) { bad = e; console.error('clear', e.message); } finally { clearInterval(show); }
    await edit(i, { components: [], content: bad ? `${job.n ? `${many(job.n)} supprimé${job.n > 1 ? 's' : ''}, puis ça a bloqué. ` : ''}${[50001, 50013].includes(bad.code) ? 'Il me manque une permission : « Gérer les messages » et « Voir les anciens messages » dans ce salon.' : 'Discord ne me laisse pas continuer. Réessaie dans un instant.'}` : `${job.stop ? 'Arrêté. ' : ''}${job.n ? `${many(job.n)} supprimé${job.n > 1 ? 's' : ''}.` : 'Il n’y avait rien à effacer.'}${job.late ? ' Il en reste : refais /clear pour continuer.' : ''}${job.kept ? ` ${many(job.kept)} de Discord ne ${job.kept > 1 ? 'peuvent' : 'peut'} pas être effacé${job.kept > 1 ? 's' : ''}.` : ''}` });
  } finally { jobs.delete(ch); }
}

// ---------- recevoir une commande ----------
async function run(i) {
  const s = io.load(); if (!s.commands || i.guild_id !== s.guild || !i.member?.user?.id) return; const me = i.member.user.id;
  if (i.type === 3) { // un bouton de /clear
    const [a, k, n, who] = String(i.data?.custom_id || '').split(':'); if (a !== 'or') return; if (!can(i, MESSAGES)) return hush(i, 'Il te faut la permission « Gérer les messages ».');
    if (k === 'non') return answer(i, 7, { content: 'Annulé, rien n’a été effacé.', components: [] }); if (k === 'stop') { const j = jobs.get(i.channel_id); if (j) j.stop = true; return answer(i, 6); } if (k === 'oui') return clear(i, Math.max(0, +n || 0) || Infinity, ID.test(who || '') ? who : ''); return;
  }
  if (i.type !== 2 || !NAMES.has(i.data?.name)) return; const o = Object.fromEntries((i.data.options || []).map((x) => [x.name, x.value])), name = i.data.name;
  if (name === 'clear') {
    if (!can(i, MESSAGES)) return hush(i, 'Il te faut la permission « Gérer les messages » pour effacer.'); const n = Math.min(5000, Math.max(0, +o.nombre || 0)), who = ID.test(o.membre || '') ? o.membre : '';
    return hush(i, `Effacer ${n ? `les ${n > 1 ? `${n.toLocaleString('fr-FR')} derniers messages` : 'dernier message'}`.replace('les dernier message', 'le dernier message') : '**tous les messages**'}${who ? ` de <@${who}>` : ''} dans <#${i.channel_id}> ?${n ? '' : ' Même les messages épinglés.'}\nC’est définitif : on ne pourra pas les récupérer.`, { components: row(button('Effacer', `or:oui:${n}:${who}`, 4), button('Annuler', 'or:non', 2)) });
  }
  if (name === 'lent') { if (!can(i, CHANNELS)) return hush(i, 'Il te faut la permission « Gérer les salons ».'); const n = Math.min(21600, Math.max(0, +o.secondes || 0)); await answer(i, 5, { flags: 64 }); try { await discord.raw('PATCH', `/channels/${i.channel_id}`, { rate_limit_per_user: n }, true); return edit(i, { content: n ? `Mode lent : ${n} seconde${n > 1 ? 's' : ''} entre deux messages.` : 'Le mode lent est enlevé.' }); } catch { return edit(i, { content: 'Je n’ai pas le droit de régler ce salon.' }); } }
  if (name === 'sondage') return answer(i, 4, { poll: { question: { text: String(o.question).slice(0, 300) }, answers: [1, 2, 3, 4, 5, 6].map((n) => o['choix' + n]).filter(Boolean).map((t) => ({ poll_media: { text: String(t).slice(0, 55) } })), duration: Math.min(168, Math.max(1, +o.heures || 24)), allow_multiselect: false } });
  if (name === 'telecharger') return answer(i, 4, { content: `Télécharge Oryon gratuitement : <${SITE}/releases/latest>\nIl faut Windows 10 ou 11.` });
  if (name === 'aide') return hush(i, `**Ce que je sais faire**\n/question : pose-moi une question\n/sondage : lance un sondage\n/version : les nouveautés d’Oryon\n/telecharger : le lien d’Oryon${can(i, MESSAGES) ? '\n/clear : efface des messages, ou tout le salon' : ''}${can(i, CHANNELS) ? '\n/lent : règle le mode lent' : ''}${s.answer ? '\nTu peux aussi m’écrire directement en me mentionnant avec @.' : ''}`);
  if (name === 'version') { await answer(i, 5); const v = await repondeur.latest().catch(() => null); return edit(i, { content: v?.version ? `**Oryon ${v.version}**\n${v.news.join('\n').slice(0, 1700)}\n\n<${SITE}/releases/latest>` : 'Je n’arrive pas à regarder la dernière version. Réessaie plus tard.' }); }
  if (name === 'question') {
    const slow = repondeur.gate(me); if (slow) return hush(i, slow); const q = String(o.texte || '').trim().slice(0, 1500); await answer(i, 5); const r = await repondeur.ask({ q, who: me, place: i.channel_id, name: i.member.nick || i.member.user.global_name || i.member.user.username }); const l = repondeur.cut(`> ${q.replace(/\s+/g, ' ').slice(0, 250)}\n${r}`);
    await edit(i, { content: l[0], flags: 4 }); for (const x of l.slice(1)) await discord.raw('POST', `/webhooks/${i.application_id}/${i.token}`, { content: x, flags: 4, allowed_mentions: QUIET });
  }
}
module.exports = { init(o) { io = o; }, take: (i) => run(i).catch((e) => console.error('commande', i?.data?.name || i?.data?.custom_id, e.message)), sync, HASH, LIST, stop() { for (const j of jobs.values()) j.stop = true; } };
