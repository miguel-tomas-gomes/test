// Biblioteca real: um labirinto de estantes, à luz das velas. Anda-se como no castelo (castelo.js).
// As peças vêm de biblioteca-pecas.js (pecas/cortar-biblioteca.py); os vultos, de vulto-longe.js.
// Em biblioteca.html há o duelo com o Poeta, à frente da esfera (JOGO); biblioteca-luz.html corre este mesmo ficheiro sem ele. Chega-se pela porta grande do castelo (passaPorta, em castelo.js), com o jogo guardado; aberta de outra maneira, ou num salto do dev.js, usa um baralho de experiência e não guarda nada.
// O sítio está todo em MAPA; x cresce para este, z para sul, uma letra = 1 passo.
(async function () {
  // . anda-se   E a esfera armilar: vê-se, mas não se pisa   # estantes (ou parede de pedra: ver PAREDES)
  // começa-se a sudeste, com a porta nas costas. O caminho é um S para oeste, para leste e para norte, até à sala da esfera: 41 passos, com um inimigo a cada 8 ou 9.
  // Entre cada dois inimigos há dois becos, cada um com o seu baú, e nos três primeiros troços também um anel ou uma galeria comprida
  const MAPA = [
    '#######################',
    '##########.E.##########',
    '##########...##########',
    '##########...##########',
    '###########.###########',
    '###.....#.#.###...#####',
    '#######.#.#.#####.#####',
    '###.###.............#.#',
    '###.#############.#.#.#',
    '###.....#########.#...#',
    '#######.#########.#.###',
    '###.###.............###',
    '###.###.###.###########',
    '###.....###...#...#####',
    '#####.#.#######.#######',
    '#.###.#...............#',
    '#.###.###.###.###.###.#',
    '#.........###.....###.#',
    '#######################',
  ];
  const INICIO = { x: 17, y: 17, dir: 0 }; // dir: 0 norte, 1 este, 2 sul, 3 oeste
  // um baú ao fundo de cada beco, pela ordem do caminho. estrelas: uma carta que ainda não se tenha; nunca 5, que podia sair a do Poeta ou a do Adamastor. O jogo guardado conta-os por esta ordem: não a trocar. Só cartas, sem escudos: daqui já não se volta à cidade, onde se gastam (utilizador, 29/12/2026)
  const BAUS = [{ x: 17, y: 13, estrelas: 3 }, { x: 21, y: 17, estrelas: 3 }, { x: 1, y: 15, estrelas: 4 }, { x: 3, y: 11, estrelas: 3 }, { x: 3, y: 7, estrelas: 4 }, { x: 13, y: 13, estrelas: 3 }, { x: 21, y: 7, estrelas: 4 }, { x: 15, y: 5, estrelas: 3 }, { x: 9, y: 5, estrelas: 4 }, { x: 3, y: 5, estrelas: 4 }];
  // os inimigos que hão de vir, em casas por onde se passa sempre; o último é o chefe, o Poeta, à frente da esfera (ENCONTRO). Os outros, por agora, são só vultos, sem encontro
  // x, y: a casa onde se dá o encontro; em: onde está o vulto, se não for no meio dela; foge: a que distância se desfaz e em quanto
  const INIMIGOS = [{ x: 11, y: 15, alto: 0.5, foge: [0.45, 0.5] }, { x: 7, y: 11, alto: 0.5, foge: [0.45, 0.5] }, { x: 15, y: 11, alto: 0.5, foge: [0.45, 0.5] }, { x: 14, y: 7, alto: 0.5, foge: [0.45, 0.5] }, { quem: 'poeta', premio: 'pessoa', mao: ['pessoa', 'camoes', 'isabel', 'ines', 'cravo'], x: 11, y: 2, alto: 0.7, em: [11.5, 2.3], foge: [0.3, 0.4] }];

  // o que não é estante: casa, para que lado se olha (como dir), peça. A escada encosta-se às estantes; as outras peças põem ali parede de pedra
  const TAMANHO = { janela: [1.36, 0.14], estandarte: [0.92, 0.5], porta: [1.24, 0], escada: [1.12, 0] }; // altura, distância ao chão
  const PAREDES = [
    [17, 17, 2, 'porta'], [15, 17, 2, 'janela'], [14, 15, 0, 'escada'], [18, 15, 2, 'escada'], [21, 15, 1, 'estandarte'], [21, 16, 1, 'janela'], [15, 13, 0, 'estandarte'],
    [7, 15, 3, 'estandarte'], [9, 17, 1, 'estandarte'], [9, 16, 1, 'escada'], [7, 17, 2, 'janela'], [1, 17, 3, 'estandarte'], [1, 16, 3, 'janela'], [5, 14, 3, 'escada'], [3, 12, 3, 'janela'],
    [7, 9, 0, 'estandarte'], [5, 9, 0, 'escada'], [3, 8, 3, 'janela'], [9, 11, 0, 'escada'], [13, 11, 0, 'escada'], [11, 13, 2, 'estandarte'],
    [19, 11, 1, 'estandarte'], [19, 10, 1, 'escada'], [21, 8, 1, 'janela'], [17, 5, 0, 'estandarte'], [16, 5, 0, 'janela'], [15, 7, 0, 'escada'],
    [10, 7, 0, 'estandarte'], [12, 7, 0, 'estandarte'], [9, 7, 2, 'escada'], [7, 7, 3, 'estandarte'], [4, 5, 0, 'janela'],
    [10, 1, 0, 'janela'], [11, 1, 0, 'janela'], [12, 1, 0, 'janela'], [10, 3, 2, 'estandarte'], [12, 3, 2, 'estandarte'],
  ];
  // o que está de pé: peça, x, z, altura
  const PE = [
    ['armilar', 11.5, 1.5, 1.3], ['coluna', 10.24, 1.24, 1.74], ['coluna', 12.76, 1.24, 1.74], ['coluna', 10.24, 3.76, 1.74], ['coluna', 12.76, 3.76, 1.74],
    ['candelabro', 13.2, 17.8, 0.76], ['candelabro', 21.8, 15.2, 0.76], ['candelabro', 15.2, 13.2, 0.76], ['candelabro', 7.2, 15.8, 0.76], ['candelabro', 9.8, 17.8, 0.76], ['candelabro', 1.2, 17.8, 0.76], ['candelabro', 3.2, 13.8, 0.76], ['candelabro', 7.8, 9.2, 0.76], ['candelabro', 3.2, 9.8, 0.76], ['candelabro', 11.2, 13.8, 0.76],
    ['candelabro', 19.8, 11.8, 0.76], ['candelabro', 19.8, 7.2, 0.76], ['candelabro', 21.8, 9.8, 0.76], ['candelabro', 17.8, 5.2, 0.76], ['candelabro', 7.2, 7.8, 0.76], ['candelabro', 7.8, 5.2, 0.76],
    ['globo', 19.3, 15.72, 0.42], ['globo', 5.72, 16.3, 0.42], ['globo', 17.28, 9.5, 0.42], ['globo', 10.3, 11.28, 0.42], ['leitoril', 14.5, 17.28, 0.4], ['leitoril', 3.72, 12.5, 0.4], ['leitoril', 21.28, 8.5, 0.4], ['leitoril', 4.5, 5.72, 0.4],
    ['livros', 17.82, 16.4, 0.27], ['livros', 12.4, 15.18, 0.27], ['livros', 7.18, 12.5, 0.27], ['livros', 5.5, 9.82, 0.27], ['livros', 13.4, 11.82, 0.27], ['livros', 19.18, 9.8, 0.27], ['livros', 16.4, 5.82, 0.27], ['livros', 13.4, 7.82, 0.27], ['livros', 8.5, 7.18, 0.27], ['livros', 9.18, 6.3, 0.27], ['livros', 11.82, 5.2, 0.27],
  ];
  const LUSTRES = [[17, 16], [14, 15], [14, 17], [20, 15], [15, 13], [11, 15], [8, 15], [9, 17], [5, 16], [5, 13], [2, 17], [3, 12], [7, 12], [7, 9], [4, 9], [9, 11], [12, 11], [12, 13], [16, 11], [19, 11], [19, 8], [17, 8], [21, 8], [16, 7], [12, 7], [8, 7], [7, 5], [4, 5], [16, 5], [11, 5], [11, 3]]; // casas com lustre no teto
  const TAPETES = [[17, 15, 17, 17], [8, 15, 16, 15], [8, 11, 16, 11], [12, 7, 16, 7], [11, 2, 11, 6]]; // sempre a direito, da primeira à última casa
  const ALTO = 1.75, ESTANTE = 1.6, FUNDURA = 0.06, LUSTRE = 0.6; // alturas do teto, das estantes e dos lustres; quanto as prateleiras entram na parede
  const VELA = [1, 0.66, 0.34], NEVOA = [0.17, 0.115, 0.11]; // a luz das velas; o escuro ao longe
  // a luz de cada altura do sol (seno: -1 meia-noite, 0 no horizonte, 1 meio-dia): a que as janelas espalham, a do feixe que entra por elas, a cor do vidro, e a que há em todo o lado
  const HORAS = [
    { e: -0.35, ceu: [0.1, 0.15, 0.3], feixe: [1, 0.45, 0.2], vidro: [0.13, 0.18, 0.34], sombra: [0.37, 0.32, 0.37] },
    { e: 0, ceu: [0.5, 0.36, 0.36], feixe: [1.05, 0.52, 0.24], vidro: [1.05, 0.68, 0.52], sombra: [0.46, 0.39, 0.41] },
    { e: 0.7, ceu: [0.52, 0.62, 0.78], feixe: [1.1, 0.88, 0.58], vidro: [1.05, 1.03, 1], sombra: [0.55, 0.48, 0.48] },
    { e: 1, ceu: [0.58, 0.72, 0.94], feixe: [1.1, 1, 0.82], vidro: [1.1, 1.1, 1.1], sombra: [0.59, 0.52, 0.52] },
  ];
  // a luz de dentro da esfera armilar: onde está, a cor, e por onde sai da sala: a porta (z) e o fim do corredor (z), ambos com meio passo para cada lado
  const ESFERA = { x: 11.5, y: 0.78, z: 1.5, cor: [1, 0.76, 0.42], porta: 4, fim: 7 };
  const NASCE = 6, POE = 19, LUAR = [0.3, 0.4, 0.66]; // como no castelo: horas a que o sol nasce e se põe; o feixe da lua
  // hora: de 0 a 24; geral: a luz que há em todo o lado, sem mexer nas velas nem nas janelas; velas e janelas: força de cada luz; esfera: a luz de dentro da esfera armilar (0 = apagada); nevoa: de 0 a 1, também torna os feixes mais espessos; luz: claridade de tudo. Experimentam-se em biblioteca-luz.html
  const AJUSTE = { hora: 23, geral: 0.4, velas: 1, janelas: 1.9, nevoa: 0.25, luz: 1, esfera: 0.5 };
  const OLHO = 0.4, RECUO = 0.42, LUZ_BAU = 2, SOME = [0.06, 0.24], SOME_LARGO = [0.22, 0.48]; // SOME: a que distância se desfaz o que está de pé; o que é largo, mais cedo, para não tapar a vista
  // medidas das pinturas, em partes da imagem. Estante: os lados e o alto e baixo de cada prateleira; o resto é madeira à face
  const LADOS = [31 / 576, 542 / 576], VAOS = [[30, 303], [322, 565], [584, 818], [836, 1065], [1083, 1310], [1329, 1558]].map((v) => v.map((k) => k / 1882));
  const VAO = { meio: 0.506, meia: 0.2255, arco: 0.2438, fim: 0.9497, sobe: 0.1115 }; // o vidro dentro da moldura da janela (pecas/cortar-biblioteca.py escreve-as)

  const AMBIENTE = { biblioteca: 0.5 }; // som de fundo (ambiente-biblioteca.js: um órgão abafado, muito ao longe) e a sua força
  // vencido o Poeta (o último de INIMIGOS), a esfera começa a girar sozinha (utilizador, 29/12/2026), com quem joga ao pé dela e virado para ela: cada vez mais depressa, tudo fica branco e passa-se ao cais com nevoeiro (adamastor.js), que começa nesse branco: D. Sebastião e, vencido ele, o Adamastor
  // dura: em segundos; voltas: as que dá até ao fim; branco: em que partes da cena começa a clarear e fica todo branco; luz: quanto cresce a de dentro da esfera
  const CENA = { dura: 8, voltas: 8, branco: [0.7, 0.93], luz: 2.4, pagina: 'adamastor.html#esfera' };
  const PARTES = { aros: [[0, 1, 0], 1], aro1: [[0.814, 0.58, 0], -1.25], aro2: [[-0.583, 0.812, 0], 1.1], terra: [[0, 1, 0], -0.7] }; // o que gira: à volta de que eixo e a que passo dos aros de fora
  const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]], L = MAPA[0].length, A = MAPA.length;
  const letra = (x, z) => (MAPA[z] || '')[x] || '#', livre = (x, z) => letra(x, z) === '.', aberto = (x, z) => letra(x, z) !== '#';
  const negro = document.getElementById('negro'), JOGO = !!(negro && window.Cena); // só em biblioteca.html
  const cv = document.getElementById('c'), ajuda = document.getElementById('ajuda'), rumo = document.getElementById('rumo'), poeBussola = window.Bussola?.(INICIO.dir), dedos = document.getElementById('dedos');
  const gl = cv.getContext('webgl', { alpha: false, antialias: true });
  if (!gl) { ajuda.textContent = 'Este navegador não consegue mostrar a biblioteca (falta WebGL).'; return; }

  // ---------- desenho em 3D ----------
  // a luz é calculada uma só vez, canto a canto (luzEm), e segue com os vértices
  const PROG = gl.createProgram();
  const FEIXES = 4, [ALTA, CHAO] = TAMANHO.janela, MEIA = 0.152, N3 = (k) => k.toFixed(4); // FEIXES: quantas janelas deitam feixe ao mesmo tempo (as que se veem, da mais perto para a mais longe); MEIA: meia largura do vidro, em passos
  const VIDRO_Y = { baixo: CHAO + ALTA * (1 - VAO.fim), arco: CHAO + ALTA * (1 - VAO.arco), cima: CHAO + ALTA * (1 - VAO.arco + VAO.sobe) };
  [[gl.VERTEX_SHADER, `attribute vec3 p; attribute vec2 t; attribute vec4 c; attribute vec2 s; uniform vec3 olho, centro; uniform mat3 giro; uniform vec4 rodar; uniform vec2 lente; varying vec2 uv; varying vec4 cor; varying vec2 sitio; varying vec3 longe;
    void main() { vec3 q = centro + giro * (p - centro) - olho; float z = q.x * rodar.x + q.z * rodar.y, x = q.x * rodar.z + q.z * rodar.w; uv = t; cor = c; sitio = s; longe = q; gl_Position = vec4(x * lente.x, q.y * lente.y, z * 1.002 - 0.04, z); }`],
   [gl.FRAGMENT_SHADER, `precision highp float; varying vec2 uv; varying vec4 cor; varying vec2 sitio; varying vec3 longe; uniform sampler2D img; uniform vec3 olho, nevoa, sombra, corCeu, corFeixe, vidro; uniform float ar, luz, esfera, velas, po, eVidro;
    uniform vec4 jan[${FEIXES}], raio[${FEIXES}]; // jan: x e z do meio da janela, e para onde dá; raio: quanto o feixe foge para o lado e desce por passo, até onde vai, força (0 = nenhum)
    const float M = ${N3(MEIA)}, ABRE = 0.1, BAIXO = ${N3(VIDRO_Y.baixo)}, ARCO = ${N3(VIDRO_Y.arco)}, CIMA = ${N3(VIDRO_Y.cima)};
    // um ponto visto do feixe: x para o lado, y em altura na janela por onde a luz entrou, z passos desde a parede
    vec3 noFeixe(vec3 q, vec4 j, vec4 r) { vec2 d = q.xz - j.xy; float t = dot(d, j.zw); return vec3(dot(d, vec2(-j.w, j.z)) - r.x * t, q.y + r.y * t, t); }
    void main() {
      // sitio: x = quanto apanha da luz que há em todo o lado, y = quanto apanha das janelas. cor: a luz das velas
      vec4 c = texture2D(img, uv); if (c.a < 0.02) discard;
      vec3 l = sombra * sitio.x + cor.rgb * velas + corCeu * sitio.y, P = longe + olho, ha = vec3(0.0); float fundo = length(longe);
      if (esfera > 0.0) { // a luz da esfera: enche a sala e sai pela porta, em leque, até ao fim do corredor
        vec3 d = P - vec3(${N3(ESFERA.x)}, ${N3(ESFERA.y)}, ${N3(ESFERA.z)}); float r = length(d), passa = 1.0;
        if (P.z > ${N3(ESFERA.porta + 0.08)}) passa = 1.0 - smoothstep(0.42, 0.58, abs(d.x) * (min(P.z, ${N3(ESFERA.fim)}) - ${N3(ESFERA.z)}) / d.z);
        l += vec3(${ESFERA.cor.map(N3)}) * esfera * 2.2 * sitio.x * passa * (1.0 - smoothstep(2.5, 7.0, r)) / (1.0 + r * r / 0.8);
      }
      for (int i = 0; i < ${FEIXES}; i++) {
        vec4 j = jan[i], r = raio[i]; if (r.w <= 0.0) continue;
        vec3 a = noFeixe(olho, j, r), b = noFeixe(P, j, r);
        // onde o feixe bate: a forma da janela, com a sombra dos caixilhos, mais esbatida ao longe
        float t = b.z, m = M + ABRE * t, mole = 0.012 + 0.045 * max(t, 0.0);
        if (t > 0.02 && t < r.z + 0.08) {
          float forma = smoothstep(0.0, mole / m, 1.0 - length(vec2(b.x / m, max(0.0, (b.y - ARCO) / (CIMA - ARCO))))) * smoothstep(0.0, mole, b.y - BAIXO);
          float ao = abs(abs(b.x / m) - 0.34) * m, de = abs(fract((b.y - BAIXO) / 0.168 + 0.5) - 0.5) * 0.168, fio = 0.012 + 0.03 * t;
          forma *= (1.0 - 0.6 * (1.0 - smoothstep(0.003, fio, ao))) * (1.0 - 0.6 * (1.0 - smoothstep(0.003, fio, de)));
          l += corFeixe * forma * r.w * smoothstep(0.02, 0.08, t) * 1.4 * exp(-0.18 * t);
        }
        // o feixe no ar: quanto dele se atravessa entre o olho e o que se vê; quase se some para quem está dentro dele, como os do esgoto
        vec3 a1 = vec3(M + ABRE * a.z - a.x, a.y - BAIXO, a.z), b1 = vec3(m - b.x, b.y - BAIXO, b.z), a2 = vec3(M + ABRE * a.z + a.x, CIMA - 0.05 - a.y, r.z - a.z), b2 = vec3(m + b.x, CIMA - 0.05 - b.y, r.z - b.z);
        vec3 d1 = a1 - b1, d2 = a2 - b2; d1 = mix(d1, vec3(1e-5), step(abs(d1), vec3(1e-5))); d2 = mix(d2, vec3(1e-5), step(abs(d2), vec3(1e-5)));
        vec3 k1 = a1 / d1, k2 = a2 / d2, s1 = step(0.0, d1), s2 = step(0.0, d2), e = max(mix(k1, vec3(0.0), s1), mix(k2, vec3(0.0), s2)), f = min(mix(vec3(1.0), k1, s1), mix(vec3(1.0), k2, s2));
        float de = max(0.0, max(e.x, max(e.y, e.z))), ate = min(1.0, min(f.x, min(f.y, f.z)));
        if (ate > de) { float n = (ate - de) * fundo; ha += corFeixe * r.w * mix(0.15, 1.0, smoothstep(0.1, 1.1, 0.5 * (de + ate) * fundo)) * n / (0.25 + n) * exp(-0.75 * max(0.0, mix(a.z, b.z, 0.5 * (de + ate)))); }
      }
      l = mix(l, 0.8 + 0.45 * (1.0 - exp((0.8 - l) / 0.45)), step(0.8, l)); // junto às velas e ao sol não queima
      if (eVidro > 0.5) l = vidro;
      gl_FragColor = vec4((mix(nevoa, c.rgb * l, exp(-max(0.0, fundo - 1.0) * ar)) + ha * po) * luz, c.a * cor.a);
    }`],
  ].forEach(([tipo, txt]) => { const s = gl.createShader(tipo); gl.shaderSource(s, txt); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(PROG, s); });
  ['p', 't', 'c', 's'].forEach((n, i) => gl.bindAttribLocation(PROG, i, n)); gl.linkProgram(PROG); gl.useProgram(PROG);
  const U = {}; for (const n of ['olho', 'rodar', 'lente', 'nevoa', 'ar', 'luz', 'esfera', 'velas', 'po', 'sombra', 'corCeu', 'corFeixe', 'vidro', 'eVidro', 'jan', 'raio', 'giro', 'centro']) U[n] = gl.getUniformLocation(PROG, n);
  const Q = 11, fixo = gl.createBuffer(), movel = gl.createBuffer(); // Q números por vértice
  const usa = (b) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const [l, q, o] of [[0, 3, 0], [1, 2, 3], [2, 4, 5], [3, 2, 9]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, q, gl.FLOAT, false, Q * 4, o * 4); } };
  gl.polygonOffset(-1, -2);
  const PARADO = [1, 0, 0, 0, 1, 0, 0, 0, 1], MEIO_ESFERA = [ESFERA.x, ESFERA.y, ESFERA.z], roda = (giro) => { gl.uniformMatrix3fv(U.giro, false, giro || PARADO); gl.uniform3fv(U.centro, giro ? MEIO_ESFERA : [0, 0, 0]); }; roda();
  const matriz = ([x, y, z], a) => { const c = Math.cos(a), s = Math.sin(a), d = 1 - c; return [x * x * d + c, x * y * d + z * s, x * z * d - y * s, x * y * d - z * s, y * y * d + c, y * z * d + x * s, x * z * d + y * s, y * z * d - x * s, z * z * d + c]; }; // às colunas, como o WebGL a quer

  const fino = gl.getExtension('EXT_texture_filter_anisotropic');
  function textura(fonte, repete) {
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fonte); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    for (const n of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, n, repete ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    if (fino) gl.texParameterf(gl.TEXTURE_2D, fino.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(fino.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return t;
  }
  const tela = (w, h, f) => { const k = document.createElement('canvas'); k.width = w; k.height = h; f(k.getContext('2d')); return k; };
  const FILAS = [['janela', 'armilar', 'estandarte', 'lustre'], ['coluna', 'candelabro', 'escada', 'leitoril', 'globo', 'livros', 'inimigo'], []], img = {};
  await Promise.all(['estante_1', 'estante_2', 'estante_3', 'vidro', 'marmore', 'tapete', 'teto', 'pedra', 'porta', ...FILAS.flat()].map(async (n) => { const i = new Image(); i.src = Pecas[n]; await i.decode(); img[n] = i; }));
  const BAU = window.Evento?.bau; // o baú de perto (bau-dados.js); os do chão são os de bau-chao.js
  const ONDE = { porta: { r: [0, 0, 1, 1], asp: 340 / 512 } }; // onde ficou cada peça na imagem que as junta
  const pecas = tela(2048, 2048, (c) => {
    let y = 8;
    for (const fila of FILAS) {
      let x = 8, alto = 0;
      for (const n of fila) { const i = img[n]; c.drawImage(i, x, y); ONDE[n] = { r: [x / 2048, y / 2048, (x + i.width) / 2048, (y + i.height) / 2048], asp: i.width / i.height }; x += i.width + 8; alto = Math.max(alto, i.height); }
      y += alto + 8;
    }
    // a pérola da esfera armilar: marfim, com um nada de rosa e de azul, em manchas largas
    const b = c.createLinearGradient(0, y, 0, y + 128); for (const [k, cor] of [[0, '#fffaf2'], [0.5, '#f6efe8'], [1, '#e6e0e4']]) b.addColorStop(k, cor); c.fillStyle = b; c.fillRect(8, y, 128, 128);
    for (const [p, q, r, cor] of [[34, 40, 30, '246,206,214'], [84, 30, 34, '206,222,242'], [62, 78, 32, '255,250,236'], [100, 92, 26, '240,210,222'], [28, 98, 28, '208,226,236']]) { const m = c.createRadialGradient(8 + p, y + q, 0, 8 + p, y + q, r); m.addColorStop(0, `rgba(${cor},0.55)`); m.addColorStop(1, `rgba(${cor},0)`); c.fillStyle = m; c.fillRect(8, y, 128, 128); }
    ONDE.perola = { r: [8 / 2048, y / 2048, 136 / 2048, (y + 128) / 2048], asp: 1 };
  });
  const redondo = (cor) => tela(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [k, a] of [[0, 1], [0.35, 0.5], [0.7, 0.13], [1, 0]]) g.addColorStop(k, `rgba(${cor},${a})`); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const FAIXA = 680, LARGA = 640; // as três estantes, lado a lado numa imagem só
  const tex = {
    estantes: textura(tela(2048, 2048, (c) => { for (let k = 0; k < 3; k++) c.drawImage(img['estante_' + (k + 1)], k * FAIXA, 0, LARGA, 2048); })),
    marmore: textura(img.marmore, true), tapete: textura(img.tapete, true), teto: textura(img.teto, true), pedra: textura(img.pedra, true), pecas: textura(pecas),
    porta: textura(tela(512, 512, (c) => c.drawImage(img.porta, 85, 0, 340, 512, 0, 0, 512, 512))), vidro: textura(tela(256, 1024, (c) => c.drawImage(img.vidro, 0, 0, 256, 1024))),
    mancha: textura(redondo('20,12,14')), brilho: textura(redondo('255,178,92')), tinta: textura(tela(1, 1, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 1, 1); })),
  };

  // ---------- luz ----------
  const macio = (q) => { q = Math.max(0, Math.min(1, q)); return q * q * (3 - 2 * q); };
  const noMeio = (x, z, d, fora, lado = 0) => { const [a, b] = DIR[d]; return [x + 0.5 + a * (0.5 - fora) - b * lado, z + 0.5 + b * (0.5 - fora) + a * lado]; }; // um ponto junto à parede; lado: para a direita de quem olha para ela
  const luzes = []; // x, y, z, cor, força, alcance
  const lumes = []; // clarões à volta das chamas: x, y, z, tamanho
  for (const [n, x, z, h] of PE) if (n === 'candelabro') { luzes.push([x, h * 0.9, z, VELA, 1, 2.6]); lumes.push([x, h * 0.9, z, 0.27]); }
  for (const [x, z] of LUSTRES) { luzes.push([x + 0.5, ALTO - LUSTRE * 0.62, z + 0.5, VELA, 1.35, 3.2]); lumes.push([x + 0.5, ALTO - LUSTRE * 0.66, z + 0.5, 0.34]); }
  for (const [x, z, d, n] of PAREDES) if (n === 'janela') { const [p, q] = noMeio(x, z, d, 0.3); luzes.push([p, 0.8, q, null, 0.85, 2.6]); } // sem cor: a das janelas muda com a hora
  lumes.push([ESFERA.x, ESFERA.y, ESFERA.z, 0.62, true]); // true: é o da esfera, que não treme
  const JANELAS = PAREDES.filter((p) => p[3] === 'janela').map(([x, z, d]) => { const [a, b] = DIR[d], [p, q] = noMeio(x, z, d, 0); let ate = 1; while (ate < 3 && aberto(x - a * ate, z - b * ate)) ate++; return { p, q, n: [-a, -b], ate }; }); // ate: passos até à parede em frente
  const TAPA = new Uint8Array(L * A); for (let z = 0; z < A; z++) for (let x = 0; x < L; x++) TAPA[z * L + x] = aberto(x, z) ? 0 : 1;
  const vesse = (x, z, a, b) => { const n = Math.ceil(Math.hypot(a - x, b - z) / 0.1), p = (a - x) / n, q = (b - z) / n; for (let i = 1; i < n; i++) if (TAPA[Math.floor(z + q * i) * L + Math.floor(x + p * i)]) return false; return true; }; // corre milhões de vezes ao arrancar
  const escala = (c, k) => [c[0] * k, c[1] * k, c[2] * k, c[3] ?? 1, (c[4] ?? 0) * k, (c[5] ?? 0) * k];
  // as luzes que podem chegar a cada casa; a última marca diz que a luz está na mesma linha de casas abertas, e por isso se vê de certeza
  const PERTO = []; const luzesDe = (x, z) => (PERTO[z * L + x] ||= luzes.filter((l) => Math.hypot(l[0] - Math.max(x, Math.min(x + 1, l[0])), l[2] - Math.max(z, Math.min(z + 1, l[2]))) <= l[5]).map((l) => {
    const a = Math.floor(l[0]), b = Math.floor(l[2]); let certa = a === x || b === z; for (let i = Math.min(a, x); certa && i <= Math.max(a, x); i++) for (let j = Math.min(b, z); j <= Math.max(b, z); j++) if (!aberto(i, j)) certa = false; return [...l, certa]; }));
  // [r, g, b das velas, opaco, luz que há em todo o lado, luz das janelas]. n: para onde está virada a superfície; null = uma figura de pé
  function luzEm(x, y, z, n, escuro = 1) {
    const cor = [0, 0, 0]; let ceu = 0;
    for (const [a, h, b, tom, forca, longe, certa] of luzesDe(Math.floor(x), Math.floor(z))) {
      const r = Math.sqrt((a - x) ** 2 + (h - y) ** 2 + (b - z) ** 2); if (r > longe || !(certa || vesse(x, z, a, b))) continue;
      const f = forca * (n ? 0.4 + 0.6 * Math.max(0, (n[0] * (a - x) + n[1] * (h - y) + n[2] * (b - z)) / Math.max(r, 0.01)) : 0.8) * macio((longe - r) / longe) / (1 + (r / 0.85) ** 2);
      if (tom) for (let i = 0; i < 3; i++) cor[i] += tom[i] * f * (0.5 + 0.5 * escuro); else ceu += f * (0.5 + 0.5 * escuro);
    }
    return [...cor, 1, escuro, ceu];
  }

  // ---------- montar ----------
  const g = {}; // lote -> vértices
  // uma superfície às fatias, para a luz mudar aos poucos: P(s, t) e uv(s, t) com s, t de 0 a 1
  const riscos = [], riscosBau = []; const Tinta = window.Contorno?.(gl), risco = (faz) => (Tinta ? Tinta.apanha(g, Q, faz) : (faz(), null)); // o contorno a tinta do que é maciço (contorno.js)
  function pano(lote, nu, nv, P, uv, cor) {
    const v = (g[lote] = g[lote] || []), pts = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const s = i / nu, t = j / nv, p = P(s, t), c = cor(p, s, t); pts.push([...p, ...uv(s, t, p), c[0], c[1], c[2], c[3] ?? 1, c[4] ?? 0, c[5] ?? 0]); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i; for (const m of [k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1]) v.push(...pts[m]); }
  }
  const casas = []; for (let z = 0; z < A; z++) for (let x = 0; x < L; x++) if (aberto(x, z)) casas.push([x, z]);
  const TINTA = () => [0, 0, 0, 1, 0.09, 0], RISCO = 0.0035, MEIO = () => [0.5, 0.5]; // meia grossura dos contornos
  const mancha = (x, z, m) => pano('mancha', 1, 1, (s, t) => [x + (s * 2 - 1) * m, 0.006, z + (t * 2 - 1) * m], (s, t) => [s, t], () => [0, 0, 0, 0.6, 1, 0]);
  const DE_PEDRA = new Map(); for (const [x, z, d, n] of PAREDES) if (n !== 'escada') DE_PEDRA.set(`${x},${z},${d}`, n);
  const sorteia = (x, z, d, i) => { const k = Math.sin(x * 127.1 + z * 311.7 + d * 74.7 + i * 19.3) * 43758.5453, q = k - Math.floor(k); return q < 0.42 ? 0 : q < 0.82 ? 1 : 2; }; // qual das três estantes; a dos mapas é a mais rara

  for (const [x, z] of casas) {
    // chão e teto: mais escuros ao pé das paredes
    const canto = (p, q) => { let m = 1; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (!aberto(x + a, z + b)) m = Math.min(m, Math.hypot(Math.max(0, x + a - p, p - x - a - 1), Math.max(0, z + b - q, q - z - b - 1))); return 0.62 + 0.38 * macio(m / 0.3); };
    const dentro = (k, c) => Math.max(c + 0.004, Math.min(c + 0.996, k)); // a luz mede-se um nada para dentro da casa
    pano('marmore', 8, 8, (s, t) => [x + s, 0, z + t], (s, t) => [x + s, z + t], (p) => luzEm(dentro(p[0], x), 0.005, dentro(p[2], z), [0, 1, 0], canto(p[0], p[2])));
    pano('teto', 6, 6, (s, t) => [x + s, ALTO, z + t], (s, t) => [s, t], (p) => escala(luzEm(dentro(p[0], x), ALTO - 0.01, dentro(p[2], z), [0, -1, 0], canto(p[0], p[2])), 0.8));
    for (let d = 0; d < 4; d++) {
      const [a, b] = DIR[d]; if (aberto(x + a, z + b)) continue;
      // de e (canto esquerdo, para quem olha para a parede) até ao direito; fora: para cá da parede (negativo: para dentro dela)
      const e = [x + 0.5 + a / 2 + b / 2, z + 0.5 + b / 2 - a / 2], ponto = (s, fora = 0) => [e[0] - b * s - a * fora, e[1] + a * s - b * fora], em = (s, y, fora) => { const [p, q] = ponto(s, fora); return [p, y, q]; };
      const n = [-a, 0, -b], esq = !aberto(x + b, z - a), dir = !aberto(x - b, z + a); // há parede a fazer canto de cada lado
      const sombra = (s, y) => (0.72 + 0.28 * macio(y / 0.28)) * (esq ? 0.72 + 0.28 * macio(s / 0.22) : 1) * (dir ? 0.72 + 0.28 * macio((1 - s) / 0.22) : 1);
      // a luz mede-se uma vez por parede, numa grelha; as peças da estante leem-na dali
      const GU = 8, GV = 12, grelha = []; for (let j = 0; j <= GV; j++) for (let i = 0; i <= GU; i++) { const s = i / GU, y = (j / GV) * ALTO, [p, q] = ponto(Math.max(0.004, Math.min(0.996, s)), 0.004); grelha.push(luzEm(p, y, q, n, sombra(s, y))); }
      const luz = (s, y, k = 1) => {
        const u = Math.max(0, Math.min(GU - 1e-6, s * GU)), v = Math.max(0, Math.min(GV - 1e-6, (y / ALTO) * GV)), i = Math.floor(u), j = Math.floor(v), f = u - i, h = v - j, m = j * (GU + 1) + i;
        return [0, 1, 2, 3, 4, 5].map((c) => (c === 3 ? 1 : k) * ((grelha[m][c] * (1 - f) + grelha[m + 1][c] * f) * (1 - h) + (grelha[m + GU + 1][c] * (1 - f) + grelha[m + GU + 2][c] * f) * h));
      };
      const risco = (s0, y0, s1, y1, fora = 0.002) => pano('tinta', 1, 1, (s, t) => em(s0 + (s1 - s0) * s, y1 + (y0 - y1) * t, fora), MEIO, TINTA);
      const peca = DE_PEDRA.get(`${x},${z},${d}`);
      if (peca) { // parede de pedra; à volta das janelas, em quatro bocados, para se ver o fundo do vão
        const pedra = (s0, y0, s1, y1) => { if (s1 > s0 && y1 > y0) pano('pedra', Math.ceil((s1 - s0) * 8), Math.ceil((y1 - y0) * 7), (s, t) => em(s0 + (s1 - s0) * s, y1 + (y0 - y1) * t, 0), (s, t, p) => [s0 + (s1 - s0) * s, -p[1]], (p, s) => luz(s0 + (s1 - s0) * s, p[1], 1.15)); };
        if (peca !== 'janela') pedra(0, 0, 1, ALTO);
        else {
          const [h, y0] = TAMANHO.janela, w = h * ONDE.janela.asp, S = (u) => 0.5 + (u - 0.5) * w, Y = (v) => y0 + h * (1 - v), s0 = S(VAO.meio - VAO.meia), s1 = S(VAO.meio + VAO.meia), cima = Y(VAO.arco - VAO.sobe), baixo = Y(VAO.fim);
          pedra(0, 0, 1, baixo); pedra(0, cima, 1, ALTO); pedra(0, baixo, s0, cima); pedra(s1, baixo, 1, cima);
          const F = 0.1, borda = 0.008; // o vidro fica lá ao fundo e dá luz
          pano('vidro', 1, 1, (s, t) => em(s0 - borda + (s1 - s0 + 2 * borda) * s, cima + borda + (baixo - cima - 2 * borda) * t, -F), (s, t) => [s, t], () => [0, 0, 0]);
          const volta = [[s0, baixo]]; for (let k = 0; k <= 16; k++) { const r = Math.PI * (1 - k / 16); volta.push([(s0 + s1) / 2 + Math.cos(r) * (s1 - s0) / 2, Y(VAO.arco) + Math.sin(r) * VAO.sobe * h]); } volta.push([s1, baixo], [s0, baixo]);
          for (let k = 1, c = 0; k < volta.length; k++) { const [p, q] = [volta[k - 1], volta[k]], de = c, m = Math.hypot(q[0] - p[0], q[1] - p[1]); c += m; pano('pedra', 1, 1, (s, t) => em(p[0] + (q[0] - p[0]) * s, p[1] + (q[1] - p[1]) * s, -F * t), (s, t) => [0.3 + t * F, de + s * m], (_, s, t) => [0.2, 0.13, 0.07, 1, 0.6, 1 + 1.2 * t]); }
        }
        risco(0, 0, 1, 2 * RISCO);
      } else for (const i of [0, 1]) { // duas estantes por casa, com as prateleiras metidas para dentro
        const S0 = 0.04 + i * 0.46, k0 = sorteia(x, z, d, 0), k1 = sorteia(x, z, d, 1), k = i ? (k1 !== k0 ? k1 : k0 ? 0 : 1) : k0, S = (u) => S0 + u * 0.46, Y = (v) => ESTANTE * (1 - v), UV = (u, v) => [(k * FAIXA + 2 + u * (LARGA - 4)) / 2048, 0.001 + v * 0.998];
        const face = (u0, v0, u1, v1, nu, nv, fora, claro) => pano('estantes', nu, nv, (s, t) => em(S(u0 + (u1 - u0) * s), Y(v0 + (v1 - v0) * t), fora), (s, t) => UV(u0 + (u1 - u0) * s, v0 + (v1 - v0) * t), (p, s, t) => luz(S(u0 + (u1 - u0) * s), p[1], claro(t)));
        const [U0, U1] = LADOS, um = () => 1.1, MADEIRA = UV(0.25, 0.92);
        face(0, 0, U0, 1, 1, 8, 0, um); face(U1, 0, 1, 1, 1, 8, 0, um);
        [0, ...VAOS.map((v) => v[1])].forEach((v, j) => face(U0, v, U1, j < 6 ? VAOS[j][0] : 1, 3, j < 6 ? 1 : 3, 0, um));
        for (const [v0, v1] of VAOS) {
          face(U0, v0, U1, v1, 3, 2, -FUNDURA, (t) => 0.62 + 0.4 * t); // os livros: mais escuros debaixo da prateleira de cima
          const lado = (P, claro) => pano('estantes', 1, 1, P, () => MADEIRA, (p, s, t) => luz(S((U0 + U1) / 2), p[1], claro * (1 - 0.45 * t)));
          for (const u of [U0, U1]) lado((s, t) => em(S(u), Y(v0 + (v1 - v0) * s), -FUNDURA * t), 0.6);
          lado((s, t) => em(S(U0 + (U1 - U0) * s), Y(v1), -FUNDURA * t), 1.15); lado((s, t) => em(S(U0 + (U1 - U0) * s), Y(v0), -FUNDURA * t), 0.42);
        }
        if (!i) for (const [s0, s1] of [[0, 0.04], [0.96, 1]]) { pano('estantes', 1, 8, (s, t) => em(s0 + (s1 - s0) * s, ESTANTE * (1 - t), 0), (s, t) => UV(0.12 + 0.05 * s, 0.86 + 0.08 * t), (p) => luz(s0, p[1], 0.9)); const r = s0 ? s0 : s1; risco(r - RISCO, 0, r + RISCO, ESTANTE); }
        if (i) risco(0, 0, 1, 2 * RISCO);
      }
      // a cornija dourada, a toda a volta, um pouco saída; nos cantos que saem, as duas encontram-se
      const SAI = 0.045, c0 = !esq && aberto(x + b + a, z - a + b) ? -SAI : 0, c1 = !dir && aberto(x - b + a, z + a + b) ? 1 + SAI : 1, C = (s) => c0 + (c1 - c0) * s;
      pano('teto', 6, 1, (s, t) => em(C(s), ALTO + (ESTANTE - ALTO) * t, SAI), (s, t) => [0.25 + 0.5 * s, 0.01 + 0.165 * t], (p, s) => luz(C(s), p[1], 1.05));
      pano('teto', 6, 1, (s, t) => em(C(s), ESTANTE, SAI * (1 - t)), (s, t) => [0.25 + 0.5 * s, 0.15], (p, s) => luz(C(s), p[1], 0.55));
      risco(c0, ESTANTE, c1, ESTANTE + 2 * RISCO, SAI + 0.002); risco(c0, ALTO - 2 * RISCO, c1, ALTO, SAI + 0.002);
      const segue = (l) => aberto(x + l * -b, z + l * a) && !aberto(x + l * -b + a, z + l * a + b); // a mesma parede continua na casa ao lado
      if (!segue(-1)) risco(0, 0, 2 * RISCO, ESTANTE); if (!segue(1)) risco(1 - 2 * RISCO, 0, 1, ESTANTE);
    }
  }
  for (const [x0, z0, x1, z1] of TAPETES) { // da beira da primeira casa à beira da última, com uma folga em cada ponta
    const deitado = x1 > x0, FOLGA = 0.1, a0 = (deitado ? x0 : z0) + FOLGA, a1 = (deitado ? x1 : z1) + 1 - FOLGA, meio = (deitado ? z0 : x0) + 0.5, M = 0.31, P = (l, c, y) => (deitado ? [c, y, meio + l] : [meio + l, y, c]);
    pano('tapete', 4, Math.round((a1 - a0) * 8), (s, t) => P((s * 2 - 1) * M, a0 + (a1 - a0) * t, 0.003), (s, t) => [s, (t * (a1 - a0)) / (4 * M)], (p) => luzEm(p[0], 0.005, p[2], [0, 1, 0]));
    for (const c of [a0, a1]) pano('tinta', 1, 1, (s, t) => P((s * 2 - 1) * M, c + (t - 0.5) * 0.018, 0.004), MEIO, TINTA);
  }
  const naParede = (r) => (nu, nv, P, uv, para, claro) => pano('escadas', nu, nv, P, (s, t) => { const [p, q] = uv(s, t); return [r[0] + p / 2048, r[1] + q / 2048]; }, (p, s, t) => escala(luzEm(p[0], p[1], p[2], para(s, t)), 1.1 * claro(s, t))); // o que é maciço e se encosta à parede (solidos.js)
  for (const [x, z, d, n] of PAREDES) {
    const [h, y0] = TAMANHO[n], { r, asp } = ONDE[n], w = h * asp, [a, b] = DIR[d], fora = n === 'escada' ? (t) => 0.015 + 0.13 * t : () => 0.006; // a escada fica inclinada: em baixo, mais longe da estante
    if (n === 'escada' && window.Solidos) { // maciça (solidos.js); inclinada como a pintura estava, um nada mais para cá, para não entrar nas prateleiras
      const k = h / 620, em = (px, l, sai) => { const [p, q] = noMeio(x, z, d, 0.022 + 0.123 * (l / 620) + sai * k, (px - 303 / 2) * k); return [p, y0 + h - l * k, q]; }, vira = ([l, c, f]) => [-b * l - a * f, c, a * l - b * f]; // l: para a direita; c: para cima; f: para fora da parede
      riscos.push(risco(() => Solidos.escada(em, vira, naParede(r)))); continue;
    }
    if (n === 'estandarte' && window.Solidos) { // o pano com dobras, a um dedo da parede, pendurado do varão
      const k = h / 760, em = (px, l, sai) => { const [p, q] = noMeio(x, z, d, 0.004 + sai * k, (px - 181) * k); return [p, y0 + h - l * k, q]; }, vira = ([l, c, f]) => [-b * l - a * f, c, a * l - b * f];
      riscos.push(risco(() => Solidos.estandarte(em, vira, naParede(r)))); continue;
    }
    pano(n === 'porta' ? 'porta' : 'pecas', 4, 6, (s, t) => { const [p, q] = noMeio(x, z, d, fora(t), (s - 0.5) * w); return [p, y0 + h * (1 - t), q]; }, (s, t) => [r[0] + (r[2] - r[0]) * s, r[1] + (r[3] - r[1]) * t], (p) => escala(luzEm(p[0], p[1], p[2], [-a, 0, -b]), 1.1));
  }

  tex.escadas = tex.pecas;
  const vivos = []; // o que está de pé ou pendurado: imagens sempre paralelas ao ecrã
  function poe(n, x, z, h, luz = 1, extra = {}) { const { r, asp } = ONDE[n], s = { x, z, y: 0, w: (h * asp) / 2, h, r, cor: escala(luzEm(x, 0.4, z, null), luz), ...extra }; vivos.push(s); const m = Math.max(s.w * 1.15, 0.16); if (s.foge) s.sombra = m; else if (!s.y) mancha(x, z, m); return s; } // sombra: a das figuras, que se desfaz com elas
  // o que é maciço (solidos.js): feito uma vez, com a luz de cada sítio, e desenhado na fila do que está de pé
  function solido(s, n, luz, monta, parte = '') {
    const { r } = ONDE[n]; s.solido = 'solido_' + n + vivos.indexOf(s) + parte;
    s.risco = risco(() => monta({ x: s.x, z: s.z, h: s.h }, (nu, nv, P, uv, vira, claro) => pano(s.solido, nu, nv, P, (a, b) => { const [p, q, outra] = uv(a, b), de = outra ? ONDE[outra].r : r; return [de[0] + p / 2048, de[1] + q / 2048]; }, (p, a, b) => escala(luzEm(p[0], p[1], p[2], vira(a, b)), luz * claro(a, b)))));
  }
  // o que há às dezenas e é todo igual (candelabros e lustres): monta-se uma vez, na origem, e copia-se para cada sítio com a luz de lá. O contorno é um só, para todos
  const CHAMA = [1.25, 1.12, 0.95, 1, 0, 0], moldes = {}; // CHAMA: a cor da luz nas chamas, que segue a força das velas
  function copia(s, n, monta) {
    const { r } = ONDE[n], m = (moldes[n] ||= (() => {
      const junta = (chama) => (nu, nv, P, uv, vira, claro) => pano('solido_molde', nu, nv, P, (a, b) => { const [p, q] = uv(a, b); return [r[0] + p / 2048, r[1] + q / 2048]; }, (_, a, b) => [chama ? 0 : claro(a, b) * (0.87 + 0.2 * vira(a, b)[1]), 0, 0]), nada = () => {}, o = { x: 0, y: 0, z: 0, h: s.h };
      const riscado = risco(() => monta(o, junta(false), nada)); monta(o, nada, junta(true)); const v = g.solido_molde; delete g.solido_molde; return { v, risco: riscado }; // as chamas ficam sem contorno
    })());
    const v = new Float32Array(m.v); for (let i = 0; i < v.length; i += Q) { const k = v[i + 5], c = k ? s.cor : CHAMA; v[i] += s.x; v[i + 1] += s.y; v[i + 2] += s.z; for (let j = 0; j < 6; j++) v[i + 5 + j] = j === 3 ? 1 : c[j] * (k || 1); }
    s.solido = 'solido_' + n + vivos.indexOf(s); g[s.solido] = v; s.risco = m.risco; s.sitio = [s.x, s.y, s.z];
  }
  for (const [n, x, z, h] of PE) {
    const s = poe(n, x, z, h, n === 'candelabro' ? 1.25 : 1.1, ['globo', 'leitoril', 'livros'].includes(n) ? { some: SOME_LARGO } : {}); if (!window.Solidos) continue;
    if (n === 'coluna') solido(s, n, 1.1, (o, face) => Solidos.coluna('biblioteca', o, face));
    if (n === 'livros') solido(s, n, 1.1, (o, face) => Solidos.livros({ ...o, vira: x * 7.3 + z * 3.1 }, face)); // cada pilha virada para seu lado
    if (n === 'candelabro') copia(s, n, Solidos.candelabro);
    if (n === 'globo') solido(s, n, 1.1, (o, face) => Solidos.globo({ ...o, vira: Math.atan2(Math.floor(z) + 0.5 - z, Math.floor(x) + 0.5 - x) + 0.4 * Math.sin(x * 2.3 + z) }, face));
    if (n === 'leitoril') solido(s, n, 1.1, (o, face) => Solidos.leitoril({ ...o, vira: Math.round(Math.atan2(Math.floor(z) + 0.5 - z, Math.floor(x) + 0.5 - x) / (Math.PI / 2)) * (Math.PI / 2) }, face)); // quem lê fica do lado do caminho
    if (n === 'armilar') { // o pé fica parado; o resto são peças à parte, para poderem girar
      const monta = (parte) => { solido(s, n, 1.1, (o, face) => Solidos.armilar(o, face, parte), '_' + parte); return { lote: s.solido, risco: s.risco }; };
      s.partes = Object.entries(PARTES).map(([parte, [eixo, passo]]) => ({ ...monta(parte), eixo, passo })); monta('pe');
    }
  }
  for (const [x, z] of LUSTRES) { const s = poe('lustre', x + 0.5, z + 0.5, LUSTRE, 1.25, { y: ALTO - LUSTRE }); if (window.Solidos) copia(s, 'lustre', Solidos.lustre); }
  if (window.BauChao) { // no fundo do beco, a um canto: do lado contrário à única saída (bau-chao.js)
    tex.bau = textura(await BauChao.folha());
    BAUS.forEach((b, i) => {
      const o = { x: b.x, z: b.y, dir: (DIR.findIndex(([a, c]) => livre(b.x + a, b.y + c)) + 2) % 4 }; mancha(...BauChao.meio(o), 0.2);
      riscosBau[i] = []; for (const aberto of [0, 1]) riscosBau[i][aberto] = risco(() => BauChao.monta({ ...o, aberto }, (nu, nv, P, uv, n, claro) => pano(`bau${i}${aberto}`, nu, nv, P, uv, (p, s, t) => escala(luzEm(p[0], p[1], p[2], n && n(s, t)), LUZ_BAU * claro(s, t)))));
    });
  }
  for (const { x, y, alto, em = [x + 0.5, y + 0.5], foge } of INIMIGOS) poe('inimigo', em[0], em[1], alto, 0.9, { foge });

  const lotes = {}; {
    let n = 0; for (const k in g) { lotes[k] = [n, g[k].length / Q]; n += g[k].length / Q; }
    const tudo = new Float32Array(n * Q); for (const k in g) { tudo.set(g[k], lotes[k][0] * Q); g[k] = null; }
    gl.bindBuffer(gl.ARRAY_BUFFER, fixo); gl.bufferData(gl.ARRAY_BUFFER, tudo, gl.STATIC_DRAW);
  }

  // ---------- a hora ----------
  let H = null, feita = null;
  function aHora() { // as cores a esta hora, e para onde caem os feixes. Todas as janelas deitam feixe, também as viradas a norte: conta mais o que se vê do que o mapa
    if (AJUSTE.hora === feita) return; feita = AJUSTE.hora;
    const h = ((AJUSTE.hora % 24) + 24) % 24, dia = h >= NASCE && h <= POE, volta = dia ? ((h - NASCE) / (POE - NASCE)) * Math.PI : ((((h - POE) + 24) % 24) / (24 - POE + NASCE)) * Math.PI, alto = Math.sin(volta), e = dia ? alto : -alto;
    const i = Math.max(1, HORAS.findIndex((k) => k.e >= e)), a = HORAS[i - 1], b = HORAS[i], t = Math.max(0, Math.min(1, (e - a.e) / (b.e - a.e)));
    H = Object.fromEntries(['ceu', 'feixe', 'vidro', 'sombra'].map((k) => [k, a[k].map((v, j) => v + (b[k][j] - v) * t)])); if (!dia) H.feixe = LUAR;
    const foge = [-Math.cos(volta) * 0.6, -alto * 0.3], forca = macio(alto / 0.25), sol = [Math.cos(volta), alto * 0.7]; // de manhã a luz vem de este, à tarde de oeste
    for (const J of JANELAS) J.raio = [-foge[0] * J.n[1] + foge[1] * J.n[0], 0.5 + 0.75 * alto, J.ate, forca * (0.7 + 0.3 * Math.max(0, -sol[0] * J.n[0] - sol[1] * J.n[1]))];
  }

  // ---------- andar ----------
  const v = new Float32Array((vivos.length + lumes.length) * 6 * Q); // os vértices de cada desenho: sempre a mesma memória
  const eu = { ...INICIO }; // y do mapa = z
  const clarao = document.getElementById('clarao'), POETA = INIMIGOS[INIMIGOS.length - 1]; let venceu = false, gira = null; // venceu: já se venceu o Poeta; gira: quando começou a esfera a girar
  let vim = null, agora = 0, anim = null, segura = null, suja = true, passos = 0, pintado = 0, cena = JOGO, pe = false; // vim: de onde se veio (recua); cena: ninguém manda em quem anda; com duelo começa assim, até tudo estar pronto
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const comeca = (o) => { anim = { t0: anim && anim.fim ? anim.fim : agora, ...o }; if (calmo.matches) anim.dur = 1; };
  function vira(s) { if (!anim || anim.fim) comeca({ dur: 240, gira: s }); }
  function anda(s) {
    if (anim && !anim.fim) return;
    const d = s > 0 ? eu.dir : (eu.dir + 2) % 4, x = eu.x + DIR[d][0], y = eu.y + DIR[d][1];
    if (livre(x, y)) { comeca({ dur: 380, x, y }); window.Sons?.toca('tapete', (pe = !pe)); if (++passos === 3) ajuda.hidden = true; return; }
    segura = null; comeca({ dur: 140, bate: s });
  }
  function avanca() {
    if (!anim) return;
    suja = true;
    if (agora - anim.t0 < anim.dur) return;
    const a = anim;
    if (a.gira) eu.dir = (eu.dir + a.gira + 4) % 4;
    if ('x' in a) { vim = { ...eu }; eu.x = a.x; eu.y = a.y; } if ('x' in a && !a.recua) { const b = BAUS.find((b) => b.x === a.x && b.y === a.y); if (b && JOGO) abreBau(b); else if (b && !b.aberto && perto) encontraBau(b); if (JOGO && !venceu && a.x === POETA.x && a.y === POETA.y) encontraPoeta(); }
    if (JOGO && !cena) guarda();
    anim = { fim: agora - (a.t0 + a.dur) < 60 ? a.t0 + a.dur : agora }; // com a tecla premida o passo seguinte não soluça
    if (segura) segura();
    if (anim.fim) anim = null;
  }

  // ---------- o Poeta ----------
  // As regras são as de castelo.js: derrota ou empate, comenta, e tenta-se outra vez ou dá-se um passo para trás. O duelo é o dele na última etapa da campanha, Grandes Desafios (5, a contar do 0; o terceiro, k = 2), com casas minadas e números iguais. A mão e a carta que dá estão em INIMIGOS
  // Falas: rascunhos, por aprovar; as duas do desafio são as de Duelo Lusitano. O agradecimento e a verdade são ditos aqui, ao perder: no cais já só está D. Sebastião (utilizador, 29/12/2026). primeira = o que diz no botão "Falar", cada fala uma só vez
  const ENCONTRO = {
    chega: 'À frente da esfera, um homem de chapéu fecha o livro que estava a ler.',
    falas: ['Guiei-te no início. Agora sou eu quem está do outro lado da mesa.', 'Fui eu que fiz estas cartas, para o país não se esquecer de quem foi. Mas quem as faz não as pode ganhar. Por isso mandei o cão ter contigo.', 'E falta-me a última, a do Adamastor! Tantas noites às voltas com este baralho, e logo a maior de todas me havia de fugir! Sem ela, nada disto está acabado!', 'Esta esfera... Tenho cá um palpite de que a carta está do outro lado. Mas a mim, a esfera não me responde. Talvez precise de outra mão. Talvez da tua.'],
    desafio: 'E não te vou facilitar.',
    perdeu: ['Fica para outra noite. Os livros esperam, e eu também.', 'Já escrevi finais tristes. Este não é o teu. Volta a tentar.'], empate: 'Empate. Uma história não pode acabar a meio.',
    perde: ['Ganhaste com justiça. Obrigado. Leva a minha carta.', 'Dizem que a esfera pode levar-nos a lugares perdidos na História...', 'Traz a carta do Adamastor, e já ninguém será esquecido.'],
    primeira: ['Como cheguei cá antes de ti? Eu entro pelos livros. Tu precisavas da porta.', 'Um país que não tem medo de nada também já não sonha com nada.', 'Todos estes livros falam do mar. Poucos foram escritos por quem lá esteve.', 'Assinei com tantos nomes que às vezes me esqueço de qual deles está a jogar.'],
  };
  const ouvidas = {}, entraCena = () => { cena = true; larga(); ajuda.hidden = true; document.body.classList.add('cena'); }, saiCena = async () => { await Cena.cala(); cena = false; suja = true; document.body.classList.remove('cena'); guarda(); };
  // onde = 'biblioteca' no jogo guardado: está-se cá. trazido = o jogo como veio do castelo. As falas já ouvidas ficam à parte das do resto do jogo. abertos: os baús, pelo número em BAUS
  let trazido = null; const estado = (ganhou) => ({ ...trazido, onde: 'biblioteca', cena: Cena.estado(), biblioteca: { eu, venceu: venceu || !!ganhou, ouvidas, abertos: BAUS.flatMap((b, n) => (b.aberto ? [n] : [])) } });
  function guarda(ganhou) { if (trazido) Guarda.poe(estado(ganhou)); }
  // o vulto some-se quando aparece a figura dele, e volta se a conversa acabar sem ele perder
  const esconde = (s, fora) => { if (s && !!s.esbate?.fora !== fora) { s.esbate = { t0: agora, fora }; suja = true; } };
  const quantoVe = ({ esbate }) => { if (!esbate) return 1; const k = Math.max(0, Math.min(1, (agora - esbate.t0) / 300)); if (k < 1) suja = true; return esbate.fora ? 1 - k : k; };
  async function recua() { // para a casa de onde se veio
    if (!vim) return;
    window.Sons?.toca('tapete', (pe = !pe)); anim = null; comeca({ dur: 380, x: vim.x, y: vim.y, recua: true });
    while (anim && !anim.fim) await espera(30);
  }
  async function encontraPoeta() {
    const o = ENCONTRO, vulto = vivos.find((v) => v.foge === POETA.foge), diz = (t, mais) => { esconde(vulto, true); return Cena.fala('Poeta', t, { busto: Evento.bustoPessoa, ...mais }); };
    entraCena();
    while (eu.dir !== 0) { if (!anim) vira(eu.dir === 3 ? 1 : -1); await espera(30); } // virado para ele e para a esfera
    const conversa = async (texto, antes, depois, falas) => { // devolve o número da resposta, sem contar com o "Falar"
      for (;;) {
        const n = ouvidas.poeta || 0, ha = n < falas.length, r = await diz(texto, { escolhas: [...antes, ...(ha ? ['Falar'] : []), ...depois] });
        if (!ha || r < antes.length) return r;
        if (r > antes.length) return r - 1;
        ouvidas.poeta = n + 1; texto = falas[n];
      }
    };
    let aceita = true;
    if (!ouvidas.saiu) {
      await Cena.fala('', o.chega, { segue: true }); await Cena.espera(900);
      for (const t of o.falas) await diz(t);
      await conversa(o.desafio, ['Continuar'], [], o.primeira);
    } else aceita = (await conversa('Queres desafiar-me de novo?', ['Iniciar duelo'], ['Agora não'], [])) === 0;
    for (let n = 0; aceita;) {
      const fim = await Cena.duelo(5, 2, POETA.premio, true, POETA.mao, true); if (fim === 'win') { guarda(true); break; } // ganho, fica logo guardado
      aceita = (await diz(fim === 'draw' ? o.empate : o.perdeu[n++ % o.perdeu.length], { escolhas: ['Tentar novamente', 'Agora não'] })) === 0;
    }
    if (aceita) { for (const t of o.perde) await diz(t); await Cena.sai(); vencePoeta(); } // só ganhando gira a esfera (naEsfera)
    else { ouvidas.saiu = true; await Cena.cala(); await recua(); esconde(vulto, false); }
    await saiCena();
  }
  async function prepara() { // o ecrã fica preto até estar tudo lido e o som a correr, como em castelo.js
    const s = location.hash === '#esfera' ? null : window.Guarda?.le(); let cartas;
    if (s?.onde === 'biblioteca') {
      cartas = Cena.repoe(s.cena); if (!cartas) { Guarda.vai(document.documentElement.dataset.cidade, { ...s, onde: undefined }); return false; } // cartas que não se aproveitam: a cidade sabe o que fazer
      trazido = s; const { eu: onde, venceu: ja, ouvidas: falas, abertos = [] } = s.biblioteca || {}; for (const n of abertos) if (BAUS[n]) BAUS[n].aberto = true; Object.assign(ouvidas, falas); if (ja) vencePoeta();
      if (onde && [onde.x, onde.y, onde.dir].every(Number.isInteger) && DIR[onde.dir] && livre(onde.x, onde.y)) Object.assign(eu, { x: onde.x, y: onde.y, dir: onde.dir });
    } else { cartas = Cena.baralho(); Cena.devColecao(cartas, 20, 3500); } // um baralho de experiência, mais ou menos o de quem acabou o castelo
    window.BIBLIOTECA = { poe({ eu: onde, vencido }) { if (onde) Object.assign(eu, onde); if (vencido) vencePoeta(); suja = true; } }; dispatchEvent(new Event('biblioteca')); // só para dev.js
    await Promise.all([Sons.prepara(Object.keys(AMBIENTE), false).catch(() => {}), Cena.prepara(cartas)]);
    if (Sons.ac && Sons.ac.state !== 'running') await new Promise((pronto) => { // o navegador só deixa tocar som depois de um toque: se o tiver travado, pede-se um
      const TOQUES = ['pointerup', 'touchend', 'click', 'keydown'], acorda = () => Voz.acorda();
      const ve = () => { if (Sons.ac.state !== 'running') return; Sons.ac.removeEventListener('statechange', ve); for (const t of TOQUES) removeEventListener(t, acorda, true); negro.textContent = ''; pronto(); };
      Sons.ac.addEventListener('statechange', ve); for (const t of TOQUES) addEventListener(t, acorda, true);
      negro.innerHTML = '<p>Toca para começar</p>'; ve();
    });
    if (window.Livro) Livro.prepara({
      aqui: () => 'biblioteca', acabou: () => !!trazido?.cais?.adamastor, marca(m) { trazido.mapa = m; }, estado: () => trazido && estado(), livre: () => !cena && (!anim || !!anim.fim),
      ocupa(sim) { cena = sim; if (sim) { anim = null; larga(); ajuda.hidden = true; } document.body.classList.toggle('cena', sim); suja = true; if (!sim) { ajuda.hidden = passos > 2; guarda(); } },
    }); // o livro do mapa (livro.js)
    cena = false; negro.classList.add('abre'); guarda(); window.Livro?.chega(); return true;
  }

  // ---------- a esfera, depois de vencido o Poeta ----------
  function vencePoeta() { venceu = true; const v = vivos.find((v) => v.foge === POETA.foge); if (v) v.fora = true; suja = true; } // vai-se de vez, como a Moura: sem desforra
  const podeGirar = () => venceu && !cena && !anim && letra(eu.x + DIR[eu.dir][0], eu.y + DIR[eu.dir][1]) === 'E';
  function giraEsfera() { cena = true; larga(); gira = { t0: agora, k: 0 }; document.body.classList.add('esfera-gira'); }
  function passaAoCais() { // com as cartas do jogo guardado; #esfera diz lá que se vem daqui, a não ser que a morada já leve o jogo (duplo clique) ou o salto do dev.js
    if (!window.Guarda) return location.replace(CENA.pagina);
    const outra = location.hash.startsWith('#dev=') || (trazido && location.protocol === 'file:'); Guarda.vai(outra ? CENA.pagina.split('#')[0] : CENA.pagina, trazido && estado(), 'cais');
  }
  function naEsfera() { // a cada quadro
    if (podeGirar()) giraEsfera(); // logo a seguir ao Poeta; num jogo guardado depois de o vencer, ao abrir ou ao chegar ao pé dela
    if (!gira) return;
    suja = true; const k = (gira.k = Math.min(1, (agora - gira.t0) / 1000 / CENA.dura));
    gira.a = 2 * Math.PI * (calmo.matches ? 0.4 * k * k : CENA.voltas * (0.05 * k + 0.95 * k ** 4)); // devagar, e cada vez mais depressa; com movimento reduzido, nem meia volta
    if (clarao) clarao.style.opacity = macio((k - CENA.branco[0]) / (CENA.branco[1] - CENA.branco[0]));
    if (k === 1 && !gira.foi) { gira.foi = true; passaAoCais(); }
  }
  if (location.hash === '#esfera') { Object.assign(eu, { x: POETA.x, y: POETA.y, dir: 0 }); vencePoeta(); } // para experimentar: biblioteca.html#esfera começa logo ao pé dela

  // ---------- os baús ----------
  async function abreBau(b) { // no jogo, como em castelo.js
    entraCena();
    if (b.aberto) await Cena.fala('', 'O baú está vazio.');
    else {
      document.body.classList.add('bau-perto'); Cena.mostraBau();
      await Cena.fala('', 'Há um baú encostado às estantes.', { escolhas: ['Abrir'] });
      await Cena.bauCarta(b.estrelas); await Cena.fala('', 'Recebeste uma carta.');
      b.aberto = true;
    }
    document.body.classList.remove('bau-perto'); await saiCena();
  }
  // o resto é só das páginas de experiências, sem prémio
  const perto = BAU && document.getElementById('tesouro'), espera = (ms) => new Promise((f) => setTimeout(f, ms));
  function som(n, forca) { // sons de bau-dados.js
    const c = window.Sons?.ac; if (!c || c.state !== 'running') return;
    c.decodeAudioData(Uint8Array.from(atob(Evento[n]), (x) => x.charCodeAt(0)).buffer, (b) => { const f = c.createBufferSource(), g = c.createGain(); f.buffer = b; g.gain.value = forca; f.connect(g); g.connect(c.destination); f.start(); }, () => {});
  }
  async function encontraBau(b) {
    cena = true; larga();
    const caixa = perto.querySelector('.bau'), texto = perto.querySelector('p'), botao = perto.querySelector('button');
    const mostra = (q) => { caixa.style.backgroundPosition = `${(q % 6) * 20}% ${(Math.floor(q / 6) * 100) / 3}%`; };
    const pede = (t, sim) => new Promise((f) => { texto.textContent = t; botao.textContent = sim; botao.hidden = false; botao.onclick = f; botao.focus(); });
    caixa.style.backgroundImage = `url(${BAU})`; mostra(0); document.body.classList.add('bau-perto'); perto.hidden = false;
    await pede('Há um baú encostado às estantes.', 'Abrir');
    botao.hidden = true; som('bauAbre', 0.9); await espera(250);
    if (!calmo.matches) for (let q = 1; q < 23; q++) { mostra(q); await espera(1250 / 23); }
    mostra(23); som('vitoria', 0.22); b.aberto = true; suja = true;
    await pede(`Tesouro ${BAUS.filter((k) => k.aberto).length} de ${BAUS.length}.`, 'Continuar');
    perto.hidden = true; document.body.classList.remove('bau-perto'); cena = false;
  }

  // quanto se vê do que está de pé, a f passos à frente da vista e a 'fora' para o lado. A vista fica RECUO atrás de quem anda: o que calha entre as duas, mesmo a meio, some-se de todo, para não a tapar quando se anda para trás ou se vira
  const mostra = (f, fora, [a, b] = SOME) => { const meio = 1 - macio((fora - 0.24) / 0.12), a1 = a + (Math.max(a, 0.36) - a) * meio, b1 = b + (Math.max(b, 0.5) - b) * meio; return macio((f - a1) / (b1 - a1)); };
  const forcaDe = (s, f, ox, oz, dx, dz) => mostra(f, Math.abs((s.z - oz) * dx - (s.x - ox) * dz), s.some) * quantoVe(s) * (s.foge ? macio((Math.hypot(s.x - ox, s.z - oz) - s.foge[0]) / s.foge[1]) : 1); // quanto se vê de cada coisa de pé; a sombra das figuras usa a mesma
  function desenha() {
    const dpr = Math.min(1.5, devicePixelRatio || 1), w = Math.max(1, Math.round(cv.clientWidth * dpr)), h = Math.max(1, Math.round(cv.clientHeight * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; suja = true; }
    if (!suja && (calmo.matches || agora - pintado < 80)) return; // parado, só mexem as chamas
    suja = false; pintado = agora;
    let a = (eu.dir * Math.PI) / 2, px = eu.x + 0.5, pz = eu.y + 0.5, rec = RECUO, alto = OLHO;
    if (anim) {
      const t = Math.max(0, Math.min(1, (agora - anim.t0) / anim.dur));
      if (anim.gira) a += (anim.gira * t * Math.PI) / 2;
      if ('x' in anim) { px += (anim.x - eu.x) * t; pz += (anim.y - eu.y) * t; alto += Math.sin(t * Math.PI) * 0.008; }
      if (anim.bate) rec -= Math.sin(t * Math.PI) * (anim.bate > 0 ? 0.06 : 0.03); // de costas também se é empurrado para a frente: mais para trás, a vista entrava no que está na parede
    }
    poeBussola?.(a);
    const dx = Math.sin(a), dz = -Math.cos(a), asp = w / h, tv = Math.min(Math.max(0.56, 0.6 / asp), 1.35 / Math.min(asp, 2.4)), lado = tv * asp, ox = px - dx * rec, oz = pz - dz * rec;
    gl.viewport(0, 0, w, h); gl.depthMask(true); aHora(); const nevoa = NEVOA.map((k, i) => k * (0.6 + AJUSTE.nevoa) * (0.4 + (0.6 * H.sombra[i] * AJUSTE.geral) / 0.5)), ar = 0.4 * AJUSTE.nevoa, po = 0.32 + 0.55 * AJUSTE.nevoa; gl.clearColor(...nevoa, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(U.rodar, dx, dz, -dz, dx); gl.uniform2f(U.lente, 1 / lado, 1 / tv); gl.uniform3f(U.olho, ox, alto, oz);
    gl.uniform3fv(U.nevoa, nevoa); gl.uniform1f(U.ar, ar); gl.uniform1f(U.luz, AJUSTE.luz); gl.uniform1f(U.velas, AJUSTE.velas); const luzEsfera = AJUSTE.esfera + (gira ? CENA.luz * gira.k ** 2 : 0); gl.uniform1f(U.esfera, luzEsfera); gl.uniform1f(U.po, po); gl.uniform1f(U.eVidro, 0);
    gl.uniform3fv(U.sombra, H.sombra.map((k) => k * AJUSTE.geral)); gl.uniform3fv(U.vidro, H.vidro.map((k) => k * (0.4 + 0.6 * AJUSTE.janelas))); for (const [n, c] of [['corCeu', H.ceu], ['corFeixe', H.feixe]]) gl.uniform3fv(U[n], c.map((k) => k * AJUSTE.janelas));
    { // os feixes que contam: primeiro as janelas cuja luz se vê daqui
      for (const J of JANELAS) J.longe = Math.hypot(J.p - ox, J.q - oz) + ([0.15, 0.6, 1.4].some((k) => k < J.ate && vesse(px, pz, J.p + J.n[0] * k, J.q + J.n[1] * k)) ? 0 : 50);
      const js = [...JANELAS].sort((p, q) => p.longe - q.longe).slice(0, FEIXES); gl.uniform4fv(U.jan, js.flatMap((J) => [J.p, J.q, ...J.n])); gl.uniform4fv(U.raio, js.flatMap((J) => J.raio));
    }
    const lote = (n) => { gl.bindTexture(gl.TEXTURE_2D, tex[n]); gl.drawArrays(gl.TRIANGLES, ...lotes[n]); };
    usa(fixo); gl.disable(gl.BLEND); gl.enable(gl.DEPTH_TEST);
    for (const n of ['estantes', 'pedra', 'marmore', 'teto', ...(lotes.escadas ? ['escadas'] : [])]) lote(n); gl.uniform1f(U.eVidro, 1); lote('vidro'); gl.uniform1f(U.eVidro, 0);
    if (tex.bau) { gl.bindTexture(gl.TEXTURE_2D, tex.bau); BAUS.forEach((b, i) => gl.drawArrays(gl.TRIANGLES, ...lotes[`bau${i}${b.aberto ? 1 : 0}`])); }
    const vista = { olho: [ox, alto, oz], rodar: [dx, dz, -dz, dx], lente: [1 / lado, 1 / tv], nevoa, ar, claro: AJUSTE.luz, fundura: 1.002 }; Tinta?.risca([...riscos, ...BAUS.map((b, i) => riscosBau[i]?.[b.aberto ? 1 : 0])], vista);
    // o que está colado às paredes e ao chão
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL);
    for (const n of ['tapete', 'tinta', 'mancha']) lote(n);
    // a sombra de cada figura: desfaz-se e volta com ela, na mesma conta (forcaDe), para nunca ficar sozinha no chão
    const sombras = vivos.flatMap((s) => {
      const f = (s.x - ox) * dx + (s.z - oz) * dz, k = s.sombra && f > SOME[0] && !s.fora ? forcaDe(s, f, ox, oz, dx, dz) : 0; if (k < 0.004) return [];
      return [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]].flatMap(([a, b]) => [s.x + (a * 2 - 1) * s.sombra, 0.006, s.z + (b * 2 - 1) * s.sombra, a, b, 0, 0, 0, 0.6 * k, 1, 0]);
    });
    if (sombras.length) { usa(movel); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(sombras), gl.DYNAMIC_DRAW); gl.bindTexture(gl.TEXTURE_2D, tex.mancha); gl.drawArrays(gl.TRIANGLES, 0, sombras.length / Q); usa(fixo); }
    for (const n of ['porta', 'pecas']) lote(n);
    gl.disable(gl.POLYGON_OFFSET_FILL);
    // o que está de pé, do mais longe para o mais perto; os clarões das chamas vão na mesma fila, para quem está à frente os tapar
    let q0 = 0; const vert = (x, y, z, s, t, c, k) => { v[q0] = x; v[q0 + 1] = y; v[q0 + 2] = z; v[q0 + 3] = s; v[q0 + 4] = t; v[q0 + 5] = c[0]; v[q0 + 6] = c[1]; v[q0 + 7] = c[2]; v[q0 + 8] = k; v[q0 + 9] = c[4] ?? 0; v[q0 + 10] = c[5] ?? 0; q0 += Q; };
    const chapa = (x, y0, y1, z, m, r, c, k) => { const ax = x + dz * m, az = z - dx * m, bx = x - dz * m, bz = z + dx * m; vert(ax, y1, az, r[0], r[1], c, k); vert(bx, y1, bz, r[2], r[1], c, k); vert(bx, y0, bz, r[2], r[3], c, k); vert(ax, y1, az, r[0], r[1], c, k); vert(bx, y0, bz, r[2], r[3], c, k); vert(ax, y0, az, r[0], r[3], c, k); };
    for (const s of vivos) s.f = (s.x - ox) * dx + (s.z - oz) * dz;
    for (const l of lumes) l.f = (l[0] - ox) * dx + (l[2] - oz) * dz - 0.02;
    const fila = [...vivos, ...lumes].sort((p, q) => q.f - p.f), partes = []; // partes: [clarão?, primeiro vértice, quantos]
    for (const s of fila) {
      const antes = q0 / Q, clarao = Array.isArray(s);
      if (clarao) {
        if (s.f <= 0.2) continue;
        // o clarão não se corta nas estantes; em vez disso apaga-se quando a chama deixa de se ver
        const [x, y, z, tam, daEsfera] = s, forca = daEsfera ? luzEsfera * 2 : AJUSTE.velas; if (!forca) continue;
        const i = lumes.indexOf(s), k = calmo.matches || daEsfera ? 1 : 1 + 0.06 * Math.sin(agora / 110 + i * 2.1) + 0.04 * Math.sin(agora / 47 + i * 5.3), m = tam * k * (daEsfera && gira ? 1 + 0.8 * gira.k ** 2 : 1);
        let ve = 0; for (const o of [-0.1, -0.05, 0, 0.05, 0.1]) if (vesse(x, z, ox - dz * o, oz + dx * o)) ve += 0.2;
        if (ve) chapa(x, y - m, y + m, z, m, [0, 0, 1, 1], [1, 1, 1], 0.3 * forca * k * ve * macio((s.f - 0.2) / 0.4));
      } else {
        if (s.f <= SOME[0] || s.fora) continue;
        const some = forcaDe(s, s.f, ox, oz, dx, dz), y = s.y || -s.h * 0.01;
        if (some > 0.004 && s.solido) { if ([-1.1, -0.55, 0, 0.55, 1.1].some((o) => vesse(ox, oz, s.x + dz * o * s.w, s.z - dx * o * s.w))) { partes.push([s.solido, some, s.risco, s.sitio]); for (const p of s.partes || []) partes.push([p.lote, some, p.risco, null, gira && matriz(p.eixo, gira.a * p.passo)]); } } else if (some > 0.004) chapa(s.x, y, y + s.h, s.z, s.w, s.r, s.cor, some);
      }
      const n = q0 / Q - antes, u = partes[partes.length - 1]; if (n) { if (u && u[0] === clarao) u[2] += n; else partes.push([clarao, antes, n]); }
    }
    if (partes.length) {
      usa(movel); gl.bufferData(gl.ARRAY_BUFFER, v.subarray(0, q0), gl.DYNAMIC_DRAW);
      for (const [clarao, de, n, sitio, giro] of partes) { // o clarão soma-se ao que está por trás
        if (typeof clarao === 'string') { // maciço; de = quanto se vê. A meio de se desfazer, primeiro só a fundura, para não se verem as costas através da frente
          gl.uniform1f(U.ar, ar); gl.uniform1f(U.po, po); gl.uniform1f(U.velas, AJUSTE.velas); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); usa(fixo); gl.bindTexture(gl.TEXTURE_2D, tex.pecas); if (giro) roda(giro);
          if (de < 0.996) { gl.colorMask(false, false, false, false); gl.drawArrays(gl.TRIANGLES, ...lotes[clarao]); gl.colorMask(true, true, true, true); gl.depthFunc(gl.LEQUAL); gl.blendColor(0, 0, 0, de); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); } else gl.disable(gl.BLEND);
          gl.drawArrays(gl.TRIANGLES, ...lotes[clarao]); gl.enable(gl.BLEND); gl.depthFunc(gl.LESS); gl.depthMask(false); if (giro) roda(); if (n) Tinta.risca([n], giro ? { ...vista, giro, centro: MEIO_ESFERA } : sitio ? { ...vista, olho: vista.olho.map((k, i) => k - sitio[i]) } : vista, de); usa(movel); continue;
        }
        gl.uniform1f(U.ar, clarao ? 0 : ar); gl.uniform1f(U.po, clarao ? 0 : po); gl.uniform1f(U.velas, clarao ? 1 : AJUSTE.velas);
        gl.blendFunc(gl.SRC_ALPHA, clarao ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); if (clarao) gl.disable(gl.DEPTH_TEST); else gl.enable(gl.DEPTH_TEST);
        gl.bindTexture(gl.TEXTURE_2D, clarao ? tex.brilho : tex.pecas); gl.drawArrays(gl.TRIANGLES, de, n);
      }
    }
    const nome = ['Norte', 'Este', 'Sul', 'Oeste'][(eu.dir - INICIO.dir + 4) % 4]; if (rumo.textContent !== nome) rumo.textContent = nome;
  }

  // ---------- comandos (iguais aos da floresta e do castelo) ----------
  const ACAO = { frente: () => anda(1), tras: () => anda(-1), esquerda: () => vira(-1), direita: () => vira(1) };
  const TEC = { ArrowUp: 'frente', w: 'frente', ArrowDown: 'tras', s: 'tras', ArrowLeft: 'esquerda', a: 'esquerda', ArrowRight: 'direita', d: 'direita' };
  const tecla = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
  let premida = null;
  const larga = () => { segura = null; premida = null; };
  const faz = (a) => { window.Voz?.acorda(); if (cena) return; segura = ACAO[a]; segura(); };
  addEventListener('keydown', (e) => {
    const a = TEC[tecla(e)]; if (cena || !a || e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault(); if (e.repeat) return;
    dedos.hidden = true; premida = tecla(e); faz(a);
  });
  addEventListener('keyup', (e) => { if (tecla(e) === premida) larga(); });
  const comDedo = () => { dedos.hidden = false; if (!passos) ajuda.textContent = 'Usa as setas para andar.'; };
  if (matchMedia('(pointer: coarse)').matches) comDedo();
  cv.addEventListener('pointerdown', (e) => {
    e.preventDefault(); if (e.pointerType !== 'mouse') comDedo();
    const x = e.clientX / innerWidth; faz(x < 0.28 ? 'esquerda' : x > 0.72 ? 'direita' : 'frente');
  });
  dedos.querySelectorAll('button').forEach((b) => {
    b.addEventListener('pointerdown', (e) => { e.preventDefault(); faz(b.dataset.a); });
    b.addEventListener('click', (e) => { if (e.detail === 0) { faz(b.dataset.a); larga(); } }); // teclado ou leitor de ecrã
  });
  for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, larga);
  addEventListener('contextmenu', (e) => { if (e.target === cv || e.target.closest('#dedos')) e.preventDefault(); });
  cv.addEventListener('webglcontextlost', (e) => e.preventDefault());
  cv.addEventListener('webglcontextrestored', () => location.reload());

  if (JOGO) { if (!(await prepara())) return; } else if (window.Sons) { // o navegador só deixa tocar depois de um toque ou de uma tecla
    Sons.prepara(Object.keys(AMBIENTE), false).catch(() => {});
    const TOQUES = ['pointerup', 'touchend', 'click', 'keydown'], acorda = () => { Voz.acorda(); if (Sons.ac && Sons.ac.state === 'running') for (const t of TOQUES) removeEventListener(t, acorda, true); };
    for (const t of TOQUES) addEventListener(t, acorda, true);
  }
  window.EXPERIMENTA?.({ AJUSTE, muda(o) { Object.assign(AJUSTE, o); suja = true; }, vai(x, y, dir) { Object.assign(eu, { x, y, dir }); anim = null; suja = true; } }); // só em biblioteca-luz.html; no jogo não existe
  const SILENCIO = {}; // o órgão cala-se com o branco
  const quadro = (t) => { agora = t; requestAnimationFrame(quadro); if (JOGO && Cena.tapada()) return Sons.ambiente(0, 0, null); // no duelo a biblioteca não se vê nem se ouve
    window.Sons?.ambiente(0, 0, gira && gira.k > CENA.branco[0] ? SILENCIO : AMBIENTE); avanca(); naEsfera(); desenha(); };
  requestAnimationFrame(quadro);
})();
