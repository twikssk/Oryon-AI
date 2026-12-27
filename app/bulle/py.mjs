import { loadPyodide } from './pyodide.mjs';
const say = (x) => postMessage({ t: 'out', x: x + '\n' });
// Relire (pyflakes), puis lancer : la dernière ligne « @@ » donne ce qui a été trouvé
const VERIF = `
import ast, json
from pyflakes import checker, messages as M
BAD = tuple(getattr(M, n) for n in ('UndefinedName', 'UndefinedLocal', 'UndefinedExport', 'DuplicateArgument', 'ReturnOutsideFunction', 'YieldOutsideFunction', 'ContinueOutsideLoop', 'BreakOutsideLoop', 'DefaultExceptNotLast', 'TwoStarredExpressions', 'FutureFeatureNotDefined', 'StringDotFormatMissingArgument', 'PercentFormatPositionalCountMismatch', 'PercentFormatMissingArgument', 'RaiseNotImplemented') if hasattr(M, n))
def _relire(name, code):
    try:
        tree = ast.parse(code, name)
    except SyntaxError as e:
        return [{'line': e.lineno or 0, 'msg': 'faute de syntaxe : ' + str(e.msg)}]
    out = []
    for m in checker.Checker(tree, name).messages:
        if isinstance(m, BAD):
            t = m.message % m.message_args
            if isinstance(m, M.UndefinedName):
                t = '« %s » n’existe pas : ni variable, ni fonction, ni import de ce nom' % m.message_args[0]
            out.append({'line': m.lineno, 'msg': t})
    return out
`;
const REAL = /^(?:NameError|TypeError|AttributeError|SyntaxError|IndentationError|TabError|UnboundLocalError|ImportError|IndexError|KeyError|ZeroDivisionError|RecursionError|ValueError)\b/;
onmessage = async ({ data }) => {
  const verif = data?.verif, code = verif ? verif.code : data; let py;
  try {
    py = await loadPyodide({ indexURL: './', stdout: say, stderr: say });
    const libs = [/\b(?:import|from)\s+PIL\b/.test(code) && 'pillow', /\b(?:import|from)\s+numpy\b/.test(code) && 'numpy'].filter(Boolean);
    if (libs.length) await py.loadPackage(libs, { messageCallback() {}, errorCallback() {} });
    py.runPython("import builtins\ndef _pas_de_clavier(*a, **k):\n    raise EOFError('__CLAVIER__')\nbuiltins.input = _pas_de_clavier\ndel _pas_de_clavier");
  } catch (e) { postMessage({ t: 'fin', ok: false, skip: `Python n’a pas démarré (${String(e.message).slice(0, 120)})` }); return; }
  if (verif) {
    let list = []; const end = (tried) => { say('\n@@' + JSON.stringify({ list, tried })); postMessage({ t: 'fin', ok: true }); };
    try {
      py.unpackArchive(await (await fetch('./pyflakes.whl')).arrayBuffer(), 'whl'); py.runPython(VERIF); py.globals.set('_n', verif.name); py.globals.set('_c', code); list = JSON.parse(py.runPython('json.dumps(_relire(_n, _c))'));
      for (const m of verif.mods || []) py.FS.writeFile(m.name, m.code); py.runPython('import sys; sys.path.insert(0, "."); [globals().pop(k, None) for k in ("_n", "_c")]');
    } catch (e) { postMessage({ t: 'fin', ok: false, skip: 'la relecture de Python n’a pas démarré', x: String(e.message).slice(-300) }); return; }
    if (list.length) return end(false); postMessage({ t: 'pret' });
    try { await py.runPythonAsync(code, { filename: 'code.py', globals: py.toPy({ __name__: '__main__' }) }); return end(true); } catch (e) {
      const m = String(e.message || e), last = m.trim().split('\n').pop(); if (/^SystemExit/.test(last)) return end(true); if (!REAL.test(last) || m.includes('__CLAVIER__')) return end(false); // fenêtre, réseau, fichier absent : on ne peut pas juger ici
      const own = [...m.matchAll(/File "code\.py", line (\d+)/g)].pop(), deep = m.trim().split('\n').filter((l) => /^\s*File "/.test(l)).pop() || ''; if (!own || (/^(?:ValueError|KeyError|IndexError|ImportError)/.test(last) && !/code\.py/.test(deep))) return end(false);
      list.push({ line: +own[1], msg: 'erreur au lancement : ' + last.slice(0, 300) }); return end(true);
    }
  }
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
