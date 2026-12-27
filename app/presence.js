// Garde le bot « en ligne » sur Discord tant qu'Oryon est ouvert (processus principal). Par défaut, aucun message n'est reçu (intents 0). Si on lui demande de répondre aux questions, il reçoit les messages (intents 512), mais Discord ne lui donne le texte que de ceux où il est mentionné.
let io = null, ws = null, beat = 0, again = 0, tries = 0, seq = null, acked = true, status = 'off', turn = 0;
const set = (s) => { if (s !== status) { status = s; io?.notify(); } };
function drop(code = 1000) { turn++; clearTimeout(again); clearInterval(beat); clearTimeout(beat); const w = ws; ws = null; try { w?.close(code); } catch { /* déjà fermée */ } }
function retry(min = 0) { const mine = turn; clearTimeout(again); set('wait'); again = setTimeout(() => { if (mine === turn) open(); }, Math.max(min, Math.min(300e3, 4000 * 2 ** Math.min(tries++, 7))) + Math.random() * 1500); again.unref?.(); }
async function open() {
  drop(); const mine = turn, tok = io.token(); if (!tok || !io.wanted()) return set('off'); set('wait'); let g;
  try { g = await io.gateway(); } catch (e) { if (mine !== turn) return; if (e.auth) return set('off'); console.error('présence', e.message); return retry(); } if (mine !== turn) return;
  if (g.session_start_limit?.remaining < 20) return retry(Math.min(+g.session_start_limit.reset_after || 36e5, 864e5)); // Discord limite les connexions par jour
  const w = (ws = new WebSocket(`${g.url}/?v=10&encoding=json`)), send = (op, d) => { if (w.readyState === 1) w.send(JSON.stringify({ op, d })); }; seq = null; acked = true;
  const fail = (code) => { if (mine !== turn) return; drop(4000); if ([4004, 4010, 4011, 4012, 4013, 4014].includes(code)) { console.error('présence refusée', code); return set('off'); } retry(); }, pulse = () => { if (mine !== turn) return; if (!acked) return fail(0); acked = false; send(1, seq); }; // sans réponse au dernier battement, la ligne est morte
  const slow = setTimeout(() => { if (mine === turn && status !== 'on') fail(0); }, 30000); slow.unref?.();
  w.onmessage = (ev) => {
    if (mine !== turn) return; let m; try { m = JSON.parse(ev.data); } catch { return; } if (m.s != null) seq = m.s;
    if (m.op === 10) { const ms = m.d.heartbeat_interval; beat = setTimeout(() => { pulse(); if (mine === turn) beat = setInterval(pulse, ms); }, ms * Math.random()); send(2, { token: tok, intents: io.intents?.() || 0, properties: { os: process.platform, browser: 'Oryon', device: 'Oryon' }, presence: { status: 'online', since: null, afk: false, activities: [io.intents?.() ? { name: 'tes questions', type: 2 } : { name: 'les mises à jour', type: 3 }] } }); }
    else if (m.op === 11) acked = true; else if (m.op === 1) send(1, seq); else if (m.op === 7 || m.op === 9) fail(0); else if (m.op === 0 && m.t === 'READY') { clearTimeout(slow); tries = 0; io.ready?.(m.d?.user?.id); set('on'); } else if (m.op === 0 && m.t === 'INTERACTION_CREATE') io.interaction?.(m.d); else if (m.op === 0 && m.t === 'MESSAGE_CREATE') { try { io.message?.(m.d); } catch (e) { console.error('message', e); } }
  };
  w.onerror = () => {}; w.onclose = (e) => { clearTimeout(slow); fail(e.code); };
}
const refresh = () => { tries = 0; open().catch((e) => { console.error('présence', e); retry(); }); };
module.exports = { init(o) { io = o; const t = setTimeout(refresh, o.soon ? 300 : 8000); t.unref?.(); }, refresh, stop: () => { drop(); set('off'); }, status: () => status };
