// Adereços da rua: barris, caixotes, sacos, flores, hera e ervas (corredores.html; vêem-se de perto em aderecos.html).
// Carrega-se ANTES de corredores.js, que chama Aderecos.prepara e, em cada quadro ao ar livre, Aderecos.pinta logo a seguir às paredes: com o mesmo programa, apanham as mesmas lanternas, manhã e névoa. São só vista: não tapam o caminho.
// Também os baús dos becos do esgoto (poeBaus, pintaBaus): os sítios vêm de BAUS, em corredores.js, e as faces de bau-chao-dados.js (bau-chao.py).
(() => {
  // Onde está cada coisa: [peça, x, z, medidas]; 1 = uma casa do mapa. lado = a parede a que se encosta (0 norte, 1 este, 2 sul, 3 oeste).
  // Ao virar, a câmara passa a 0.42 do meio de cada casa: as peças do chão ficam entre duas casas, encostadas à parede, a mais do que isso dos dois meios
  const LUGARES = [
    // Viela: rua de entrada
    ['saco', 4.87, 1.87], ['barril', 5.12, 1.87],
    // Viela: V9, encostado à parede de leste
    ['caixote', 6.885, 4.13, { roda: 0.04 }],
    // Viela: o canto de V17 (mapa.html), entre as duas paredes da casa H
    ['tabuleta', 9, 5, { lado: 0, y: 1.335 }], // por cima da porta da taberna, pendurada do beiral
    ['caixote', 10.88, 5.12], ['caixote', 10.885, 5.115, { y: 0.2, tam: 0.16, roda: -0.2 }],
    // Viela: a descida para o esgoto
    ['hera', 10, 6, { lado: 1, y: 1.325, larg: 0.72 }],
    ['erva', 10.9, 7.02], ['erva', 10.09, 6.98, { larg: 0.17 }], ['erva', 10.91, 6.1, { larg: 0.16 }],
    // Viela: o beco do portão e a esquina da casa amarela, com o bolor (pecas/bolor.py)
    ['hera', 3, 5.395, { lado: 3, y: 1.325, larg: 0.35 }], ['hera', 3.03, 5, { lado: 0, y: 1.325, larg: 0.46 }],
    ['erva', 3.1, 5.1], ['erva', 3.1, 5.9, { larg: 0.23 }], ['erva', 4.03, 5.09], ['erva', 3.97, 5.91, { larg: 0.17 }], ['erva', 4.96, 5.91, { larg: 0.16 }],
    ['erva', 5.94, 5.09],
    // Travessa
    ['flores', 6, 43, { lado: 0, y: 0.885 }], ['flores', 5, 45, { lado: 2, y: 0.885 }],
    ['caixote', 7.89, 43.885, { roda: 0.05 }], ['saco', 8.12, 43.87], // ao pé do terceiro Bandido
  ];
  const ALTO = { barril: 0.29, caixote: 0.2, saco: 0.24 }, LARGO = { tabuleta: 0.62, flores: 0.42, hera: 0.72, erva: 0.2 };

  let gl = null, prog = null, olho = [0, 0, 0], liga = true;
  let pronta = false, fixo, movel; const lotes = {}, tex = {}, asp = {}, caras = [], riscos = []; let Tinta = null; // caras: as peças lisas que se viram para quem olha; riscos: o contorno a tinta das maciças (contorno.js)
  const CANTOS = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]], mede = (a, b, t) => a + (b - a) * t;
  const junta = (v, ns, nt, P, T, C) => { for (let i = 0; i < ns; i++) for (let j = 0; j < nt; j++) for (const [a, b] of CANTOS) { const s = (i + a) / ns, t = (j + b) / nt, l = C(s, t); v.push(...P(s, t), ...T(s, t), l, l, l); } };
  const PARA = [[0, -1], [1, 0], [0, 1], [-1, 0]];
  // O saco. Da frente, que é o lado de quem passa, leva a pintura inteira, com as pregas a nascer das costuras dos lados; atrás, só pano liso. Medidas em pontos da pintura (428 por 498)
  // linha, raio, altura, [colunas da pintura de uma costura à outra], [as mesmas, atrás]
  const SACO = [[56, 4, 452, 232, 246, 232, 246], [52, 58, 460, 200, 262, 200, 262], [16, 64, 466, 166, 290, 170, 285], [28, 72, 456, 160, 300, 168, 285], [50, 56, 434, 176, 280, 182, 266], [74, 41, 410, 188, 262, 190, 258], [88, 47, 397, 178, 272, 186, 262], [102, 43, 383, 184, 270, 188, 262], [120, 66, 366, 170, 304, 178, 268], [140, 88, 347, 144, 320, 160, 278], [165, 108, 323, 124, 336, 140, 288], [200, 126, 290, 102, 346, 120, 308], [240, 138, 252, 87, 354, 108, 325], [280, 143, 214, 86, 354, 125, 310], [320, 146, 176, 85, 350, 145, 275], [360, 151, 138, 71, 360, 140, 250], [400, 152, 98, 66, 368, 125, 252], [430, 149, 66, 50, 384, 125, 250], [452, 142, 40, 32, 396, 130, 250], [466, 132, 20, 22, 408, 135, 250], [476, 116, 0, 40, 390, 140, 250]];
  const LARGO_SACO = 2.1; // até onde a pintura dá a volta, para cada lado da frente (em radianos): as costuras ficam para trás, quase fora da vista
  /** s à roda (0 a 0.5: a frente, da esquerda para a direita; o resto: atrás), i e t: entre que linhas do perfil. fora: quanto mais gordo, para o contorno. Devolve [para a direita, altura, para a frente, coluna, linha, claridade] */
  function formaSaco(s, i, t, fora = 0) {
    const [a, b] = [SACO[i - 1], SACO[i]], m = (j) => a[j] + (b[j] - a[j]) * t, l = m(0), w = (s <= 0.5 ? (s * 4 - 1) * LARGO_SACO : LARGO_SACO + (s * 2 - 1) * (2 * Math.PI - 2 * LARGO_SACO)), c = Math.cos(w), e = Math.sin(w), y = m(2), frente = s <= 0.5, macio = (q) => { q = Math.max(0, Math.min(1, q)); return q * q * (3 - 2 * q); };
    const bico = 0.8 * Math.max(0, (90 - y) / 90) ** 2 * Math.max(0, Math.cos(Math.abs(Math.atan2(e, c)) - LARGO_SACO + 0.25)) ** 16; // os dois bicos do fundo, nas costuras
    const franze = Math.max(0, 1 - Math.abs(y - 372) / 62); // junto ao atilho o pano faz gomos
    const r = m(1) * (1 + bico) * (1 + 0.03 * Math.sin(3 * w + 1) + 0.025 * Math.sin(2 * w + 2) + 0.055 * franze * Math.cos(11 * w)) + fora, barriga = c > 0 ? 0.92 : 0.8; // atrás é mais chato, de estar encostado
    const q = frente ? s * 2 : 2 - s * 2, col = frente ? m(3) + (m(4) - m(3)) * q : m(5) + (m(6) - m(5)) * q;
    const claro = (0.6 + 0.4 * macio((y + 25) / 150)) * (0.62 + 0.46 * macio((0.45 * -e + 0.9 * c + 0.75) / 1.6)) * (i === 1 ? 0.45 : i === 2 ? 0.7 : 1); // mais escuro ao pé do chão, à direita e para trás: é o que o arredonda
    return [r * e, Math.max(1, y - (i === 1 ? 2 * fora : 0)), r * barriga * c, col, Math.min(l, 466), claro];
  }
  const TRACO = 6; // grossura do contorno a tinta dos sacos: a mesma forma, um nada mais gorda e escura, de que só se vê a parte de trás
  const vaivem = (s) => (s < 0.25 ? 4 * s : s < 0.75 ? 2 - 4 * s : 4 * s - 4); // a pintura vai e volta à roda, sem emenda
  // a tabuleta: a que distância do meio da casa fica a frente, a grossura da tábua e, em pontos da pintura (1284 por 1337), a tábua e as correntes
  const TABUA = { frente: 0.435, grossa: 0.035, x: [30, 1274], y: [930, 1288], correntes: [[136, 206], [1106, 1176]] };

  function monta() {
    const g = { sombra: [], barril: [], tampa: [], caixote: [], sacos: [], contorno: [], hera: [], flores: [], tabua: [], tabuleta: [] };
    for (const [n, x, z, o = {}] of LUGARES) { const faz = () => {
      const y = o.y || 0;
      const sombra = (r) => { if (!y) junta(g.sombra, 1, 1, (s, t) => [x + mede(-r, r, s), 0.004, z + mede(-r, r, t)], (s, t) => [s, t], () => 1); };
      if (n === 'barril') {
        const H = ALTO.barril, R = (t) => 0.09 + 0.02 * Math.sin(t * Math.PI), ang = (s) => s * 2 * Math.PI, luz = (t) => mede(0.68, 1, Math.min(1, t * 3));
        junta(g.barril, 36, 8, (s, t) => [x + R(t) * Math.cos(ang(s)), H * t, z + R(t) * Math.sin(ang(s))], (s, t) => [s * 3, 1 - t], (s, t) => luz(t));
        const B = 0.083; // a beira de cima, e a tampa um nada mais funda
        junta(g.barril, 36, 1, (s, t) => { const r = mede(0.09, B, t); return [x + r * Math.cos(ang(s)), H, z + r * Math.sin(ang(s))]; }, (s, t) => [s * 3, 0.03], () => 1.05);
        junta(g.barril, 36, 1, (s, t) => [x + B * Math.cos(ang(s)), H - 0.014 * t, z + B * Math.sin(ang(s))], (s, t) => [s * 3, 0.1], () => 0.5);
        junta(g.tampa, 36, 1, (s, t) => [x + B * t * Math.cos(ang(s)), H - 0.014, z + B * t * Math.sin(ang(s))], (s, t) => [0.5 + 0.485 * t * Math.cos(ang(s)), 0.5 + 0.485 * t * Math.sin(ang(s))], () => 0.95);
        sombra(0.19);
      } else if (n === 'caixote') {
        const L = o.tam || ALTO.caixote, m = L / 2, c = Math.cos(o.roda || 0), q = Math.sin(o.roda || 0), P = (a, h, b) => [x + a * c - b * q, y + h, z + a * q + b * c];
        for (const [a, b] of PARA) junta(g.caixote, 1, 3, (s, t) => P(a * m - b * mede(-m, m, s), L * t, b * m + a * mede(-m, m, s)), (s, t) => [s, 1 - t], (s, t) => (y ? 1 : mede(0.68, 1, Math.min(1, t * 1.5))) * (a ? 0.9 : 1));
        junta(g.caixote, 1, 1, (s, t) => P(mede(-m, m, s), L, mede(-m, m, t)), (s, t) => [s, t], () => 1.05);
        sombra(0.2);
      } else if (n === 'hera' || n === 'flores' || n === 'tabuleta') { // lisas na parede; o topo no y dado
        const [fx, fz] = PARA[o.lado], [rx, rz] = PARA[(o.lado + 1) % 4], larg = o.larg || LARGO[n], alt = larg / asp[n], f = n === 'tabuleta' ? TABUA.frente : 0.478;
        junta(g[n], 1, 4, (s, t) => { const w = mede(-larg / 2, larg / 2, s); return [x + 0.5 + fx * f + rx * w, y - alt * (1 - t), z + 0.5 + fz * f + rz * w]; }, (s, t) => [s, 1 - t], () => 0.95);
        if (n === 'tabuleta') { // a grossura da tábua, por trás da pintura, e as correntes vistas de lado
          const k = larg / 1284, em = (px, py, d) => { const w = px * k - larg / 2, e = f + d; return [x + 0.5 + fx * e + rx * w, y - py * k, z + 0.5 + fz * e + rz * w]; }, cor = (px, py) => [px / 1284, py / 1337], { grossa, x: [x0, x1], y: [y0, y1], correntes } = TABUA, D = 0.001;
          for (const [py, linha, l] of [[y0, 936, 0.9], [y1, 1296, 0.6]]) junta(g.tabua, 1, 1, (s, t) => em(mede(x0, x1, s), py, mede(D, grossa, t)), (s, t) => cor(mede(240, 1100, s), linha + 8 * t), () => l);
          for (const [px, coluna] of [[x0, 46], [x1, 1262]]) junta(g.tabua, 1, 1, (s, t) => em(px, mede(y0, y1, t), mede(D, grossa, s)), (s, t) => cor(coluna + 8 * s, mede(1000, 1240, t)), () => 0.75);
          junta(g.tabua, 1, 1, (s, t) => em(mede(x0, x1, s), mede(y0, y1, t), grossa), (s, t) => cor(mede(240, 1100, s), 936 + 8 * t), () => 0.4);
          for (const [a, b] of correntes) junta(g.tabua, 1, 4, (s, t) => em((a + b) / 2, mede(0, 916, t), (s - 0.5) * (b - a) * k), (s, t) => cor(mede(a, b, s), mede(0, 916, t)), () => 0.8);
        }
      } else if (n === 'saco') {
        const k = ALTO.saco / 464, gira = 0.12 * Math.sin(x * 5 + z * 3), [fx, fz] = PARA[o.lado || 0], F = [fx * Math.cos(gira) - fz * Math.sin(gira), fx * Math.sin(gira) + fz * Math.cos(gira)]; // F: para onde está a frente
        const em = ([a, y, b]) => [x + k * (a * F[1] + b * F[0]), y * k, z + k * (-a * F[0] + b * F[1])];
        for (let i = 1; i < SACO.length; i++) for (const lado of [0, 0.5]) {
          junta(g.sacos, 24, 1, (s, t) => em(formaSaco(lado + s * 0.4999 + 0.00005, i, t)), (s, t) => { const v = formaSaco(lado + s * 0.4999 + 0.00005, i, t); return [v[3] / 428, v[4] / 498]; }, (s, t) => formaSaco(lado + s * 0.4999 + 0.00005, i, t)[5]);
          junta(g.contorno, 24, 1, (s, t) => em(formaSaco(lado + s / 2, i, t, TRACO)), () => [0.5, 0.7], () => 0.07);
        }
        sombra(0.17);
      } else { // erva
        const alt = ALTO[n] || (o.larg || LARGO[n]) / asp[n]; caras.push({ n, x, z, alt, larg: alt * asp[n] });
      }
    }; if (Tinta && (n === 'barril' || n === 'caixote')) riscos.push(Tinta.apanha(g, 8, faz)); else faz(); }
    const tudo = []; let i = 0; for (const n in g) { lotes[n] = [i, g[n].length / 8]; i += g[n].length / 8; tudo.push(...g[n]); }
    const velho = gl.getParameter(gl.ARRAY_BUFFER_BINDING); fixo = gl.createBuffer(); movel = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, fixo); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(tudo), gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, velho);
  }

  // ---------- os baús do esgoto ----------
  // Cada um está no canto direito do fundo do beco, virado para quem chega. Medidas: largo, fundo, alto do corpo e da tampa; as distâncias à parede do lado e à do fundo.
  // A beira de cá fica a mais de 0.42 do meio da casa, para a câmara não passar por dentro dele ao virar
  const BAU = { L: 0.2, D: 0.152, H: 0.152, R: 0.066, lado: 0.01, tras: 0.025, abre: (50 * Math.PI) / 180 };
  let baus = null; const lotesBau = {}, riscosBau = [];
  /** lista = [{ x, z, dir }]: a casa e a parede do fundo (0 norte, 1 este, 2 sul, 3 oeste). Cada baú é montado fechado e aberto. */
  function poeBaus(lista) {
    if (!pronta || !tex.bau_frente) return;
    const { L, D, H, R } = BAU, g = {}, u0 = 0.5 - BAU.lado - L, u1 = u0 + L, E = 0.01;
    lista.forEach(({ x, z, dir }, i) => {
      const [fx, fz] = PARA[dir], [rx, rz] = PARA[(dir + 1) % 4];
      const em = (u, y, q) => { const f = 0.5 - BAU.tras - q; return [x + 0.5 + fx * f + rx * u, y, z + 0.5 + fz * f + rz * u]; }; // u = para a direita; q = da dobradiça para a frente
      junta((g[i + 'sombra'] = []), 1, 1, (s, t) => em(mede(u0 - 0.09, u1 + 0.09, s), 0.004, mede(-0.09, D + 0.09, t)), (s, t) => [s, t], () => 1);
      riscosBau[i] = []; for (const aberto of [0, 1]) { const faz = () => {
        const a = aberto * BAU.abre, face = (n, ns, nt, P, T, C) => junta((g[i + n + aberto] = g[i + n + aberto] || []), ns, nt, P, T, C), pe = (s, t) => mede(0.68, 1, Math.min(1, t * 2));
        const tampa = (u, h, q) => em(u, H + q * Math.sin(a) + h * Math.cos(a), q * Math.cos(a) - h * Math.sin(a)); // roda à volta da dobradiça
        const plano = (s, t) => [s, 1 - t], arco = (s, k) => [k * R * Math.sin(s * Math.PI), D / 2 + (D / 2) * Math.cos(s * Math.PI)]; // s de 0 (à frente) a 1 (dobradiça)
        face('frente', 1, 3, (s, t) => em(mede(u0, u1, s), H * t, D), plano, pe);
        for (const u of [u0, u1]) {
          face('lado', 1, 3, (s, t) => em(u, H * t, D * s), plano, (s, t) => 0.9 * pe(s, t));
          face('topo', 16, 1, (s, t) => { const [h, q] = arco(s, 1); return tampa(u, h * t, q); }, (s, t) => [1 - Math.abs(Math.cos(s * Math.PI)), 1 - t * Math.sin(s * Math.PI)], () => 0.9);
        }
        face('tampa', 1, 16, (s, t) => tampa(mede(u0, u1, s), ...arco(t, 1)), plano, () => 1.05);
        if (!aberto) return;
        face('tampa', 1, 8, (s, t) => tampa(mede(u0, u1, s), ...arco(t, 0.82)), plano, () => 0.3); // por dentro da tampa
        const v0 = u0 + E, v1 = u1 - E, d1 = D - E, escuro = (s, t) => mede(0.05, 0.32, t);
        for (const q of [E, d1]) face('tampa', 1, 3, (s, t) => em(mede(v0, v1, s), H * t, q), plano, escuro);
        for (const u of [v0, v1]) face('tampa', 1, 3, (s, t) => em(u, H * t, mede(E, d1, s)), plano, escuro);
        face('tampa', 1, 1, (s, t) => em(mede(v0, v1, s), 0.01, mede(E, d1, t)), plano, () => 0.05);
        for (const [a0, a1, b0, b1] of [[u0, u1, 0, E], [u0, u1, d1, D], [u0, v0, 0, D], [v1, u1, 0, D]]) face('tampa', 1, 1, (s, t) => em(mede(a0, a1, s), H, mede(b0, b1, t)), (s) => [mede(0.1, 0.9, s), 0.03], () => 0.8); // a beira
      }; if (Tinta) riscosBau[i][aberto] = Tinta.apanha(g, 8, faz); else faz(); }
    });
    const tudo = []; for (const n in g) { lotesBau[n] = [tudo.length / 8, g[n].length / 8]; tudo.push(...g[n]); }
    const velho = gl.getParameter(gl.ARRAY_BUFFER_BINDING); baus = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, baus); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(tudo), gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, velho);
  }
  /** abertos = um sim ou não por baú, na ordem de poeBaus. */
  function pintaBaus(abertos, vista) { // vista: a de Contorno.risca
    if (!baus || !liga) return;
    const velho = gl.getParameter(gl.ARRAY_BUFFER_BINDING), lote = (n, t) => { gl.bindTexture(gl.TEXTURE_2D, tex[t]); gl.drawArrays(gl.TRIANGLES, ...lotesBau[n]); };
    usa(baus); gl.enable(gl.BLEND); gl.depthMask(false); abertos.forEach((_, i) => lote(i + 'sombra', 'sombra')); gl.depthMask(true); gl.disable(gl.BLEND);
    abertos.forEach((a, i) => { for (const n of ['frente', 'lado', 'topo', 'tampa']) lote(i + n + (a ? 1 : 0), 'bau_' + n); });
    usa(velho); if (Tinta && vista) Tinta.risca(abertos.map((a, i) => riscosBau[i]?.[a ? 1 : 0]), vista);
  }

  const usa = (b) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const [n, q, o] of [['p', 3, 0], ['t', 2, 12], ['c', 3, 20]]) gl.vertexAttribPointer(gl.getAttribLocation(prog, n), q, gl.FLOAT, false, 32, o); }; // o mesmo arranjo de corredores.js
  const FUNDO = 0.025; // relevo da tabuleta: até onde o painel entra para trás da moldura (1 = uma casa do mapa); 0 = lisa
  /** O relevo é o de corredores.js (portas e janelas); só a tabuleta o usa. A textura das alturas vai no lugar 1, como lá. */
  function comRelevo(sim) {
    gl.uniform1f(gl.getUniformLocation(prog, 'fundo'), sim ? FUNDO : 0); if (!sim) return;
    gl.uniform4f(gl.getUniformLocation(prog, 'liga'), 1, 1, 0, 0); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex.tabuleta_alto); gl.activeTexture(gl.TEXTURE0);
  }
  function pinta(x, y, z, relevo, vista) { // x, y, z = os olhos de quem anda; relevo = ligado ou não (tecla P); vista: a de Contorno.risca
    if (!pronta || !liga) return; olho = [x, y, z];
    const velho = gl.getParameter(gl.ARRAY_BUFFER_BINDING), lote = (n) => { gl.bindTexture(gl.TEXTURE_2D, tex[n]); gl.drawArrays(gl.TRIANGLES, ...lotes[n]); };
    usa(fixo); gl.enable(gl.BLEND); gl.depthMask(false); lote('sombra'); gl.depthMask(true); gl.disable(gl.BLEND);
    for (const n of ['barril', 'tampa', 'caixote', 'sacos']) lote(n); gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); lote('contorno'); gl.disable(gl.CULL_FACE); if (Tinta && vista) Tinta.risca(riscos, vista);
    gl.enable(gl.BLEND); lote('hera'); lote('flores'); lote('tabua'); comRelevo(relevo); lote('tabuleta'); comRelevo(false);
    const v = [], ordem = caras.map((c) => ({ ...c, l: Math.hypot(c.x - olho[0], c.z - olho[2]) || 1 })).sort((a, b) => b.l - a.l); // as de longe primeiro
    for (const { x, z, l, alt, larg } of ordem) {
      const rx = (-(z - olho[2]) / l) * larg / 2, rz = ((x - olho[0]) / l) * larg / 2;
      junta(v, 1, 3, (s, t) => [x + rx * (2 * s - 1), alt * t, z + rz * (2 * s - 1)], (s, t) => [s, 1 - t], (s, t) => mede(0.72, 1, Math.min(1, t * 2)));
    }
    usa(movel); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW);
    ordem.forEach(({ n }, i) => { gl.bindTexture(gl.TEXTURE_2D, tex[n]); gl.drawArrays(gl.TRIANGLES, i * 18, 18); });
    gl.disable(gl.BLEND); usa(velho);
  }

  window.Aderecos = {
    LUGARES, pinta, poeBaus, pintaBaus, get liga() { return liga; }, set liga(v) { liga = v; },
    /** Lê as pinturas e monta as peças, antes do primeiro quadro. */
    async prepara(GL, PROG) {
      gl = GL; prog = PROG; Tinta = window.Contorno?.(gl) || null;
      const P = window.PecasAderecos, nomes = { barril: 'barril', tampa: 'barril_tampa', caixote: 'caixote', saco: 'saco', flores: 'flores', erva: 'erva', hera: 'hera', tabuleta: 'tabuleta', tabuleta_alto: 'tabuleta_alto' }, antiga = gl.getParameter(gl.TEXTURE_BINDING_2D);
      const textura = (n, f, repete, lado = 512) => {
        const k = document.createElement('canvas'); k.width = k.height = lado; f(k.getContext('2d')); // lados de 512 (a tabuleta, por causa das letras, 1024): o WebGL pede potências de 2 para repetir e para as reduções
        gl.bindTexture(gl.TEXTURE_2D, (tex[n] = gl.createTexture())); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, k); gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, repete ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      };
      await Promise.all(Object.entries(nomes).map(async ([n, p]) => { const i = new Image(); i.src = P[p]; await i.decode(); asp[n] = i.width / i.height; const lado = n.startsWith('tabuleta') ? 1024 : 512; textura(n, (c) => c.drawImage(i, 0, 0, lado, lado), n === 'barril', lado); }));
      if (window.PecasBau) await Promise.all(Object.entries(PecasBau).map(async ([n, p]) => { const i = new Image(); i.src = p; await i.decode(); textura('bau_' + n, (c) => c.drawImage(i, 0, 0, 512, 512)); })); // 'bau_': a tampa do barril também se chama 'tampa'
      textura('sombra', (c) => { const g = c.createRadialGradient(256, 256, 60, 256, 256, 256); g.addColorStop(0, 'rgba(0,0,0,0.6)'); g.addColorStop(0.5, 'rgba(0,0,0,0.34)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, 512, 512); });
      gl.bindTexture(gl.TEXTURE_2D, antiga); tex.sacos = tex.contorno = tex.saco; tex.tabua = tex.tabuleta; monta(); pronta = true;
    },
  };
})();
