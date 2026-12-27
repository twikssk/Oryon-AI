// Le « mmh-mmh » d'Oryon quand on l'appelle : un murmure bouche fermée, calculé ici (aucun enregistrement). Deux temps, le deuxième monte un peu, comme pour dire « oui ? ».
globalThis.hum = (rate = 44100) => {
  const N = Math.round(rate * 0.86), out = new Float32Array(N), peak = (f, c, w) => 1 / (1 + ((f - c) / w) ** 2), body = (f) => peak(f, 260, 90) + 0.16 * peak(f, 1050, 160) + 0.07 * peak(f, 2250, 260) + 0.015; // les résonances d'un « m »
  const soft = (x) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x)), part = (t, a, b, up, down) => soft((t - a) / up) * soft((b - t) / down);
  let ph = 0, n = 0, seed = 9; const rnd = () => { seed = seed * 16807 % 2147483647; return seed / 1073741823.5 - 1; };
  for (let i = 0; i < N; i++) {
    const t = i / rate, one = part(t, 0.01, 0.33, 0.05, 0.09), two = part(t, 0.37, 0.84, 0.06, 0.2), f0 = (t < 0.35 ? 132 - 16 * soft(t / 0.33) : 126 + 34 * soft((t - 0.37) / 0.3) - 8 * soft((t - 0.68) / 0.16)) * (1 + 0.006 * Math.sin(2 * Math.PI * 5.3 * t));
    ph += 2 * Math.PI * f0 / rate; let v = 0; for (let k = 1; k * f0 < 3200; k++) v += Math.sin(ph * k + k * k * 0.35) * body(k * f0) / Math.sqrt(k); n += 0.12 * (rnd() - n); // le petit souffle entre les deux
    out[i] = v * (0.8 * one + two) + n * 0.5 * part(t, 0.29, 0.43, 0.05, 0.07);
  }
  let m = 0; for (const v of out) m = Math.max(m, Math.abs(v)); return out.map((v) => v / m);
};
if (typeof module !== 'undefined') module.exports = globalThis.hum;
