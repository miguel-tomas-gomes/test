// A fonte de pedra da travessa, maciça, com água a correr (agua), medida na imagem do utilizador (originais/figuras/no-water-streams--stone-made.png); a pedra é a da própria imagem (fonte-dados.js, feito por pecas/fonte.py).
// Aqui só se decide a forma, como em torre.js e solidos.js; a luz é de quem chama.
// face(nu, nv, P, uv, n, claro, tinta): uma superfície às fatias, tudo com s, t de 0 a 1; uv: ponto da folha de pedra (512 por 288); n: para onde está virada; claro: quanta luz lhe chega; tinta: é um risco (num lote com 'tinta' no nome)
// O contorno.js risca sozinho a beira de cada bocado que não encosta exatamente a outro: por isso as peças entram umas nas outras FOLGA, e as arestas ficam a tinta
window.Fonte = (() => {
  const mede = (a, b, t) => a + (b - a) * t, VOLTA = 2 * Math.PI, FOLGA = 0.4;
  // medidas em pontos da imagem, a contar do chão e do eixo. A base é mais larga do que na imagem (RAIO 336, dentro 261), para a água da taça grande cair no tanque e não na pedra
  const RAIO = 372, ALTO = 445, GRAO = 48; // GRAO: quanto da imagem cobre um lado da folha
  const BASE = { cimo: 50, dentro: 330, fundo: 38, pedras: 8 };
  // cada taça: por baixo e por dentro [raio, altura], do meio para a beira; aba: raio, altura onde começa, grossura e altura dos recortes, e quantos são
  const TACAS = [
    { baixo: [[60, 121], [139, 124], [198, 131], [243, 139], [270, 147], [290, 155], [306, 164]], dentro: [[0, 158], [100, 159], [200, 163], [270, 170], [303, 178]], aba: { r: 312, y: 164, sobe: 12, grosso: 11, n: 48, bico: 14 } },
    { baixo: [[38, 240], [81, 243], [116, 249], [161, 259], [186, 267], [204, 275]], dentro: [[0, 266], [70, 267], [130, 271], [180, 279], [200, 286]], aba: { r: 209, y: 275, sobe: 10, grosso: 9, n: 36, bico: 13 } },
    { baixo: [[24, 349], [62, 352], [86, 356], [102, 362], [112, 367]], dentro: [[0, 362], [50, 364], [85, 369], [106, 375]], aba: { r: 116, y: 367, sobe: 7, grosso: 7, n: 26, bico: 10 } },
  ];
  // o pé de cada taça: canas = quantas meias-canas à roda; colar = [raio, de, a]
  const PES = [{ r: 60, de: 38, ate: 108, canas: 16, colar: [66, 108, 122] }, { r: 39, de: 157, ate: 230, canas: 12, colar: [43, 230, 241] }, { r: 25, de: 265, ate: 335, canas: 10, colar: [39, 336, 350] }];
  // as quatro colunas à volta dos dois primeiros pés; a 39 graus veem-se aos pares, como na imagem
  const COLUNAS = [{ longe: 148, r: 9, de: 38, ate: 126, capitel: 22 }, { longe: 93, r: 6.5, de: 158, ate: 247, capitel: 17 }], TORCE = (39 * Math.PI) / 180;

  const dente = (v) => Math.abs((((v % 2) + 2) % 2) - 1); // vai e volta, para a pedra seguir sem emenda
  const pedra = (quente) => (u, v) => [quente * 256 + 3 + 250 * dente(u / GRAO), 3 + 250 * dente(v / GRAO)], CLARA = pedra(0), QUENTE = pedra(1), INK = () => [100, 272];

  const FIOS = { largo: 1, transparente: 0.7 }; // a água que cai: grossura (1 = as medidas de agua) e transparência (0 = quase cheia, 1 = não se vê). Experimentam-se nos comandos de fonte-3d.html e praca.html
  return { FIOS,
    RAIO, ALTO, largura: (h) => (2 * RAIO * h) / ALTO,
    /** x, z: o eixo; y: o chão; largo: de um lado ao outro da base, em passos; vira: em radianos. */
    monta({ x = 0, y = 0, z = 0, largo, vira = 0 }, face) {
      const k = largo / (2 * RAIO), em = (r, w, v, X = 0, Z = 0) => { const c = Math.cos(vira), q = Math.sin(vira), a = X + r * Math.cos(w), b = Z + r * Math.sin(w); return [x + (a * c + b * q) * k, y + v * k, z + (b * c - a * q) * k]; };
      const vira3 = (w, m, v) => [m * Math.cos(w - vira), v, m * Math.sin(w - vira)];
      const luz = (c) => (typeof c === 'function' ? c : () => c);
      /** Um perfil [raio, altura] à roda de um eixo. fora: 1 = a pedra fica do lado do eixo (vê-se de fora ou de baixo); -1 = vê-se de cima e de dentro. */
      const torno = (perfil, N, cor, claro, { fora = 1, X = 0, Z = 0, onda = null } = {}) => {
        const n = perfil.length - 1, L = luz(claro), t0 = perfil.map((p, i) => { const a = perfil[Math.max(0, i - 1)], b = perfil[Math.min(n, i + 1)], dr = b[0] - a[0], dv = b[1] - a[1], m = Math.hypot(dr, dv) || 1; return [(fora * dv) / m, (-fora * dr) / m]; });
        const longo = [0]; for (let i = 1; i <= n; i++) longo.push(longo[i - 1] + Math.hypot(perfil[i][0] - perfil[i - 1][0], perfil[i][1] - perfil[i - 1][1]));
        const maior = Math.max(...perfil.map((p) => p[0])), voltas = Math.max(2, 2 * Math.round((VOLTA * maior) / GRAO / 2)) * GRAO;
        const deitado = longo[n] > 3 * Math.abs(perfil[n][1] - perfil[0][1]);
        face(N, n, (s, t) => { const i = Math.round(t * n), w = s * VOLTA; return em(perfil[i][0] * (onda ? onda(w, i) : 1), w, perfil[i][1], X, Z); },
          (s, t) => { const i = Math.round(t * n), w = s * VOLTA; return deitado ? cor(X + perfil[i][0] * Math.cos(w), Z + perfil[i][0] * Math.sin(w)) : cor(s * voltas, longo[i]); },
          (s, t) => vira3(s * VOLTA, ...t0[Math.round(t * n)]), (s, t) => L(Math.round(t * n) / n, s));
      };
      /** Meias-canas encostadas a um pé, com o cimo redondo. r0, r1: raio em baixo e em cima. */
      const canas = (n, r0, r1, v0, v1, sai, claro) => {
        const meia = (VOLTA / n) * 0.46, L = luz(claro);
        for (let i = 0; i < n; i++) {
          const w = (i / n) * VOLTA, arco = Math.min((v1 - v0) * 0.3, meia * r1), P = (s, t) => { const u = 2 * s - 1, cimo = v1 - arco * (1 - Math.sqrt(Math.max(0, 1 - u * u))), v = mede(v0, cimo, t); return [w + u * meia, v, mede(r0, r1, (v - v0) / (v1 - v0)) + FOLGA + sai * Math.sqrt(Math.max(0, 1 - u * u))]; };
          face(6, 3, (s, t) => { const [a, v, r] = P(s, t); return em(r, a, v); }, (s, t) => { const [a, v] = P(s, t); return CLARA(a * r0 + i * 17, v); }, (s) => { const u = (2 * s - 1) * 0.95; return vira3(w + u * 0.9, 1, 0); }, (s, t) => L(t) * (1 - 0.3 * Math.abs(2 * s - 1) ** 3));
        }
      };

      // ---------- a base: oito pedras à roda e o fundo, seco ----------
      const { cimo, dentro, fundo, pedras } = BASE, N = 96;
      torno([[RAIO, 0], [RAIO, cimo / 2], [RAIO, cimo]], N, QUENTE, (t) => 0.72 + 0.3 * t);
      torno([[RAIO + FOLGA, cimo + FOLGA], [350, cimo + FOLGA], [dentro, cimo + FOLGA]], N, CLARA, (t) => 1.03 - 0.1 * t);
      torno([[dentro - FOLGA, cimo], [dentro - FOLGA, fundo]], N, QUENTE, (t) => 0.85 - 0.2 * t, { fora: -1 });
      torno([[dentro, fundo], [200, fundo], [130, fundo], [0, fundo]], N, CLARA, (t) => 0.76 - 0.3 * t);
      for (let i = 0; i < pedras; i++) { // as juntas: um risco no cimo e outro no lado
        const w = ((i + 0.5) / pedras) * VOLTA + Math.PI / 2, m = 1.6;
        face(1, 1, (s, t) => { const r = mede(dentro, RAIO + 0.8, t); return em(r, w + ((2 * s - 1) * m) / r, cimo + 1.4); }, INK, () => [0, 1, 0], () => 1, true);
        face(1, 1, (s, t) => em(RAIO + 0.8, w + ((2 * s - 1) * m) / RAIO, mede(0, cimo + 1, t)), INK, () => vira3(w, 1, 0), () => 1, true);
      }

      // ---------- os pés e as colunas ----------
      PES.forEach(({ r, de, ate, canas: n, colar: [R, a, b] }) => {
        torno([[r, de], [r, ate + FOLGA]], 48, QUENTE, (t) => 0.55 + 0.1 * t);
        torno([[r + 5, de - 1], [r + 5, de + 5]], 48, QUENTE, 0.72); torno([[r + 5, de + 5], [r, de + 5]], 48, CLARA, 0.8);
        canas(n, r, r, de + 5 + FOLGA, ate - 2, 2.6, (t) => 0.92 - 0.14 * t);
        torno([[r, ate], [R, a + 1]], 48, QUENTE, 0.55); torno([[R, a + 1], [R + 1.5, (a + b) / 2], [R, b + 1]], 48, CLARA, (t) => 0.85 - 0.15 * t);
      });
      COLUNAS.forEach(({ longe, r, de, ate, capitel }) => {
        for (let i = 0; i < 4; i++) {
          const w = TORCE + (i * VOLTA) / 4, o = { X: longe * Math.cos(w), Z: longe * Math.sin(w) }, c = ate - capitel;
          torno([[r * 1.35, de - 1], [r * 1.35, de + 4], [r, de + 6]], 12, CLARA, 0.8, o);
          torno([[r, de + 5], [r, (de + c) / 2], [r, c]], 12, CLARA, (t) => 0.92 - 0.16 * t, o);
          torno([[r * 1.2, c - 1], [r * 1.2, c + 2]], 12, CLARA, 0.8, o);
          // o capitel: duas voltas de folhas, uma maior por cima da outra
          for (const [a, b, r0, r1, f] of [[0.08, 0.5, 1, 1.5, 0], [0.42, 0.84, 1.15, 1.75, 0.5]]) torno([[r * r0, c + capitel * a], [r * mede(r0, r1, 0.45), c + capitel * mede(a, b, 0.6)], [r * r1, c + capitel * b], [r * r0, c + capitel * (b + 0.03)]], 24, QUENTE, (t) => 0.66 + 0.24 * t, { ...o, onda: (q, j) => 1 + [0, 0.06, 0.16, 0][j] * Math.cos(6 * q + f * VOLTA) });
          torno([[r * 1.7, c + capitel * 0.86], [r * 1.7, ate + 2]], 12, CLARA, 0.78, o);
        }
      });

      // ---------- as taças ----------
      for (const { baixo, dentro: cova, aba } of TACAS) {
        torno(baixo, N, QUENTE, (t) => 0.62 + 0.36 * t);
        torno([...cova].reverse(), N, CLARA, (t) => 1 - 0.16 * t);
        // a aba recortada: cada recorte é meia roda, um pouco saída
        const { r, y: v0, sobe, grosso, n, bico } = aba, M = 6 * n, roda = (s) => { const u = 2 * ((s * n) % 1) - 1; return Math.sqrt(Math.max(0, 1 - u * u)); }, alto = (s) => v0 + sobe + bico * roda(s), sai = (s) => r + 3 * roda(s);
        const tira = (A, B, normal, cor, claro) => face(M, 1, (s, t) => { const a = A(s), b = B(s); return em(mede(a[0], b[0], t), s * VOLTA, mede(a[1], b[1], t)); }, (s, t) => cor(s * Math.round((VOLTA * r) / GRAO / 2) * 2 * GRAO, 20 * t), (s) => vira3(s * VOLTA, ...normal), (s, t) => claro(t, s));
        const vinco = (s) => 0.62 + 0.4 * roda(s); // mais escuro entre dois recortes
        tira(() => [r - 7, v0 - 1], () => [r, v0 + sobe * 0.45], [0.7, -0.7], QUENTE, (t) => 0.75 + 0.15 * t); // o cordão por baixo
        tira(() => [r, v0 + sobe * 0.45 + FOLGA], (s) => [sai(s), alto(s)], [0.97, 0.24], CLARA, (t, s) => mede(0.88, vinco(s) + 0.05, t));
        tira((s) => [sai(s), alto(s)], (s) => [r - grosso, alto(s) - 1.5], [0, 1], CLARA, (t, s) => vinco(s) + 0.08);
        tira((s) => [r - grosso, alto(s) - 1.5], () => [r - grosso, v0 + sobe - 2], [-0.97, 0.24], CLARA, (t, s) => mede(vinco(s), 0.8, t));
      }

      // ---------- o remate: um cone canelado, dois anéis e a bola ----------
      torno([[38, 361], [38, 367]], 32, CLARA, 0.85); torno([[38, 367], [31, 370]], 32, CLARA, 1);
      torno([[29, 369], [18, 382], [11, 400]], 32, QUENTE, 0.65); canas(10, 27, 10.5, 370, 399, 2, 0.95);
      for (const [r, a, b] of [[14.5, 398, 404], [12, 404, 409], [9, 409, 416]]) { torno([[r, a], [r + 0.8, (a + b) / 2], [r, b]], 24, CLARA, 0.88); torno([[r, b], [0, b]], 24, CLARA, 0.95); }
      torno(Array.from({ length: 13 }, (_, i) => { const a = (i / 12 - 0.5) * Math.PI; return [15.5 * Math.cos(a), 429.5 + 15.5 * Math.sin(a)]; }), 24, CLARA, (t) => 0.75 + 0.3 * t);
    },
    /** A água a correr: sai de baixo da bola, enche as três taças, cai entre os recortes de cada aba e acaba no tanque. As mesmas medidas de monta.
        face(nu, nv, P, uv, n, claro, qual): qual = 'poca' (a água parada nas taças) ou 'fio' (a que cai); uv em voltas da imagem de aguaPintada, que se faz andar somando a v um número que desce de 0 a -1. */
    agua({ x = 0, y = 0, z = 0, largo, vira = 0, fios = FIOS.largo }, face) {
      const k = largo / (2 * RAIO), c = Math.cos(vira), q = Math.sin(vira), em = (r, w, v, X = 0, Z = 0) => { const a = X + r * Math.cos(w), b = Z + r * Math.sin(w); return [x + (a * c + b * q) * k, y + v * k, z + (b * c - a * q) * k]; }, para = (w, m, v) => [m * Math.cos(w - vira), v, m * Math.sin(w - vira)];
      const nivel = TACAS.map(({ aba }) => aba.y + aba.sobe + 1), tanque = BASE.fundo + 7;
      const disco = (r0, r1, v, voltas) => face(64, 6, (s, t) => em(mede(r0, r1, t), s * VOLTA, v), (s, t) => [s * voltas, mede(r0, r1, t) / 90], () => [0, 1, 0], () => 1, 'poca');
      TACAS.forEach(({ aba }, i) => disco(i < 2 ? PES[i + 1].r : 20, aba.r - aba.grosso, nivel[i], [6, 4, 3][i])); disco(PES[0].r, BASE.dentro, tanque, 7);
      /** Um fio de água: caminho(t) = [raio, altura]; grosso(t) = meia largura. */
      const fio = (w, caminho, grosso, n, sorte) => face(6, n, (s, t) => { const [r, v] = caminho(t), g = grosso(t) * fios, a = s * VOLTA, X = Math.cos(w) * (r + 0.6 * g * Math.cos(a)) - Math.sin(w) * g * Math.sin(a), Z = Math.sin(w) * (r + 0.6 * g * Math.cos(a)) + Math.cos(w) * g * Math.sin(a); return em(0, 0, v, X, Z); },
        (s, t) => [s + sorte, t * n / 8 + sorte], (s) => para(w + s * VOLTA, 1, 0), () => 1, 'fio');
      const splash = (w, r, v, m) => face(10, 1, (s, t) => em(m * fios * t, s * VOLTA, v + 0.8, r * Math.cos(w), r * Math.sin(w)), (s, t) => [s * 2, t * 0.4], () => [0, 1, 0], () => 1, 'fio'); // a espuma onde o fio cai
      TACAS.forEach(({ aba: { r, grosso, n } }, i) => {
        const cai = i ? 0 : 1, v0 = nivel[i], v1 = i ? nivel[i - 1] : tanque, longe = cai ? 8 : 20, dentro = r - grosso - 3; // a primeira taça é a de baixo, que cai para o tanque
        for (let i = 0, q = Math.floor(n / 4); i < q; i++) { // poucos e largos (utilizador): um em cada quatro recortes
          const j = Math.round((i * n) / q);
          const w = (j / n) * VOLTA;
          fio(w, (t) => (t < 0.2 ? [mede(dentro, r + 1, t / 0.2), v0 + 0.8] : ((u) => [r + 1 + longe * u, mede(v0 + 0.8, v1, u * u)])((t - 0.2) / 0.8)), (t) => (t < 0.2 ? 16 : mede(16, 13, (t - 0.2) / 0.8)), 10, (j * 0.37) % 1);
          splash(w, r + 1 + longe, v1, 30);
        }
      });
      for (let j = 0; j < 3; j++) { const w = ((j + 0.5) / 3) * VOLTA; fio(w, (t) => [11 + 62 * t, mede(408, nivel[2], t) + 4 * 22 * t * (1 - t)], (t) => mede(6.4, 9.6, t), 10, j * 0.17); splash(w, 73, nivel[2], 24); }
    },
    /** As duas imagens da água, 256 por 256, que repetem sem emenda: { poca, fio }. */
    aguaPintada(transparente = FIOS.transparente) {
      const L = 256, V = (2 * Math.PI) / L, { sin, max, min, abs } = Math, faz = (ponto) => { const e = document.createElement('canvas'); e.width = e.height = L; const c = e.getContext('2d'), d = c.createImageData(L, L); for (let j = 0; j < L; j++) for (let i = 0; i < L; i++) d.data.set(ponto(i, j), (j * L + i) * 4); c.putImageData(d, 0, 0); return e; };
      const risco = (v, g) => max(0, 1 - abs(v) / g);
      return {
        poca: faz((i, j) => { // verde-água com ondas claras, desiguais
          const a = sin(V * (3 * j + 9 * sin(V * 2 * i) + 5 * sin(V * (5 * i + j)))), b = sin(V * (5 * j - 7 * sin(V * 3 * i + 1) + 4 * sin(V * (2 * i - 3 * j)))), l = max(risco(a - 0.55, 0.13) * (0.55 + 0.45 * sin(V * 4 * i + 2)), 0.7 * risco(b + 0.35, 0.1) * (0.5 + 0.5 * sin(V * 3 * i)));
          return [mede(92, 236, l), mede(150, 248, l), mede(158, 246, l), mede(150, 230, l) + 14 * a];
        }),
        fio: faz((i, j) => { // riscos brancos ao comprido, mais cheios aqui e ali
          const f = 0.5 + 0.5 * sin(V * (4 * i + 6 * sin(V * j))), g = 0.5 + 0.5 * sin(V * (2 * j + 11 * i)), h = 0.5 + 0.5 * sin(V * (5 * j - 3 * i) + 2), l = min(1, 0.35 + 0.5 * f * g + 0.35 * h * g);
          return [mede(150, 250, l), mede(196, 254, l), mede(206, 252, l), 255 * (1 - (1 - (30 + 85 * l) / 255) ** ((1 - transparente) / Math.max(0.01, transparente)))]; // cada fio vê-se duas vezes, a frente e as costas
        }),
      };
    },
  };
})();
