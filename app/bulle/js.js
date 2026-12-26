const post = self.postMessage.bind(self), later = self.setTimeout.bind(self), stopT = self.clearTimeout.bind(self), every = self.setInterval.bind(self), stopI = self.clearInterval.bind(self);
let done = false; const waiting = new Set();
const show = (v, d = 0) => { if (typeof v === 'string') return d ? JSON.stringify(v) : v; if (v instanceof Error) return v.stack || String(v); if (typeof v === 'function') return `[Function ${v.name}]`; if (v instanceof Map) return `Map(${v.size}) ${show([...v], 1)}`; if (v instanceof Set) return `Set(${v.size}) ${show([...v], 1)}`; if (v && typeof v === 'object') { try { return JSON.stringify(v); } catch { return String(v); } } return String(v); };
const log = (...a) => post({ t: 'out', x: a.map((x) => show(x)).join(' ') + '\n' }); for (const k of ['log', 'info', 'warn', 'error', 'debug', 'table', 'dir', 'trace']) console[k] = log;
const fin = (ok, e) => {
  if (done) return; done = true; if (ok) return post({ t: 'fin', ok });
  const m = e instanceof Error ? `${e.name}: ${e.message}` : show(e), miss = m.match(/\b(document|window|alert|prompt|confirm|localStorage|sessionStorage|HTMLElement|navigator)\b.* is not defined/), skip = e?.skip || (miss ? 'il a besoin d’une page web' : '');
  post({ t: 'fin', ok, x: m, skip });
};
self.setTimeout = (f, ms, ...a) => { const id = later(() => { waiting.delete(id); try { f(...a); } catch (e) { fin(false, e); } }, ms); waiting.add(id); return id; };
self.clearTimeout = (id) => { waiting.delete(id); stopT(id); };
self.setInterval = (f, ms, ...a) => { const id = every(() => { try { f(...a); } catch (e) { fin(false, e); } }, ms); waiting.add(id); return id; };
self.clearInterval = (id) => { waiting.delete(id); stopI(id); };
self.onunhandledrejection = (e) => { e.preventDefault(); fin(false, e.reason); };
const same = (a, b) => { if (Object.is(a, b)) return true; if (typeof a !== 'object' || typeof b !== 'object' || !a || !b || Array.isArray(a) !== Array.isArray(b)) return false; if (a instanceof Date && b instanceof Date) return +a === +b; if (a instanceof Map || a instanceof Set) return a.constructor === b.constructor && a.size === b.size && same([...a], [...b]); const k = Object.keys(a), l = Object.keys(b); return k.length === l.length && k.every((x) => Object.hasOwn(b, x) && same(a[x], b[x])); };
class AssertionError extends Error { constructor(m) { super(m); this.name = 'AssertionError'; } }
const must = (c, m) => { if (!c) throw m instanceof Error ? m : new AssertionError(m || 'la vérification a échoué'); };
const assert = Object.assign((c, m) => must(c, m), { ok: must, equal: (a, b, m) => must(a == b, m || `${show(a, 1)} au lieu de ${show(b, 1)}`), notEqual: (a, b, m) => must(a != b, m), strictEqual: (a, b, m) => must(Object.is(a, b), m || `${show(a, 1)} au lieu de ${show(b, 1)}`), notStrictEqual: (a, b, m) => must(!Object.is(a, b), m), deepEqual: (a, b, m) => must(same(a, b), m || `${show(a, 1)} au lieu de ${show(b, 1)}`), throws: (f, x, m) => { let t = false; try { f(); } catch { t = true; } must(t, typeof x === 'string' ? x : m || 'une erreur était attendue'); }, rejects: async (p, m) => { let t = false; try { await (typeof p === 'function' ? p() : p); } catch { t = true; } must(t, m || 'une erreur était attendue'); }, fail: (m) => must(false, m), AssertionError });
assert.deepStrictEqual = assert.deepEqual; assert.strict = assert;
const need = (n) => { n = String(n).replace(/^node:/, ''); if (n === 'assert' || n === 'assert/strict') return assert; throw Object.assign(new Error(`module ${n}`), { skip: `le module ${n} n’est pas disponible ici` }); };
onmessage = async ({ data: code }) => {
  post({ t: 'pret' });
  code = code.replace(/^import\s+(\w+)\s+from\s+(['"][^'"]+['"]);?/gm, 'const $1 = require($2);').replace(/^import\s+\*\s+as\s+(\w+)\s+from\s+(['"][^'"]+['"]);?/gm, 'const $1 = require($2);').replace(/^import\s+(\{[^}]*\})\s+from\s+(['"][^'"]+['"]);?/gm, (_m, a, b) => `const ${a.replace(/\bas\b/g, ':')} = require(${b});`).replace(/^export\s+default\s+(?=(?:async\s+)?function\s+\w|class\s+\w)/gm, '').replace(/^export\s+default\s+/gm, 'module.exports = ').replace(/^export\s+\{[^}]*\};?/gm, '').replace(/^export\s+/gm, '');
  try {
    const module = { exports: {} }, F = (async () => {}).constructor;
    await new F('require', 'module', 'exports', 'process', 'assert_', code)(need, module, module.exports, { argv: ['node', 'code.js'], env: {}, exit: (c) => fin(!c, new Error(`process.exit(${c})`)), nextTick: (f, ...a) => queueMicrotask(() => f(...a)), stdout: { write: (x) => post({ t: 'out', x: String(x) }) }, on() {}, platform: 'win32' }, assert);
    const calm = () => (waiting.size ? later(calm, 20) : later(() => (waiting.size ? calm() : fin(true)), 60)); calm();
  } catch (e) { fin(false, e); }
};
