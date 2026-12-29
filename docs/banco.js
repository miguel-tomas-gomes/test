// O banco de madeira do largo da Travessa, maciço, tirado da pintura do utilizador (banco-dados.js, feito por pecas/banco.py). Chama-o praca.js, que o pinta com o programa da rua.
// Medidas em pontos da pintura: w = para a direita de quem o vê de frente, h = altura, q = de trás para a frente. Na pintura, x e y; a vista de lado está em pontos quatro vezes maiores, a contar de (700, 310): ver lado.
window.Banco = (() => {
  const Y0 = 268, LARGO = 690, ATRAS = 48; // Y0: a primeira linha da imagem guardada; LARGO: de pé a pé; ATRAS: quanto as pinhas saem para trás dos pés
  const CHAO = 739, ASSENTO = 159, GROSSO = 27, FRENTE = 240; // o assento: altura, grossura e até onde vem
  const MEIO = 322, PERNA = 17; // o meio de cada perna, a contar do meio do banco, e metade da largura dela
  const mede = (a, b, t) => a + (b - a) * t;
  const lado = (X, Y) => [700 + X / 4, 310 + Y / 4], sitioLado = (X, Y) => [CHAO - 310 - Y / 4, (X - 175) / 4]; // de um ponto da vista de lado: a cor e o sítio [h, q]
  // o braço, na vista de lado: a beira de cima, de trás para a frente, até enrolar no assento
  const BRACO = [[214, 432], [262, 475], [312, 550], [375, 628], [460, 706], [560, 762], [680, 790], [800, 796], [950, 796], [1035, 814], [1096, 858], [1132, 925], [1138, 990], [1120, 1045], [1085, 1076]];
  // cores tiradas da pintura: [x0, y0, x1, y1]
  const TABUA = [106, 441, 602, 467], FRISO = [48, 577, 660, 592], CLARO = [15, 508, 26, 552], PE = [[...lado(955, 1612)], [...lado(1112, 1698)]].flat(), MOLDURA = [[...lado(965, 1545)], [...lado(1105, 1590)]].flat();
  const FUSTE = [[...lado(962, 1215)], [...lado(1108, 1520)]].flat(), TOPO = [[...lado(338, 1102)], [...lado(1118, 1180)]].flat(), PAINEL = [[...lado(400, 1204)], [...lado(930, 1566)]].flat();

  /** Triângulos de um polígono simples [[a, b]...]: lista de trios de índices. */
  function recorta(p) {
    const i = p.map((_, k) => k), area = (a, b, c) => (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]), saem = [];
    let s = 0; p.forEach((a, k) => { const b = p[(k + 1) % p.length]; s += a[0] * b[1] - a[1] * b[0]; }); s = Math.sign(s);
    while (i.length > 3) {
      const k = i.findIndex((_, j) => { const n = i.length, [a, b, c] = [i[(j + n - 1) % n], i[j], i[(j + 1) % n]]; return area(p[a], p[b], p[c]) * s > 0 && !i.some((m) => m !== a && m !== b && m !== c && [[a, b], [b, c], [c, a]].every(([u, v]) => area(p[u], p[v], p[m]) * s >= 0)); });
      if (k < 0) throw new Error('banco: contorno que se cruza'); const n = i.length; saem.push([i[(k + n - 1) % n], i[k], i[(k + 1) % n]]); i.splice(k, 1);
    }
    saem.push(i); return saem;
  }

  /** Monta o banco. x, z: o meio dele junto à parede; largo: de pé a pé, em passos; frente: [x, z], para onde está virado. poe(x, y, z, u, v, claridade): um vértice, três a três os triângulos. */
  function monta({ x, z, largo, frente: [fx, fz] }, poe) {
    const k = largo / LARGO, { costas, pinha } = PecasBanco;
    const v = ([w, h, q], [cx, cy], l) => { const f = (q + ATRAS) * k; poe(x + fx * f + fz * w * k, h * k, z + fz * f - fx * w * k, cx / 1024, (cy - Y0) / 512, l * mede(0.72, 1, Math.min(1, h / 110))); }; // mais escuro ao pé do chão
    const face = (a, b, c, d, [x0, y0, x1, y1], l) => { const P = [[a, [x0, y1]], [b, [x1, y1]], [c, [x1, y0]], [d, [x0, y0]]]; for (const i of [0, 1, 2, 0, 2, 3]) v(...P[i], l); }; // a, b: em baixo; c, d: em cima
    /** Um tronco de quatro faces, entre dois retângulos [w0, w1, q0, q1] a duas alturas. */
    const pau = (r, h0, s, h1, cor, { corLado = cor, cima, baixo, claro = 1 } = {}) => {
      const [a, b, c, d] = [[r[0], h0, r[3]], [r[1], h0, r[3]], [r[1], h0, r[2]], [r[0], h0, r[2]]], [e, f, g, i] = [[s[0], h1, s[3]], [s[1], h1, s[3]], [s[1], h1, s[2]], [s[0], h1, s[2]]];
      face(a, b, f, e, cor, claro); face(b, c, g, f, corLado, 0.86 * claro); face(d, a, e, i, corLado, 0.86 * claro); face(c, d, i, g, cor, 0.6 * claro);
      if (cima) face(e, f, g, i, cima, 1.05 * claro); if (baixo) face(d, c, b, a, baixo, 0.45);
    };
    /** Um recorte da vista de lado, com a grossura de w0 a w1. fecha: que lados do contorno levam beira. */
    const chapa = (pts, w0, w1, beira) => {
      const s = pts.map(([X, Y]) => sitioLado(X, Y)), c = pts.map(([X, Y]) => lado(X, Y));
      for (const t of recorta(pts)) for (const w of [w0, w1]) for (const i of t) v([w, ...s[i]], c[i], 0.95);
      pts.forEach((_, i) => { const j = (i + 1) % pts.length, b = beira(i); if (b) face([w0, ...s[i]], [w1, ...s[i]], [w1, ...s[j]], [w0, ...s[j]], ...b); });
    };

    // assento, com a tábua da frente
    const A0 = MEIO + PERNA + 1.5, B0 = MEIO - PERNA; pau([-B0, B0, 12, 34], ASSENTO - GROSSO, [-B0, B0, 12, 34], ASSENTO, FRISO, { cima: TABUA, baixo: TABUA }); // o que entra por baixo das costas
    pau([-A0, A0, 34, FRENTE], ASSENTO - GROSSO, [-A0, A0, 34, FRENTE], ASSENTO, FRISO, { corLado: TOPO, cima: TABUA, baixo: TABUA });

    // costas: a tábua inclinada, com a beira de cima recortada pela pintura
    const W = MEIO - PERNA + 2, alt = (y) => ASSENTO + (560 - y) * 0.92, recua = (h) => 29 - (h - ASSENTO) * 0.19, X = (px) => mede(-W, W, (px - 106) / 496), pt = (px, y, t) => { const h = alt(y); return [X(px), h, recua(h) - t]; };
    for (let i = 1; i < costas.length; i++) {
      const [[xa, ya], [xb, yb]] = [costas[i - 1], costas[i]];
      for (const [t, l] of [[0, 1], [14, 0.6]]) for (const [px, y] of [[xa, 558], [xb, 558], [xb, yb], [xa, 558], [xb, yb], [xa, ya]]) v(pt(px, y, t), [px, y], l);
      face(pt(xa, ya, 0), pt(xb, yb, 0), pt(xb, yb, 14), pt(xa, ya, 14), [xa, Math.max(ya, yb) + 6, xb, Math.max(ya, yb) + 9], 1.05);
    }

    for (const m of [-MEIO, MEIO]) {
      const r = (q0, q1, a = PERNA) => [m - a, m + a, q0, q1];
      // pés e pernas
      for (const [q0, q1] of [[10, 51], [194, 238]]) {
        pau(r(q0 - 8, q1 + 8, PERNA + 7), 0, r(q0 - 8, q1 + 8, PERNA + 7), 30, PE); pau(r(q0 - 8, q1 + 8, PERNA + 7), 30, r(q0 - 5, q1 + 5, PERNA + 4), 38, MOLDURA, { claro: 1.05 }); pau(r(q0 - 5, q1 + 5, PERNA + 4), 38, r(q0, q1), 46, MOLDURA);
        pau(r(q0, q1), 46, r(q0, q1), q0 < 100 ? ASSENTO : ASSENTO - GROSSO, FUSTE);
      }
      pau(r(51, 194, 5), 36, r(51, 194, 5), ASSENTO - GROSSO, FUSTE, { corLado: PAINEL, baixo: TABUA }); // as tábuas entre as pernas
      pau(r(10, 38, 15), ASSENTO, r(-28, 4, 15), 339, FUSTE); // o poste, inclinado para trás
      // a pinha: torneada pelo contorno da pintura, que se repete nos quatro lados
      const N = 24, volta = (i, j) => { const a = ((i % N) / N) * 2 * Math.PI, [y, raio] = pinha[j]; return [m + raio * Math.sin(a), 339 + (368 - y) * 0.95, -12 + raio * Math.cos(a)]; };
      for (let j = 1; j < pinha.length; j++) for (let i = 0; i < N; i++) {
        const cor = (c, n) => { const t = (((c + 3) % 6) + (c === i + 1 && (c + 3) % 6 === 0 ? 6 : 0)) / 3 - 1; return [88.5 + t * (pinha[n][1] - 2), pinha[n][0]]; }, l = 0.86 + 0.14 * Math.cos(((i + 0.5) / N) * 2 * Math.PI);
        for (const [c, n] of [[i, j], [i + 1, j], [i + 1, j - 1], [i, j], [i + 1, j - 1], [i, j - 1]]) v(volta(c, n), cor(c, n), l);
      }
      { const y = 339; for (let i = 0; i < N; i++) { const o = pinha.length - 1; for (const p of [volta(i, o), volta(i + 1, o), [m, y, -12]]) v(p, [88, 366], 0.5); } } // o fundo dela
      // o braço: o painel lavrado e, por cima, o corrimão, mais largo, que enrola à frente
      const n = BRACO.length, dentro = BRACO.map(([a, b], i) => { const [p, q] = [BRACO[Math.max(0, i - 1)], BRACO[Math.min(n - 1, i + 1)]], dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy); return [a - (dy / d) * 36, b + (dx / d) * 36]; });
      dentro[0] = [212, 482]; dentro[n - 1] = [1068, 1050];
      chapa([...dentro, [1060, 1078], [334, 1078]], m - 9, m + 9, () => null);
      chapa([...BRACO, ...dentro.slice().reverse()], m - 15, m + 15, (i) => (i < n - 1 ? [[CLARO[0], mede(CLARO[1], CLARO[3], (i + 1) / n), CLARO[2], mede(CLARO[1], CLARO[3], i / n)], mede(1.05, 0.8, Math.max(0, i - 8) / 6)] : i === 2 * n - 1 ? null : [CLARO, 0.5]));
    }
  }
  return { monta };
})();
