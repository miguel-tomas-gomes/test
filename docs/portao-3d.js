// O portão maciço (utilizador, 29/12/2026): arco de pedra saído da parede, duas portas recuadas que abrem para dentro, pregos, ferros e argolas. Serve às ruas, à floresta e ao porto; as cores vêm todas da pintura de sempre (pecas/novas/portao.png).
// Aqui só há a forma e os tempos; cada página põe os vértices no seu desenho. Experimenta-se em portao-3d.html, que tem a sua própria cópia.
window.Portao3D = (() => {
  const PW = 876, PH = 1000, MEIO = 436, BOCA = { x0: 192, x1: 680, r: 244, y: 409 }; // a pintura e a boca do arco, em pontos dela
  const ALTO = 1.04, FORA = 0.035, DENTRO = 0.1, GROSSA = 0.03, FUNDO = 0.82; // num portão de ALTO passos: quanto o arco sai da parede, quanto as portas recuam, a grossura delas e até onde vai o escuro lá atrás. Num maior cresce tudo
  const ABRE = (84 * Math.PI) / 180, FOLGA = 0.02; // quanto as portas abrem; quanto o buraco na parede é maior do que a boca (o arco tapa-o)
  const TEMPO = { portas: 900, anda: 650, escuro: 1100, volta: 350 }; // milésimos: as portas acabam de abrir; começa-se a andar; fica tudo preto; e, do outro lado, volta a ver-se
  const TEMPO_PORTA = { portas: 500, anda: 350, escuro: 750, volta: 350 }; // o mesmo, para as portas das casas e do esgoto, mais leves (experimentadas em porta-casa-3d.html)
  const ARGOLAS = [[388, 620], [482, 620]], FERROS = [[205, 380, 355, 396], [505, 380, 665, 396], [202, 871, 357, 887], [509, 871, 668, 887]];
  const PREGOS = [[301, 273], [359, 243], [405, 240], [466, 239], [511, 242], [568, 270], [231, 326], [635, 325], [231, 462], [639, 462], [229, 544], [639, 543], [228, 630], [640, 631], [227, 714], [640, 712], [227, 800], [642, 798], [228, 925], [634, 922], [297, 957], [357, 958], [407, 957], [466, 956], [511, 956], [565, 955]];
  const FERRO = [30, 30], PEDRA = [100, 640]; // onde, na pintura, está a cor do ferro (posta por 'pintura' num canto vazio) e pedra lisa
  const mede = (a, b, t) => a + (b - a) * t;
  const macio = (q) => { q = Math.max(0, Math.min(1, q)); return q * q * (3 - 2 * q); };

  /** A pintura para as formas: sem as argolas, que são maciças, e com um quadrado da cor do ferro no canto. */
  function pintura(img) {
    const tela = (w, h, f) => { const k = document.createElement('canvas'); k.width = w; k.height = h; f(k.getContext('2d')); return k; }, k = img.width / PW, W = 68, A = 84;
    return tela(1024, 1024, (c) => {
      c.scale(1024 / PW, 1024 / PH); c.drawImage(img, 0, 0, PW, PH);
      for (const [x, y] of ARGOLAS) c.drawImage(tela(W, A, (q) => { // a madeira logo abaixo, de beiras esbatidas
        q.save(); q.scale(1, A / W); const g = q.createRadialGradient(W / 2, W / 2, W * 0.36, W / 2, W / 2, W * 0.5); g.addColorStop(0, '#000'); g.addColorStop(1, 'rgba(0,0,0,0)'); q.fillStyle = g; q.fillRect(0, 0, W, W); q.restore();
        q.globalCompositeOperation = 'source-in'; q.drawImage(img, (x - W / 2) * k, (y + 38) * k, W * k, A * k, 0, 0, W, A);
      }), x - W / 2, y - 50);
      c.fillStyle = '#16120f'; c.fillRect(0, 0, 60, 60);
    });
  }

  // o caminho da boca do arco, da esquerda para a direita, e a beira de fora no mesmo rumo
  const cabe = (x, y) => (y > 478 ? x > 23 && x < 855 : y > 383 ? x > 7 + Math.max(0, y - 455) * 0.6 && x < 868 - Math.max(0, y - 455) * 0.6 : ((x - 438) / 417) ** 2 + ((y - 383) / 372) ** 2 < 1 || (x > 364 + (y - 4) * 0.1 && x < 516 - (y - 4) * 0.1 && y > 4 && y < 170));
  const CAMINHO = []; {
    const junta = (x, y, nx, ny) => { let k = 60; while (k < 700 && cabe(x + nx * (k + 1), y + ny * (k + 1))) k++; CAMINHO.push({ x, y, nx, ny, X: x + nx * k, Y: y + ny * k }); }, LADO = [1000, 800, 640, 479, 477, 466, 456, 440, 420], N = 72;
    for (const y of LADO) junta(BOCA.x0, y, -1, 0);
    for (let i = 0; i <= N; i++) { const a = Math.PI * (1 - i / N); junta(MEIO + BOCA.r * Math.cos(a), BOCA.y - BOCA.r * Math.sin(a), Math.cos(a), -Math.sin(a)); }
    for (const y of [...LADO].reverse()) junta(BOCA.x1, y, 1, 0);
  }

  /** Um portão. meio: [x, z], o meio dele ao pé da parede; fora: para que lado olha; soleira: com chão de pedra na boca (nas ruas é a calçada que entra).
   *  Devolve listas com nove números por vértice: x, y, z, os dois da imagem, a luz (0 a 1) e para onde está virado. corpo: o arco; folhas: as duas portas; alem: o escuro para lá delas, que só se vê com elas abertas. */
  function forma({ meio, fora: [a, b], alto = ALTO, soleira = false }) {
    const E = alto / PH, K = alto / ALTO, F = FORA * K, D = DENTRO * K, G = GROSSA * K, X = (x) => (x - MEIO) * E, Y = (y) => (PH - y) * E;
    const menos = (p, q) => p.map((v, i) => v - q[i]), cruz = (p, q) => [p[1] * q[2] - p[2] * q[1], p[2] * q[0] - p[0] * q[2], p[0] * q[1] - p[1] * q[0]], um = (v) => { const l = Math.hypot(...v) || 1; return v.map((k) => k / l); };
    const roda = ([x, y, z]) => [b * x + a * z, y, b * z - a * x]; // daqui (x para a direita de quem olha para o portão, z para fora) para o mundo
    // ponto: { p: sítio, t: ponto da pintura, s: luz, n: para onde está virado (se faltar, o da face, para o lado de 'para') }
    const tri = (v, q, para) => { let n = um(cruz(menos(q[1].p, q[0].p), menos(q[2].p, q[0].p))); if (!n[0] && !n[1] && !n[2]) return; if (para && n[0] * para[0] + n[1] * para[1] + n[2] * para[2] < 0) n = n.map((k) => -k); for (const { p, t, s = 1, n: m } of q) { const [x, y, z] = roda(p); v.push(meio[0] + x, y, meio[1] + z, t[0] / PW, t[1] / PH, s, ...roda(m || n)); } };
    const quad = (v, p, q, r, o, para) => { tri(v, [p, q, r], para); tri(v, [p, r, o], para); };
    const naPeca = (x, y, z, s, n) => ({ p: [X(x), Y(y), z], t: [x, y], s, n });
    const corpo = [], alem = [], folhas = [[BOCA.x0, 1], [BOCA.x1, -1]].map(([x, lado]) => { const [gx, , gz] = roda([X(x), 0, -D]); return { v: [], lado, gonzo: [meio[0] + gx, meio[1] + gz] }; }), folha = (x) => folhas[x < MEIO ? 0 : 1].v;

    for (let i = 1; i < CAMINHO.length; i++) {
      const p = CAMINHO[i - 1], q = CAMINHO[i], para = [p.nx, -p.ny, 0], dela = folha((p.x + q.x) / 2);
      quad(corpo, naPeca(p.x, p.y, F), naPeca(q.x, q.y, F), naPeca(q.X, q.Y, F), naPeca(p.X, p.Y, F), [0, 0, 1]);
      const beira = (o, z, s) => { const k = 8 + ((F - z) / E) * 0.4; return { p: [X(o.X), Y(o.Y), z], t: [o.X - o.nx * k, o.Y - o.ny * k], s }; }; // por fora: a cor da pedra logo ao lado
      quad(corpo, beira(p, F, 0.9), beira(q, F, 0.9), beira(q, 0, 0.62), beira(p, 0, 0.62), para);
      const dentro = (o, k) => { const f = 6 + (k * (F + D)) / E; return { p: [X(o.x), Y(o.y), F - (F + D) * k], t: [o.x + o.nx * f, o.y + o.ny * f], s: 0.9 - 0.42 * k }; }; // por dentro: continua a pedra da frente, com as mesmas juntas
      for (let k = 0; k < 4; k++) quad(corpo, dentro(p, k / 4), dentro(q, k / 4), dentro(q, (k + 1) / 4), dentro(p, (k + 1) / 4), para.map((v) => -v));
      const ANEIS = [[0, 0.5], [0.05, 0.68], [0.12, 0.84], [0.22, 0.95], [0.4, 1], [1, 1]]; // as portas: mais escuras junto à pedra e debaixo do arco
      const tabua = (o, [k, s]) => { const x = o.x + (MEIO - o.x) * k, y = o.y + (Math.max(o.y, BOCA.y) - o.y) * k; return naPeca(x, y, -D, s * (0.78 + 0.22 * Math.min(1, Math.max(0, (y - 165) / 160)))); };
      for (let k = 1; k < ANEIS.length; k++) quad(dela, tabua(p, ANEIS[k - 1]), tabua(q, ANEIS[k - 1]), tabua(q, ANEIS[k]), tabua(p, ANEIS[k]), [0, 0, 1]);
      const grossa = (o, z) => ({ p: [X(o.x), Y(o.y), z], t: [o.x - o.nx * 34, o.y - o.ny * 34], s: 0.4 }); // a grossura delas, em cima e do lado dos gonzos
      quad(dela, grossa(p, -D), grossa(q, -D), grossa(q, -D - G), grossa(p, -D - G), para);
    }
    for (const { v, lado } of folhas) for (let i = 0; i < 6; i++) { // e ao meio, que se vê ao abrir
      const y = (j) => 165 + (835 * j) / 6, e = (l, z) => ({ p: [X(MEIO), Y(l), z], t: [MEIO - lado * (30 - (z + D) / E), Math.max(l, 215)], s: 0.6 }); quad(v, e(y(i), -D), e(y(i + 1), -D), e(y(i + 1), -D - G), e(y(i), -D - G), [lado, 0, 0]);
    }
    // ferragens
    const caixa = (x0, y0, x1, y1, sai) => {
      const v = folha(x0), z = -D, Z = z + sai * K, ferro = (x, y, w, s) => ({ p: [X(x), Y(y), w], t: FERRO, s }); quad(v, naPeca(x0, y0, Z), naPeca(x1, y0, Z), naPeca(x1, y1, Z), naPeca(x0, y1, Z), [0, 0, 1]);
      for (const [c, d, e, f, para] of [[x0, y0, x1, y0, [0, 1, 0]], [x0, y1, x1, y1, [0, -1, 0]], [x0, y0, x0, y1, [-1, 0, 0]], [x1, y0, x1, y1, [1, 0, 0]]]) quad(v, ferro(c, d, Z, 0.8), ferro(e, f, Z, 0.8), ferro(e, f, z, 0.6), ferro(c, d, z, 0.6), para);
    };
    for (const f of FERROS) caixa(...f, 0.012);
    for (const [cx, cy] of PREGOS) {
      const N = 10, M = 3, R = 11, e = (i, j) => { const w = (2 * Math.PI * (i % N)) / N, h = (Math.PI / 2) * (j / M), r = j === M ? 0 : Math.cos(h); return naPeca(cx + R * r * Math.cos(w), cy - R * r * Math.sin(w), -D + 0.011 * K * Math.sin(h), 1, [r * Math.cos(w), r * Math.sin(w), Math.sin(h)]); };
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) quad(folha(cx), e(i, j), e(i + 1, j), e(i + 1, j + 1), e(i, j + 1));
    }
    for (const [cx, cy] of ARGOLAS) { // pende de um olhal; a parte de baixo fica um pouco afastada da porta
      caixa(cx - 7, cy - 33, cx + 7, cy - 19, 0.016); const N = 24, M = 6, R = 24 * E, r = 2.9 * E;
      const e = (i, j) => { const w = (2 * Math.PI * (i % N)) / N, h = (2 * Math.PI * (j % M)) / M, n = [Math.cos(h) * Math.cos(w), Math.cos(h) * Math.sin(w), Math.sin(h)], l = R + r * Math.cos(h), y = l * Math.sin(w); return { p: [X(cx) + l * Math.cos(w), Y(cy) + y, -D + 0.012 * K + r * Math.sin(h) + (R - y) * 0.22], t: FERRO, n, s: 1 + 0.9 * Math.max(0, (n[1] + n[2]) * 0.6) }; };
      for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) quad(folha(cx), e(i, j), e(i + 1, j), e(i + 1, j + 1), e(i, j + 1));
    }
    // para lá das portas: uma caixa preta e, com soleira, o chão de pedra que se perde nela
    const L = 0.49 * K, C = 1.2 * K, f = -FUNDO * K, t = -0.02 * K, preto = (x, y, z) => ({ p: [x, y, z], t: PEDRA, s: 0 });
    quad(alem, preto(-L, C, f), preto(L, C, f), preto(L, -0.01, f), preto(-L, -0.01, f), [0, 0, 1]); quad(alem, preto(-L, C, f), preto(L, C, f), preto(L, C, t), preto(-L, C, t), [0, -1, 0]);
    for (const l of [-1, 1]) quad(alem, preto(l * L, C, f), preto(l * L, C, t), preto(l * L, -0.01, t), preto(l * L, -0.01, f), [-l, 0, 0]);
    if (soleira) {
      const laje = (v, z0, z1, s0, s1, w) => { const e = (x, z, s, u, h) => ({ p: [x, 0.004, z], t: [u, h], s }); quad(v, e(-w, z0, s0, 40, 595), e(w, z0, s0, 180, 595), e(w, z1, s1, 180, 660), e(-w, z1, s1, 40, 660), [0, 1, 0]); };
      laje(corpo, F, -D - G, 0.85, 0.45, BOCA.r * E); laje(alem, -D - G, f, 0.4, 0, L);
    }
    return { corpo, folhas, alem };
  }

  /** O buraco na parede. meia: meia largura; pe: até que altura os lados vão a direito; cimo(x): altura dele a x passos do meio. */
  const boca = (alto = ALTO) => { const E = alto / PH, meia = BOCA.r * E + FOLGA, pe = (PH - BOCA.y) * E; return { meia, pe, cimo: (x) => pe + Math.sqrt(Math.max(0, meia * meia - x * x)) }; };
  /** Uma parede de x0 a x1 (a contar do meio do portão) e de y0 a y1, com o buraco: quadrados [[x, y] x 4], a começar em cima à esquerda. */
  function parede(x0, x1, y0, y1, alto, linhas = 1) {
    const { meia, cimo } = boca(alto), feitos = [], N = 24;
    for (const [e, d] of [[x0, -meia], [meia, x1]]) for (let i = 0; i < linhas; i++) { const h = (j) => y1 + ((y0 - y1) * j) / linhas; feitos.push([[e, h(i)], [d, h(i)], [d, h(i + 1)], [e, h(i + 1)]]); }
    if (y0 < 0) feitos.push([[-meia, 0], [meia, 0], [meia, y0], [-meia, y0]]);
    for (let i = 0; i < N; i++) { const p = -meia + (2 * meia * i) / N, q = -meia + (2 * meia * (i + 1)) / N; feitos.push([[p, y1], [q, y1], [q, cimo(q)], [p, cimo(p)]]); }
    return feitos;
  }

  /** Uma porta de casa a abrir. Fechada, continua a ser a pintada, com relevo; isto só se desenha enquanto abre, no sítio exato onde o relevo já punha a madeira.
   *  meio: [x, z], o meio da pintura ao pé do chão; fora: para que lado olha; alto: altura da pintura; fundo: quanto o relevo recua a madeira; curva(y): quanto a parede se chega para cá a essa altura.
   *  Listas como as de 'forma', mas com a imagem em partes da pintura da porta. boca: o que se vê pelo vão, para abrir caminho ao resto; soleira: o degrau; escuro: a caixa preta lá atrás; folha: a porta, que roda no gonzo. */
  function porta({ meio, fora: [a, b], alto, fundo, curva = () => 0 }) {
    const W = 302, A = 496, x0 = 62.2, x1 = 239.4, topo = 64.7, r = 88.6, h = 63.9, cx = (x0 + x1) / 2, E = alto / A, X = (x) => (x - W / 2) * E, Y = (y) => (A - y) * E; // medidas de pecas/cortar-porta.py
    const N = 32, T = -fundo - 0.018, BAIXO = A + 25, MADEIRA = [100, 300], cimo = (x) => topo + h * (1 - Math.sqrt(Math.max(0, 1 - ((x - cx) / r) ** 2))); // T: as costas da porta; BAIXO: passa do chão, que a tapa, para não haver fresta
    const no = (x, z) => [meio[0] + b * x + a * z, meio[1] + b * z - a * x], quad = (v, q, [n, m, o]) => { for (const i of [0, 1, 2, 0, 2, 3]) { const { p: [x, y, z], t, s = 1 } = q[i], [px, pz] = no(x, z); v.push(px, y, pz, t[0] / W, Math.min(t[1], A - 2) / A, s, b * n + a * o, m, b * o - a * n); } };
    const da = (x, y, z, s, t = [x, y]) => ({ p: [X(x), Y(y), z + curva(Y(y))], t, s }), folha = [], boca = [], soleira = [], escuro = [];
    for (let i = 0; i < N; i++) { // em tiras: a frente, as costas e a beira de cima
      const x = (j) => cx - r * Math.cos((Math.PI * j) / N), p = x(i), q = x(i + 1), P = cimo(p), Q = cimo(q), m = Math.hypot(q - p, Q - P), alturas = (k) => [mede(P, 180, k), mede(Q, 180, k)];
      const faixas = [...[0, 1].map(alturas), [340, 340], [A, A]]; for (let k = 1; k < faixas.length; k++) for (const v of [folha, boca]) quad(v, [da(p, faixas[k - 1][0], -fundo), da(q, faixas[k - 1][1], -fundo), da(q, faixas[k][1], -fundo), da(p, faixas[k][0], -fundo)], [0, 0, 1]);
      quad(folha, [da(p, A, -fundo), da(q, A, -fundo), da(q, BAIXO, -fundo), da(p, BAIXO, -fundo)], [0, 0, 1]);
      quad(folha, [da(q, Q, T, 0.5), da(p, P, T, 0.5), da(p, BAIXO, T, 0.5), da(q, BAIXO, T, 0.5)], [0, 0, -1]);
      quad(folha, [da(p, P, T, 0.45, [p, P + 22]), da(q, Q, T, 0.45, [q, Q + 22]), da(q, Q, -fundo, 0.45, [q, Q + 22]), da(p, P, -fundo, 0.45, [p, P + 22])], [(Q - P) / m, (q - p) / m, 0]);
    }
    for (const [x, l] of [[x0, -1], [x1, 1]]) { const e = (y, z) => da(x, y, z, 0.6, [x - l * (8 - (z + fundo) / E), y]); quad(folha, [e(cimo(x), -fundo), e(cimo(x), T), e(BAIXO, T), e(BAIXO, -fundo)], [l, 0, 0]); } // a grossura, dos gonzos e do puxador
    const chao = (v, y, s, t) => quad(v, [[x0, 0, 0], [x1, 0, 1], [x1, -fundo, 2], [x0, -fundo, 3]].map(([x, z, i]) => ({ p: [X(x), y, z], t: t[i], s })), [0, 1, 0]);
    chao(boca, 0, 1, [MADEIRA, MADEIRA, MADEIRA, MADEIRA]); chao(soleira, 0.0005, 0.6, [[12, 225], [12, 335], [40, 335], [40, 225]]);
    const L = 0.45, C = 1.2, f = -fundo - 0.78, preto = (x, y, z) => ({ p: [x, y, z], t: MADEIRA, s: 0 });
    quad(escuro, [preto(-L, C, f), preto(L, C, f), preto(L, 0, f), preto(-L, 0, f)], [0, 0, 1]); quad(escuro, [preto(-L, C, f), preto(L, C, f), preto(L, C, -fundo), preto(-L, C, -fundo)], [0, -1, 0]);
    for (const l of [-1, 1]) quad(escuro, [preto(l * L, C, f), preto(l * L, C, -fundo), preto(l * L, 0, -fundo), preto(l * L, 0, f)], [-l, 0, 0]);
    return { folha, boca, soleira, escuro, lado: 1, gonzo: no(X(x0), -fundo) };
  }

  /** Passar o portão (ou, com TEMPO_PORTA, uma porta), ms milésimos depois de começar: aberta e anda de 0 a 1; claro: quanto se vê. */
  const passa = (ms, T = TEMPO) => { const q = Math.max(0, Math.min(1, (ms - T.anda) / (T.escuro - T.anda))); return { aberta: macio(ms / T.portas), anda: q, claro: 1 - q * q }; };
  /** Uma porta aberta não se mexe: roda-se a vista ao contrário, à volta do gonzo. dx, dz: para onde se olha. */
  function vista({ lado, gonzo: [x, z] }, aberta, [ox, oy, oz], dx, dz) {
    const w = lado * aberta * ABRE, c = Math.cos(w), s = Math.sin(w), volta = (p, q) => [p * c - q * s, p * s + q * c], [ex, ez] = volta(ox - x, oz - z), [p, q] = volta(dx, dz);
    return { olho: [x + ex, oy, z + ez], rodar: [p, q, -q, p] };
  }
  const sitios = (v) => { const s = []; for (let i = 0; i < v.length; i += 9) s.push(v[i], v[i + 1], v[i + 2]); return s; }; // só o sítio de cada vértice, para contorno.js
  return { TEMPO, TEMPO_PORTA, FUNDO, pintura, forma, porta, boca, parede, passa, vista, sitios };
})();
