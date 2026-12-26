import { loadPyodide } from './pyodide.mjs';
const say = (x) => postMessage({ t: 'out', x: x + '\n' });
onmessage = async ({ data: code }) => {
  let py;
  try {
    py = await loadPyodide({ indexURL: './', stdout: say, stderr: say });
    const libs = [/\b(?:import|from)\s+PIL\b/.test(code) && 'pillow', /\b(?:import|from)\s+numpy\b/.test(code) && 'numpy'].filter(Boolean);
    if (libs.length) await py.loadPackage(libs, { messageCallback() {}, errorCallback() {} });
    py.runPython("import builtins\ndef _pas_de_clavier(*a, **k):\n    raise EOFError('__CLAVIER__')\nbuiltins.input = _pas_de_clavier\ndel _pas_de_clavier");
  } catch (e) { postMessage({ t: 'fin', ok: false, skip: `Python n’a pas démarré (${String(e.message).slice(0, 120)})` }); return; }
  postMessage({ t: 'pret' });
  try { await py.runPythonAsync(code, { filename: 'code.py' }); postMessage({ t: 'fin', ok: true }); } catch (e) {
    const m = String(e.message || e), last = m.trim().split('\n').pop();
    if (/^SystemExit(?:: (?:0|None))?$/.test(last)) return postMessage({ t: 'fin', ok: true });
    const mod = m.match(/ModuleNotFoundError: (?:No module named '([\w.]+)'|The module '([\w.]+)')/), skip = mod ? `le module ${mod[1] || mod[2]} n’est pas disponible ici` : m.includes('__CLAVIER__') ? 'il attend une saisie au clavier' : /URLError|gaierror|socket\.|ConnectionError|Failed to fetch/.test(m) ? 'il a besoin d’Internet' : /can't start new thread|does not support (?:processes|threads)|\[Errno 138\]/.test(m) ? 'il lance d’autres programmes ou des tâches en parallèle' : '';
    // On ne garde que ce qui parle du code, pas la cuisine interne
    const from = m.indexOf('  File "code.py"'), keep = (from < 0 ? last : m.slice(from).split('\n').filter((l, i, a) => !/File "\/lib\/python/.test(l) && !(i && /File "\/lib\/python/.test(a[i - 1]) && /^\s{4}/.test(l)) && !/^\s*[~^]+\s*$/.test(l)).join('\n'));
    postMessage({ t: 'fin', ok: false, x: keep.trim().slice(-2500), skip });
  }
};
