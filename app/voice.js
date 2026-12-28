// SPDX-License-Identifier: GPL-3.0-only
// Processus vocal : écoute (Silero + Whisper turbo) et parole (Supertonic 3 + voix Piper), en local.
const fs = require('fs'), path = require('path'), dire = require('./dire');
if (process.env.TWIKS_MODULES) module.paths.push(process.env.TWIKS_MODULES);
const sherpa = require('sherpa-onnx-node');
const { detectAll } = require('tinyld');

const port = process.parentPort;
const dir = process.env.TWIKS_VOICE_DIR, threads = Math.max(2, Math.min(8, require('os').cpus().length >> 1));
const STT = 'sherpa-onnx-whisper-turbo', TTS = 'sherpa-onnx-supertonic-3-tts-int8-2026-05-11';
const MAIN = new Set('en ko ja ar bg cs da de el es et fi fr hi hr hu id it lt lv nl pl pt ro ru sk sl sv tr uk vi'.split(' '));
const PIPER = { zh: 'zh_CN-huayan-medium', no: 'no_NO-talesyntese-medium', ca: 'ca_ES-upc_ona-medium', fa: 'fa_IR-amir-medium', sw: 'sw_CD-lanfrica-medium', ne: 'ne_NP-google-medium', ka: 'ka_GE-natia-medium', kk: 'kk_KZ-iseke-x_low', is: 'is_IS-bui-medium', cy: 'cy_GB-gwryw_gogleddol-medium', sr: 'sr_RS-serbski_institut-medium', lb: 'lb_LU-marylux-medium', ml: 'ml_IN-meera-medium', sq: 'sq_AL-edon-medium', eu: 'eu_ES-antton-medium', ur: 'ur_PK-fasih-medium' };
let vad, asr, asrConfig, tts, ready = null;
let main = 'fr', lastLang = '', also = ''; // langue principale choisie dans les réglages ('' = automatique)
const piper = {};
const post = (type, data) => port.postMessage({ type, ...data });

// Les téléchargements se font dans un processus à part (download.js) : on demande le dossier et on attend.
const asked = new Map();
function get(kind, name, label) {
  const out = path.join(dir, name);
  if (fs.existsSync(out)) return Promise.resolve(out);
  return new Promise((ok, ko) => {
    if (asked.has(name)) return asked.get(name).push([ok, ko]);
    asked.set(name, [[ok, ko]]); post('need', { kind, name, label });
  });
}
function got({ name, error }) {
  for (const [ok, ko] of asked.get(name) || []) error ? ko(new Error(error)) : ok(path.join(dir, name));
  asked.delete(name);
}
async function loadTts() {
  if (tts) return;
  const f = (n) => path.join(dir, TTS, n);
  await get('tts-models', TTS, 'Téléchargement de la voix');
  tts = await sherpa.OfflineTts.createAsync({ maxNumSentences: 1, model: { numThreads: threads, provider: 'cpu', supertonic: { durationPredictor: f('duration_predictor.int8.onnx'), textEncoder: f('text_encoder.int8.onnx'), vectorEstimator: f('vector_estimator.int8.onnx'), vocoder: f('vocoder.int8.onnx'), ttsJson: f('tts.json'), unicodeIndexer: f('unicode_indexer.bin'), voiceStyle: f('voice.bin') } } });
}
async function load(fr) {
  const v = await get('asr-models', 'silero_vad.onnx', 'Préparation du micro');
  await loadTts();
  if (frVoice(fr).model) await (await loadPiper('fr_FR-' + frVoice(fr).model).catch(() => null))?.generateAsync({ text: 'Salut.', sid: 0, speed: 1, enableExternalBuffer: false });
  const w = path.join(await get('asr-models', STT, 'Téléchargement de l’écoute'), 'turbo-');
  post('progress', { label: 'Chargement', percent: null });
  await tts.generateAsync({ text: 'Salut.', enableExternalBuffer: false, generationConfig: { sid: 0, speed: 1, numSteps: 2, extra: { lang: 'fr' } } }); // mise en route
  vad = new sherpa.Vad({ sileroVad: { model: v, threshold: 0.4, minSilenceDuration: 0.8, minSpeechDuration: 0.1, windowSize: 512, maxSpeechDuration: 28 }, sampleRate: 16000, numThreads: 1, provider: 'cpu' }, 60);
  asrConfig = { featConfig: { sampleRate: 16000, featureDim: 80 }, modelConfig: { whisper: { encoder: w + 'encoder.int8.onnx', decoder: w + 'decoder.int8.onnx', language: '', task: 'transcribe', tailPaddings: -1 }, tokens: w + 'tokens.txt', numThreads: threads, provider: 'cpu' } };
  asr = new sherpa.OfflineRecognizer(asrConfig);
}
// Sur une phrase courte, Whisper se trompe souvent de langue : on la réécoute alors dans la langue principale.
async function hear(samples, language = '') {
  if (language) asr.setConfig({ ...asrConfig, modelConfig: { ...asrConfig.modelConfig, whisper: { ...asrConfig.modelConfig.whisper, language } } });
  const st = asr.createStream(); st.acceptWaveform({ samples, sampleRate: 16000 });
  const r = await asr.decodeAsync(st);
  if (language) asr.setConfig(asrConfig);
  return { text: r.text.trim(), lang: language || r.lang.replace(/[<|>]/g, '') };
}

// ---------- langue ----------
function langOf(text, fallback, other) {
  const has = (r) => (text.match(r) || []).length;
  if (has(/[\u3040-\u30ff]/g)) return 'ja';
  if (has(/[\uac00-\ud7af]/g)) return 'ko';
  const letters = has(/\p{L}/gu) || 1;
  if (has(/\p{Script=Han}/gu) / letters > 0.3) return fallback === 'ja' ? 'ja' : 'zh';
  for (const [r, l] of [[/\p{Script=Greek}/gu, 'el'], [/\p{Script=Thai}/gu, 'th'], [/\p{Script=Hebrew}/gu, 'he'], [/\p{Script=Georgian}/gu, 'ka'], [/\p{Script=Malayalam}/gu, 'ml']]) if (has(r) / letters > 0.5) return l;
  const alphabet = [/\p{Script=Cyrillic}/gu, /\p{Script=Arabic}/gu, /\p{Script=Devanagari}/gu].findIndex((r) => has(r) / letters > 0.5);
  const group = [['ru', 'uk', 'bg', 'sr', 'kk'], ['ar', 'fa', 'ur'], ['hi', 'ne']][alphabet];
  if (group) return group.includes(fallback) ? fallback : (detectAll(text).find((d) => group.includes(d.lang))?.lang || group[0]);
  const found = detectAll(text), best = found[0];
  if (letters < 25) { // trop court pour deviner parmi toutes les langues : on choisit entre les deux attendues
    const score = (l) => found.find((d) => d.lang === l)?.accuracy || 0;
    return other && score(other) > Math.max(0.1, score(fallback)) ? other : fallback;
  }
  return best?.accuracy > 0.3 && (MAIN.has(best.lang) || PIPER[best.lang]) ? best.lang : fallback;
}

// ---------- parole ----------
// Voix françaises : « miro-high », « upmc-medium#1 » (deuxième personne du même fichier) ou « st#6 » (voix 6 du moteur multilingue)
const frVoice = (fr) => { const [model, n] = String(fr || '').split('#'); return { model: model === 'st' ? '' : model, n: +n || 0, own: model === 'st' }; };
async function loadPiper(name) {
  if (piper[name]) return piper[name];
  const d = await get('tts-models', 'vits-piper-' + name, 'Téléchargement de la voix'), model = fs.readdirSync(d).find((x) => x.endsWith('.onnx'));
  return (piper[name] = await sherpa.OfflineTts.createAsync({ maxNumSentences: 1, model: { numThreads: threads, provider: 'cpu', vits: { model: path.join(d, model), tokens: path.join(d, 'tokens.txt'), dataDir: path.join(d, 'espeak-ng-data') } } }));
}
const broken = new Set();
let quiet = 0; // les phrases demandées avant ce numéro ne servent plus
async function speak({ id, text, lang, other, sid, fr, force }) {
  if (id <= quiet) return post('audio', { id, error: 'coupé' });
  lang = force || langOf(text, lang || main || 'fr', other); // force : langue imposée par les boutons d'essai
  if (lang === 'fr') text = dire(text);
  let why = '';
  const pick = frVoice(fr); if (lang === 'fr' && pick.own) sid = pick.n;
  let native = lang === 'fr' && pick.model ? 'fr_FR-' + pick.model : PIPER[lang], a;
  if (native && MAIN.has(lang)) await (broken.has(native) ? Promise.reject() : loadPiper(native)).catch((e) => { why = e?.message || 'déjà en échec'; broken.add(native); native = null; }); // voix française absente : l'autre prend le relais
  if (native) {
    a = await (await loadPiper(native)).generateAsync({ text, sid: lang === 'fr' ? pick.n : 0, speed: 1, enableExternalBuffer: false });
    // Ces voix s'arrêtent net : un court silence évite de manger la dernière syllabe.
    const s = new Float32Array(a.samples.length + Math.round(a.sampleRate * 0.25)); s.set(a.samples);
    a = { samples: s, sampleRate: a.sampleRate };
  } else if (MAIN.has(lang)) {
    await loadTts();
    const read = lang === 'fr' ? dire.oreille(text) : text; // ce moteur trébuche sur « dix-huit »
    a = await tts.generateAsync({ text: read, enableExternalBuffer: false, generationConfig: { sid, speed: 1, numSteps: 8, extra: { lang } } });
  } else return post('audio', { id, lang });
  post('audio', { id, lang, samples: a.samples, rate: a.sampleRate, why });
}

// ---------- « OK Oryon » ----------
// Deux étages : un tout petit détecteur (2 % d'un cœur) repère un « ok », puis Whisper confirme le nom. En veille, rien d'autre n'est transcrit.
const KWS = 'sherpa-onnx-kws-zipformer-zh-en-3M-2025-12-20';
let spotter, ear, asleep = false, called = -1, earAge = 0;
async function loadEar() {
  if (spotter) return;
  const d = await get('kws-models', KWS, 'Préparation de « OK Oryon »'), f = (n) => path.join(d, n + '-epoch-13-avg-2-chunk-16-left-64');
  const ok = ['OW1 K EY1', 'AO1 K EY1', 'OW0 K EY1', 'OW2 K EY1', 'AO0 K EY1', 'OW1 K EH1', 'AO1 K EH1', 'AH0 K EY1', 'OW1 K IY1', 'OW1 G EY1', 'AO1 K AE1', 'UH1 K EY1', 'AO0 K EH1', 'OW0 K EH1', 'AO1 K EY0', 'OW1 K EY0', 'AA1 K EY1', 'AO1 K IY1', 'OW1 T EY1', 'AO1 G EY1'];
  const name = ['AO1 R IY0 AO1 N', 'AO0 R IY0 OW1', 'AO1 R Y AO1 N', 'AO1 R IY0 AH0 N', 'OW0 R AY1 AH0 N', 'AO1 R Y OW1', 'OW0 R IY0 AO1 N', 'AO1 R IY0 AO1 NG', 'AO1 R Y AO1 NG', 'AO1 R IY1 OW1', 'OW1 R IY1 AO1 N', 'AO1 L IY0 AO1 N'];
  const list = path.join(dir, 'ok-oryon.txt');
  fs.writeFileSync(list, [...ok.map((o) => o + ' @OK'), ...ok.slice(0, 3).flatMap((o) => name.map((n) => `${o} ${n} @OK_ORYON`)), ...name.map((n) => n + ' @ORYON')].join('\n') + '\n');
  spotter = new sherpa.KeywordSpotter({ featConfig: { sampleRate: 16000, featureDim: 80 }, modelConfig: { transducer: { encoder: f('encoder') + '.int8.onnx', decoder: f('decoder') + '.onnx', joiner: f('joiner') + '.int8.onnx' }, tokens: path.join(d, 'tokens.txt'), numThreads: 1, provider: 'cpu' }, maxActivePaths: 6, numTrailingBlanks: 0, keywordsScore: 4, keywordsThreshold: 0.005, keywordsFile: list });
}
function spot(samples) {
  if (!spotter) return;
  if (!ear || (earAge > 16000 * 60 && !talking)) { ear = spotter.createStream(); earAge = 0; }
  earAge += samples.length; ear.acceptWaveform({ samples, sampleRate: 16000 });
  while (spotter.isReady(ear)) { spotter.decode(ear); if (spotter.getResult(ear).keyword) { called = fed; spotter.reset(ear); post('called', {}); } }
}
// Whisper écrit le nom de plein de façons (« Ok Orion », « Au quai Orion », « OK, Orient »…).
const plainText = (t) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/[^a-z0-9]+/g, '');
const CALL = /^.{0,8}?(?:h?ok(?:e|ay|ai|ey)?|(?:au|o|h?o)c?qu?(?:ai|e|et|ei)?|okt?|aupied|aucoeu|aucu)(?:h?or|aur|eur|r)(?:i[aeou]|y[aou]|illon|gion|jon)/;
// Sépare l'appel de la suite : « OK Oryon, quelle heure est-il ? » → « quelle heure est-il ? ». null : ce n'était pas un appel.
const flatCall = (t) => plainText(t).replace(/eau|au|ho/g, 'o').replace(/qu|c|q/g, 'k').replace(/y/g, 'i').replace(/(.)\1+/g, '$1'), NAMES = ['okorion', 'okeorion', 'okorian', 'okeorian', 'okaiorion', 'okorien', 'okeorio'];
const far = (a, b) => { let p = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { const r = [i]; for (let j = 1; j <= b.length; j++) r[j] = Math.min(p[j] + 1, r[j - 1] + 1, p[j - 1] + (a[i - 1] !== b[j - 1])); p = r; } return p[b.length]; };
let own = [], teaching = false; // own : comment le micro écrit « OK Oryon » dit par la personne, appris dans les réglages
const looks = (t, room) => { const f = flatCall(t); if (f.length >= 4 && own.some((n) => far(f, n) <= (n.length > 6 ? 1 : 0))) return true; return f.length >= 5 && f.length <= 12 && /[rl]i|ri|or/.test(f.slice(2)) && Math.min(...NAMES.map((n) => far(f, n))) <= room; };
// « Au tel Orion », « au Kéorium », « Ok, oriem » : le nom mal écrit compte aussi. room : combien de lettres d'écart
function afterCall(text, room = 0) {
  const words = text.trim().split(/\s+/);
  for (let i = 1; i <= Math.min(words.length, 6); i++) if (CALL.test(plainText(words.slice(0, i).join(' ')))) return words.slice(i).join(' ').replace(/^[^\p{L}\p{N}]+/u, '').replace(/^A\.?I\.?\b[\s,.!]*/, '');
  if (room) for (let i = 1; i <= Math.min(words.length, 4); i++) if (/^(?:d|l)?(?:orion|oryon|orillon|aurion)s?$/.test(plainText(words[i - 1])) && !/(?:constellation|ceinture|nebuleuse)/.test(plainText(text))) return words.slice(i).join(' ').replace(/^[^\p{L}\p{N}]+/u, '');
  if (room) for (let i = 1; i <= Math.min(words.length, 4); i++) if (looks(words.slice(0, i).join(' '), room) && !(i < words.length && looks(words.slice(0, i + 1).join(' '), room) && far(flatCall(words.slice(0, i + 1).join(' ')), 'okorion') < far(flatCall(words.slice(0, i).join(' ')), 'okorion'))) return words.slice(i).join(' ').replace(/^[^\p{L}\p{N}]+/u, '');
  return null;
}

// ---------- écoute ----------
const JUNK = /sous-titr|amara\.org|merci d.avoir regardé|thanks for watching|abonnez-vous/i; // inventions connues de Whisper sur du bruit
let talking = false, pending = new Float32Array(0);
// Le détecteur rogne le début et la fin des phrases : on garde les 35 dernières secondes pour les reprendre plus largement.
const KEEP = 16000 * 35, tape = new Float32Array(KEEP); let fed = 0;
function record(x) { for (let i = 0; i < x.length; i++) tape[(fed + i) % KEEP] = x[i]; fed += x.length; }
function replay(from, to) {
  from = Math.max(0, from, fed - KEEP); to = Math.min(to, fed);
  const out = new Float32Array(Math.max(0, to - from)); for (let i = 0; i < out.length; i++) out[i] = tape[(from + i) % KEEP];
  return out;
}
const same = (a, b) => { const n = (t) => t.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, ''); return n(a) === n(b); };
async function pcm(chunk) {
  if (!vad) return;
  const all = new Float32Array(pending.length + chunk.length); all.set(pending); all.set(chunk, pending.length);
  let i = 0; for (; i + 512 <= all.length; i += 512) { const w = all.slice(i, i + 512); record(w); vad.acceptWaveform(w); }
  if (asleep) spot(chunk);
  pending = all.slice(i);
  if (vad.isDetected() !== talking) { talking = !talking; if (!asleep) post('talking', { on: talking }); }
  while (!vad.isEmpty()) {
    const seg = vad.front(false); vad.pop();
    const samples = replay(seg.start - 6400, seg.start + seg.samples.length + 4000);
    if (asleep) {
      // Le détecteur a entendu quelque chose : on vérifie. Sinon, une phrase courte est quand même vérifiée de temps en temps, car il rate les voix qui articulent peu. Le texte est oublié aussitôt si ce n'était pas un appel.
      const mine = called >= seg.start - 8000, size = seg.samples.length; called = -1;
      if (!mine && (size > 16000 * 4.5 || size < 16000 * 0.35 || Date.now() - peeked < 2500)) continue; if (!mine) peeked = Date.now();
      const ok = (t) => (JUNK.test(t) ? null : afterCall(t, mine ? 2 : 1)); let h = await hear(samples, main), rest = ok(h.text);
      if (rest == null && mine && size < 16000 * 6) for (const y of [loud(crisp(samples, 3)), loud(slow(samples, 0.87))]) { h = await hear(y, main); if ((rest = ok(h.text)) != null) break; }
      if (rest == null) { post('nocall', {}); continue; }
      asleep = false; lastLang = h.lang; pause({ from: seg.start, to: seg.start + seg.samples.length, text: rest, lang: h.lang, wake: true }); continue;
    }
    post('transcribing', {});
    const to = seg.start + seg.samples.length; if (part && to - part.from > 16000 * 26) say(); // trop long pour être repris d'un bloc
    const before = part; part = null; let { text, lang } = before && !before.wake ? await listenTo(replay(before.from - 6400, to + 4000), to - before.from) : await listenTo(samples, seg.samples.length);
    if (before && JUNK.test(text)) ({ text, lang } = before);
    lastLang = lang; const rest = teaching ? null : afterCall(text); if (rest != null) text = rest;
    if (before?.wake) text = `${before.text} ${text}`.trim(); // la suite d'un « OK Oryon… »
    pause({ from: before ? before.from : seg.start, to, text, lang, wake: before?.wake, called: rest != null || before?.called });
  }
  if (part && !talking && fed >= part.until) say();
}
const once = (h) => ({ ...h, text: h.text.replace(/^([^.!?]{1,40}[.!?])(?:\s*\1)+(?:\s*[^\s.!?]{1,12}[.!?]?)?$/u, '$1') }); // « Stop. Stop. Stop. » : Whisper bégaie sur un mot seul
async function listenTo(samples, length) {
  if (main && length < 16000 * 0.9) return once(await hear(samples, main)); // un mot ou deux : trop court pour deviner la langue
  const h = once(await hear(samples)); if (!main || h.lang === main || h.lang === lastLang || h.lang === also || length >= 16000 * 3) return h;
  const again = once(await hear(samples, main)); return same(again.text, h.text) ? h : again; // même texte des deux façons : la langue détectée était la bonne
}
// Une hésitation n'est pas une fin de phrase. Si le texte reste en suspens (« je voudrais… », « et »), on attend la suite ;
// si la personne a déjà repris la parole pendant la transcription, les deux morceaux sont réécoutés ensemble.
let part = null, clip = null, peeked = 0;
// Réécoute de la dernière phrase quand la commande n'a pas été comprise : ralentie, puis avec les aigus remontés (une voix étouffée ou qui articule peu)
const loud = (x) => { let p = 0; for (const v of x) p = Math.max(p, Math.abs(v)); return p ? x.map((v) => v * 0.9 / p) : x; };
const slow = (x, r) => { const o = new Float32Array(Math.floor(x.length / r)); for (let i = 0; i < o.length; i++) { const p = i * r, k = p | 0; o[i] = (x[k] || 0) * (1 - p + k) + (x[k + 1] || 0) * (p - k); } return o; };
const crisp = (x, k) => { const a = 1 - Math.exp(-2 * Math.PI * 1000 / 16000); let y = 0, z = 0; return x.map((v) => { y += a * (v - y); z += a * (y - z); return v + k * (v - z); }); };
async function relisten() { const x = clip; if (!x || !asr) return post('again', { texts: [] }); const texts = []; for (const y of [loud(slow(x, 0.87)), loud(crisp(x, 3))]) { const t = once(await hear(y, main || 'fr')).text; if (t && !JUNK.test(t)) texts.push(t); } post('again', { texts }); }
const OPEN = /(?:[,:;…-]|\.\.\.|(?:^|[\s'’])(?:et|ou|mais|donc|or|car|de|du|des|d|le|la|les|l|un|une|a|à|au|aux|pour|par|avec|sans|que|qu|qui|dont|si|comme|quand|parce|dans|sur|sous|en|vers|chez|entre|je|j|tu|il|elle|on|nous|ils|elles|mon|ma|mes|ton|ta|tes|son|sa|ses|ce|cet|cette|ces|est-ce|euh|heu|hum|genre|alors|très|plus|me|m|te|t|se|s|ne|n|and|or|but|the|a|an|to|of|for|with|my|your|is|are)[.…]*|(?:^|[\s'’-])(?:dire|dises|faire|fasses|fais|donne|donner|donnes|explique|expliquer|expliques|montre|montrer|montres|mets|mettre|mettes|ouvre|ouvrir|ouvres|lance|lancer|lances|cherche|chercher|trouve|trouver|raconte|raconter|écris|écrire|crée|créer|voudrais|aimerais|veux|peux|pourrais|sais|dis-moi|tell me)[ ?.…]*)$/i;
function pause(p) { part = { ...p, until: OPEN.test(p.text.trim()) ? p.to + 16000 * 2.2 : 0 }; queue = queue.then(() => { if (part && !talking && fed >= part.until) say(); }); }
function say() {
  const { text, lang, wake, called: name } = part; clip = part.to - part.from < 16000 * 6 ? replay(part.from - 6400, part.to + 4000) : null; part = null; const ok = /[\p{L}\p{N}]/u.test(text) && !JUNK.test(text) ? text : '';
  wake ? post('wake', { text: ok, lang }) : post('heard', { text: ok, lang, called: !!name });
}

// Sous-titres du montage : le son arrive par morceaux de 20 s, chaque phrase repart avec son moment
let subs = null, cutSubs = 0;
async function caption(m) {
  if (m.id === cutSubs) return post('caption', { id: m.id, error: 'arrêté' }); await (ready ||= load(m.fr).catch((e) => { ready = null; throw e; }));
  if (m.first) subs = { id: m.id, vad: new sherpa.Vad({ sileroVad: { model: await get('asr-models', 'silero_vad.onnx', 'Préparation du micro'), threshold: 0.45, minSilenceDuration: 0.3, minSpeechDuration: 0.15, windowSize: 512, maxSpeechDuration: 8 }, sampleRate: 16000, numThreads: 1, provider: 'cpu' }, 60), rest: new Float32Array(0) }; const s = subs; if (!s || s.id !== m.id) throw new Error('sous-titres perdus');
  const x = Float32Array.from(m.samples), all = new Float32Array(s.rest.length + x.length); all.set(s.rest); all.set(x, s.rest.length); let i = 0;
  const drain = async () => { while (!s.vad.isEmpty()) { const g = s.vad.front(false); s.vad.pop(); if (cutSubs === m.id) continue; const pad = new Float32Array(g.samples.length + 8000); pad.set(g.samples, 3200); let h = once(await hear(pad)); if (m.lang && h.lang !== m.lang && g.samples.length < 48000) h = once(await hear(pad, m.lang)); if (/[\p{L}\p{N}]/u.test(h.text) && !JUNK.test(h.text)) post('caption', { id: m.id, seg: { at: g.start / 16000, dur: g.samples.length / 16000, text: h.text } }); } };
  for (; i + 512 <= all.length; i += 512) { s.vad.acceptWaveform(all.subarray(i, i + 512)); if (!s.vad.isEmpty()) await drain(); } s.rest = all.slice(i); if (m.last) { s.vad.flush(); await drain(); subs = null; } post('caption', { id: m.id, fed: true });
}
let queue = Promise.resolve(), mouth = Promise.resolve(); // deux files : il continue d'écouter pendant qu'il prépare ses phrases
port.on('message', ({ data: m }) => {
  if (m.type === 'pcm') queue = queue.then(() => pcm(m.samples)).catch((e) => post('error', { message: e.message }));
  else if (m.type === 'caption') queue = queue.then(() => caption(m)).catch((e) => { console.error(e); post('caption', { id: m.id, error: e.message }); });
  else if (m.type === 'caption-stop') cutSubs = subs?.id || 0;
  else if (m.type === 'reset') queue = queue.then(() => { vad?.reset(); vad?.clear(); fed = 0; called = -1; pending = new Float32Array(0); talking = false; part = null; });
  else if (m.type === 'names') own = (m.list || []).map(flatCall).filter((x) => x.length >= 4);
  else if (m.type === 'teaching') teaching = !!m.on;
  else if (m.type === 'again') queue = queue.then(relisten).catch((e) => { console.error(e); post('again', { texts: [] }); });
  else if (m.type === 'sleep') queue = queue.then(() => { asleep = m.on; called = -1; ear = null; if (m.on) part = null; });
  else if (m.type === 'ear') (ready || Promise.reject(new Error('moteur vocal absent'))).then(loadEar).then(() => post('ear', {}), (e) => { console.error(e); post('ear', { error: e.message }); });
  else if (m.type === 'got') got(m);
  else if (m.type === 'retry') broken.clear();
  else if (m.type === 'also') also = m.lang;
  else if (m.type === 'main') main = m.lang;
  else if (m.type === 'load') { ready ||= load(m.fr); ready.then(() => post('ready', {}), (e) => { ready = null; post('error', { message: e.message }); }); }
  else if (m.type === 'quiet') quiet = m.before;
  else if (m.type === 'speak') mouth = mouth.then(() => speak(m)).catch((e) => { console.error(e); post('audio', { id: m.id, error: e.message }); });
});
