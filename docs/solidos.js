// Colunas, pilhas de livros, escadas, escudos, bandeiras, braseiros, lanças, candelabros, lustres, globos, leitoris, estandartes, armaduras e a esfera armilar em 3D: servem à biblioteca e ao castelo. As cores são as das próprias pinturas (biblioteca-pecas.js e castelo-pecas.js).
// Aqui só se decide a forma, como em bau-chao.js; a luz é de quem chama. Todas as medidas são em pontos da pintura.
// face(nu, nv, P, uv, n, claro): uma superfície às fatias, tudo com s, t de 0 a 1; uv: ponto da pintura; n: para onde está virada; claro: quanta luz lhe chega
window.Solidos = (() => {
  const mede = (a, b, t) => a + (b - a) * t, sempre = (k) => () => k;
  const vaivem = (s) => (s < 0.25 ? 4 * s : s < 0.75 ? 2 - 4 * s : 4 * s - 4); // a pintura vai e volta à roda, sem emenda
  // perfil: [linha, raio, curva], de cima para baixo, pela beira da pintura. curva: quanto a mesma linha desce a meio, porque as argolas estão pintadas em arco
  const COLUNAS = {
    castelo: { meio: 112, alto: 760, de: 24, ate: 728, perfil: [[24, 106, -9], [36, 112, -10], [60, 112, -10], [70, 105, -10], [76, 94, -10], [88, 90, -11], [96, 79, -11], [104, 73, -8], [630, 73, 18], [640, 76, 20], [650, 88, 20], [664, 94, 20], [680, 95, 20], [690, 104, 20], [712, 105, 20], [728, 101, 18]] },
    biblioteca: { meio: 98, alto: 760, de: 0, ate: 736, laje: [30, 96, [6, 190]], perfil: [[31, 88, 0], [54, 88, 0], [66, 71, 0], [80, 61, 3], [90, 61, 8], [98, 68, 10], [112, 70, 10], [120, 60, 12], [634, 60, 14], [642, 66, 14], [656, 79, 14], [672, 77, 14], [688, 88, 14], [736, 88, 10]] }, // laje: a tábua quadrada do cimo
  };
  // livros: cada bocado da pintura pelos seus quatro cantos, a começar em cima à esquerda e à roda
  const LOMBO = {
    ocre: [[32, 22], [160, 14], [162, 50], [32, 50]], castanho: [[14, 65], [172, 65], [172, 99], [18, 97]], claro: [[16, 153], [236, 163], [236, 189], [16, 173]],
    verde: [[97, 205], [262, 200], [262, 220], [100, 239]], vermelho: [[84, 293], [300, 282], [300, 307], [86, 327]],
  };
  const CAPA = {
    ocre: [[60, 28], [150, 24], [150, 46], [60, 46]], castanho: [[58, 72], [88, 72], [90, 94], [58, 94]], claro: [[60, 160], [200, 166], [200, 180], [60, 172]],
    verde: [[156, 202], [208, 202], [208, 224], [156, 228]], vermelho: [[200, 292], [256, 288], [256, 302], [200, 308]],
  };
  const FOLHAS = [[[34, 119], [160, 125], [160, 146], [34, 137]], [[112, 252], [284, 238], [282, 255], [112, 279]], [[184, 20], [274, 26], [272, 52], [186, 46]]];
  // de baixo para cima: cor, grossura, quanto roda, desvio, e se a lombada fica do outro lado
  const PILHA = [['vermelho', 53, 0.05, 0, 0, 0], ['ocre', 46, -0.1, 4, -3, 1], ['verde', 48, 0.13, -3, 2, 0], ['claro', 42, -0.16, 5, 0, 0], ['castanho', 46, 0.04, -4, -2, 1], ['castanho', 49, 0.1, -7, 1, 0], ['ocre', 47, -0.07, 3, 3, 0]];
  const LIVRO = { L: 226, D: 158, capa: 5, mete: 6, redondo: 7 }; // comprido, fundo, grossura da capa, quanto as folhas ficam para dentro dela, e quanto a lombada sai
  // o que se encosta à parede (escadas e escudos): cada ponto é [coluna, linha, quanto sai], em pontos da pintura; a luz vai pela inclinação da própria superfície, sempre virada para fora de 'dentro'
  // em(coluna, linha, sai): o sítio no mundo; vira([direita, cima, fora]): a mesma direção no mundo
  function casca(face, em, vira, nu, nv, P, uv, claro, dentro) {
    const n = (s, t0) => { const t = Math.max(0.05, Math.min(0.95, t0)); // no meio exato de um disco não há inclinação que se meça
      const E = 0.02, [a, b, c, d] = [P(s - E, t), P(s + E, t), P(s, t - E), P(s, t + E)], u = [0, 1, 2].map((i) => b[i] - a[i]), v = [0, 1, 2].map((i) => d[i] - c[i]);
      let k = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const m = Math.hypot(...k) || 1, p = P(s, t), q = dentro(s, t);
      if (k[0] * (p[0] - q[0]) + k[1] * (p[1] - q[1]) + k[2] * (p[2] - q[2]) < 0) k = k.map((e) => -e);
      return vira([k[0] / m, -k[1] / m, k[2] / m]);
    };
    face(nu, nv, (s, t) => em(...P(s, t)), uv, n, claro);
  }
  // escada (pintura de 303 por 620): o meio de cada perna em cada linha; os bocados de perna entre degraus, com as linhas limpas da pintura; os degraus: linhas e colunas
  const ESCADA = {
    pernas: [[[0, 87], [100, 75], [250, 65], [420, 45], [560, 29], [620, 18]], [[0, 230], [100, 238], [250, 248], [420, 258], [560, 272], [620, 290]]],
    bocados: [[4, 60, 10, 38], [60, 188, 86, 164], [188, 339, 216, 314], [339, 498, 366, 474], [498, 620, 526, 592]],
    degraus: [[46, 76, 56, 260], [173, 204, 44, 267], [325, 355, 30, 277], [483, 514, 12, 293]], grossa: 11, deg: [-6, 14],
  };
  // escudo (pintura de 350 por 380). espadas: o cimo do punho, a ponta e as pontas da guarda; disco: o meio, o raio, e [raio, quanto sai] da beira para o meio
  const ESCUDO = { espadas: [[[335, 15], [2, 377], [240, 42], [319, 117]], [[22, 14], [346, 378], [118, 43], [36, 118]]], disco: [179, 194.5, 121, 124], perfil: [[0.8, 3], [0.97, 14], [1, 20], [0.985, 26], [0.96, 29], [0.81, 29], [0.77, 25]], bojo: 20 }; // bojo: quanto o meio sai para lá da moldura
  const nos = (q, s, t) => [0, 1].map((i) => mede(mede(q[0][i], q[1][i], s), mede(q[3][i], q[2][i], s), t));
  // ---------- peças torneadas, canos e aros (candelabro, lustre, globo, leitoril, esfera armilar) ----------
  const VOLTA = 2 * Math.PI, unir = (v) => { const m = Math.hypot(...v) || 1; return v.map((k) => k / m); }, cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  // torneado: perfil de cima para baixo, [linha, raio, linha na pintura, raio na pintura, curva]; o que falta é igual ao que se vê. em(linha): a altura no mundo; cx: o meio na pintura
  function torno(face, nu, x, z, k, em, cx, perfil, claro = 1, pinta) {
    const w = (s) => s * VOLTA;
    for (let i = 1; i < perfil.length; i++) {
      const [l0, r0, p0 = l0, q0 = r0, c0 = 0] = perfil[i - 1], [l1, r1, p1 = l1, q1 = r1, c1 = 0] = perfil[i], cai = em(l0) - em(l1), abre = (r1 - r0) * k, m = Math.hypot(cai, abre); if (m < 1e-7) continue;
      face(nu, 1, (s, t) => { const r = mede(r0, r1, t) * k; return [x + r * Math.cos(w(s)), em(mede(l0, l1, t)), z + r * Math.sin(w(s))]; },
        pinta || ((s, t) => { const q = 0.86 * vaivem(s); return [cx + mede(q0, q1, t) * q, mede(p0, p1, t) + mede(c0, c1, t) * Math.sqrt(1 - q * q)]; }),
        (s) => [(cai / m) * Math.cos(w(s)), abre / m, (cai / m) * Math.sin(w(s))], sempre(claro));
    }
  }
  // cano redondo ao longo de C(t), que não sai do plano a que B é perpendicular. raio: um número, ou raio(t)
  function cano(face, nu, nv, C, B, raio, uv, claro = 1) {
    const N = (t) => { const a = C(Math.max(0, t - 0.01)), b = C(Math.min(1, t + 0.01)); return unir(cruz(b.map((k, i) => k - a[i]), B)); }, n = (s, t) => { const e = N(t), c = Math.cos(s * VOLTA), d = Math.sin(s * VOLTA); return e.map((k, i) => k * c + B[i] * d); };
    face(nu, nv, (s, t) => { const p = C(t), e = n(s, t); return p.map((k, i) => k + e[i] * (typeof raio === 'function' ? raio(t) : raio)); }, uv, n, sempre(claro));
  }
  // aro de tábua: U e V são os eixos do seu plano; r0 e r1, por dentro e por fora; meia: meia largura. fita: a pintura das faces redondas; lado: a das duas faces lisas
  function aro(face, nu, [x, y, z], U, V, r0, r1, meia, fita, lado) {
    const B = cruz(U, V), raia = (s) => U.map((k, i) => k * Math.cos(s * VOLTA) + V[i] * Math.sin(s * VOLTA)), P = (s, r, b) => { const e = raia(s); return [x + e[0] * r + B[0] * b, y + e[1] * r + B[1] * b, z + e[2] * r + B[2] * b]; };
    face(nu, 1, (s, t) => P(s, r1, mede(meia, -meia, t)), fita, (s) => raia(s), sempre(1));
    face(nu, 1, (s, t) => P(s, r0, mede(meia, -meia, t)), fita, (s) => raia(s).map((k) => -k), sempre(0.72));
    for (const e of [1, -1]) face(nu, 1, (s, t) => P(s, mede(r1, r0, t), e * meia), lado, sempre(B.map((k) => k * e)), sempre(0.92));
  }
  // folha: do pé [raio, linha] à ponta, virada para o ângulo a, de meia largura 'larga'
  function folha(face, x, z, k, em, a, [r0, l0], [r1, l1], larga, uv) {
    const c = Math.cos(a), e = Math.sin(a);
    face(2, 4, (s, t) => { const q = s * 2 - 1, w = larga * Math.sin(Math.PI * (0.25 + 0.75 * t)) * q, r = mede(r0, r1, t ** 1.6) + 5 * Math.sin(Math.PI * t) - 5 * q * q * (1 - t); return [x + (r * c - w * e) * k, em(mede(l0, l1, t)), z + (r * e + w * c) * k]; }, uv, (s) => unir([c - (s * 2 - 1) * 0.5 * e, 0.2, e + (s * 2 - 1) * 0.5 * c]), sempre(1));
  }
  // a Terra do globo pintado; frente: o ângulo para que fica virado o meio do mapa. Do outro lado o mapa repete-se ao espelho
  function terra(face, x, y, z, raio, frente) {
    const EMENDA = 0.055, alturas = [EMENDA]; for (let i = 0; i <= 14; i++) alturas.push(-Math.cos((i * Math.PI) / 14)); alturas.sort((a, b) => a - b); // de -1 (norte) a 1
    const larga = (l) => 103 * Math.sqrt(Math.max(0, 1 - ((l - 124) / 107) ** 2)), w = (s) => frente + s * VOLTA;
    for (let i = 1; i < alturas.length; i++) {
      const a0 = alturas[i - 1], a1 = alturas[i], A = (t) => mede(a0, a1, t), r = (t) => Math.sqrt(Math.max(0, 1 - A(t) ** 2)), p = (a) => (a0 < EMENDA - 1e-6 ? Math.max(20, 124 + 108 * a) : mede(161, 228, (a - EMENDA) / (1 - EMENDA))); // o aro pintado à frente do mapa salta-se: a emenda fica atrás do aro verdadeiro
      face(28, 1, (s, t) => [x + raio * r(t) * Math.cos(w(s)), y - raio * A(t), z + raio * r(t) * Math.sin(w(s))], (s, t) => [155 - larga(p(A(t))) * vaivem(s), p(A(t)), 'globo'], (s, t) => [r(t) * Math.cos(w(s)), -A(t), r(t) * Math.sin(w(s))], sempre(1));
    }
  }
  // bola lisa, com a pintura 'perola' (feita em biblioteca.js, 128 por 128): vai e volta à roda, sem emenda
  function bola(face, x, y, z, raio) {
    const N = 16; for (let i = 0; i < N; i++) { const a = (t) => ((i + t) / N) * Math.PI, em = (s, t) => [Math.sin(a(t)) * Math.cos(s * VOLTA), Math.cos(a(t)), Math.sin(a(t)) * Math.sin(s * VOLTA)]; face(32, 1, (s, t) => { const n = em(s, t); return [x + raio * n[0], y + raio * n[1], z + raio * n[2]]; }, (s, t) => [64 + 58 * vaivem(s), 6 + (116 * a(t)) / Math.PI, 'perola'], em, sempre(1)); }
  }
  const curva4 = (a, b, c, d) => (t) => [0, 1].map((i) => { const u = 1 - t; return u * u * u * a[i] + 3 * u * u * t * b[i] + 3 * u * t * t * c[i] + t * t * t * d[i]; });
  const nada = () => {};
  const passa = (L, v) => { const i = Math.max(1, Math.min(L.length - 1, L.findIndex((p) => p[0] >= v) + (v > L[L.length - 1][0] ? L.length : 0))), [a, b] = [L[i - 1], L[i]]; return mede(a[1], b[1], Math.max(0, Math.min(1, (v - a[0]) / (b[0] - a[0])))); }; // entre os pontos [onde, quanto] de L
  // bandeira do castelo (pintura de 223 por 700): as beiras do pano, por linhas, e o cimo e a bainha, da esquerda (0) à direita (1), sempre por dentro da tinta
  const BANDEIRA = { esq: [[53, 58], [540, 58], [600, 61], [652, 54]], dir: [[53, 177], [100, 173], [380, 171], [480, 168], [600, 170], [652, 181]], cima: [[0, 54], [0.2, 62], [0.45, 68], [0.75, 64], [1, 54]], baixo: [[0, 652], [0.1, 647], [0.22, 646], [0.5, 657], [0.8, 648], [0.92, 648], [1, 652]] };
  // lanças (pintura de 354 por 460), cada uma com as suas cores: coluna da haste; ponta, meio e pé do ferro [linha, coluna]; o anel e a haste, de linha a linha
  const LANCAS = [[113, [26, 118], [95, 114], [120, 112], [122, 136], [140, 395]], [153, [35, 155], [98, 155], [117, 154], [118, 133], [134, 388]], [198, [5, 199], [88, 200], [108, 198], [110, 123], [126, 380]], [242, [3, 245], [72, 244], [98, 243], [101, 116], [118, 372]]];
  // armadura (pintura de 327 por 760, já com o bloco de pedra). Cada linha: [linha, meio, meia largura, quanto sai à frente, e atrás, quanto a frente desce, meia largura da pintura à esquerda e à direita]
  const ARMADURA = {
    meio: 172,
    elmo: [[61, 172, 0.5, 0.5, 0.5, 0, 0.3, 0.3], [66, 172, 5, 5, 5, 0, 1, 1], [75, 172, 14, 15, 15, 0, 6, 6], [86, 172, 25, 27, 26, 0, 17, 17], [100, 172, 34, 37, 35, 0, 28, 28], [116, 172, 39, 43, 39, 0, 33, 33], [131, 172, 42, 47, 41, -3, 36, 36], [139, 172, 44, 50, 42, -4, 37, 37], [149, 172, 43, 49, 41, 0, 36, 36], [155, 172, 37, 45, 38, 0, 31, 31], [176, 172, 35, 44, 37, 6, 30, 30], [196, 172, 34, 43, 36, 22, 28, 28], [197, 172, 24, 30, 26, 16, 20, 20]],
    gola: [[197, 172, 43, 35, 36, 6, 36, 36], [214, 172, 49, 42, 41, 8, 42, 42], [232, 172, 47, 44, 42, 10, 40, 40]],
    peito: [[211, 172, 40, 24, 26, 0, 34, 34], [217, 172, 62, 34, 36, 0, 54, 54], [228, 172, 77, 44, 44, 0, 64, 66], [250, 172, 86, 55, 50, 0, 68, 70], [285, 172, 88, 63, 52, 0, 68, 72], [312, 172, 84, 63, 50, 0, 68, 72], [330, 172, 79, 59, 47, 0, 66, 72], [352, 172, 75, 55, 45, 0, 66, 70], [382, 172, 70, 51, 43, 0, 62, 64], [411, 172, 68, 49, 42, 0, 60, 58], [418, 172, 76, 56, 48, 2, 64, 64], [438, 172, 81, 61, 53, 4, 68, 68], [444, 172, 66, 48, 42, 4, 58, 58]],
    ombro: [[206, 254, 1, 1, 1], [213, 257, 9, 13, 13, 0, 4, 3], [224, 264, 17, 23, 23, 0, 10, 8], [240, 274, 26, 32, 31, 0, 20, 17], [254, 282, 32, 36, 35, 0, 26, 23], [264, 284, 35, 37, 36, 0, 28, 26], [274, 281, 30, 32, 31], [279, 285, 25, 28, 27], [294, 292, 28, 29, 28], [299, 289, 21, 23, 22, 0, 16, 14]],
    braco: [[296, 286, 19, 20, 20], [314, 286, 20, 21, 21], [328, 287, 23, 23, 23], [331, 287, 19, 20, 20], [347, 286, 20, 20, 20], [351, 282, 21, 21, 21], [375, 281, 19, 20, 20], [396, 281, 19, 20, 20], [401, 292, 31, 27, 27], [411, 290, 28, 26, 26], [417, 290, 24, 24, 24], [445, 290, 23, 23, 23], [480, 287, 20, 20, 20], [501, 285, 20, 19, 19], [506, 288, 28, 25, 25], [516, 291, 28, 25, 25], [521, 288, 21, 19, 19]],
    mao: [[517, 284, 17, 13, 13], [532, 285, 20, 14, 14], [548, 286, 20, 14, 14], [562, 287, 18, 12, 12], [580, 284, 15, 10, 10], [591, 279, 9, 7, 7], [596, 278, 1, 1, 1]],
    punho: [[322, 74, 5, 5, 5], [329, 74, 16, 15, 15], [342, 73, 22, 20, 20], [362, 72, 23, 21, 21], [380, 71, 20, 18, 18], [390, 71, 10, 10, 10], [394, 71, 1, 1, 1]],
    ferro: [[2, 72.5, 0.5, 0.4, 0.4], [30, 72, 7, 3, 3, 0, 4, 4], [62, 71, 13, 5, 5, 0, 9, 9], [100, 70, 20, 7, 7, 0, 16, 16], [120, 70, 23, 7, 7, 0, 18, 18], [138, 71, 9, 6, 6, 0, 6, 6], [146, 72, 6, 6, 6, 0, 4, 4]],
    haste: [[145, 72, 8, 8, 8], [152, 72, 16, 16, 16, 0, 12, 12], [159, 72, 9, 9, 9], [186, 72, 8, 8, 8], [203, 72, 9, 9, 9, 0, 5, 5], [206, 73, 6.5, 6.5, 6.5, 0, 3.5, 3.5], [330, 73, 6.5, 6.5, 6.5, 0, 3.5, 3.5], [500, 73.5, 6.5, 6.5, 6.5, 0, 3.5, 3.5], [757, 75, 6.5, 6.5, 6.5, 0, 3.5, 3.5]],
    lanca: 78, // quanto a lança, e a mão que a segura, estão à frente do corpo
    abas: [[[92, 452], [126, 450], [113, 546], [87, 528]], [[214, 452], [254, 456], [250, 542], [236, 548]]], // as chapas das ancas, na pintura
    bloco: [82, 262, 560, 757, 62], // de coluna a coluna, de linha a linha, e meia fundura
  };
  return {
    /** x, z: o meio; h: a altura que a pintura teria (760 pontos). */
    coluna(qual, { x, z, h }, face) {
      const { meio, alto, de, ate, perfil, laje } = COLUNAS[qual], k = h / alto, Y = (l) => (h * (ate - l)) / (ate - de), DENTRO = 0.88; // DENTRO: a beira da pintura é tinta, não se usa
      for (let i = 1; i < perfil.length; i++) {
        const [l0, r0, c0] = perfil[i - 1], [l1, r1, c1] = perfil[i], m = Math.hypot((r0 - r1) * k, Y(l0) - Y(l1)), sobe = ((r1 - r0) * k) / m, fora = (Y(l0) - Y(l1)) / m;
        const w = (s) => s * 2 * Math.PI;
        face(32, l1 - l0 > 100 ? 12 : 1, (s, t) => { const r = mede(r0, r1, t) * k; return [x + r * Math.cos(w(s)), Y(mede(l0, l1, t)), z + r * Math.sin(w(s))]; },
          (s, t) => { const q = DENTRO * vaivem(s); return [meio + mede(r0, r1, t) * q, mede(l0, l1, t) + mede(c0, c1, t) * Math.sqrt(1 - q * q)]; },
          (s) => [fora * Math.cos(w(s)), sobe, fora * Math.sin(w(s))], (s, t) => mede(0.72, 1, Math.min(1, Y(mede(l0, l1, t)) / 0.06)));
      }
      if (!laje) return;
      const [l, r, [u0, u1]] = laje, R = r * k;
      for (const [a, b] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) face(2, 1, (s, t) => { const e = mede(-R, R, s); return [x + a * R - b * e, Y(l * t), z + b * R + a * e]; }, (s, t) => [mede(u0, u1, s), mede(6, 26, t)], sempre([a, 0, b]), sempre(1));
      face(1, 1, (s, t) => [x + mede(-R, R, s), Y(l), z + mede(-R, R, t)], (s) => [mede(u0, u1, s), 24], sempre([0, -1, 0]), sempre(0.55)); // por baixo
    },
    /** Uma armadura vazia, com a lança, num bloco de pedra: elmo, gola, peito, abas, braços e mãos, cada um maciço. A pintura só a mostra de frente: as costas repetem-na, sem a viseira. vira: em radianos, para que lado olha. */
    armadura({ x, z, h, vira = 0 }, face) {
      const k = h / 760, c = Math.cos(vira), e = Math.sin(vira), A = ARMADURA, M = A.meio, [b0, b1, l0, l1, F] = A.bloco;
      const em = ([p, l, v]) => [x + ((p - 163.5) * e + v * c) * k, (l1 - l) * k, z + (v * e - (p - 163.5) * c) * k], para = ([p, y, v]) => [p * e + v * c, y, v * e - p * c]; // ponto: [coluna, linha, quanto sai para a frente]
      // pele: s à roda e t para baixo; a luz vai pela inclinação da própria superfície. lado: -1 quando se vê por dentro ou ao espelho
      const pele = (nu, nv, P, uv, claro = 1, lado = 1) => face(nu, nv, (s, t) => em(P(s, t)), uv, (s, t0) => {
        const E = 0.3 / nv, t = Math.max(E, Math.min(1 - E, t0)), [f, g, i, j] = [P(s - 0.02, t), P(s + 0.02, t), P(s, t - E), P(s, t + E)], n = unir(cruz(j.map((q, m) => q - i[m]), g.map((q, m) => q - f[m])));
        return para([n[0] * lado, -n[1] * lado, n[2] * lado]);
      }, sempre(claro));
      const linha = (L, t) => { const q = t * (L.length - 1), i = Math.max(0, Math.min(L.length - 2, Math.floor(q))), a = L[i], b = L[i + 1], u = q - i; return [0, 1, 2, 3, 4, 5, 6, 7].map((m) => { const de = (r) => r[m] ?? (m === 5 ? 0 : 0.8 * r[2]); return mede(de(a), de(b), u); }); };
      // forma: um corpo à volta de um eixo ao alto. quina: a aresta a meio da frente; chata: de arestas vivas, como uma lâmina; costas(cos, linha): a pintura do lado de trás; espelho: do outro lado do corpo
      const forma = (L, { nu = 16, sai = 0, quina = 0, chata = false, costas, espelho = false } = {}) => {
        const nv = L.length - 1; for (const [s0, s1, n] of [[0, 0.5, nu / 2], [0.5, 0.75, nu / 4], [0.75, 1, nu / 4]]) {
          const w = (s) => mede(s0, s1, s) * VOLTA;
          pele(n, nv, (s, t) => { const [l, m, r, f, a, d] = linha(L, t), C = Math.cos(w(s)), S = Math.sin(w(s)), p = m + r * C, R = S > 0 ? f : a; return [espelho ? 2 * M - p : p, l + d * Math.max(0, S) ** 1.5, sai + (chata ? Math.sign(S) * R * (1 - Math.abs(C)) : R * S + (S > 0 ? Math.min(quina, r / 4) * Math.max(0, 1 - Math.abs(C) * 3) : 0))]; },
            (s, t) => { const [l, m, , , , d, q0, q1] = linha(L, t), C = Math.cos(w(s)), S = Math.sin(w(s)), y = l + d * Math.max(0, S) ** 1.5; return s0 && costas ? costas(C, y, s0 === 0.5 ? -1 : 1) : [m + (C < 0 ? q0 : q1) * C, y]; }, 1, espelho ? -1 : 1);
        }
      };
      // membro: um cano de D a B, com [onde, raio]; a pintura é a do braço que se vê inteiro, da linha u0 à u1
      const membro = (D, B, L, u0, u1, cx = 288, meia = 14, nu = 12) => {
        const d = unir(B.map((q, i) => q - D[i])), U = unir(cruz(d, Math.abs(d[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0])), V = cruz(U, d), em1 = (t) => { const q = t * (L.length - 1), i = Math.max(0, Math.min(L.length - 2, Math.floor(q))); return [mede(L[i][0], L[i + 1][0], q - i), mede(L[i][1], L[i + 1][1], q - i)]; };
        pele(nu, L.length - 1, (s, t) => { const [o, r] = em1(t), C = r * Math.cos(s * VOLTA), S = r * Math.sin(s * VOLTA); return D.map((q, i) => mede(q, B[i], o) + U[i] * C + V[i] * S); }, (s, t) => [cx + meia * Math.cos(s * VOLTA), mede(u0, u1, em1(t)[0])]);
      };
      // aba: uma chapa curva com grossura, do ângulo a0 ao a1 à volta das ancas, até à linha fim(s)
      const aba = (a0, a1, [r0, f0], [r1, f1], fim, uv, claro = 1) => {
        const P = (s, t, g) => { const w = mede(a0, a1, s) * Math.PI / 180; return [M + (mede(r0, r1, t) - g) * Math.cos(w), mede(440, fim(s), t), (mede(f0, f1, t) - g) * Math.sin(w)]; }, G = 5;
        pele(6, 3, (s, t) => P(s, t, 0), uv, claro); pele(6, 3, (s, t) => P(s, t, G), uv, 0.5 * claro, -1);
        for (const [s, lado] of [[1, 1], [0, -1]]) pele(1, 3, (g, t) => P(s, t, G * g), (g, t) => uv(s, t), 0.8 * claro, lado);
        pele(6, 1, (s, g) => P(s, 1, G * g), (s) => uv(s, 1), 0.6 * claro);
      };
      // o bloco
      const pedra = (s, t) => [mede(90, 304, s), mede(610, 750, t)], B = (s, l, v) => em([mede(b0, b1, s), l, v]);
      for (const g of [1, -1]) {
        face(3, 4, (s, t) => B(s, mede(l0, l1, t), g * F), (s, t) => pedra(g > 0 ? s : 1 - s, t), sempre(para([0, 0, g])), sempre(1));
        face(3, 4, (s, t) => B(g > 0 ? 1 : 0, mede(l0, l1, t), mede(F, -F, s)), (s, t) => pedra(0.68 * s, t), sempre(para([g, 0, 0])), sempre(0.92));
      }
      face(3, 3, (s, t) => B(s, l0, mede(-F, F, t)), (s, t) => [mede(134, 218, s), mede(540, 562, t)], sempre([0, 1, 0]), sempre(1));
      // o corpo
      forma(A.elmo, { nu: 24, quina: 4, costas: (C, l) => { const y = l < 100 ? l : mede(100, 122, Math.min(1, (l - 100) / 97)); return [M + linha(A.elmo, (y < 66 ? (y - 61) / 5 : y < 75 ? 1 + (y - 66) / 9 : y < 86 ? 2 + (y - 75) / 11 : y < 100 ? 3 + (y - 86) / 14 : 4 + (y - 100) / 16) / (A.elmo.length - 1))[6] * C, y]; } });
      forma(A.gola, { nu: 24, costas: (C, l, g) => [M + g * mede(30, 40, Math.abs(C)), Math.min(236, l + 10)] });
      forma(A.peito, { nu: 24, quina: 5 });
      // por dentro das abas, um vulto escuro até à pedra
      pele(16, 1, (s, t) => [M + 60 * Math.cos(s * VOLTA), mede(438, l0, t), 42 * Math.sin(s * VOLTA)], (s, t) => [241 + 6 * vaivem(s), mede(478, 535, t)], 0.4);
      const bico = (s) => 509 - 40 * Math.abs(s - 0.5), nesga = (s, t) => [mede(205, 139, s), mede(456, bico(s) - 9, t)];
      for (const g of [1, -1]) { // à frente e atrás
        aba(...(g > 0 ? [56, 124] : [-124, -56]), [70, 53], [73, 58], bico, nesga);
        const [esq, dir] = A.abas, cai = (s) => mede(548, 556, s); // a beira de dentro desce mais
        aba(...(g > 0 ? [5, 57] : [-57, -5]), [75, 57], [88, 66], (s) => cai(g > 0 ? s : 1 - s), (s, t) => nos(dir, g > 0 ? 1 - s : s, t));
        aba(...(g > 0 ? [123, 175] : [-175, -123]), [75, 57], [88, 66], (s) => cai(g > 0 ? 1 - s : s), (s, t) => nos(esq, g > 0 ? 1 - s : s, t));
      }
      // o braço caído
      forma(A.ombro); forma(A.braco); forma(A.mao, { nu: 12, sai: 3 });
      membro([268, 518, 8], [259, 551, 13], [[0, 5], [0.3, 7], [0.75, 6], [0.95, 3], [1, 0.3]], 524, 544, 262, 4, 8); // o polegar
      // o braço que segura a lança
      const S = A.lanca, cotovelo = [44, 372, 2];
      forma(A.ombro, { espelho: true });
      membro([59, 292, 0], cotovelo, [[0, 19], [0.35, 20], [0.45, 23], [0.5, 19], [1, 19]], 306, 392, 283, 13);
      membro([60, 368, 2], [4, 373, -2], [[0, 16], [0.08, 31], [0.3, 31], [0.6, 20], [0.9, 7], [1, 0.5]], 424, 492);
      membro(cotovelo, [70, 356, S - 10], [[0, 19], [0.3, 22], [0.68, 18], [0.72, 25], [0.84, 26], [0.88, 17], [1, 15]], 424, 494);
      forma(A.punho, { sai: S });
      forma(A.haste, { nu: 8, sai: S }); forma(A.ferro, { nu: 8, sai: S, chata: true });
    },
    /** Duas pernas redondas e quatro tábuas. em e vira: ver casca. */
    escada(em, vira, face) {
      const { pernas, bocados, degraus, grossa, deg: [d0, d1] } = ESCADA;
      for (const P of pernas) {
        const meio = (l) => { const i = Math.max(1, P.findIndex((p) => p[0] >= l)), [a, b] = [P[i - 1], P[i]]; return mede(a[1], b[1], (l - a[0]) / (b[0] - a[0])); };
        for (const [l0, l1, u0, u1] of bocados) casca(face, em, vira, 12, 3, (s, t) => { const l = mede(l0, l1, t); return [meio(l) + grossa * Math.cos(s * 2 * Math.PI), l, grossa * Math.sin(s * 2 * Math.PI)]; },
          (s, t) => { const l = mede(u0, u1, t); return [meio(l) + 8 * Math.cos(s * 2 * Math.PI), l]; }, (s, t) => mede(0.85, 1, Math.min(1, (620 - mede(l0, l1, t)) / 60)), (s, t) => { const l = mede(l0, l1, t); return [meio(l), l, 0]; });
        casca(face, em, vira, 12, 1, (s, t) => [meio(4) + grossa * t * Math.cos(s * 2 * Math.PI), 4, grossa * t * Math.sin(s * 2 * Math.PI)], (s, t) => [meio(24) + 7 * t * Math.cos(s * 2 * Math.PI), 24 + 7 * t * Math.sin(s * 2 * Math.PI)], sempre(1), () => [meio(4), 40, 0]); // o cimo
      }
      for (const [l0, l1, x0, x1] of degraus) {
        const dentro = () => [(x0 + x1) / 2, (l0 + l1) / 2, (d0 + d1) / 2], X = (s) => mede(x0, x1, s), D = (t) => mede(d0, d1, t), TINTA = 4;
        casca(face, em, vira, 4, 1, (s, t) => [X(s), mede(l0, l1, t), d1], (s, t) => [mede(x0 + 1, x1 - 1, s), mede(l0 + 1, l1 - 1, t)], sempre(1), dentro); // à frente, com o contorno a tinta
        casca(face, em, vira, 4, 1, (s, t) => [X(s), mede(l0, l1, t), d0], (s, t) => [mede(x0 + 8, x1 - 8, s), mede(l0 + 8, l1 - 10, t)], sempre(0.6), dentro);
        for (const [l, u, claro] of [[l0, l0 + 7, 1.1], [l1, l1 - 11, 0.6]]) casca(face, em, vira, 4, 1, (s, t) => [X(s), l, D(t)], (s, t) => [mede(x0 + 8, x1 - 8, s), u + TINTA * t], sempre(claro), dentro);
        for (const [x, u] of [[x0, x0 + 8], [x1, x1 - 14]]) casca(face, em, vira, 1, 1, (s, t) => [x, mede(l0, l1, t), D(s)], (s, t) => [u + 6 * s, mede(l0 + 8, l1 - 10, t)], sempre(0.8), dentro);
      }
    },
    /** Um escudo abaulado, com duas espadas cruzadas por trás. em e vira: ver casca. */
    escudo(em, vira, face) {
      const { espadas, disco: [cx, cy, rx, ry], perfil, bojo } = ESCUDO;
      // meia-cana de a até b, encostada à parede: meia(l) = meia largura a l pontos de a; alto = quanto sai; fica(l) = a que l se vai buscar a pintura; bicos = de arestas direitas, como uma lâmina
      const cana = (a, b, l0, l1, n, meia, alto, fica = (l) => l, bicos = false) => {
        const m = Math.hypot(b[0] - a[0], b[1] - a[1]), u = [(b[0] - a[0]) / m, (b[1] - a[1]) / m], em2 = (l, q) => [a[0] + u[0] * l - u[1] * q, a[1] + u[1] * l + u[0] * q], L = (t) => mede(l0, l1, t);
        const lado = (s) => (bicos ? s * 2 - 1 : -Math.cos(s * Math.PI)), sai = (s) => (bicos ? 4 + (alto - 4) * (1 - Math.abs(lado(s))) : alto * Math.sin(s * Math.PI)), fecha = (l) => (bicos ? 1 : Math.min(1, meia(l) / 6)); // fecha: onde estreita, também baixa, para as pontas não ficarem ocas
        casca(face, em, vira, bicos ? 4 : 8, n, (s, t) => [...em2(L(t), lado(s) * meia(L(t))), sai(s) * fecha(L(t))], (s, t) => em2(fica(L(t)), 0.93 * lado(s) * meia(L(t))), sempre(1), (s, t) => [...em2(L(t), 0), -20]);
        return m;
      };
      for (const [cimo, ponta, g0, g1] of espadas) {
        const m = Math.hypot(ponta[0] - cimo[0], ponta[1] - cimo[1]), fina = (l) => 17 * Math.min(1, Math.max(0.02, (m - l) / 62));
        cana(cimo, ponta, 92, 150, 2, () => 17, 10, (l) => Math.min(l, 110), true); // a lâmina, junto à guarda; o que o disco tapa vai buscar a pintura cá fora
        cana(cimo, ponta, m - 165, m, 12, fina, 10, (l) => Math.max(l, m - 122), true);
        cana(cimo, ponta, 12, 92, 4, () => 10, 12); // o punho
        cana(cimo, ponta, -13, 14, 6, (l) => 14 * Math.sqrt(Math.max(0.05, 1 - (l / 15) ** 4)), 16); // o pomo
        const g = Math.hypot(g1[0] - g0[0], g1[1] - g0[1]); cana(g0, g1, -1, g + 1, 20, (l) => { const e = Math.max(0, Math.min(l + 1, g + 1 - l)); return (6.5 + 3 * Math.max(0, 1 - e / 16)) * Math.sqrt(Math.min(1, e / 5)); }, 18); // a guarda
      }
      for (let i = 1; i < perfil.length; i++) {
        const [r0, d0] = perfil[i - 1], [r1, d1] = perfil[i], w = (s) => s * 2 * Math.PI, atras = i < 3;
        casca(face, em, vira, 32, 1, (s, t) => { const r = mede(r0, r1, t); return [cx + rx * r * Math.cos(w(s)), cy + ry * r * Math.sin(w(s)), mede(d0, d1, t)]; },
          (s, t) => { const r = atras ? 0.9 : mede(r0, r1, t) * 0.985; return [cx + rx * r * Math.cos(w(s)), cy + ry * r * Math.sin(w(s))]; }, sempre(i === 1 ? 0.4 : atras ? 0.7 : 1), () => [cx, cy, i === 1 ? 60 : -60]);
      }
      const [rf, df] = perfil[perfil.length - 1], roda = (s, r) => [cx + rx * r * Math.cos(s * 2 * Math.PI), cy + ry * r * Math.sin(s * 2 * Math.PI)]; // o meio, numa só superfície, para a luz não fazer anéis
      casca(face, em, vira, 32, 6, (s, t) => [...roda(s, rf * (1 - t)), df + bojo * (1 - (1 - t) ** 2)], (s, t) => roda(s, 0.985 * rf * (1 - t)), sempre(1), () => [cx, cy, -60]);
    },
    /** Uma pilha de sete livros; h: a altura que a pintura teria (340 pontos). vira: em radianos; cada pilha com a sua. */
    livros({ x, z, h, vira = 0 }, face) {
      const k = h / 340, { L, D, capa, mete, redondo } = LIVRO; let y0 = 0;
      PILHA.forEach(([cor, alto, roda, du, dv, troca], i) => {
        const a = vira + roda + (troca ? Math.PI : 0), c = Math.cos(a), e = Math.sin(a), base = y0; y0 += alto;
        const para = (u, y, v) => [u * c - v * e, y, u * e + v * c], em = (u, y, v) => { const [p, , q] = para(u + du, 0, v + dv); return [x + p * k, (base + y) * k, z + q * k]; }; // u: ao comprido; v: das folhas para a lombada
        const tapa = (s, t) => nos(CAPA[cor], s, t), U = L / 2, V = D / 2, F = FOLHAS[i % 3], cima = sempre([0, 1, 0]);
        for (const [y, claro] of [[0, 0.8], [alto - capa, 1.05]]) { // as duas capas: por cima e as beiras, escuras como a tinta da pintura
          face(2, 2, (s, t) => em(mede(-U, U, s), y + capa, mede(-V, V, t)), tapa, cima, sempre(claro));
          face(1, 1, (s, t) => em(mede(-U, U, s), y + capa * t, -V), tapa, sempre(para(0, 0, -1)), sempre(0.5));
          for (const l of [-1, 1]) face(1, 1, (s, t) => em(l * U, y + capa * t, mede(-V, V, s)), tapa, sempre(para(l, 0, 0)), sempre(0.5));
        }
        const de = capa, ate = alto - capa, sombra = (s, t) => mede(0.95, 0.7, t); // as folhas: mais escuras debaixo da capa
        face(2, 2, (s, t) => em(mede(-U + mete, U - mete, s), mede(de, ate, t), -V + mete), (s, t) => nos(F, s, 1 - t), sempre(para(0, 0, -1)), sombra);
        for (const l of [-1, 1]) {
          face(2, 2, (s, t) => em(l * (U - mete), mede(de, ate, t), mede(-V + mete, V, s)), (s, t) => nos(F, 0.15 + 0.7 * s, 1 - t), sempre(para(l, 0, 0)), sombra);
          face(1, 6, (s, t) => em(l * U, alto * t, V - mete + s * (mete + redondo * Math.sin(t * Math.PI))), tapa, sempre(para(l, 0, 0)), sempre(0.6)); // o topo da lombada
        }
        face(3, 6, (s, t) => em(mede(-U, U, s), alto * t, V + redondo * Math.sin(t * Math.PI)), (s, t) => nos(LOMBO[cor], s, 1 - t), (s, t) => { const n = para(0, 0, 1), q = Math.cos(t * Math.PI) * -0.45, m = Math.hypot(1, q); return [n[0] / m, q / m, n[2] / m]; }, (s, t) => mede(0.7, 1.05, Math.sin(t * Math.PI)));
      });
    },
    /** Pé alto com cinco velas: uma ao meio e quatro em cruz. lume: como face, mas para as chamas, que dão luz em vez de a receber. */
    candelabro({ x, z, h }, face, lume = nada) {
      const k = h / 760, em = (l) => (752 - l) * k;
      torno(face, 14, x, z, k, em, 93, [[194, 8, 200], [245, 8, 240], [262, 13], [300, 14], [430, 13], [433, 20], [445, 20], [448, 13], [500, 14], [504, 22], [518, 22], [522, 14], [540, 15], [544, 25], [556, 25], [560, 14], [600, 19], [628, 32], [638, 40], [652, 52], [660, 60], [672, 64], [682, 78], [694, 88, 690, 86, 8], [700, 91, 698, 86, 8], [752, 91, 738, 86, 8]]);
      const vela = (vx, vz, topo, pe, cx) => {
        torno(face, 8, vx, vz, k, em, cx, [[topo, 0, topo + 6, 4], [topo, 10, topo + 6, 9], [pe, 10, pe - 6, 9]]);
        torno(face, 10, vx, vz, k, em, 61, [[0, 0, 208, 8], [0, 18, 208, 12], [7, 17, 210, 12], [10, 13, 214, 10], [30, 6, 229, 4], [32, 16, 236, 8], [38, 15, 238, 8], [42, 6, 238, 4], [48, 6, 238, 4]].map(([l, ...p]) => [pe + l, ...p]));
        torno(lume, 6, vx, vz, k, em, 93, [[topo - 36, 0, 10, 1], [topo - 22, 5, 16, 3], [topo - 10, 7, 24, 4], [topo, 2, 27, 3]]);
      };
      vela(x, z, 40, 147, 90);
      for (let i = 0; i < 4; i++) {
        const a = (i + 0.5) * (Math.PI / 2), c = Math.cos(a), e = Math.sin(a), fim = 70;
        cano(face, 7, 6, (t) => { const r = (8 + (fim - 8) * t) * k; return [x + r * c, em(282 - 34 * Math.sin((t * Math.PI) / 2)), z + r * e]; }, [-e, 0, c], 6 * k, (s, t) => [106 + 42 * t, 265 - 19 * Math.sin((t * Math.PI) / 2) + 2.5 * vaivem(s)]);
        vela(x + fim * k * c, z + fim * k * e, 95, 203, 23);
        torno(face, 7, x + fim * k * c, z + fim * k * e, k, em, 156, [[242, 6, 246, 5], [250, 8, 248, 5], [258, 6, 251, 5], [262, 0, 253, 3]]);
        const b = a + Math.PI / 4; folha(face, x, z, k, em, b, [13, 322], [34, 284], 11, (s, t) => [93 + 7 * (s * 2 - 1) * (1 - 0.6 * t), mede(312, 282, t)]);
      }
    },
    /** Lustre de três voltas de velas. y: a altura a que fica o fundo; h: do fundo ao teto. */
    lustre({ x, y = 0, z, h }, face, lume = nada) {
      const k = h / 740, em = (l) => y + (740 - l) * k, ouro = (s, t) => [180 + 16 * vaivem(s), 671 + 6 * t], cobre = (s, t) => [166 + 28 * t, 675 + 6 * vaivem(s)], em3 = (a, [r, l]) => [x + r * k * Math.cos(a), em(l), z + r * k * Math.sin(a)];
      for (let i = 0; i < 7; i++) { const a = (i * Math.PI) / 2 + 0.4, c = Math.cos(a), e = Math.sin(a); cano(face, 4, 8, (t) => { const w = t * VOLTA, r = 7 * Math.cos(w) * k; return [x + r * c, em(15 + 27.5 * i + 16 * Math.sin(w)), z + r * e]; }, [-e, 0, c], 2.6 * k, cobre); }
      torno(face, 12, x, z, k, em, 181, [[196, 0], [200, 5], [262, 8], [263, 60], [269, 62], [277, 48], [281, 20], [292, 9], [310, 14], [326, 16], [340, 8], [396, 9], [404, 38], [413, 40], [420, 28], [440, 13], [462, 20], [482, 44], [492, 72], [502, 74], [509, 58], [514, 22], [560, 11], [574, 32], [580, 40], [598, 31], [610, 14], [654, 12], [660, 31], [674, 27], [688, 13], [696, 5], [711, 2], [717, 6], [728, 8], [736, 5], [740, 0]], 1, ouro);
      const petala = (s, t) => [187 + 11 * (s * 2 - 1) * (1 - 0.7 * t), mede(396, 358, t)];
      for (let i = 0; i < 8; i++) { const a = (i * VOLTA) / 8; folha(face, x, z, k, em, a, [14, 264], [66, 206], 17, petala); folha(face, x, z, k, em, a + VOLTA / 16, [26, 408], [80, 356], 19, petala); }
      const volta = (quantas, r, sobe, passo, roda) => { for (let i = 0; i < quantas; i++) { // sobe: quanto estas velas estão acima das de baixo
        const a = ((i + roda) * VOLTA) / quantas, [vx, , vz] = em3(a, [r, 0]), L = (l) => em(l - sobe);
        cano(face, 5, 7, (t) => em3(a, passo(t)), [-Math.sin(a), 0, Math.cos(a)], 5 * k, cobre);
        torno(face, 7, vx, vz, k, L, 180, [[578, 0, 584, 6], [578, 19, 584, 13], [584, 18, 587, 12], [597, 9, 598, 8], [612, 6, 606, 6]]);
        torno(face, 6, vx, vz, k, L, 179, [[540, 0, 546, 2], [540, 6, 546, 4], [579, 6, 570, 4]]);
        torno(lume, 5, vx, vz, k, L, 278, [[516, 0, 345, 1], [526, 4, 350, 3], [534, 5, 354, 3], [540, 1, 357, 2]]);
      } };
      volta(8, 152, 0, curva4([12, 642], [60, 694], [150, 684], [152, 608]), 0.5);
      volta(6, 126, 90, curva4([12, 548], [40, 604], [126, 590], [126, 518]), 0);
      volta(4, 102, 168, curva4([58, 496], [90, 494], [102, 474], [102, 440]), 0.5);
      const pinga = (a, r, l) => { const [vx, , vz] = em3(a, [r, 0]); torno(face, 5, vx, vz, k, (q) => em(l + q), 181, [[0, 1], [14, 1], [24, 6], [31, 6], [38, 0]], 1, ouro); };
      for (let i = 0; i < 4; i++) pinga(((i + 0.5) * VOLTA) / 4, 50, 274);
      for (let i = 0; i < 6; i++) pinga(((i + 0.5) * VOLTA) / 6, 64, 504);
    },
    /** Globo num pé de quatro pernas. vira: em radianos, para onde fica o meio do mapa. */
    globo({ x, z, h, vira = 0 }, face) {
      const k = h / 340, em = (l) => (336 - l) * k, C = Math.cos(vira), S = Math.sin(vira), R = 108, MEIO = 124;
      terra(face, x, em(MEIO), z, R * k, vira);
      const fita = (s, t) => [160 + 60 * vaivem(s), 145 + 5 * t], arco = (s, t) => { const a = mede(0.3, Math.PI - 0.3, (vaivem(s) + 1) / 2), r = mede(120, 114, t); return [157 + r * Math.cos(a), MEIO - r * Math.sin(a)]; };
      aro(face, 36, [x, em(MEIO), z], [-S, 0, C], [0, 1, 0], 112 * k, 125 * k, 7 * k, fita, arco);
      aro(face, 36, [x, em(130), z], [C, 0, S], [-S, 0, C], 113 * k, 150 * k, 6 * k, fita, fita);
      for (let i = 0; i < 4; i++) {
        const a = vira + ((i + 0.5) * Math.PI) / 2, c = Math.cos(a), e = Math.sin(a), B = [-e, 0, c], perna = (r0, l0, r1, l1) => (t) => { const r = mede(r0, r1, t) * k; return [x + r * c, em(mede(l0, l1, t)), z + r * e]; };
        cano(face, 7, 3, perna(132, 135, 76, 277), B, 8 * k, (s, t) => [mede(46, 83, t) + 4 * vaivem(s), mede(162, 266, t)]);
        cano(face, 7, 2, perna(76, 273, 104, 336), B, 8 * k, (s, t) => [mede(82, 67, t) + 5 * vaivem(s), mede(290, 326, t)]);
        if (i < 2) cano(face, 6, 2, perna(-76, 277, 76, 277), B, 7 * k, (s, t) => [mede(100, 205, t), 280 + 3 * vaivem(s)]);
      }
      torno(face, 12, x, z, k, em, 154, [[236, 9, 252, 9], [252, 9], [255, 18], [262, 18], [267, 26, 264, 20], [284, 26, 280, 20], [288, 12, 291, 10], [298, 12, 298, 10], [303, 0, 300, 6]]);
    },
    /** Mesa de um pé só, com um livro aberto. vira: em radianos, para que lado fica quem lê. */
    leitoril({ x, z, h, vira = 0 }, face) {
      const k = h / 340, em = (l) => (335 - l) * k, c = Math.cos(vira), e = Math.sin(vira), para = (u, y, v) => [-u * e + v * c, y, u * c + v * e], P3 = (u, l, v) => { const [p, , q] = para(u, 0, v); return [x + p * k, em(l), z + q * k]; }; // u: ao comprido do livro; v: para quem lê
      torno(face, 28, x, z, k, em, 180, [[90, 0, 96, 60, 3], [90, 166, 96, 100, 3], [94, 172, 97, 100, 3], [101, 170, 99, 100, 4], [110, 120, 101, 90, 5]]);
      torno(face, 20, x, z, k, em, 180, [[110, 120, 124, 34], [116, 62, 125, 32], [126, 48, 128, 30], [142, 39, 142, 28], [154, 35, 151, 26], [157, 38, 152, 26], [163, 38, 168, 24], [165, 34, 170, 24], [200, 34, 200, 24], [235, 42, 235, 27], [262, 56, 262, 34], [285, 78, 284, 48], [300, 100, 298, 62], [306, 107, 302, 70, 4], [335, 109, 310, 72, 10]]);
      const L = 140, F = 86, capa = (s, t) => [mede(60, 130, s), mede(84, 86, t)];
      face(2, 1, (s, t) => P3(mede(-L, L, s), 84, mede(-F, F, t)), capa, sempre([0, 1, 0]), sempre(0.8));
      for (const g of [1, -1]) { face(2, 1, (s, t) => P3(mede(-L, L, s), mede(84, 90, t), g * F), capa, sempre(para(0, 0, g)), sempre(0.75)); face(1, 1, (s, t) => P3(g * L, mede(84, 90, t), mede(-F, F, s)), capa, sempre(para(g, 0, 0)), sempre(0.75)); }
      const alto = (u) => 6 + 36 * Math.sin(Math.PI * (0.09 + 0.75 * u)), X = (u) => 2 + 129 * u, V = F - 7; // a altura das folhas, da lombada (0) à beira (1)
      for (const g of [1, -1]) {
        face(8, 2, (s, t) => P3(g * X(s), 84 - alto(s), mede(-V, V, t)), (s, t) => [188 + 98 * s, mede(39 - 23 * s ** 0.6, 56 - 30 * s ** 0.45, 0.2 + 0.6 * t)], (s) => { const d = (alto(Math.min(1, s + 0.02)) - alto(Math.max(0, s - 0.02))) / (129 * 0.04), n = para(-g * d, 1, 0); return unir(n); }, (s) => mede(0.8, 1.05, Math.min(1, s * 4)));
        for (const f of [1, -1]) face(8, 1, (s, t) => P3(g * X(s), 84 - alto(s) * (1 - t), f * V), (s, t) => [200 + 100 * s, mede(54, 73, t)], sempre(para(0, 0, f)), sempre(0.9));
        face(2, 1, (s, t) => P3(g * X(1), 84 - alto(1) * (1 - t), mede(-V, V, s)), (s, t) => [230 + 60 * s, mede(54, 73, t)], sempre(para(g, 0, 0)), sempre(0.9));
      }
    },
    /** Pano com franja, pendurado de um varão. em e vira: ver casca. */
    estandarte(em, vira, face) {
      const VARAO = 20, SAI = 15, dobra = (s, t) => SAI + 8 * (1 - t) + 11 * t * Math.cos((s - 0.53) * VOLTA * 2), X = (s) => mede(64, 300, s); // as dobras entram onde a pintura tem os vincos escuros
      casca(face, em, vira, 16, 8, (s, t) => [X(s), mede(13, 752, t), dobra(s, t)], (s, t) => [X(s), mede(15, 750, t)], sempre(1), (s, t) => [X(s), mede(13, 752, t), -500]);
      const roda = (l0, l1, r0, r1, u0, u1, meia) => casca(face, em, vira, 10, 1, (s, t) => { const r = mede(r0, r1, t); return [mede(l0, l1, t), VARAO + r * Math.cos(s * VOLTA), SAI + r * Math.sin(s * VOLTA)]; }, (s, t) => [mede(u0, u1, t), VARAO + meia * Math.cos(s * VOLTA)], sempre(1), (s, t) => [mede(l0, l1, t) + (r1 > r0 ? 20 : r1 < r0 ? -20 : 0), VARAO, SAI]);
      for (const g of [1, -1]) { const p = (u) => (g > 0 ? u : 363 - u), M = [[70, 6], [44, 6], [43, 10], [38, 11], [30, 13], [21, 10], [20, 6], [12, 7], [6, 4], [4, 0.2]]; for (let i = 1; i < M.length; i++) { const [a, r0] = M[i - 1], [b, r1] = M[i], u = (q) => p(Math.min(q, 57)); roda(p(a), p(b), r0, r1, u(a), u(b), 4); } }
      casca(face, em, vira, 12, 6, (s, t) => { const a = t * Math.PI, r = 16 * Math.sin(a); return [181 + r * Math.cos(s * VOLTA), 19 - 16 * Math.cos(a), SAI + 10 + r * Math.sin(s * VOLTA)]; }, (s, t) => { const a = t * Math.PI; return [181 + 13 * Math.sin(a) * Math.cos(s * VOLTA), 19 - 13 * Math.cos(a)]; }, sempre(1), () => [181, 19, SAI + 10]); // a bola do cimo da esfera bordada
    },
    /** A bandeira do castelo: o pano com dobras, preso pelas pontas a um varão, com a haste, a argola e a bola da ponta. em e vira: ver casca. */
    bandeira(em, vira, face) {
      const SAI = 14, B = BANDEIRA, pele = (nu, nv, P, uv, dentro) => casca(face, em, vira, nu, nv, P, uv, sempre(1), dentro);
      const pano = (s, t) => { const q = Math.max(0, Math.min(1, s)), l = mede(passa(B.cima, q), passa(B.baixo, q), t); return [mede(passa(B.esq, l), passa(B.dir, l), s), l, SAI + 8 * t * Math.cos((s - 0.5) * VOLTA * 1.5) + 3 * Math.sin(Math.PI * t) * Math.sin(s * VOLTA)]; };
      pele(18, 14, pano, (s, t) => pano(s, t).slice(0, 2), (s, t) => [...pano(s, t).slice(0, 2), -500]);
      const w = (s) => s * VOLTA, haste = [[694, 7], [698, 0.2]], varao = (s, t) => mede(40, 204, t);
      pele(10, 6, (s, t) => [40 + 7 * Math.cos(w(s)), mede(46, 694, t), SAI + 7 * Math.sin(w(s))], (s, t) => [40 + 5 * Math.cos(w(s)), mede(58, 690, t)], (s, t) => [40, mede(46, 694, t), SAI]);
      pele(10, 1, (s, t) => { const r = mede(haste[0][1], haste[1][1], t); return [40 + r * Math.cos(w(s)), mede(694, 698, t), SAI + r * Math.sin(w(s))]; }, (s) => [40 + 5 * Math.cos(w(s)), 690], () => [40, 680, SAI]); // o pé da haste
      pele(10, 6, (s, t) => [varao(s, t), 48 + 6 * Math.cos(w(s)), SAI + 6 * Math.sin(w(s))], (s, t) => [varao(s, t), 48 + 4 * Math.cos(w(s))], (s, t) => [varao(s, t), 48, SAI]);
      const argola = (s, t, r) => [25 + (17 + r * Math.cos(w(t))) * Math.cos(w(s)), 30 + (18 + r * Math.cos(w(t))) * Math.sin(w(s)), SAI + r * Math.sin(w(t))];
      pele(20, 8, (s, t) => argola(s, t, 6), (s, t) => argola(s, t, 4.5).slice(0, 2), (s, t) => argola(s, t, 0));
      for (const [x, l, r] of [[209, 50, 10], [181, 44, 8]]) { const bola = (s, t, q) => { const a = t * Math.PI; return [x + q * Math.sin(a) * Math.cos(w(s)), l - q * Math.cos(a), SAI + q * Math.sin(a) * Math.sin(w(s))]; }; pele(12, 7, (s, t) => bola(s, t, r), (s, t) => bola(s, t, r * 0.8).slice(0, 2), () => [x, l, SAI]); }
    },
    /** Braseiro redondo de três pés (pintura de 345 por 380): o cobre à roda, com o fogo pintado por trás dos recortes, e as brasas em monte lá dentro. */
    braseiro({ x, z, h }, face) {
      const k = h / 380, em = (l) => (366 - l) * k, MEIO = 177, COBRE = 1.8, FOGO = 2.2; // a chama está dentro do cobre, por isso o lado de fora só apanha a luz dela de costas: COBRE e FOGO compensam
      torno(face, 32, x, z, k, em, MEIO, [[42, 131, 42, 128, 37], [62, 131, 62, 128, 37], [65, 126, 65, 128, 37], [235, 126, 232, 128, 34]], COBRE);
      torno(face, 32, x, z, k, em, MEIO, [[235, 126], [247, 108], [252, 0]], 1.2, (s, t) => [285 + 8 * vaivem(s), 214 + 6 * t]); // por baixo
      torno(face, 24, x, z, k, em, MEIO, [[66, 121], [234, 121]], FOGO, (s, t) => [170 + 28 * vaivem((3 * s) % 1), 163 + 32 * t]); // o fogo que se vê pelos recortes
      torno(face, 32, x, z, k, em, MEIO, [[42, 118], [42, 131]], COBRE, (s, t) => [195 + 25 * vaivem(s), 13 - 4 * t]); // a beira
      face(32, 1, (s, t) => [x + 118 * k * Math.cos(s * VOLTA), em(mede(42, 64, t)), z + 118 * k * Math.sin(s * VOLTA)], (s, t) => [177 + 70 * vaivem(s), 26 + 6 * t], (s) => [-Math.cos(s * VOLTA), 0, -Math.sin(s * VOLTA)], sempre(1.1)); // por dentro
      const monte = (r, a) => 64 - 28 * (1 - r * r) - 7 * r * (1 - r) * (Math.sin(5 * a) + Math.sin(3 * a + 1)); // linha a que ficam as brasas
      face(24, 6, (s, t) => [x + 118 * t * k * Math.cos(s * VOLTA), em(monte(t, s * VOLTA)), z + 118 * t * k * Math.sin(s * VOLTA)], (s, t) => [160 + 50 * t * Math.cos(s * VOLTA), 51 + 15 * t * Math.sin(s * VOLTA)], (s, t) => unir([0.5 * t * Math.cos(s * VOLTA), 1, 0.5 * t * Math.sin(s * VOLTA)]), sempre(FOGO));
      for (const g of [1, -1]) cano(face, 8, 20, (t) => [x, em(44 - 26 * Math.sin(t * VOLTA)), z + g * (148 + 17 * Math.cos(t * VOLTA)) * k], [1, 0, 0], 6 * k, (s, t) => [28 - (17 + 3 * vaivem(s)) * Math.cos(t * VOLTA), 50 - (26 + 3 * vaivem(s)) * Math.sin(t * VOLTA)], COBRE); // as asas
      const perna = curva4([84, 238], [92, 300], [104, 357], [148, 357]);
      for (const a of [VOLTA / 12, (5 * VOLTA) / 12, (9 * VOLTA) / 12]) { const c = Math.cos(a), e = Math.sin(a); cano(face, 9, 12, (t) => { const [r, l] = perna(t); return [x + r * k * c, em(l), z + r * k * e]; }, [-e, 0, c], (t) => (0.3 + 9 * Math.sqrt(Math.min(1, (1 - t) / 0.3))) * k, (s, t) => [mede(104, 77, t) + 6 * vaivem(s), mede(278, 340, t)], 1.3); }
    },
    /** Cavalete com quatro lanças encostadas (pintura de 354 por 460). vira: em radianos, para que lado olha. */
    lancas({ x, z, h, vira = 0 }, face) {
      const k = h / 460, c = Math.cos(vira), e = Math.sin(vira), em = (u, l, v) => [x + (u * e + v * c) * k, (420 - l) * k, z + (v * e - u * c) * k], para = ([u, y, v]) => [u * e + v * c, y, v * e - u * c]; // u: ao comprido; l: linha; v: para a frente
      const pele = (nu, nv, P, uv, claro, dentro) => casca(face, em, para, nu, nv, P, uv, sempre(claro), dentro), soma = (a, ...B) => a.map((q, i) => B.reduce((t, [b, f]) => t + b[i] * f, q)), ida = (s, n) => 1 - Math.abs(((s * n) % 2) - 1);
      // trave de A a B; p e q: as suas meias grossuras. veio(s, t, lado): a pintura, com s de lado a lado e t ao comprido; lado: 0 = as faces ±q, 1 = as faces ±p
      const trave = (A, B, p, q, n, veio) => {
        const meio = (t) => A.map((a, i) => mede(a, B[i], t));
        for (const g of [1, -1]) { pele(1, n, (s, t) => soma(meio(t), [p, s * 2 - 1], [q, g]), (s, t) => veio(s, t, 0), 1, (s, t) => meio(t)); pele(1, n, (s, t) => soma(meio(t), [q, s * 2 - 1], [p, g]), (s, t) => veio(s, t, 1), 1, (s, t) => meio(t)); }
        for (const [P, O] of [[A, B], [B, A]]) pele(1, 1, (s, t) => soma(P, [p, s * 2 - 1], [q, t * 2 - 1]), (s, t) => veio(s, 0.1 * t, 0), 0.9, () => O);
      };
      const deitada = (s, t, lado) => nos(lado ? [[262, 94], [316, 82], [322, 87], [262, 98]] : [[258, 102], [326, 89], [326, 102], [258, 114]], ida(t, 4), s); // p ao alto: as faces ±p são o cimo e o fundo
      const alto = (s, t, lado) => [lado ? mede(63, 73, s) : mede(56, 73, s), mede(155, 335, t)], curto = (s, t, lado) => [mede(63, 73, s), mede(lado ? 200 : 230, lado ? 250 : 290, t)];
      trave([-150, 129, 0], [150, 129, 0], [0, 11, 0], [0, 0, 13], 4, deitada); trave([-115, 404, 0], [115, 404, 0], [0, 11, 0], [0, 0, 14], 4, deitada);
      for (const u of [-115, 115]) {
        trave([u, 140, 0], [u, 410, 0], [11, 0, 0], [0, 0, 11], 4, alto);
        trave([u, 412.5, -64], [u, 412.5, 64], [12, 0, 0], [0, 7.5, 0], 2, curto);
        for (const g of [1, -1]) trave([u, 406, 52 * g], [u, 326, 8 * g], [8, 0, 0], [0, 4, 7 * g], 2, curto);
      }
      LANCAS.forEach(([cx, ponta, larga, pe, anel, haste], i) => {
        const U = -66 + 44 * i, desce = haste[1] - 393, onde = (l) => l - desce, V = (l) => mede(21, 5, (l - 118) / 275), w = (s) => s * VOLTA; // encosta-se à trave de cima e assenta na de baixo
        const cana = (l0, l1, r0, r1, n, uv) => pele(9, n, (s, t) => { const l = onde(mede(l0, l1, t)), r = mede(r0, r1, t); return [U + r * Math.cos(w(s)), l, V(l) + r * Math.sin(w(s))]; }, uv, 1, (s, t) => { const l = onde(mede(l0, l1, t)); return [U, l + (r1 > r0 ? 20 : r1 < r0 ? -20 : 0), V(l)]; });
        cana(anel[1], haste[1], 6, 6, 5, (s, t) => [cx + 4 * Math.cos(w(s)), mede(...haste, 0.02 + 0.96 * t)]);
        cana(anel[0], anel[0] + 0.5, 5, 8, 1, (s) => [cx + 5 * Math.cos(w(s)), anel[0] + 2]); cana(anel[0] + 0.5, anel[1], 8, 8, 1, (s, t) => [cx + 5 * Math.cos(w(s)), mede(anel[0] + 2, anel[1] - 2, t)]); cana(anel[1], anel[1] + 0.5, 8, 6, 1, (s) => [cx + 5 * Math.cos(w(s)), anel[1] - 2]);
        // o ferro, de quatro faces, com uma aresta a meio
        const L = [[...ponta, 0.4, 0.4], [...larga, 16, 7], [...pe, 6, 5], [anel[0] + 1, pe[1], 6, 5]], Q = [[1, 0], [0, 1], [-1, 0], [0, -1]];
        for (let j = 1; j < L.length; j++) for (let q = 0; q < 4; q++) {
          const [a, b] = [L[j - 1], L[j]], [d, f] = [Q[q], Q[(q + 1) % 4]], P = (s, t, r) => { const l = mede(a[0], b[0], t), o = [mede(d[0], f[0], s) * mede(a[2], b[2], t), mede(d[1], f[1], s) * mede(a[3], b[3], t)]; return r ? [mede(a[1], b[1], t) + 0.82 * o[0], l] : [U + o[0], onde(l), V(onde(l)) + o[1]]; };
          pele(1, j === 1 ? 4 : 1, P, (s, t) => P(s, t, true), 1, (s, t) => { const l = onde(mede(a[0], b[0], t)); return [U, l, V(l)]; });
        }
      });
    },
    /** A esfera armilar grande: três degraus lavrados, cinco aros de latão e, ao meio, uma bola de pérola, sem mapa (utilizador, 29/12/2026). so: só uma das partes que giram à parte ('pe', 'aros', 'aro1', 'aro2' ou 'terra'); sem ele, tudo. */
    armilar({ x, z, h }, face, so) {
      const k = h / 900, em = (l) => (890 - l) * k, O = [x, em(350), z], faz = (parte) => !so || so === parte;
      const LISO = (s, t) => [265 + 32 * vaivem(s), 830 + 9 * t], degrau = (cimo, lado) => { torno(face, 48, x, z, k, em, 405, cimo, 0.72, LISO); torno(face, 48, x, z, k, em, 405, lado, 1.25); }; // o cimo de cada degrau é da cor do bocado mais claro da pintura
      if (faz('pe')) {
      degrau([[688, 0], [690, 190], [700, 205]], [[700, 205, 700, 190, 16], [708, 208, 702, 196, 20], [750, 208, 722, 196, 26], [754, 213, 726, 196, 26]]);
      degrau([[754, 200], [758, 268], [766, 287]], [[766, 287, 746, 275, 22], [772, 290, 750, 278, 26], [812, 290, 778, 278, 30], [816, 296, 780, 278, 30]]);
      degrau([[816, 280], [822, 378], [832, 400]], [[832, 400, 804, 385, 34], [838, 403, 812, 388, 36], [890, 403, 848, 388, 40]]);
      }
      if (faz('terra')) bola(face, ...O, 112 * k);
      const fita = (s, t) => { const q = vaivem(s); return [405 + 300 * q, 377 + 30 * Math.sqrt(1 - q * q) + 26 * (t - 0.5)]; };
      const eixos = (n) => { const N = unir(n), U = unir(cruz(Math.abs(N[1]) > 0.9 ? [0, 0, 1] : [0, 1, 0], N)); return [U, cruz(N, U)]; }, poe = (n, r0, r1, meia) => aro(face, 72, O, ...eixos(n), r0 * k, r1 * k, meia * k, fita, fita);
      if (faz('aro1')) poe([-0.57, 0.8, 0.22], 292, 310, 18); if (faz('aro2')) poe([0.78, 0.56, 0.3], 288, 306, 17); // os dois inclinados
      if (!faz('aros')) return;
      poe([0, 0, 1], 306, 342, 15); // o de frente
      poe([1, 0, 0.12], 316, 337, 23); // o que o cruza, quase de perfil
      poe([0, 1, 0], 320, 346, 23); // o do horizonte
      torno(face, 10, x, z, k, em, 405, [[14, 6, 377, 20], [676, 6, 380, 20]], 0.9, (s, t) => [405 + 200 * t, 404 + 10 * vaivem(s)]); // o eixo que segura a Terra
    },
  };
})();
