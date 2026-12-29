// Sons do duelo à moda das consolas de 16 bits: quatro amostras pequenas, tocadas mais agudas ou mais graves, com eco.
// As vozes ficam em voz.js e não passam por aqui.
(function () {
  const TAXA = 16000, DO = 261.63;
  // cada instrumento é uma amostra só, em dó, com poucos degraus de volume
  const INST = {
    harpa: [0.7, (t, f) => { let v = 0; for (let h = 1; h < 9; h++) v += Math.sin(2 * Math.PI * f * h * t) / h ** 1.3 * Math.exp(-t * (4 + h * 3)); return v * Math.min(1, t * 700); }],
    sino: [0.6, (t, f) => Math.sin(2 * Math.PI * f * 2 * t + 2.2 * Math.exp(-t * 9) * Math.sin(2 * Math.PI * f * 7 * t)) * Math.exp(-t * 7) * Math.min(1, t * 900)],
    trompa: [0.9, (t, f) => { let v = 0; const b = Math.min(1, t * 14) * (0.55 + 0.45 * Math.exp(-t * 3)); for (let h = 1; h < 12; h++) v += Math.sin(2 * Math.PI * f * h * t + h) / h * Math.exp(-h * (1.05 - b) * 0.75); return v * Math.min(1, t * 45) * Math.min(1, (0.9 - t) * 5); }],
    tambor: [0.28, (t) => Math.sin(2 * Math.PI * (62 * t + 5.5 * (1 - Math.exp(-t * 26)))) * Math.exp(-t * 15)],
  };
  let ruido = 13; const chia = () => { ruido = (ruido * 48271) % 2147483647; return ruido / 1073741824 - 1; };
  INST.papel = [0.2, (() => { let a = 0; return (t) => { const n = chia(); a += (n - a) * 0.55; return a * (0.35 + 0.65 * Math.abs(Math.sin(t * 95))) * Math.sin(Math.min(1, t / 0.2) * Math.PI); }; })()];
  // pé em pedra molhada: um baque curto e um resto de água
  INST.sola = [0.11, (() => { let a = 0; return (t) => { a += (chia() - a) * 0.3; return Math.sin(2 * Math.PI * (95 * t + 1.6 * (1 - Math.exp(-t * 70)))) * Math.exp(-t * 48) + a * 1.5 * Math.exp(-Math.abs(t - 0.022) * 75); }; })()];
  // pé pesado em pedra: um baque fundo que desce, o corpo da laje (para se ouvir também em colunas pequenas) e um resto surdo de areia. Nada de agudo: sem estalo
  INST.laje = [0.24, (() => { let a = 0, b = 0; return (t) => { a += (chia() - a) * 0.12; b += (a - b) * 0.12; const m = (f, q, v) => Math.sin(2 * Math.PI * f * t) * Math.exp(-t * q) * v;
    return (Math.sin(2 * Math.PI * (56 * t + 1.1 * (1 - Math.exp(-t * 45)))) * Math.exp(-t * 20) + m(112, 32, 0.55) + m(188, 46, 0.36) + m(310, 75, 0.14) + b * 1.8 * Math.exp(-t * 42)) * Math.min(1, t * 350) * Math.min(1, (0.24 - t) * 25); }; })(), 400];
  function amostra(k) {
    const [dur, f, degraus = 40] = INST[k], n = Math.round(TAXA * dur), s = new Float32Array(n); let m = 0;
    for (let i = 0; i < n; i++) { s[i] = f(i / TAXA, DO); m = Math.max(m, Math.abs(s[i])); }
    for (let i = 0; i < n; i++) s[i] = Math.round((s[i] / m) * degraus) / degraus;
    return s;
  }
  function mesa(c, eco = true) {
    const e = c.createGain(), lp = c.createBiquadFilter(), d = c.createDelay(0.5), le = c.createBiquadFilter(), v = c.createGain(), w = c.createGain(), fim = c.createGain();
    lp.type = le.type = 'lowpass'; lp.frequency.value = 5200; le.frequency.value = 2000;
    d.delayTime.value = 0.112; v.gain.value = 0.36; w.gain.value = 0.32; fim.gain.value = 0.21;
    e.connect(lp); lp.connect(fim); if (eco) lp.connect(d); d.connect(le); le.connect(v); v.connect(d); le.connect(w); w.connect(fim); fim.connect(c.destination);
    return e;
  }
  // sons gravados (sons-passos.js): 'seco0', 'seco1', 'chapa0'...; um dos últimos quatro nunca volta a sair
  const ultimos = {};
  function gravado(tipo) {
    const P = window.Passos; if (!P) return null;
    const u = ultimos[tipo] = ultimos[tipo] || [], livres = [...Array(P.cortes[tipo].n).keys()].filter((i) => !u.includes(i)), i = livres[Math.floor(Math.random() * livres.length)];
    if (P.cortes[tipo].n > 5) { u.push(i); if (u.length > 4) u.shift(); }
    return tipo + i;
  }
  let fita = null; // os bytes, lidos uma vez
  function corte(k) {
    const P = window.Passos, [, tipo, i] = k.match(/^([a-z]+)(\d+)$/), { de, tam } = P.cortes[tipo], a = de + i * tam;
    if (!fita) { const b = atob(P.som); fita = new Int16Array(Uint8Array.from(b, (x) => x.charCodeAt(0)).buffer); }
    return Float32Array.from(fita.subarray(a, a + tam), (v) => v / 32768);
  }
  const feitas = {};
  function faz(c, k) {
    if (!feitas[k]) { const s = INST[k] ? amostra(k) : corte(k); feitas[k] = c.createBuffer(1, s.length, INST[k] ? TAXA : window.Passos.taxa); feitas[k].getChannelData(0).set(s); }
    return feitas[k];
  }
  function nota(c, saida, k, semi, quando, vol, corta) {
    const f = c.createBufferSource(), g = c.createGain(); f.buffer = faz(c, k); f.playbackRate.value = 2 ** (semi / 12); g.gain.value = vol;
    if (corta) { g.gain.setValueAtTime(vol, quando + corta); g.gain.linearRampToValueAtTime(0, quando + corta + 0.05); }
    f.connect(g); g.connect(saida); f.start(quando);
  }
  // cada som é uma lista [instrumento, meios-tons acima de dó, atraso, volume, corte]
  const LISTA = {
    entra: () => [...[-12, -5, 0, 3, 7].map((s, i) => ['harpa', s, i * 0.055, 0.5]), ['trompa', -12, 0.34, 0.6, 0.5], ['trompa', -5, 0.34, 0.45, 0.5], ['tambor', 0, 0.34, 0.9]],
    roda: () => [['sino', 0, 0, 0.16]],
    calha: (minha) => [['sino', minha ? 7 : 0, 0, 0.32], ['sino', minha ? 12 : -5, 0.08, 0.32]],
    move: () => [['sino', 5, 0, 0.14]],
    pega: () => [['harpa', 7, 0, 0.32], ['harpa', 12, 0.045, 0.32], ['papel', 6, 0, 0.18]],
    passo: (pe) => [['sola', pe ? 0 : -2, 0, 0.7], ['sola', pe ? 5 : 3, 0.05, 0.2]],
    // pedra: um passo gravado, de uma das duas gravações, pouco mais grave do que o original, com um baque leve por baixo. Sem eco (SEM_ECO)
    pedra: (pe) => {
      const k = gravado(Math.random() < 0.5 ? 'passo' : 'seco'); if (!k) return [['laje', pe ? 0 : -1.5, 0, 0.8]];
      const s = (pe ? -1.5 : -2.5) + Math.random() * 2.4 - 1.2, v = 0.75 + Math.random() * 0.4; // tom e força, sempre outros
      return [[k, s, 0, 0.75 * v], [gravado('fundo'), Math.random() * 3 - 1.5, 0, 0.68 * v]];
    },
    // no esgoto: o mesmo passo e, por cima, uma chapada na água, também gravada
    pedraMolhada: (pe) => { const k = gravado('chapa'); return [...LISTA.pedra(pe), ...(k ? [[k, (pe ? -0.5 : -1.5) + Math.random() * 4 - 2, 0.01, 0.4 + Math.random() * 0.15]] : [])]; },
    // na floresta: folhas e terra (passos-floresta.js)
    folhas: (pe) => { const k = gravado('folha'); return k ? [[k, (pe ? 0.5 : -0.5) + Math.random() * 2 - 1, 0, 0.9 * (0.85 + Math.random() * 0.3)]] : []; },
    // no porto: tábuas (passos-porto.js); nas páginas que não o carregam, pedra
    madeira: (pe) => { if (!window.Passos?.cortes.madeira) return LISTA.pedra(pe); return [[gravado('madeira'), (pe ? 0.4 : -0.6) + Math.random() * 1.8 - 0.9, 0, 0.75 * (0.8 + Math.random() * 0.35)]]; },
    // na biblioteca: alcatifa (passos-biblioteca.js); nas páginas que não a carregam, pedra
    tapete: (pe) => { if (!window.Passos?.cortes.tapete) return LISTA.pedra(pe); return [[gravado('tapete'), (pe ? 0.4 : -0.6) + Math.random() * 1.8 - 0.9, 0, 0.8 * (0.8 + Math.random() * 0.35)]]; },
    // passos de outra pessoa na rua, com a força que se quiser: mais fracos ao longe
    passada: (pe, forca) => LISTA.pedra(pe).map(([k, s, t, v, c]) => [k, s, t, v * forca, c]),
    // portas dos corredores: abrir, e o trinco que não cede
    porta: () => { const k = gravado('porta'); return k ? [[k, Math.random() * 1.6 - 1.8, 0, 1.2]] : []; },
    portao: () => [[gravado('portao'), Math.random() - 0.5, 0, 1.1]], // o portão entre zonas: o ferrolho e o peso dele a rodar
    trancada: () => { const k = gravado('tranca'), s = Math.random() * 2 - 1; return k ? [[k, s, 0, 0.8], [k, s + 1.5, 0.13, 0.6], ['tambor', 5, 0.02, 0.3]] : LISTA.bate(); },
    bate: () => [['tambor', 5, 0, 0.35], ['sola', -5, 0, 0.3]],
    nao: () => [['trompa', -17, 0, 0.3, 0.07], ['trompa', -17, 0.1, 0.3, 0.07]],
    pousa: () => [['tambor', 0, 0, 0.95], ['papel', -4, 0, 0.4], ['harpa', -12, 0.01, 0.3]],
    // uma só viragem por jogada; cada carta a mais junta uma nota
    vira: (n, minha) => [['papel', 3, 0, 0.7], ['papel', 8, 0.17, 0.6], ['papel', 12, 0.32, 0.4], ...(minha ? [0, 4, 7, 12, 16] : [3, 0, -5, -9, -12]).slice(0, n + 2).map((s, i) => ['harpa', s, 0.12 + i * 0.07, 0.6]), ...(minha ? [['sino', 12, 0.12 + (n + 1) * 0.07, 0.3]] : [])],
    vitoria: () => [...[[0, 0], [4, 0.13], [7, 0.26], [12, 0.39], [9, 0.62], [14, 0.62], [11, 0.82], [16, 0.98]].map(([s, t]) => ['trompa', s, t, 0.5, 0.2]), ...[[-12, 0], [-12, 0.39], [-7, 0.62], [-5, 0.82]].map(([s, t]) => ['trompa', s, t, 0.42, 0.3]), ...[0, 7, 12, 16, 19].map((s, i) => ['harpa', s, 0.98 + i * 0.05, 0.4]), ['tambor', 0, 0, 0.8], ['tambor', 0, 0.62, 0.8], ['tambor', 0, 0.98, 0.9], ['trompa', -12, 0.98, 0.45]],
    derrota: () => [...[[3, 0], [2, 0.22], [0, 0.44], [-4, 0.7], [-5, 0.98]].map(([s, t]) => ['trompa', s, t, 0.42, 0.26]), ...[[-12, 0], [-16, 0.44], [-17, 0.98]].map(([s, t]) => ['trompa', s, t, 0.45, 0.6]), ['tambor', -4, 0.98, 0.9], ['harpa', -12, 1, 0.4]],
    empate: () => [[0, 0], [5, 0.15], [7, 0.3], [2, 0.52], [7, 0.52]].map(([s, t]) => ['trompa', s, t, 0.42, 0.24]).concat([['tambor', 0, 0.52, 0.8], ['harpa', -5, 0.52, 0.4]]),
  };
  // música da página (musica.js no esgoto, musica-cidade.js nos corredores), em volta contínua; entra devagar assim que estiver pronta
  const VOLUME = 0.16; // a andar; o duelo baixa-a
  let musica = null, nivelMusica = -1;
  function comeca(c) {
    if (!window.Musica) return;
    const { de, dura, entra = 0, mp3 } = window.Musica, s = atob(mp3), b = new Uint8Array(s.length);
    for (let i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    window.Musica = null; // o texto é grande e já não faz falta
    c.decodeAudioData(b.buffer, (som) => {
      const f = c.createBufferSource(), g = c.createGain(); f.buffer = som; f.loop = true; f.loopStart = de; f.loopEnd = de + dura;
      g.gain.value = 0; f.connect(g); g.connect(c.destination); f.start(0, de + entra); musica = g; // entra: a primeira vez pode começar a meio
    }, () => {});
  }
  // água a correr: um sopro grave que incha e abranda, e muitas bolhas pequenas e baixas, juntas de mais para se ouvirem pingos.
  // Dá a volta sem costura: os filtros passam duas vezes pelo mesmo ruído e as bolhas do fim continuam no princípio
  const AGUA = { dura: 9, bolhas: 38, taxa: 8000 }; // segundos, bolhas por segundo, amostras por segundo (chega para um som grave e faz-se depressa)
  function fazAgua(c) {
    const T = AGUA.taxa, n = T * AGUA.dura, som = c.createBuffer(2, n, T), volta = 2 * Math.PI / n;
    for (let lado = 0; lado < 2; lado++) {
      const s = som.getChannelData(lado), r = new Float32Array(n); let a = 0, b = 0, d = 0, soma = 0;
      for (let i = 0; i < n; i++) r[i] = chia();
      for (let i = 0; i < 2 * n; i++) {
        const j = i % n; a += (r[j] - a) * 0.51; b += (a - b) * 0.29; d += (b - d) * 0.0975; // entre 130 e 450 Hz
        if (i >= n) s[j] = (b - d) * (1 + 0.25 * Math.sin(volta * 2 * j + lado) + 0.18 * Math.sin(volta * 5 * j + 2 * lado));
      }
      for (let k = AGUA.dura * AGUA.bolhas; k > 0; k--) {
        const i0 = Math.floor((chia() + 1) / 2 * n) % n, f = 230 + 420 * ((chia() + 1) / 2) ** 2, q = 22 + 14 * chia(), v = 0.05 * (0.3 + 0.7 * ((chia() + 1) / 2) ** 2), m = Math.floor(T * 4.5 / q);
        for (let i = 0; i < m; i++) { const t = i / T; s[(i0 + i) % n] += v * Math.sin(2 * Math.PI * f * t * (1 + 2.2 * t)) * Math.min(1, t * 120) * Math.exp(-t * q); }
      }
      for (let i = 0; i < n; i++) soma += s[i] * s[i];
      const k = 0.1 / Math.sqrt(soma / n); for (let i = 0; i < n; i++) s[i] *= k; // mesma força sempre: 0.1 em média
    }
    const f = c.createBufferSource(), g = c.createGain(); f.buffer = som; f.loop = true; g.gain.value = 0; f.connect(g); g.connect(c.destination); f.start();
    return g;
  }
  let agua = null, nivelAgua = 0;
  // ambiente gravado (ambiente-esgoto.js, ambiente-viela.js): voltas de tamanhos diferentes, umas por cima das outras.
  // Cada uma só é lida quando faz falta; ao mudar de sítio, umas descem enquanto as outras sobem
  const gravados = {}, lidos = []; let forcas = null; // forcas: { nome: força } do sítio onde se está
  // dentro de uma casa, o que toca lá fora ouve-se abafado e ao longe: a parede corta os agudos. Dois caminhos, o de fora (tal e qual) e o da parede, e Sons.abafa passa de um para o outro.
  // PAREDE = força de cada som através dela, medidas para todos ficarem 5 a 8 dB abaixo da rua; os grilos são quase só agudos e precisam de mais. Um som novo leva OUTRO
  const PAREDE = { noite: 0.8, praca: 0.7, chuva: 0.9, grilos: 2 }, OUTRO = 0.8; let caminhos = null;
  function fazCaminhos(c) {
    const fora = c.createGain(), dentro = c.createGain(), corta = c.createBiquadFilter(), longe = c.createBiquadFilter();
    corta.type = 'highshelf'; corta.frequency.value = 700; corta.gain.value = -11; longe.type = 'lowpass'; longe.frequency.value = 4000; longe.Q.value = -6;
    dentro.gain.value = 0; corta.connect(longe); longe.connect(dentro); dentro.connect(c.destination); fora.connect(c.destination);
    return { fora, dentro, parede: corta };
  }
  let naSala = null; // o que se pediu por último a Sons.sala
  const salas = {}; // sons de dentro de uma casa (ambiente-taberna.js): não passam pela parede, nem se calam com os da rua
  function fazGravado(c, k, sala) {
    caminhos = caminhos || fazCaminhos(c);
    const A = (window.Ambiente || {})[k], g = c.createGain(), p = c.createGain(); g.gain.value = 0; p.gain.value = PAREDE[k] ?? OUTRO; if (sala) g.connect(c.destination); else { g.connect(caminhos.fora); g.connect(p); p.connect(caminhos.parede); } if (!A) return g;
    lidos.push(new Promise((pronto) => c.decodeAudioData(Uint8Array.from(atob(A.mp3), (x) => x.charCodeAt(0)).buffer, (som) => {
      const f = c.createBufferSource(); f.buffer = som; f.loop = true; f.loopStart = A.de; f.loopEnd = A.de + A.dura; f.connect(g); f.start(0, A.de); pronto();
    }, pronto)));
    delete window.Ambiente[k]; // o texto é grande e já não faz falta
    return g;
  }
  const SEM_ECO = new Set(['pedra', 'pedraMolhada', 'passada', 'folhas', 'madeira', 'tapete']);
  let ac = null, saida = null, seca = null;
  function abre() {
    const AC = window.AudioContext || window.webkitAudioContext; if (ac || !AC) return;
    try { ac = new AC(); } catch (e) { return; }
    saida = mesa(ac); seca = mesa(ac, false); comeca(ac);
  }
  const velha = Voz.acorda; // o mesmo gesto que acorda as vozes acorda os sons
  Voz.acorda = () => {
    velha(); abre(); if (!ac) return;
    if (ac.state !== 'running') ac.resume().catch(() => {});
  };
  document.addEventListener('visibilitychange', () => { if (ac) document.hidden ? ac.suspend() : ac.resume().catch(() => {}); });
  window.Sons = {
    LISTA, mesa, nota, fazAgua,
    get ac() { return ac; },
    get musica() { return musica; },
    get agua() { return agua; },
    get gravados() { return gravados; },
    /** Deixa tudo lido antes de se começar, mesmo que o navegador só deixe tocar depois de um toque: passos, portas, ambientes ('nomes'), sons de dentro das casas ('deDentro') e, com 'correr', a água. */
    async prepara(nomes, correr, deDentro = []) {
      abre(); if (!ac) return;
      for (const k of ['laje', 'sola', 'tambor']) faz(ac, k);
      const P = window.Passos; if (P) for (const t in P.cortes) for (let i = 0; i < P.cortes[t].n; i++) faz(ac, t + i);
      if (correr) agua = agua || fazAgua(ac);
      for (const k of nomes) gravados[k] = gravados[k] || fazGravado(ac, k);
      for (const k of deDentro) salas[k] = salas[k] || fazGravado(ac, k, true);
      await Promise.all(lidos);
    },
    /** Música, água a correr e ambiente gravado, chamado a cada quadro: a música é mais baixa durante o duelo ou, nos corredores, debaixo do chão. */
    ambiente(nivel, correr = 0, gravado = null, sobe = 0.6) { // sobe: quanto demoram a chegar os sons que crescem (constante de tempo, em segundos)
      if (!ac || ac.state !== 'running') return;
      if (gravado !== forcas) {
        forcas = gravado;
        for (const k in gravado) gravados[k] = gravados[k] || fazGravado(ac, k);
        for (const k in gravados) { const v = (gravado || {})[k] || 0; gravados[k].gain.setTargetAtTime(v, ac.currentTime, v ? sobe : 0.6); }
      }
      if (correr !== nivelAgua) { nivelAgua = correr; agua = agua || fazAgua(ac); agua.gain.setTargetAtTime(correr, ac.currentTime, 0.6); }
      if (!musica || nivel === nivelMusica) return;
      nivelMusica = nivel; musica.gain.setTargetAtTime(VOLUME * nivel, ac.currentTime, 0.7);
    },
    /** Entrar numa casa (true) ou voltar à rua: só mexe nos sons gravados de lá de fora, não na música nem nos passos. */
    abafa(sim) { if (!ac || !caminhos) return; caminhos.fora.gain.setTargetAtTime(sim ? 0 : 1, ac.currentTime, 0.15); caminhos.dentro.gain.setTargetAtTime(sim ? 1 : 0, ac.currentTime, 0.15); },
    /** Os sons próprios da casa onde se está: { nome: força }; sem nada, calam-se. Pode chamar-se a cada quadro: repetir o mesmo não faz nada. */
    sala(sons = null) { if (!ac || sons === naSala) return; naSala = sons; for (const k in salas) { const v = sons?.[k] || 0; salas[k].gain.setTargetAtTime(v, ac.currentTime, v ? 0.3 : 0.15); } },
    toca(k, ...a) { if (ac && ac.state === 'running') LISTA[k](...a).forEach(([i, s, t, v, c]) => nota(ac, SEM_ECO.has(k) ? seca : saida, i, s, ac.currentTime + 0.005 + t, v, c)); },
  };
})();
