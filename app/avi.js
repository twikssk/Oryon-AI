// Lit l'AVI écrit par le moteur de vidéos : des images JPEG, et le son sans compression. Sert à la fenêtre (assemblage) et au processus principal (dernière image, pour enchaîner).
globalThis.avi = (() => {
  function parse(b) {
    const d = new DataView(b.buffer, b.byteOffset, b.byteLength), tag = (p) => String.fromCharCode(b[p], b[p + 1], b[p + 2], b[p + 3]), out = { fps: 0, frames: [], audio: null }, sound = []; let kind = '', fmt = null, n = -1, video = 0, ear = -1;
    const walk = (p, end) => { while (p + 8 <= end) {
      const t = tag(p), size = d.getUint32(p + 4, true), at = p + 8, stop = Math.min(end, at + size); if (t === 'RIFF' || t === 'LIST') walk(at + 4, stop);
      else if (t === 'strh') { kind = tag(at); n++; if (kind === 'vids') { video = n; out.fps = d.getUint32(at + 24, true) / (d.getUint32(at + 20, true) || 1); } if (kind === 'auds') ear = n; }
      else if (t === 'strf' && kind === 'auds') { let f = d.getUint16(at, true); if (f === 0xfffe && size >= 26) f = d.getUint16(at + 24, true); fmt = { f, channels: d.getUint16(at + 2, true), rate: d.getUint32(at + 4, true), bits: d.getUint16(at + 14, true) }; }
      else if (/^\d\d(?:dc|db)$/.test(t) && +t.slice(0, 2) === video && size) out.frames.push(b.subarray(at, stop)); else if (/^\d\dwb$/.test(t) && +t.slice(0, 2) === ear) sound.push(b.subarray(at, stop));
      p = at + size + (size & 1);
    } }; walk(0, b.length);
    if (fmt && sound.length && fmt.channels && fmt.rate) {
      const w = fmt.bits / 8, total = Math.floor(sound.reduce((s, x) => s + x.length, 0) / w), pcm = new Float32Array(total), all = new Uint8Array(sound.reduce((s, x) => s + x.length, 0)); let p = 0; for (const x of sound) { all.set(x, p); p += x.length; } const v = new DataView(all.buffer);
      if (fmt.f === 3 && w === 4) for (let i = 0; i < total; i++) pcm[i] = v.getFloat32(i * 4, true); else if (fmt.f === 1 && w === 2) for (let i = 0; i < total; i++) pcm[i] = v.getInt16(i * 2, true) / 32768; else throw new Error(`son inconnu ${fmt.f}/${fmt.bits}`);
      out.audio = { rate: fmt.rate, channels: fmt.channels, pcm };
    } if (out.frames.length && (out.frames[0][0] !== 0xff || out.frames[0][1] !== 0xd8)) throw new Error('images inconnues'); return out;
  }
  return { parse };
})();
if (typeof module !== 'undefined') module.exports = globalThis.avi;
