// A Torre de Belém, maciça. A forma segue a folha de vistas do utilizador, e a muralha a carta: a torre fica no canto da frente e a muralha baixa segue, comprida, para a esquerda e para trás; as cores são as da pintura da carta (torre-dados.js, feito por pecas/torre.py).
// Aqui só se decide a forma, como em solidos.js e bau-chao.js; a luz é de quem chama. A porta fica virada para +z quando vira = 0.
// face(nu, nv, P, uv, n, claro, tinta): uma superfície às fatias, tudo com s, t de 0 a 1; uv: ponto da pintura (1024 por 1024); n: para onde está virada; claro: quanta luz lhe chega; tinta: é um risco (num lote com 'tinta' no nome, para o contorno.js não o contornar)
window.Torre = (() => {
  const mede = (a, b, t) => a + (b - a) * t, sempre = (k) => () => k, VOLTA = 2 * Math.PI;
  const volta = (s) => { const p = Math.sin(s * VOLTA); return p > 0.36 ? 0.36 + (p - 0.36) * 0.15 : p < -0.36 ? -0.36 + (p + 0.36) * 0.65 : p; }; // a pintura de um cilindro, à roda dele e outra vez por trás, sem emenda; para os lados usa-se menos, que à direita está a sombra e nas beiras a tinta
  // bocados da pintura pelos seus quatro cantos, a começar em cima à esquerda e à roda
  const nos = (q, s, t) => [0, 1].map((i) => mede(mede(q[0][i], q[1][i], s), mede(q[3][i], q[2][i], s), t)), de = (q) => (s, t) => nos(q, s, t);
  const LISA = [[532, 482], [598, 466], [598, 520], [532, 540]], ROSADA = [[194, 800], [234, 798], [234, 884], [194, 884]]; // a pedra da torre e a da muralha
  const RAMPA = [[292, 948], [598, 948], [602, 1002], [268, 984]], CIMO = [[432, 238], [575, 182], [588, 228], [432, 282]], VAO = [[462, 814], [514, 814], [514, 934], [462, 934]];
  const VIDRO = { alta: [[479, 415], [507, 409], [507, 446], [479, 452]], varanda: [[464, 526], [493, 519], [493, 567], [464, 575]], baixa: [[480, 654], [502, 649], [502, 702], [480, 706]], muralha: [[92, 851], [106, 851], [106, 891], [92, 891]] };
  const INK = () => [100, 100];
  // medidas: a torre toda tem ALTO de alto. Meias larguras: MURO (o corpo onde a torre assenta), TORRE, VARANDA, CORPO (o andar de cima)
  const ALTO = 152, RAMPA_SAI = [14, 3.5], MURO = 37, TORRE = 26, VARANDA = 32, CORPO = 23, PORTA = 16;
  const LADOS = [[0, 1], [1, 0], [0, -1], [-1, 0]]; // frente, direita, trás, esquerda
  // a muralha à roda, vista de cima, com a torre em (0, 0): RECUA = quanto as alas ficam atrás do corpo da torre; ESQ e TRAS = até onde vão
  const RECUA = 33, ESQ = 99, TRAS = 83;
  // cada pano: o lado para onde olha (ver LADOS), a que distância, de onde a onde ao comprido, se cada ponta é uma esquina para fora (1) ou para dentro (-1), e quantas janelas
  const PANOS = [
    { i: 0, f: MURO, u0: -MURO, u1: MURO, e0: 1, e1: 1, n: 0, porta: true }, { i: 1, f: MURO, u0: -MURO, u1: MURO, e0: 1, e1: 1, n: 2 },
    { i: 2, f: MURO, u0: -MURO, u1: -RECUA, e0: 1, e1: -1, n: 0 }, { i: 1, f: RECUA, u0: MURO, u1: TRAS, e0: -1, e1: 1, n: 3 },
    { i: 2, f: TRAS, u0: -RECUA, u1: ESQ, e0: 1, e1: 1, n: 5 }, { i: 3, f: ESQ, u0: -TRAS, u1: RECUA, e0: 1, e1: 1, n: 4 },
    { i: 0, f: RECUA, u0: -ESQ, u1: -MURO, e0: 1, e1: -1, n: 3 }, { i: 3, f: MURO, u0: RECUA, u1: MURO, e0: -1, e1: 1, n: 0 },
  ];
  const CANTOS = [[MURO, MURO], [MURO, -MURO], [RECUA, -TRAS], [-ESQ, -TRAS], [-ESQ, RECUA], [-MURO, MURO]]; // onde há torreões
  // o torreão, de cima para baixo: [linha da pintura, raio, altura, quanto a linha sobe a meio]; meio = coluna do eixo. Medidas da pintura
  const TORREAO = { meio: 626, telhado: [562, 616, 50, 252, 174], beiral: [174, 162], fuste: [162, 70, 37], cachorros: [[41, 70, 64, 743, 747], [36, 64, 52, 743, 752], [30, 52, 40, 756, 764], [24, 40, 27, 768, 776], [18, 27, 14, 780, 787], [11, 14, 0, 791, 797]] };
  // um arco em bico: pontos de baixo à direita até ao bico; w: meia largura; h: altura até ao bico
  const bico = (w, h, N = 7) => { const reto = h - 1.5 * w, P = [[w, 0]]; for (let i = 0; i <= N; i++) { const a = (i / N) * (Math.PI / 3); P.push([w * (2 * Math.cos(a) - 1), reto + (1.5 * w * Math.sin(a)) / Math.sin(Math.PI / 3)]); } return P; };

  return {
    ALTO, chao: [-ESQ - 14, MURO + 14, -TRAS - 14, MURO + 14].map((v) => v / ALTO), // o chão que ocupa, a contar da torre: x de, a; z de, a; vezes h
    /** x, z: o meio da torre (a muralha não fica centrada nela: ver chao); y: o chão; h: a altura até ao bico mais alto; vira: em radianos. */
    monta({ x = 0, y = 0, z = 0, h, vira = 0 }, face) {
      const k = h / ALTO, c = Math.cos(vira), q = Math.sin(vira), gira = ([a, b, d]) => [a * c + d * q, b, d * c - a * q], em = (p) => { const [a, b, d] = gira(p); return [x + a * k, y + b * k, z + d * k]; };
      // de cada lado: u ao comprido, da esquerda para a direita de quem olha de fora; y; f: do meio para fora
      const LADO = LADOS.map(([a, b]) => ([u, v, f]) => [u * b + f * a, v, f * b - u * a]);
      const sup = (L, nu, nv, P, uv, n, claro = 1, tinta = false) => face(nu, nv, (s, t) => em(L(P(s, t))), uv, (s, t) => gira(L(typeof n === 'function' ? n(s, t) : n)), typeof claro === 'function' ? claro : sempre(claro), tinta);
      const FORA = [0, 0, 1], CIMA = [0, 1, 0], BAIXO = [0, -1, 0];
      const risca = (L, u0, u1, y0, y1, f) => sup(L, 1, 1, (s, t) => [mede(u0, u1, s), mede(y1, y0, t), f + 0.09], INK, FORA, 1, true); // um risco a tinta numa parede
      /** Uma pedra direita, sem a face de trás. quina: -1, 1 ou 2 (as duas): a ponta que dobra a esquina e encosta, em meia-esquadria, à pedra igual do lado vizinho. */
      const pedra = (L, u0, u1, y0, y1, f0, f1, uv, claro = 1, tras = false, quina = 0) => {
        const U = (s, f) => mede(u0 + (quina === -1 || quina === 2 ? f1 - f : 0), u1 - (quina === 1 || quina === 2 ? f1 - f : 0), s);
        sup(L, 1, 1, (s, t) => [mede(u0, u1, s), mede(y1, y0, t), f1], uv, FORA, claro);
        if (tras) sup(L, 1, 1, (s, t) => [U(s, f0), mede(y1, y0, t), f0], uv, [0, 0, -1], claro);
        for (const [u, l] of [[u0, -1], [u1, 1]]) if (quina !== l && quina !== 2) sup(L, 1, 1, (s, t) => [u, mede(y1, y0, t), mede(f0, f1, s)], uv, [l, 0, 0], claro * 0.92);
        for (const [v, n, m] of [[y1, CIMA, 1.06], [y0, BAIXO, 0.6]]) sup(L, 1, 1, (s, t) => { const f = mede(f0, f1, t); return [U(s, f), v, f]; }, uv, n, claro * m);
      };
      /** Uma laje quadrada: os lados, o chão por cima e o que se vê por baixo, de 'dentro' até à beira. */
      const laje = (H, y0, y1, dentro, uv, chao) => {
        for (const L of LADO) {
          sup(L, 4, 1, (s, t) => [mede(-H, H, s), mede(y1, y0, t), H], uv, FORA, 1.05); risca(L, -H, H, y0, y0 + 0.35, H);
          sup(L, 4, 1, (s, t) => { const f = mede(dentro, H, t); return [mede(-f, f, s), y0, f]; }, uv, BAIXO, 0.5);
        }
        sup(LADO[0], 6, 6, (s, t) => [mede(-H, H, s), y1, mede(-H, H, t)], (s, t) => nos(uv.q, Math.abs(((s * 3) % 2) - 1), Math.abs(((t * 3) % 2) - 1)), CIMA, chao);
      };
      const pinta = (q4) => Object.assign(de(q4), { q: q4 }), lisa = pinta(LISA), rosada = pinta(ROSADA);
      /** O parapeito com ameias à volta de um terraço. n: quantas de cada lado; canto: há uma em cada canto (onde não há torreão); fresta: cada uma tem a sua. */
      const parapeito = (H, y0, y1, y2, n, grosso, uv, { canto = false, fresta = false } = {}) => {
        for (const L of LADO) {
          pedra(L, -H, H, y0, y1, H - grosso, H, uv, 1, true, 2);
          const passo = (2 * H) / (canto ? n - 0.45 : n), m = passo * 0.275; // canto: a primeira e a última acabam mesmo na esquina
          for (let i = 0; i < n; i++) { const u = canto ? -H + m + i * ((2 * H - 2 * m) / (n - 1)) : -H + (i + 0.5) * passo; pedra(L, u - m, u + m, y1, y2, H - grosso, H, uv, 1.02, true, canto && !i ? -1 : canto && i === n - 1 ? 1 : 0); if (fresta) risca(L, u - 0.3, u + 0.3, mede(y1, y2, 0.2), mede(y1, y2, 0.65), H); }
        }
      };
      /** Janela em bico: moldura de pedra saída da parede e o vidro da pintura ao fundo dela. f: onde está a parede; sai: quanto a moldura sai. */
      const janela = (L, u, y0, w, h, f, vidro, { sai = 1.3, aro = 1.1, peitoril = true } = {}) => {
        const A = bico(w + aro, h + aro * 1.5), B = bico(w, h), C = bico(w * 0.86, h - w * 0.2), fundo = f + 0.2, frente = f + sai;
        for (let i = 1; i < A.length; i++) for (const l of [-1, 1]) {
          const linha = (P, t) => [u + l * mede(P[i - 1][0], P[i][0], t), y0 + mede(P[i - 1][1], P[i][1], t)], n = (P, m) => { const a = P[i][1] - P[i - 1][1], b = P[i - 1][0] - P[i][0], d = Math.hypot(a, b) || 1; return [(m * l * a) / d, (m * b) / d, 0]; };
          sup(L, 1, 1, (s, t) => { const a = linha(A, t), b = linha(B, t); return [mede(a[0], b[0], s), mede(a[1], b[1], s), frente]; }, lisa, FORA, 1.1);
          sup(L, 1, 1, (s, t) => [...linha(A, t), mede(f, frente, s)], lisa, n(A, 1), 0.85); sup(L, 1, 1, (s, t) => [...linha(B, t), mede(fundo, frente, s)], lisa, n(B, -1), 0.55);
          sup(L, 1, 1, (s, t) => { const a = linha(B, t), b = linha(C, t); return [mede(a[0], b[0], s), mede(a[1], b[1], s), fundo + 0.09]; }, INK, FORA, 1, true); // a tinta à roda do vidro
        }
        for (let i = 1; i < B.length; i++) { const p = (s, t) => { const e = mede(B[i - 1][0], B[i][0], t); return [(2 * s - 1) * e, mede(B[i - 1][1], B[i][1], t)]; }; sup(L, 1, 1, (s, t) => { const [a, b] = p(s, t); return [u + a, y0 + b, fundo]; }, (s, t) => { const [a, b] = p(s, t); return nos(vidro, a / (2 * w) + 0.5, 1 - b / h); }, FORA, 1); }
        if (peitoril) pedra(L, u - w - aro * 1.7, u + w + aro * 1.7, y0 - 1.5, y0, f, frente + 0.8, lisa, 1.08);
      };
      /** Um torreão de canto: telhado em bico, beiral, fuste com a sua janela e os anéis por baixo. e: o tamanho; pe: a altura do fundo; roda: para onde olha a janela. */
      const torreao = (X, Z, e, pe, roda) => {
        const L = (p) => p, { meio, telhado: [l0, l1, R, a, b], beiral, fuste, cachorros } = TORREAO, w = (s) => s * VOLTA + roda, N = 20, anel = (s, r, v) => [X + r * e * Math.cos(w(s)), pe + v * e, Z + r * e * Math.sin(w(s))], fora = (s, m = 1, v = 0) => [m * Math.cos(w(s)), v, m * Math.sin(w(s))];
        const cor = (s, r, l, sobe = 0) => { const p = volta(s); return [meio + r * p, l - sobe * Math.sqrt(1 - p * p)]; };
        sup(L, N, 4, (s, t) => anel(s, R * t, mede(a, b, t)), (s, t) => { const p = Math.abs(volta(s)) * 0.6; return [meio - (3 + 32 * t) * p, mede(l0, l1, t) + 4 * t * Math.sqrt(1 - p * p)]; }, (s) => fora(s, 0.84, 0.54), 1.05);
        sup(L, N, 1, (s, t) => anel(s, R, mede(beiral[0], beiral[1], t)), (s, t) => cor(s, 42, mede(630, 639, t), 6), (s) => fora(s)); // o beiral, com os seus dentes pintados
        sup(L, N, 1, (s, t) => anel(s, mede(R, fuste[2], t), beiral[1]), lisa, BAIXO, 0.45);
        sup(L, N, 3, (s, t) => anel(s, fuste[2], mede(fuste[0], fuste[1], t)), (s, t) => cor(s, 34, mede(644, 730, t), 3), (s) => fora(s), (s, t) => mede(0.82, 1, Math.min(1, t * 4)));
        cachorros.forEach(([r, v1, v0, a0, a1], i) => {
          sup(L, N, 1, (s, t) => anel(s, r, mede(v1, v0, t)), (s, t) => cor(s, r * 0.72, mede(a0, a1, t)), (s) => fora(s, 0.95, -0.3), 1 - i * 0.03);
          sup(L, N, 1, (s, t) => anel(s, mede(r, cachorros[i + 1]?.[0] ?? 0, t), v0), lisa, BAIXO, 0.5);
          if (!i) sup(L, N, 1, (s, t) => anel(s, mede(fuste[2], r, t), v1), lisa, CIMA, 1);
        });
      };

      // ---------- a base e a muralha ----------
      const dente = (v) => Math.abs((((v % 2) + 2) % 2) - 1); // vai e volta, para a pintura seguir sem emenda
      for (const { i, f, u0, u1, e0, e1, n, porta } of PANOS) {
        const L = LADO[i], U = (s, d) => mede(u0 - e0 * d, u1 + e1 * d, s), longo = u1 - u0, partes = Math.max(1, Math.round(longo / 16)); // U: ao comprido, d para fora do pano
        sup(L, partes, 2, (s, t) => { const d = mede(RAMPA_SAI[1], RAMPA_SAI[0], t); return [U(s, d), 9 * (1 - t), f + d]; }, (s, t) => nos(RAMPA, dente((s * longo) / 100), t), [0, 0.76, 0.65], (s, t) => mede(1, 0.8, t));
        sup(L, partes, 1, (s, t) => { const d = RAMPA_SAI[1] * t; return [U(s, d), 9, f + d]; }, rosada, CIMA, 0.85); risca(L, u0, u1, 9, 9.4, f);
        for (const [e, u, l] of [[e0, u0, -1], [e1, u1, 1]]) if (e > 0) sup(L, 1, 1, (s, t) => { const d = mede(RAMPA_SAI[1], RAMPA_SAI[0], t); return [u + l * (d - 0.4 * s), 9 * (1 - t) + 0.08, f + d + 0.08]; }, INK, FORA, 1, true); // as arestas da rampa
        // a parede: dois panos espelhados por janela, com ela no meio
        const pano = (a, b, vira) => sup(L, 2, 3, (s, t) => [mede(a, b, s), mede(36, 9, t), f], (s, t) => [mede(190, 236, vira ? 1 - s : s), mede(794, 890, t)], FORA, (s, t) => mede(1, 0.84, t));
        if (porta) { pano(u0, -PORTA + 0.2, false); pano(PORTA - 0.2, u1, true); } else { const m = Math.max(1, 2 * n), v = longo / m; for (let j = 0; j < m; j++) pano(u0 + j * v, u0 + (j + 1) * v, j % 2 > 0); }
        for (let j = 0; j < n; j++) janela(L, u0 + ((j + 0.5) * longo) / n, 13, 2.7, 11.5, f, VIDRO.muralha, { sai: 1, aro: 0.9 });
        // a cornija e o parapeito com ameias
        sup(L, 1, 1, (s, t) => [U(s, 1), mede(37.6, 36, t), f + 1], rosada, FORA, 1.05); risca(L, U(0, 1), U(1, 1), 36, 36.35, f + 1); for (const [v, l, m] of [[36, BAIXO, 0.5], [37.6, CIMA, 1]]) sup(L, 1, 1, (s, t) => [U(s, t), v, f + t], rosada, l, m);
        for (const [d, m, l] of [[0.6, 1, 1], [-1.6, 1, -1]]) sup(L, 1, 1, (s, t) => [U(s, d), mede(40.4, 37.6, t), f + d], rosada, [0, 0, l], m); sup(L, 1, 1, (s, t) => { const d = mede(-1.6, 0.6, t); return [U(s, d), 40.4, f + d]; }, rosada, CIMA, 1.06);
        if (longo > 10) { const N = Math.round(longo / 10.4), passo = longo / N; for (let j = 0; j < N; j++) { const u = u0 + (j + 0.5) * passo; pedra(L, u - passo * 0.275, u + passo * 0.275, 40.4, 45.6, f - 1.6, f + 0.6, rosada, 1.02, true); } }
      }
      for (const [x0, x1, z0, z1] of [[-ESQ, RECUA, -TRAS, RECUA], [-MURO, MURO, RECUA, MURO], [RECUA, MURO, -MURO, RECUA]]) { // o chão do terraço, em três bocados; acaba debaixo do parapeito, para as juntas não aparecerem na beira
        const a = Math.max(1, Math.round((x1 - x0) / 16)), b = Math.max(1, Math.round((z1 - z0) / 16)); sup((p) => p, a, b, (s, t) => [mede(x0, x1, s), 37.6, mede(z0, z1, t)], (s, t) => nos(ROSADA, dente(mede(x0, x1, s) / 32), dente(mede(z0, z1, t) / 32)), CIMA, 0.72);
      }
      for (const [a, b] of CANTOS) torreao(a, b, 0.195, 19, Math.atan2(Math.sign(b), Math.sign(a)));
      // ---------- a entrada: um corpo de pedra aparelhada, com a porta aberta nele ----------
      { const L = LADO[0], F = MURO + 2.6, FUNDO = MURO - 3, y0 = 9, topo = 35.4, w = 5.2, alto = 18.5, B = bico(w, alto), A = bico(w + 2, alto + 3.2), silhar = (u, v) => [mede(533, 587, Math.min(1, Math.abs(u) / PORTA)), mede(934, 773, (v - y0) / (topo - y0))];
        const beira = [...B, [0, topo]];
        for (let i = 1; i < beira.length; i++) for (const l of [-1, 1]) { const p = (s, t) => [l * mede(mede(beira[i - 1][0], beira[i][0], t), PORTA, s), y0 + mede(beira[i - 1][1], i === beira.length - 1 ? topo - y0 : beira[i][1], t)]; sup(L, 2, 1, (s, t) => [...p(s, t), F], (s, t) => silhar(...p(s, t)), FORA); }
        for (const l of [-1, 1]) sup(L, 1, 2, (s, t) => [l * PORTA, mede(topo, y0, t), mede(FUNDO, F, s)], (s, t) => silhar(PORTA * (0.7 + 0.3 * s), mede(topo, y0, t)), [l, 0, 0], 0.9);
        sup(L, 2, 1, (s, t) => [mede(-PORTA, PORTA, s), topo, mede(MURO, F, t)], rosada, CIMA);
        for (let i = 1; i < B.length; i++) {
          for (const l of [-1, 1]) {
            const linha = (P, t) => [l * mede(P[i - 1][0], P[i][0], t), y0 + mede(P[i - 1][1], P[i][1], t)], a = B[i][1] - B[i - 1][1], b = B[i - 1][0] - B[i][0], d = Math.hypot(a, b) || 1, n = [(l * a) / d, b / d, 0];
            sup(L, 1, 1, (s, t) => { const a1 = linha(A, t), b1 = linha(B, t); return [mede(a1[0], b1[0], s), mede(a1[1], b1[1], s), F + 1.1]; }, lisa, FORA, 1.12);
            sup(L, 1, 1, (s, t) => [...linha(A, t), mede(F, F + 1.1, s)], lisa, n, 0.85); sup(L, 1, 3, (s, t) => [...linha(B, s), mede(F + 1.1, FUNDO, t)], lisa, n.map((e) => -e), (s, t) => mede(0.75, 0.3, t));
          }
          const p = (s, t) => [(2 * s - 1) * mede(B[i - 1][0], B[i][0], t), mede(B[i - 1][1], B[i][1], t)];
          sup(L, 1, 1, (s, t) => { const [a, b] = p(s, t); return [a, y0 + b, FUNDO]; }, (s, t) => { const [a, b] = p(s, t); return nos(VAO, a / (2 * w) + 0.5, 1 - b / alto); }, FORA, 0.8);
        }
        sup(L, 1, 1, (s, t) => [mede(-w, w, s), y0 + 0.05, mede(FUNDO, F + 1.1, t)], rosada, CIMA, (s, t) => mede(0.4, 0.9, t));
        for (const l of [-1, 1]) risca(L, l * PORTA - 0.2, l * PORTA + 0.2, y0, topo, F); risca(L, -PORTA, PORTA, topo - 0.4, topo, F);
        for (const l of [-1, 1]) pedra(L, l * (w + 1) - 1.6, l * (w + 1) + 1.6, y0 + alto - 1.5 * w - 0.7, y0 + alto - 1.5 * w + 0.7, F, F + 1.7, lisa, 1.1); // os capitéis
      }

      // ---------- a torre ----------
      const direita = (l) => (l < 540 ? 600 : mede(600, 570, Math.min(1, (l - 540) / 85))); // até que coluna a parede pintada está livre: mais abaixo está o torreão à frente
      const LIMPA = 480;
      LADO.forEach((L, i) => {
        // metade da parede é a pintura; as escorrências do cimo ficam de fora (utilizador): acima da linha LIMPA volta-se para baixo, à pedra lisa; a outra metade é o espelho, e a emenda fica atrás das janelas
        for (const l of [-1, 1]) sup(L, 4, 10, (s, t) => [l * TORRE * s, mede(98, 36, t), TORRE], (s, t) => { const v = mede(386, 750, t), u = mede(528, direita(v), s); const l = v - (u - 528) * 0.24 * (1 - t); if (l >= LIMPA) return [u, l]; const e = 2 * LIMPA - l; return [mede(528, direita(e), s), e]; }, FORA, (s, t) => mede(1, 0.86, Math.max(0, t * 4 - 3)));
        janela(L, 0, 85.5, 3.4, 9.5, TORRE, VIDRO.alta);
        janela(L, 0, 64, 4.6, 14, TORRE, VIDRO.varanda, { sai: 2.4, aro: 1.6, peitoril: false });
        pedra(L, -8.4, 8.4, 61.4, 64, TORRE, TORRE + 5, lisa, 1.1); for (const u of [-5, 5]) for (const [j, f] of [[0, 4.2], [1, 3], [2, 1.7]]) pedra(L, u - 1.9 + j * 0.25, u + 1.9 - j * 0.25, 59.4 - 2 * j, 61.4 - 2 * j, TORRE, TORRE + f, lisa, 0.95);
        if (i) risca(L, -0.4, 0.4, 46, 51, TORRE); else janela(L, 0, 45, 2.9, 7.6, TORRE, VIDRO.baixa);
        // os cunhais: pedras compridas e curtas, com falhas, como na carta
        const PEDRAS = [6, 3.4, 0, 5.4, 3.2, 6.4, 0, 3.6, 5.6, 3, 0, 6, 3.4, 5.2]; for (const l of [-1, 1]) PEDRAS.forEach((m, j) => { if (!m) return; const y0 = 37 + j * 4.3, a = l * (TORRE + 0.5), b = l * (TORRE - m); pedra(L, Math.min(a, b), Math.max(a, b), y0, y0 + 3.9, TORRE, TORRE + 0.5, lisa, 1.03, false, l); });
        // por baixo da varanda: sombra e duas filas de cachorros
        sup(L, 4, 1, (s, t) => [mede(-TORRE, TORRE, s), mede(103, 98, t), TORRE], lisa, FORA, 0.32);
        for (let j = 0; j < 13; j++) { const u = mede(-TORRE - 1.2, TORRE + 1.2, j / 12); pedra(L, u - 1.15, u + 1.15, 98, 100.5, TORRE - 0.5, TORRE + 2.3, lisa, 0.88); pedra(L, u - 1.15, u + 1.15, 100.5, 103, TORRE - 0.5, TORRE + 4.7, lisa, 0.98); }
      });
      laje(VARANDA, 103, 105.6, TORRE, lisa, 0.72); parapeito(VARANDA - 0.3, 105.6, 108.4, 113.4, 8, 2, lisa, { canto: true, fresta: true });

      // ---------- o andar de cima ----------
      for (const L of LADO) {
        for (const l of [-1, 1]) sup(L, 3, 4, (s, t) => [mede(l < 0 ? -CORPO : 0, l < 0 ? 0 : CORPO, s), mede(131, 105.6, t), CORPO], (s, t) => nos(CIMO, l < 0 ? s / 2 : 0.5 + s / 2, t), FORA, (s, t) => mede(1, 0.8, t));
        for (const l of [-1, 1]) risca(L, l * CORPO - 0.18, l * CORPO + 0.18, 105.6, 131, CORPO);
        janela(L, 0, 113.6, 2.9, 9, CORPO, VIDRO.alta);
      }
      laje(CORPO + 0.9, 131, 132.6, CORPO, lisa, 0.92); parapeito(CORPO + 0.6, 132.6, 134.8, 139, 7, 1.8, lisa);
      for (const a of [-1, 1]) for (const b of [-1, 1]) torreao(a * CORPO, b * CORPO, 0.135, 118, Math.atan2(b, a));
    },
  };
})();
