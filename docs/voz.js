// Vozes à moda das consolas de 16 bits: uma amostra curta por vogal, poucos bits, e um eco pequeno.
// Tudo é calculado aqui; não há ficheiros de som.
(function () {
  const TAXA = 12000;
  const VOGAIS = { a: [760, 1250], e: [500, 1850], i: [320, 2200], o: [470, 860], u: [340, 720] };
  const QUEM = {
    moura: { base: 233, dur: 0.085, corpo: 1.12, queda: 1.1, ar: 0.05, vol: 0.5, notas: [0, 2, 3, 5, 7, 3, 2], ritmo: 27 },
    afonso: { base: 98, dur: 0.1, corpo: 0.88, queda: 0.85, ar: 0.02, vol: 0.62, notas: [0, 0, 2, -2, 3, -3, 1], ritmo: 24 },
  };
  function amostra(quem, vogal) {
    const q = QUEM[quem], F = VOGAIS[vogal], n = Math.round(TAXA * q.dur), s = new Float32Array(n);
    let fase = 0, semente = 7, max = 0;
    for (let i = 0; i < n; i++) {
      const t = i / n, f = q.base * (1.05 - 0.09 * t * q.queda); fase += f / TAXA;
      let v = 0;
      for (let h = 1; h * f < 4600; h++) { // harmónicos com o peso da boca de cada vogal
        const fr = h * f, g = 0.1 / h + F.reduce((a, c, k) => { const d = (fr - c * q.corpo) / (90 + c * 0.09); return a + (k ? 0.45 : 1) / (1 + d * d); }, 0) / Math.sqrt(h);
        v += g * Math.sin(2 * Math.PI * h * fase);
      }
      semente = (semente * 16807) % 2147483647;
      v += (semente / 1073741824 - 1) * q.ar * 4 * (1 - t);
      s[i] = v * Math.min(1, i / (TAXA * 0.005)) * Math.min(1, (n - i) / (TAXA * 0.03));
      max = Math.max(max, Math.abs(s[i]));
    }
    for (let i = 0; i < n; i++) s[i] = Math.round((s[i] / max) * 24) / 24; // poucos degraus de volume
    return s;
  }

  let ac = null, entra = null;
  const feitas = {};
  function acorda() { // o navegador só deixa tocar depois de um gesto
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return;
    if (!ac) {
      try { ac = new AC(); } catch (e) { return; }
      entra = liga(ac);
    }
    if (ac.state !== 'running') ac.resume().catch(() => {});
  }
  function liga(c) {
    const e = c.createGain(), lp = c.createBiquadFilter(), eco = c.createDelay(0.5), volta = c.createGain(), le = c.createBiquadFilter(), molhado = c.createGain(), fim = c.createGain();
    lp.type = le.type = 'lowpass'; lp.frequency.value = 4200; le.frequency.value = 1700;
    eco.delayTime.value = 0.128; volta.gain.value = 0.38; molhado.gain.value = 0.3; fim.gain.value = 0.34;
    e.connect(lp); lp.connect(fim); lp.connect(eco); eco.connect(le); le.connect(volta); volta.connect(eco); le.connect(molhado); molhado.connect(fim); fim.connect(c.destination);
    return e;
  }
  function toca(c, destino, quem, vogal, semitons, quando) {
    const k = quem + vogal;
    if (!feitas[k]) { const s = amostra(quem, vogal); feitas[k] = c.createBuffer(1, s.length, TAXA); feitas[k].getChannelData(0).set(s); }
    const f = c.createBufferSource(), g = c.createGain();
    f.buffer = feitas[k]; f.playbackRate.value = 2 ** (semitons / 12); g.gain.value = QUEM[quem].vol;
    f.connect(g); g.connect(destino); f.start(quando);
  }
  // tom de cada sílaba: depende da letra, e desce ou sobe no fim da frase
  function plano(quem, texto) {
    const out = [], q = QUEM[quem], L = [...texto];
    let t = 0, ultimo = -1;
    L.forEach((l, i) => {
      const v = l.normalize('NFD')[0].toLowerCase();
      let som = null;
      if (VOGAIS[v] && t - ultimo > 0.075) {
        const resto = L.slice(i).join('').search(/[.!?…]/), fim = resto >= 0 && resto < 7;
        const sobe = L[i + resto] === '?' ? 4 : -2;
        som = { v, n: q.notas[(l.charCodeAt(0) + i * 3) % q.notas.length] + (fim ? sobe : 0) };
        ultimo = t;
      }
      out.push({ t, som });
      t += 1 / q.ritmo + (/[.!?…]/.test(l) ? 0.26 : /[,;]/.test(l) ? 0.14 : 0);
    });
    out.fim = t;
    return out;
  }
  window.Voz = {
    acorda, plano, amostra, TAXA, liga, toca,
    fala(quem, som) { if (ac && ac.state === 'running') toca(ac, entra, quem, som.v, som.n, 0); },
    // botão: um clique curto, com a mesma pobreza de som
    passa() {
      if (!ac || ac.state !== 'running') return;
      const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime;
      o.type = 'triangle'; o.frequency.setValueAtTime(620, t); o.frequency.setValueAtTime(930, t + 0.03);
      g.gain.setValueAtTime(0.16, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.08);
      o.connect(g); g.connect(entra); o.start(t); o.stop(t + 0.09);
    },
  };
})();
