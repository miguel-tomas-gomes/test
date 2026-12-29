// Floresta: um labirinto na névoa, com várias filas de árvores, umas atrás das outras. Anda-se como na rua (rua.js).
// As plantas vêm de floresta-pecas.js (pecas/cortar-floresta.py); a relva, de rua-pecas.js.
// O sítio está todo em MAPA; x cresce para este, z para sul, uma letra = 1 passo.
(async function () {
  // . anda-se   # árvores   T a árvore grande
  // como o esgoto de corredores.js, um pouco maior e virado para outro lado (começa-se para norte e acaba-se para oeste): um anel à entrada, quatro becos e, no fim, uma linha direita até à clareira
  const MAPA = [
    '###############',
    '#...###########',
    '#.T.........###',
    '#...###.###.###',
    '#######.###.###',
    '#########.....#',
    '#########.#####',
    '#######.....###',
    '###########.###',
    '#########...###',
    '#########.#.###',
    '#########.....#',
    '########...####',
    '########...####',
    '###############',
  ];
  // começa-se num largo à porta da cidade: por trás está a muralha (muralha.js) com o portão da Travessa (corredores.js); anda-se para ele e volta-se à cidade
  const INICIO = { x: 9, y: 13, dir: 0 }; // dir: 0 norte, 1 este, 2 sul, 3 oeste
  // um baú ao fundo de cada beco: ficam repartidos pelo caminho, a 6, 12, 16 e 23 passos do começo
  // estrelas = dá uma carta desse valor, das que ainda não se têm; escudos = dá esses. Tudo acima do esgoto (1, 100 escudos, 2 e 1); o mais fundo dá a melhor (utilizador)
  const BAUS = [{ x: 13, y: 11, estrelas: 2 }, { x: 7, y: 7, escudos: 300 }, { x: 13, y: 5, estrelas: 2 }, { x: 7, y: 4, estrelas: 3 }];
  // quem se encontra, em casas por onde se passa sempre, a 10, 15, 20 e 25 passos do começo; a última é a chefe, encostada à árvore grande. Ao longe são vultos (floresta-vultos.js), que se desfazem ao chegar; as falas e os duelos estão em ENCONTROS
  // x, y: a casa onde se dá o encontro; em: onde está o vulto, se não for no meio dela; foge: a que distância se desfaz e em quanto
  const INIMIGOS = [{ quem: 'careto', x: 9, y: 7 }, { quem: 'papao', x: 11, y: 4 }, { quem: 'moura', x: 8, y: 2 }, { quem: 'cabra', x: 3, y: 2, peca: 'chefe', alto: 0.78, em: [3.08, 2.5], foge: [0.2, 0.28] }];
  // pedras com musgo, cepos e troncos caídos, maciços, à beira do caminho: só vista, não tapam a passagem. [o quê, x, y, lado da casa (como dir), desvio ao longo desse lado, tamanho]
  // o lado tem de dar para as árvores; nunca na casa de um baú nem de um encontro
  const SOLTOS = [
    ['pedra', 8, 12, 0, -0.1, 1.1], ['cepo', 10, 12, 1, 0.1, 1], ['tronco', 9, 10, 3, 0, 1], ['pedra', 9, 9, 3, -0.15, 0.8], ['cepo', 10, 9, 0, 0.12, 1.1], ['pedra', 11, 10, 1, 0.1, 1],
    ['tronco', 11, 11, 2, 0.05, 1.1], ['cepo', 12, 11, 0, -0.1, 0.9], ['pedra', 11, 8, 1, 0, 1.15], ['tronco', 10, 7, 0, -0.05, 1], ['cepo', 8, 7, 2, 0.1, 1],
    ['pedra', 9, 6, 3, 0.1, 1], ['cepo', 10, 5, 0, 0, 0.95], ['pedra', 11, 5, 2, 0.12, 0.85], ['tronco', 12, 5, 2, 0, 0.95], ['pedra', 11, 3, 1, -0.05, 1.1], ['cepo', 11, 2, 1, 0.1, 1.1],
    ['tronco', 10, 2, 0, 0, 1.1], ['pedra', 9, 2, 2, 0.1, 0.9], ['pedra', 7, 3, 3, 0, 1], ['tronco', 6, 2, 0, 0.05, 1], ['cepo', 5, 2, 2, -0.1, 1], ['pedra', 4, 2, 0, 0, 1.1],
    ['pedra', 1, 3, 2, 0, 1.2], ['tronco', 2, 1, 0, 0, 1.15], ['cepo', 3, 3, 1, 0.1, 1],
  ];
  // a sebe: em vez de arbustos soltos junto ao caminho, uma linha seguida e redonda (utilizador, 29/12/2026; comparação em floresta-sebe.html)
  // de cima para baixo: [quanto entra na parede, altura, linha da pintura, claridade]. A primeira faixa é a orla de folhas, com o recorte da pintura
  const PERFIL = [[0.24, 0.36, 0, 1.05], [0.23, 0.26, 0.3, 1], [0.17, 0.2, 0.5, 0.92], [0.11, 0.11, 0.74, 0.7], [0.1, -0.01, 1, 0.42]];
  const AVANCA = 0.06, UMA_EM = 3; // com a sebe, uma em cada tantas árvores do caminho chega-se à frente e nasce dentro dela
  const TORRE = 0.31; // junto à muralha, a sebe acaba na face da torre, que sai 0.3 dela
  const FATIAS_SEBE = 4, ARBUSTOS = 0.65; // altura de todos os arbustos e sebes (1 = como eram); a largura vai atrás, para a pintura não se deformar
  const LUZ_SOLTOS = 1.1; // claridade deles; as plantas do caminho andam por 0.8 a 1
  // névoa: cor em baixo e no alto, quanto cresce por passo, até onde não há nenhuma; BRUMA = a que rasteja no chão
  const NEVOA = [0.3, 0.38, 0.37], NEVOA_ALTO = [0.37, 0.46, 0.45], AR = 0.42, LIMPO = 1, BRUMA = 0.8;
  const LUZ = 0.72, VISTA = 7.5, ORLA = 3; // claridade de tudo; até onde se desenham plantas (a névoa já as tapa: se AR descer, VISTA tem de subir); filas de árvores para lá do caminho
  // 1 = os valores de cima; chuva vai de 0 (nenhuma) a 1. Experimentam-se em floresta-luz.html
  // brilho = a imagem toda; luz = só as plantas e o chão, sem a névoa
  // fundo, lados = névoa por cima do ecrã, em baixo e dos dois lados, também do que está perto: de 0 (nenhuma) a 1. O meio e o cimo ficam limpos
  const AJUSTE = { brilho: 1, nevoa: 1.3, luz: 0.4, chuva: 0, fundo: 0.95, lados: 0 }; // escolhidos pelo utilizador (28/12/2026)
  const AMBIENTE = { floresta: 1.29, sinos: 0.36 }; // sons de fundo e a sua força: o coro (ambiente-floresta.js) e, por cima, os sinos de vento (ambiente-sinos.js)
  const RECUO = 0.3, OLHO = 0.38, LUZ_BAU = 2.6; // os baús são escuros: precisam de mais luz do que as plantas
  const SOME = [0.06, 0.28]; // uma planta desfaz-se aos poucos quando o pé dela fica a esta distância à frente de quem passa: nessa altura já saiu do ecrã

  const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]], L = MAPA[0].length, A = MAPA.length, MURO = INICIO.y + 1; // MURO: a face da muralha; para lá dela não há floresta
  const letra = (x, z) => (MAPA[z] || '')[x] || ' ', livre = (x, z) => letra(x, z) === '.';
  let semente = 11; const sorte = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; }; // sempre igual

  const cv = document.getElementById('c'), ajuda = document.getElementById('ajuda'), rumo = document.getElementById('rumo'), poeBussola = window.Bussola?.(INICIO.dir), dedos = document.getElementById('dedos');
  const gl = cv.getContext('webgl', { alpha: false, antialias: true });
  if (!gl) { ajuda.textContent = 'Este navegador não consegue mostrar a floresta (falta WebGL).'; return; }

  // ---------- desenho em 3D ----------
  // dois programas: o do chão faz a bruma ponto a ponto; o das plantas só nos cantos de cada imagem, porque há muitas umas sobre as outras
  const CIMA = 'attribute vec3 p; attribute vec2 t; attribute vec4 c; attribute vec2 b; uniform vec3 olho, nevoa, alto; uniform vec4 rodar; uniform vec2 lente; varying vec2 uv;';
  const LUGAR = 'vec3 q = p - olho; float z = q.x * rodar.x + q.z * rodar.y, x = q.x * rodar.z + q.z * rodar.w; uv = t; gl_Position = vec4(x * lente.x, q.y * lente.y, z * 1.0004 - 0.04, z);';
  const NOMES = ['olho', 'rodar', 'lente', 'nevoa', 'alto', 'ar', 'limpo', 'bruma', 'tempo', 'luz', 'corte', 'veu', 'forma'];
  function programa(vs, fs, dados = ['p', 't', 'c', 'b']) {
    const P = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([tipo, txt]) => { const s = gl.createShader(tipo); gl.shaderSource(s, txt); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(P, s); });
    dados.forEach((n, i) => gl.bindAttribLocation(P, i, n));
    gl.linkProgram(P); gl.useProgram(P);
    const U = {}; for (const n of NOMES) U[n] = gl.getUniformLocation(P, n);
    gl.uniform1f(U.limpo, LIMPO);
    return { P, U };
  }
  const NUVEM = `float acaso(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
    float nuvem(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(acaso(i), acaso(i + vec2(1, 0)), f.x), mix(acaso(i + vec2(0, 1)), acaso(i + vec2(1, 1)), f.x), f.y); }`;
  const CHAO = programa(`${CIMA} varying vec4 cor; varying vec3 longe, sitio; void main() { ${LUGAR} cor = c; longe = q; sitio = p; }`,
    `precision highp float; varying vec2 uv; varying vec4 cor; varying vec3 longe, sitio; uniform sampler2D img; uniform vec3 nevoa, alto; uniform float ar, limpo, bruma, tempo, luz;
    ${NUVEM}
    void main() { vec4 c = texture2D(img, uv); if (c.a < 0.02) discard;
      float d = length(longe); vec2 s = vec2(sitio.x + sitio.z * 0.5, sitio.z * 0.8 - sitio.y * 1.7) * 1.2 + 40.0;
      float n = 0.65 * nuvem(s + vec2(tempo, tempo * 0.3)) + 0.35 * nuvem(s * 2.3 - vec2(tempo * 0.7, 0.0));
      float rasteira = bruma * exp(-max(sitio.y, 0.0) * 2.4) * (0.15 + 1.3 * n) * smoothstep(0.6, 3.2, d);
      vec3 ar2 = mix(nevoa, alto, smoothstep(0.0, 0.6, longe.y / d));
      gl_FragColor = vec4(mix(ar2, c.rgb * cor.rgb * luz, exp(-max(0.0, d - limpo) * ar - rasteira)), c.a * cor.a); }`);
  // b = névoa da distância e força da bruma, iguais em toda a planta: assim as partes de uma imagem não mostram emendas
  const FOLHAS = programa(`${CIMA} uniform float luz; varying vec4 cor; varying vec3 soma; void main() { ${LUGAR}
      float e = exp(-b.x - b.y * exp(-max(p.y, 0.0) * 2.4)); cor = vec4(c.rgb * e * luz, c.a);
      soma = mix(nevoa, alto, smoothstep(0.0, 0.6, q.y / length(vec2(q.y, z)))) * (1.0 - e); }`,
    `precision mediump float; varying highp vec2 uv; varying vec4 cor; varying vec3 soma; uniform sampler2D img;
    void main() { vec4 c = texture2D(img, uv); if (c.a < 0.02) discard; gl_FragColor = vec4(c.rgb * cor.rgb + soma, c.a * cor.a); }`);
  // a chuva de chuva.js, com menos vento. Desenha-se às fatias, entre as filas de plantas: corte = de que distância até que distância
  const CAI = programa(`attribute vec4 a, b; uniform vec4 rodar; uniform vec3 olho; uniform vec2 lente, corte; uniform float tempo, ar; varying vec4 v;
    float sorte(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
    void main() {
      const float B = 9.0, H = 2.6; const vec2 vento = vec2(0.1, 0.05); vec2 meio = olho.xz + rodar.xy * 3.0; float salpico = b.z; // caixa à frente de quem olha, que se repete. salpico: 0 = risco, 1 = pingos, 2 = anel
      float f = a.y + tempo * (2.7 + 0.9 * a.w) / H, n = floor(f); f = fract(f); if (salpico > 0.5) { n -= 1.0; f = min(f / 0.33, 1.0); } n = mod(n, 89.0); // o salpico é da gota que acabou de cair, no sítio onde ela caiu
      vec2 s = a.xz + vec2(sorte(n + a.w * 31.0), sorte(n * 1.7 + a.x * 17.0));
      vec2 e = fract(s - meio / B) - 0.5; float beira = 1.0 - smoothstep(0.36, 0.5, max(abs(e.x), abs(e.y))); vec3 p = vec3(0.0); p.xz = meio + e * B; // beira: a chuva acaba aos poucos, para não se ver a caixa a rodar com a vista
      float fundo = dot(p.xz - olho.xz, rodar.xy);
      if (salpico > 0.5) { float m = (0.03 + 0.03 * a.w) * step(f, 0.999); if (salpico > 1.5) { p.xz += vec2(b.x, b.y * 2.0 - 1.0) * m; p.y = 0.006; } else { p.xz += rodar.zw * b.x * m; p.y = 0.004 + b.y * m; } } // o anel fica deitado no chão; os pingos, de pé
      else { p.y = H * (1.0 - f); p.xz -= vento * p.y; p -= vec3(vento.x, -1.0, vento.y) * (0.09 + 0.09 * a.w) * b.y; p.xz += rodar.zw * b.x * max(0.0014, max(dot(p.xz - olho.xz, rodar.xy), 0.0) * 0.0011); }
      vec3 q = p - olho; float z = dot(q.xz, rodar.xy), x = dot(q.xz, rodar.zw), r = length(q);
      v = vec4(b.x, b.y, f, beira * smoothstep(0.2, 0.6, z) * exp(-max(0.0, r - 1.0) * ar * 0.7)); if (salpico > 0.5) v.w = -v.w; if (salpico > 1.5) { v.y = b.y * 2.0 - 1.0; v.z += 2.0; } // w negativo: salpico; z de 2 para cima: anel
      gl_Position = fundo < corte.x || fundo >= corte.y ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(x * lente.x, q.y * lente.y, z * 1.0004 - 0.04, z);
    }`,
    `precision highp float; uniform vec3 nevoa; varying vec4 v;
    void main() {
      float f = v.z, a;
      if (v.w < 0.0) { // um anel deitado no chão e três pingos que saltam
        if (f > 1.5) { f -= 2.0; a = (1.0 - smoothstep(0.0, 0.16, abs(length(v.xy) - 0.2 - 0.7 * f))) * 0.7; } else {
        float s = 3.2 * f * (1.0 - f); a = 0.0;
        a += 1.0 - smoothstep(0.06, 0.13, length(vec2(v.x - 0.55 * f, v.y - s * 0.8))); a += 1.0 - smoothstep(0.06, 0.13, length(vec2(v.x + 0.6 * f, v.y - s * 0.65))); a += 1.0 - smoothstep(0.05, 0.11, length(vec2(v.x - 0.08, v.y - s))); }
        a = min(a, 1.0) * (1.0 - f) * 0.65;
      } else a = (1.0 - abs(v.x)) * (1.0 - v.y) * 0.62;
      gl_FragColor = vec4(nevoa, a * abs(v.w));
    }`, ['a', 'b']);
  const gotas = gl.createBuffer(), RISCOS = 4300, CORTES = [4.2, 2.8, 1.7, 0.9]; // CORTES: onde a chuva se mete entre as plantas
  {
    const g = [], G = Array.from({ length: RISCOS }, () => [Math.random(), Math.random(), Math.random(), Math.random()]); for (const [n, salpico] of [[RISCOS, 0], [RISCOS, 2], [RISCOS / 2, 1]]) for (let i = 0; i < n; i++) { const q = G[i]; for (const [s, t] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) g.push(...q, s, t, salpico, 0); }
    gl.bindBuffer(gl.ARRAY_BUFFER, gotas); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g), gl.STATIC_DRAW);
  }
  // o véu: um só triângulo que tapa o ecrã; mais denso junto às beiras de baixo e dos lados, com a orla às ondas, que passam devagar
  const VEU = programa('attribute vec2 p; varying vec2 e; void main() { e = p; gl_Position = vec4(p, 0.0, 1.0); }',
    `precision highp float; uniform vec3 nevoa, alto; uniform float tempo, forma; uniform vec2 veu; varying vec2 e;
    ${NUVEM}
    void main() { vec2 s = vec2(e.x * forma, e.y * 1.6) * 0.9 + 20.0; float n = 0.65 * nuvem(s + vec2(tempo, tempo * 0.2)) + 0.35 * nuvem(s * 2.3 - vec2(tempo * 0.8, 0.0));
      float o = (0.5 - n) * 0.4;
      gl_FragColor = vec4(mix(nevoa, alto, smoothstep(-0.2, 1.0, e.y)), (1.0 - (1.0 - veu.x * (1.0 - smoothstep(-1.0, 0.1, e.y + o))) * (1.0 - veu.y * smoothstep(0.3, 1.0, abs(e.x) - o))) * (0.8 + 0.2 * n)); }`, ['p']);
  const ecra = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, ecra); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const fixo = gl.createBuffer(), movel = gl.createBuffer(), rasto = gl.createBuffer(), Q = 11; // rasto: as sombras das figuras. // Q: números por vértice
  const usa = (b) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); [[3, 0], [2, 12], [4, 20], [2, 36]].forEach(([q, o], l) => { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, q, gl.FLOAT, false, Q * 4, o); }); };
  // a mesma nuvem do chão, para as plantas: um só valor por planta
  const acaso = (x, y) => { x = (x * 0.1031) % 1; y = (y * 0.103) % 1; const d = x * (y + 33.33) + y * (x + 33.33); x += d; y += d; return ((x + y) * x) % 1; };
  const nuvem = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let f = x - i, h = y - j; f = f * f * (3 - 2 * f); h = h * h * (3 - 2 * h); return (acaso(i, j) * (1 - f) + acaso(i + 1, j) * f) * (1 - h) + (acaso(i, j + 1) * (1 - f) + acaso(i + 1, j + 1) * f) * h; };
  // tudo se desenha de trás para a frente, por isso não é preciso teste de profundidade
  gl.disable(gl.DEPTH_TEST); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

  const fino = gl.getExtension('EXT_texture_filter_anisotropic');
  function textura(fonte, u, v) { // u, v: repete nesse sentido
    const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fonte); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, u ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, v ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    if (fino) gl.texParameterf(gl.TEXTURE_2D, fino.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(fino.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return t;
  }
  const tela = (w, h, f) => { const k = document.createElement('canvas'); k.width = w; k.height = h; f(k.getContext('2d')); return k; };
  const FILAS = [['pinheiro_alto', 'carvalho_raizes', 'carvalho_torto', 'sebe'], ['arbusto_redondo', 'arbusto_folhas', 'carvalho_grande', 'erva'], ['inimigo', 'chefe']], img = {};
  await Promise.all(['relva', 'muralha', 'pedra', 'madeira', ...FILAS.flat()].map(async (n) => { const i = new Image(); i.src = Pecas[n]; await i.decode(); img[n] = i; }));

  // o baú de perto (bau-dados.js) serve também para os do chão: o primeiro quadro, fechado, e o último, aberto
  const BAU = window.Evento?.bau; // o baú de perto (bau-dados.js); os do chão são os de bau-chao.js

  const PORTAO = window.Evento?.portaoFloresta; if (PORTAO) { const i = new Image(); i.src = PORTAO; await i.decode(); img.portao = i; } // floresta-portao.js

  const P3 = PORTAO && window.Portao3D; let portao3 = null; // o portão maciço (portao-3d.js); sem esse ficheiro fica o antigo, liso

  // cada planta divide-se em 2 ou 3 faixas, cada uma só com a largura que tem pintura: o vazio à volta dos troncos não se desenha
  const LINHAS = 32;
  function faixas(i, quantas) {
    const w = i.width, h = i.height, px = tela(w, h, (c) => c.drawImage(i, 0, 0)).getContext('2d').getImageData(0, 0, w, h).data, e = Array(LINHAS).fill(w), d = Array(LINHAS).fill(0);
    for (let y = 0; y < h; y++) { const l = Math.floor((y * LINHAS) / h); for (let x = 0; x < w; x++) if (px[(y * w + x) * 4 + 3] > 4) { if (x < e[l]) e[l] = x; if (x >= d[l]) d[l] = x + 1; } }
    const caixa = (a, b) => { const x0 = Math.max(0, Math.min(...e.slice(a, b)) - 4), x1 = Math.min(w, Math.max(...d.slice(a, b)) + 4); return [a / LINHAS, b / LINHAS, x0 / w, Math.max(x0, x1) / w]; };
    const area = (c) => (c[1] - c[0]) * (c[3] - c[2]);
    let melhor = null, menos = 9;
    for (let a = 1; a < LINHAS; a++) for (let b = quantas === 3 ? a + 1 : LINHAS; b <= (quantas === 3 ? LINHAS - 1 : LINHAS); b++) { const f = [caixa(0, a), caixa(a, b)]; if (b < LINHAS) f.push(caixa(b, LINHAS)); const s = f.reduce((q, c) => q + area(c), 0); if (s < menos) { menos = s; melhor = f; } }
    return melhor;
  }

  const ONDE = {}; // onde ficou cada planta na imagem que as junta
  const plantas = tela(2048, 2048, (c) => {
    const poe = (n, x, y) => { const i = img[n]; c.drawImage(i, x, y); ONDE[n] = { r: [x / 2048, y / 2048, (x + i.width) / 2048, (y + i.height) / 2048], asp: i.width / i.height, faixas: faixas(i, /pinheiro|carvalho/.test(n) ? 3 : 2) }; };
    let y = 8;
    for (const fila of FILAS) {
      let x = 8, alto = 0;
      for (const n of fila) { const i = img[n]; poe(n, x, y); x += i.width + 8; alto = Math.max(alto, i.height); }
      if (fila === FILAS[0] && PORTAO && !P3) poe('portao', x, y); // cabe ao lado das árvores
      y += alto + 8;
    }
    { // a pintura da sebe: os dois arbustos do jogo, uns por cima dos outros, no canto livre por baixo deles
      const X = 8, Y = 1384, W = 783, H = 392; let grao = 5; const calha = (a, b) => { grao = (grao * 16807) % 2147483647; return a + ((b - a) * grao) / 2147483647; };
      c.save(); c.beginPath(); c.rect(X, Y, W, H); c.clip();
      [[2, 46], [74, 104], [150, 178], [222, 246]].forEach(([de, ate], fila) => { for (let x = -150 + (fila % 2) * 55, i = fila; x < W; x += 108, i++) { const n = i % 2 ? 'arbusto_folhas' : 'arbusto_redondo', h = calha(235, 275); c.drawImage(img[n], X + x + calha(-14, 14), Y + calha(de, ate), (h * img[n].width) / img[n].height, h); } });
      c.restore(); ONDE.sebeSeguida = { r: [(X + 4) / 2048, Y / 2048, (X + W - 4) / 2048, (Y + H - 2) / 2048] };
    }
  });
  // o trilho de terra pisada: segue o mapa, com a beira irregular
  const trilho = tela(1024, 1024, (c) => {
    c.scale(1024 / L, 1024 / A); c.lineCap = 'round';
    const passos = [];
    MAPA.forEach((linha, z) => [...linha].forEach((l, x) => { if (l === '.') for (const [a, b] of [[0, 0], [1, 0], [0, 1]]) if (livre(x + a, z + b)) passos.push([x + 0.5, z + 0.5, x + a + 0.5, z + b + 0.5]); }));
    for (const w of [0.78, 0.66, 0.54, 0.42, 0.3]) { c.strokeStyle = `rgb(${[126, 98, 62]})`; c.globalAlpha = 0.2; c.lineWidth = w; c.beginPath(); for (const [x, z, a, b] of passos) { c.moveTo(x, z); c.lineTo(a + 0.001, b); } c.stroke(); }
    for (const [x, z] of passos) for (let i = 0; i < 16; i++) { // terra, pedrinhas e folhas caídas
      c.globalAlpha = 0.25 + sorte() * 0.35; c.fillStyle = ['#5d4a2c', '#8d7446', '#4c5a2a', '#a88a4e', '#6f7a3a'][Math.floor(sorte() * 5)];
      c.beginPath(); c.ellipse(x + (sorte() - 0.5) * 0.95, z + (sorte() - 0.5) * 0.95, 0.015 + sorte() * 0.03, 0.01 + sorte() * 0.015, sorte() * 3, 0, 7); c.fill();
    }
  });
  const tex = {
    relva: textura(img.relva, true, true), muralha: textura(img.muralha, true, true), plantas: textura(plantas), trilho: textura(trilho),
    mancha: textura(tela(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(22,30,24,.62)'); g.addColorStop(1, 'rgba(22,30,24,0)'); c.fillStyle = g; c.fillRect(0, 0, 64, 64); })),
  };

  // ---------- montar ----------
  const g = {}; // textura -> vértices
  const chao = (n, x0, z0, x1, z1, [u0, v0, u1, v1], cor) => { const c = [[x0, z0, u0, v0], [x1, z0, u1, v0], [x1, z1, u1, v1], [x0, z1, u0, v1]], v = (g[n] = g[n] || []); for (const k of [0, 1, 2, 0, 2, 3]) v.push(c[k][0], 0, c[k][1], c[k][2], c[k][3], ...cor, 1, 0, 0); };
  const BRANCO = [1, 1, 1], M = 24;
  chao('relva', -M, -M, L + M, A + M, [-M / 1.6, -M / 1.6, (L + M) / 1.6, (A + M) / 1.6], [0.6, 0.72, 0.6].map((k) => k * LUZ));
  chao('trilho', 0, 0, L, A, [0, 0, 1, 1], [0.86, 0.9, 0.86].map((k) => k * LUZ));

  { // a muralha, de um lado ao outro da névoa, com o portão entre duas torres. Desenha-se logo a seguir ao chão e antes das plantas, que estão todas do lado de cá
    const PEDRA = 1.25, CLARA = 1.5 * LUZ, meio = INICIO.x + 0.5;
    const alcado = (n, p, q, y0, y1, [u0, v0, u1, v1], cor) => { const c = [[p, y1, u0, v0], [q, y1, u1, v0], [q, y0, u1, v1], [p, y0, u0, v1]], v = (g[n] = g[n] || []); for (const k of [0, 1, 2, 0, 2, 3]) v.push(c[k][0][0], c[k][1], c[k][0][1], c[k][2], c[k][3], ...cor, 1, 0, 0); };
    const { muro } = Muralha((p, q, y0, y1, n, tinta, u0, u1) => { const k = CLARA * (tinta ? 0.16 : n[1] < -0.5 ? 1 : 0.7); alcado('muralha', p, q, y0, y1, [u0 / PEDRA, -y1 / PEDRA, u1 / PEDRA, -y0 / PEDRA], [k, k, k]); });
    muro({ de: [-M, MURO], ao: [1, 0], fora: [0, -1], longo: L + 2 * M, alto: 1.75, torres: [-1.55, 1.55].map((t) => [M + meio + t - 0.42, M + meio + t + 0.42, 0.3, 2.35]), pintor: true });
    if (P3) { // buraco: a muralha à volta da boca do arco, que não se pinta; só serve para tapar o que está para lá dela
      const f = P3.forma({ meio: [meio, MURO], fora: [0, -1], soleira: true }), junta = (n, v) => { const o = (g[n] = g[n] || []); for (let i = 0; i < v.length; i += 9) { const k = CLARA * v[i + 5] * (0.7 + 0.3 * Math.max(0, -v[i + 8]) + 0.12 * v[i + 7]); o.push(v[i], v[i + 1], v[i + 2], v[i + 3], v[i + 4], k, k, k, 1, 0, 0); } return n; };
      g.buraco = P3.parede(-3, 3, 0, 1.75, 1.04).flatMap((c) => [0, 1, 2, 0, 2, 3].flatMap((i) => [meio - c[i][0], c[i][1], MURO, 0.5, 0.5, 1, 1, 1, 1, 0, 0]));
      portao3 = { corpo: junta('arco', f.corpo), alem: junta('alem', f.alem), folhas: f.folhas.map((q, i) => ({ ...q, v: null, sitios: P3.sitios(q.v), lote: junta('folha' + i, q.v) })), sitios: P3.sitios(f.corpo) };
    } else if (PORTAO) { const h = 1.04, w = (h * img.portao.width) / img.portao.height / 2, k = CLARA; alcado('portao', [meio + w, MURO - 0.006], [meio - w, MURO - 0.006], 0, h, ONDE.portao.r, [k, k, k]); }
  }

  const vivos = []; // plantas: imagens sempre paralelas ao ecrã
  const TOM = { erva: [0.8, 0.92, 0.78] };
  // atras: numa mesma fila, desenha-se por trás de quem está à mesma distância
  const planta = (n, x, z, h, luz, atras = 0, fino = 1) => { const { r, asp } = ONDE[n], v = sorte() < 0.5; vivos.push({ x, z, w: (h * asp * fino) / 2, h, y: -h * 0.012, atras, onda: [(x + z * 0.5) * 1.2 + 40, z * 0.96 + 40], faixas: ONDE[n].faixas.map((f) => (v ? f : [f[0], f[1], 1 - f[3], 1 - f[2]])), r: v ? r : [r[2], r[1], r[0], r[3]], cor: (TOM[n] || BRANCO).map((k) => k * luz * LUZ) }); };
  const sombra = (x, z, m) => chao('mancha', x - m, z - m, x + m, z + m, [0, 0, 1, 1], BRANCO);
  const ALTURA = { pinheiro_alto: 2, carvalho_raizes: 1.75, carvalho_torto: 1.85 }, ARVORES = Object.keys(ALTURA);
  // troncos redondos, nas árvores junto ao caminho: abaixo da copa, a pintura enrola-se à volta de um tronco maciço. A copa continua a ser uma imagem virada para quem olha.
  // por árvore, de cima para baixo, em pontos da pintura: [linha, beira esquerda, beira direita]. Não precisam de teste de profundidade: só se desenham as faces viradas para quem olha
  const FUSTES = {
    pinheiro_alto: [[470, 104, 161], [560, 104, 161], [650, 106, 162], [750, 106, 162], [820, 104, 164], [860, 99, 166], [885, 97, 171], [897, 95, 173]],
    carvalho_raizes: [[480, 145, 215], [560, 145, 214], [650, 143, 216], [740, 139, 217], [790, 133, 219], [820, 125, 222], [850, 109, 238], [870, 86, 276], [885, 23, 316], [897, 3, 347]],
    carvalho_torto: [[460, 130, 169], [490, 126, 165], [520, 117, 158], [560, 117, 158], [600, 118, 171], [650, 132, 189], [700, 137, 192], [750, 133, 195], [790, 121, 193], [820, 105, 199], [850, 76, 222], [870, 52, 261], [885, 27, 281], [897, 8, 315]],
    carvalho_grande: [[660, 368, 510], [700, 361, 514], [740, 352, 521], [770, 334, 538], [790, 315, 554], [805, 295, 570], [820, 276, 595], [835, 258, 625], [848, 250, 636]], // o do fim do caminho: a seguir aos ramos mais baixos
  };
  const GOMOS = 14, EMENDA = 0.04, GROSSO = { gomos: 24, emenda: 0.08 }; // GROSSO: os do carvalho grande, que se vê de perto. // faces à volta; em que altura da pintura a imagem da copa se desfaz por cima do tronco
  function redondo(s, n, a, b, { gomos = GOMOS, emenda = EMENDA } = {}) { // a, b: para que lado fica a parede; de frente para ela, o tronco é igual à pintura
    const W = img[n].width, H = img[n].height, k = s.h / H, vira = s.r[0] > s.r[2], linhas = FUSTES[n].map(([y, e, d]) => (vira ? [y, W - d, W - e] : [y, e, d])), [y0, e0, d0] = linhas[0], topo = (e0 + d0) / 2, col = (d0 - e0) / 2, f = s.x * 5 + s.z * 3;
    const aneis = linhas.map(([y, e, d]) => {
      const raio = (d - e) / 2, m = (e + d) / 2, abre = Math.min(1, Math.max(0, raio / col - 1.25)), r = k * (raio < 1.25 * col ? raio : 1.25 * col + (raio - 1.25 * col) * 0.4); // as raízes não chegam ao caminho
      return { r, y: s.y + s.h * (1 - y / H), pontos: Array.from({ length: gomos + 1 }, (_, j) => { const w = ((j % gomos) / gomos) * 2 * Math.PI, c = Math.cos(w), q = r * (1 + 0.16 * abre * Math.sin(5 * w + f)), l = (m - topo) * k + q * c, o = q * Math.sin(w); return [s.x - b * l - a * o, s.z + a * l - b * o, s.r[0] + ((s.r[2] - s.r[0]) * (m + 0.86 * raio * c)) / W, s.r[1] + ((s.r[3] - s.r[1]) * y) / H, -b * c - a * Math.sin(w), a * c - b * Math.sin(w)]; }) };
    });
    s.tubo = { aneis, topo: (2 * topo) / W - 1 };
    s.faixas = [...s.faixas.filter((q) => q[0] < y0 / H).map((q) => [q[0], Math.min(q[1], y0 / H), q[2], q[3]]), [y0 / H, y0 / H + emenda, (e0 - 5) / W, (d0 + 5) / W, 1]];
  }
  const tinta = [0, 0, 0];
  function fuste(s, ox, oy, oz, ponto, some, longe, rasteira) { // de baixo para cima; em cada anel, primeiro as raízes do lado de lá. Escurece para as beiras, como o contorno da pintura
    const { aneis } = s.tubo, l = Math.hypot(ox - s.x, oz - s.z) || 1, ex = (ox - s.x) / l, ez = (oz - s.z) / l;
    const canto = (p, y) => { const q = Math.min(1, Math.max(0, 1.5 * (p[4] * ex + p[5] * ez))), luz = 0.45 + 0.6 * q * (2 - q); for (let i = 0; i < 3; i++) tinta[i] = s.cor[i] * luz; ponto(p[0], p[6] ?? y, p[1], p[2], p[3], tinta, some * (p[7] ?? 1), longe, rasteira); }; // p[6], p[7]: altura e opacidade próprias, nos que nascem da sebe (nasce)
    for (let i = aneis.length - 2; i >= 0; i--) {
      const A = aneis[i], B = aneis[i + 1], sobe = (B.r - A.r) / (A.y - B.y);
      for (const perto of [false, true]) for (let j = 0; j < A.pontos.length - 1; j++) {
        const p = A.pontos[j], q = A.pontos[j + 1], t = B.pontos[j], u = B.pontos[j + 1], nx = p[4] + q[4], nz = p[5] + q[5];
        if (nx * ex + nz * ez > 0 !== perto) continue;
        if (nx * (ox - (p[0] + u[0]) / 2) + nz * (oz - (p[1] + u[1]) / 2) + 2 * sobe * (oy - (A.y + B.y) / 2) <= 0) continue;
        canto(p, A.y); canto(q, A.y); canto(u, B.y); canto(p, A.y); canto(u, B.y); canto(t, B.y);
      }
    }
  }
  let antes = '';
  const arvore = (x, z, luz) => { let n; do n = ARVORES[Math.floor(sorte() * 3)]; while (n === antes); antes = n; planta(n, x, z, ALTURA[n] * (0.9 + sorte() * 0.2), luz); sombra(x, z, 0.45); };
  const arbusto = (x, z, luz) => { const k = sorte(), n = k < 0.42 ? 'arbusto_redondo' : k < 0.84 ? 'arbusto_folhas' : 'sebe'; planta(n, x, z, ARBUSTOS * (n === 'sebe' ? 0.64 + sorte() * 0.1 : 0.44 + sorte() * 0.12), luz * (0.85 + sorte() * 0.2), 0.12); sombra(x, z, 0.35 * ARBUSTOS); };

  const esguia = (x, z, luz) => planta(ARVORES[Math.floor(sorte() * 3)], x, z, 1.6 + sorte() * 0.45, luz, 0, 0.62); // árvore magra, para as filas do meio
  const rasteiro = (x, z, luz) => planta(sorte() < 0.5 ? 'arbusto_redondo' : 'arbusto_folhas', x, z, ARBUSTOS * (0.2 + sorte() * 0.13), luz * (0.85 + sorte() * 0.25)); // arbusto baixo, à frente

  // cada lado do caminho tem a sua fila; por trás há sempre outra, desencontrada e mais escura: ao andar, umas passam à frente das outras
  for (let z = -ORLA; z < A + ORLA; z++) for (let x = -ORLA; x < L + ORLA; x++) {
    const l = letra(x, z), cx = x + 0.5, cz = z + 0.5, treme = (k) => (sorte() - 0.5) * k;
    if (l === 'T') { planta('carvalho_grande', cx, cz, 2.8, 1); redondo(vivos[vivos.length - 1], 'carvalho_grande', -1, 0, GROSSO); sombra(cx, cz, 1.2); for (const [a, b] of [[-0.4, 0.3], [0.38, 0.36], [0.1, -0.42]]) planta('erva', cx + a, cz + b, 0.15, 1); }
    if (l === 'T' || l === '.' || z >= MURO) continue;
    const lados = DIR.filter(([a, b]) => livre(x + a, z + b));
    if (!lados.length) { // filas de trás
      if (!MAPA.some((m, j) => Math.abs(j - z) <= ORLA && [...m].some((q, i) => q === '.' && Math.abs(i - x) <= ORLA))) continue; // longe de todos os caminhos: nunca se vê
      for (const k of [-0.25, 0.25]) { arvore(cx + k + treme(0.16), cz + treme(0.6), 0.66); arbusto(cx + k + treme(0.1), cz + treme(0.6), 0.6); esguia(cx - k + treme(0.4), cz + treme(0.8), 0.56); }
      continue;
    }
    if (z < MURO - 1) esguia(cx + treme(0.16), cz + treme(0.16), 0.62); // uma no meio da parede, entre as duas filas
    for (const [a, b] of lados) {
      { // a sebe deste lado, às fatias, cada uma com o seu lugar na fila
        const fim = (e) => { const px = x + a + e * b, pz = z + b + e * a; return pz >= MURO ? 0 : !livre(px, pz) ? 1 : livre(x + e * b, z + e * a) ? -1 : 0; }, k0 = fim(-1), k1 = fim(1); // nos cantos corta-se em esquadria, para fora (1) ou para dentro (-1)
        const sinal = a + b, linha = (a ? x + a / 2 : z + b / 2 + 50) * 7.3, impar = (a ? z : x) & 1, r = ONDE.sebeSeguida.r, suave = (q) => { q = Math.max(0, Math.min(1, q)); return q * q * (3 - 2 * q); };
        const encosta = (e) => (z + b + e * a >= MURO ? TORRE : 0), c0 = encosta(-1), c1 = encosta(1);
        const ponto = (s, [entra, alt, v, luz]) => {
          s = c0 + (1 - c0 - c1) * s;
          const q = (a ? cz : cx) + sinal * (s - 0.5), calmo = (k0 ? suave(s / 0.3) : 1) * (k1 ? suave((1 - s) / 0.3) : 1), B = (calmo * (Math.sin(q * 5.1 + linha) + 0.6 * Math.sin(q * 11.7 + linha * 2))) / 1.6, C = (calmo * (Math.sin(q * 4.3 + linha * 3) + 0.6 * Math.sin(q * 9.1 + linha))) / 1.6;
          const o = entra - 0.04 * B * (v < 1 ? 1 : 0.6), t = -0.5 - k0 * o + (1 + (k0 + k1) * o) * s, w = sinal > 0 ? s : 1 - s, u = impar ? 1 - w : w;
          return [cx + a * (0.5 - o) + b * t, alt * (1 + 0.16 * C), cz + b * (0.5 - o) + a * t, r[0] + (r[2] - r[0]) * u, r[1] + (r[3] - r[1]) * v, luz * (1 + 0.12 * B)];
        };
        for (let i = 0; i < FATIAS_SEBE; i++) {
          const pontos = PERFIL.map((p) => [0, 0.5, 1].map((j) => ponto((i + j) / FATIAS_SEBE, p))), [mx, , mz] = pontos[2][1];
          vivos.push({ x: mx, z: mz, w: 0.24, atras: 0, so: true, sebe: pontos, lado: [a, b], cor: BRANCO.map((k) => k * 0.82 * LUZ) });
        }
      }
      const em = (fora, t) => [cx + a * fora + b * t, cz + b * fora + a * t], t = a + b > 0 ? 0.25 : -0.25; // lados opostos ficam desencontrados
      if (z < MURO - 1) { arvore(...em(0.22 + treme(0.06), t + treme(0.1)), 0.95 + treme(0.16)); { const s = vivos[vivos.length - 1], c = { ...s, x: s.x + a * AVANCA, z: s.z + b * AVANCA }, px = x + a, pz = z + b; redondo(s, antes, a, b);
        const solto = SOLTOS.some(([, i, j, d, q]) => { const [m, n] = DIR[d]; return Math.hypot(i + 0.5 + m * 0.41 - n * q - c.x, j + 0.5 + n * 0.41 + m * q - c.z) < 0.45; }), guardada = [...BAUS, ...INIMIGOS].some((q) => q.x === px && q.y === pz);
        if (!solto && !guardada && (x * 7 + z * 11 + a * 3 + b * 5 + 80) % UMA_EM === 0) { redondo(c, antes, a, b); s.so = false; c.so = c.dentro = true; c.lado = [a, b]; vivos.push(c); } } } // ao pé da muralha só há arbustos, para ela se ver
      const primeiro = vivos.length;
      arbusto(...em(0.15, -t + treme(0.06)), 0.82); arbusto(...em(0.05, t), 0.72); arbusto(...em(0.1, 0.5), 0.76);
      for (const q of [-0.4, -0.15, 0.1, 0.35]) if (sorte() < 0.85) rasteiro(...em(0.34 + treme(0.08), q + treme(0.14)), 1);
      for (let i = vivos.length - 1; i >= primeiro; i--) { const s = vivos[i]; s.so = false; if (i >= primeiro + 3 && (i * 7 + x * 3 + z * 5) % 5 < 2) vivos.push({ ...s, so: true, x: s.x + a * 0.08, z: s.z + b * 0.08 }); } // com a sebe ficam só alguns dos baixos, soltos à frente dela
      if (z < MURO - 1 && !livre(x - a, z - b)) { arvore(...em(-0.24, -t + treme(0.12)), 0.72); arbusto(...em(-0.2, t), 0.64); }
      for (const q of [-0.25]) planta('erva', ...em(0.45, q + treme(0.12)), 0.08 + sorte() * 0.06, 0.8 + sorte() * 0.25); // ervas do lado por onde se passa
      for (let i = primeiro; i < vivos.length; i++) { const s = vivos[i]; if (s.z + s.w > MURO - TORRE) s.so = s.so ? null : false; } // com a sebe, nenhuma planta solta entra pela torre
    }
  }

  const Tinta = window.Contorno?.(gl), risco = (v, outros = []) => Tinta?.molda(...[v, outros].map((l) => l.flatMap((p) => p.slice(0, 3)))); // o contorno a tinta do que é maciço (contorno.js)
  const veste = (s, n) => Object.assign(s, { r: ONDE[n].r, faixas: ONDE[n].faixas });
  if (window.BauChao) { // no fundo do beco, a um canto: do lado contrário à única saída (bau-chao.js). Um pouco afastado dos arbustos
    tex.bau = textura(await BauChao.folha());
    for (const b of BAUS) {
      const o = { x: b.x, z: b.y, dir: (DIR.findIndex(([a, c]) => livre(b.x + a, b.y + c)) + 2) % 4, lado: 0.07, tras: 0.07 }, [x, z] = BauChao.meio(o);
      const formas = [0, 1].map((aberto) => { // [x, y, z, s, t, cor] de cada vértice: vão na fila das plantas, para a névoa e a ordem serem as mesmas
        const v = []; BauChao.monta({ ...o, aberto }, (nu, nv, P, uv, n, claro) => { for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) for (const [p, q] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const s = (i + p) / nu, t = (j + q) / nv, k = claro(s, t) * LUZ_BAU * LUZ; v.push([...P(s, t), ...uv(s, t), [k, k, k]]); } }); return v; });
      vivos.push({ x, z, w: 0.2, atras: 0, onda: [(x + z * 0.5) * 1.2 + 40, z * 0.96 + 40], bau: b, formas, riscos: formas.map((v) => risco(v)) }); sombra(x, z, 0.22);
    }
  }

  { // pedras, cepos e troncos (SOLTOS)
    let grao = 7; const calha = (a = 0, b = 1) => { grao = (grao * 16807) % 2147483647; return a + ((b - a) * grao) / 2147483647; }; // sorte à parte, para as plantas ficarem onde estavam
    const entre = (a, b, t) => a + (b - a) * t;
    // só pinturas que já existem (utilizador, 29/12/2026: nada inventado), quatro numa folha: casca ao alto, pedra, casca deitada, corte.
    // casca: tronco do carvalho_raizes; pedra: um bloco da parede de pedra; corte: um nó das tábuas (madeira); musgo: a relva, às manchas, no cimo das pedras e dos troncos e no pé dos cepos
    tex.soltos = textura(tela(512, 512, (c) => {
      const dentro = (x, y, f) => { c.save(); c.beginPath(); c.rect(x, y, 256, 256); c.clip(); f(); c.restore(); };
      const musgo = (x, y, quanto) => { c.save(); c.beginPath(); for (let i = 0; i < 700; i++) { const p = calha(), q = calha(); if (calha() > quanto(q)) continue; const mx = x + 6 + p * 244, my = y + 6 + q * 244, a = calha(3, 8); c.moveTo(mx + a, my); c.ellipse(mx, my, a, calha(2, 6), 0, 0, 7); } c.clip(); c.drawImage(img.relva, 200, 200, 400, 400, x, y, 256, 256); c.restore(); };
      const casca = () => c.drawImage(img.carvalho_raizes, 148, 480, 60, 220, 0, 0, 256, 256);
      dentro(0, 0, () => { casca(); musgo(0, 0, (q) => 0.5 * (q - 0.62) / 0.38); });
      dentro(256, 0, () => { c.drawImage(img.pedra, 398, 366, 408, 200, 256, 0, 256, 256); musgo(256, 0, (q) => 0.7 - q * 1.4); });
      dentro(0, 256, () => { c.save(); c.translate(0, 512); c.rotate(-Math.PI / 2); casca(); c.restore(); musgo(0, 256, (q) => 0.6 - q * 1.5); });
      dentro(256, 256, () => c.drawImage(img.madeira, 266, 336, 134, 134, 256, 256, 256, 256));
    }));
    const folha = (i, j) => (s, t) => [(i + 0.03 + 0.94 * s) / 2, (j + 0.03 + 0.94 * t) / 2], CASCA = folha(0, 0), PEDRA = folha(1, 0), DEITADA = folha(0, 1), CORTE = folha(1, 1);
    const vaivem = (s) => 1 - Math.abs(1 - ((s * 4) % 2)), nota = (k) => { k *= LUZ_SOLTOS * LUZ; return [k, k, k]; };
    // [x, y, z, s, t, cor] de cada vértice, como os baús. claro(s, t): quanta luz; sem ele, conta-se por cada face, para as pedras terem arestas
    const malha = (v, nu, nv, P, uv, claro) => { for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) {
      let face = 0; if (!claro) { const [a, b, c] = [[i, j], [i + 1, j], [i + 0.5, j + 1]].map(([p, q]) => P(p / nu, q / nv)), d = b.map((k, m) => k - a[m]), e = c.map((k, m) => k - a[m]), n = [d[1] * e[2] - d[2] * e[1], d[2] * e[0] - d[0] * e[2], d[0] * e[1] - d[1] * e[0]], l = (Math.hypot(...n) || 1) * (n[1] < 0 ? -1 : 1); face = 0.48 + 0.34 * (n[1] / l) + 0.1 * (n[0] / l); }
      for (const [p, q] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const s = (i + p) / nu, t = (j + q) / nv; v.push([...P(s, t), ...uv(s, t), nota(claro ? claro(s, t) : face)]); }
    } };
    const VOLTA = 2 * Math.PI, disco = (v, P, claro) => malha(v, 14, 1, (s, t) => P(t * Math.cos(s * VOLTA), t * Math.sin(s * VOLTA)), (s, t) => CORTE(0.5 + 0.49 * t * Math.cos(s * VOLTA), 0.5 + 0.49 * t * Math.sin(s * VOLTA)), () => claro);
    const FORMAS = {
      pedra(v, x, z, k) { // uma grande e uma pequena encostada
        const gira = calha(0, VOLTA); for (const [m, fora] of [[1, 0], [calha(0.4, 0.55), 0.1]]) {
          const f = calha(0, VOLTA), h = 0.125 * k * m * calha(0.85, 1.1), r = 0.088 * k * m, cx = x + fora * k * Math.cos(gira), cz = z + fora * k * Math.sin(gira);
          malha(v, 9, 4, (s, t) => { const w = s * VOLTA, a = (t * Math.PI) / 2, q = r * Math.sin(a) ** 0.75 * (1 + 0.15 * Math.sin(2 * w + f) + 0.09 * Math.sin(3 * w + 2 * f + 3 * t)); return [cx + q * Math.cos(w), h * Math.cos(a) * (1 + 0.12 * Math.sin(w + f) * Math.sin(a)), cz + q * Math.sin(w)]; }, (s, t) => PEDRA(vaivem(s / 2), t));
        }
      },
      cepo(v, x, z, k) { // alarga nas raízes; o corte um nada inclinado
        const h = 0.115 * k * calha(0.85, 1.15), r = 0.066 * k, f = calha(0, VOLTA), cima = (a, b) => h + 0.14 * r * (a * Math.cos(f) + b * Math.sin(f)), RAIO = (w, t) => r * (1 + 0.03 * Math.sin(3 * w + f) + 0.55 * t ** 4 * (1 + 0.45 * Math.sin(5 * w + f)));
        malha(v, 20, 5, (s, t) => { const w = s * VOLTA, q = RAIO(w, t); return [x + q * Math.cos(w), cima(Math.cos(w), Math.sin(w)) * (1 - t), z + q * Math.sin(w)]; }, (s, t) => CASCA(vaivem(s), t), (s, t) => entre(0.95, 0.6, t) + 0.12 * Math.cos(s * VOLTA));
        disco(v, (a, b) => [x + r * a, cima(a, b), z + r * b], 1.15);
      },
      tronco(v, x, z, k, rumo) { // deitado ao longo da beira. Às fatias, cada uma com o seu lugar na fila: é comprido, e uma ordem só para todo fazia-o cortar os arbustos
        const FATIAS = 4, fatias = Array.from({ length: FATIAS }, () => []);
        const g = rumo + calha(-0.12, 0.12), A = [Math.cos(g), Math.sin(g)], N = [-A[1], A[0]], M = 0.21 * k, r = 0.056 * k, em = (l, n, y) => [x + A[0] * l + N[0] * n, y, z + A[1] * l + N[1] * n], R = (l) => r * (1 - 0.14 * (l / M)), eixo = r * 0.92;
        fatias.forEach((v, i) => malha(v, 2, 16, (s, t) => { const l = M * ((2 * (i + s)) / FATIAS - 1), w = t * VOLTA; return em(l, R(l) * Math.sin(w), Math.max(0, eixo + R(l) * Math.cos(w))); }, (s, t) => DEITADA((i + s) / FATIAS, (1 - Math.cos(t * VOLTA)) / 2), (s, t) => entre(1.05, 0.42, (1 - Math.cos(t * VOLTA)) / 2)));
        for (const l of [-1, 1]) disco(fatias[l < 0 ? 0 : FATIAS - 1], (a, b) => em(l * M, R(l * M) * a, Math.max(0, eixo + R(l * M) * b)), 0.95);
        const onde = M * calha(-0.4, 0.4), vira = calha() < 0.5 ? -1 : 1, q = r * 0.3, sai = [vira * Math.sin(0.6), Math.cos(0.6)]; // um coto de ramo
        const coto = (l, a, b) => em(onde + q * a, sai[0] * l + sai[1] * q * b, eixo + sai[1] * l - sai[0] * q * b);
        const ramo = fatias[Math.floor(((onde / M + 1) / 2) * FATIAS)]; malha(ramo, 8, 1, (s, t) => coto(entre(r * 1.75, r * 0.8, t), Math.cos(s * VOLTA), Math.sin(s * VOLTA)), (s, t) => CASCA(vaivem(s), 0.5 * t), (s) => 0.8 + 0.15 * Math.sin(s * VOLTA)); disco(ramo, (a, b) => coto(r * 1.75, a, b), 1.05);
        return fatias.map((v, i) => { const [fx, , fz] = em(M * ((2 * i + 1) / FATIAS - 1), 0, 0); return [fx, fz, v]; });
      },
    };
    for (const [n, x, y, d, t, k] of SOLTOS) {
      const [a, b] = DIR[d], fora = n === 'tronco' ? 0.42 : 0.41, px = x + 0.5 + a * fora - b * t, pz = y + 0.5 + b * fora + a * t, v = [], partes = FORMAS[n](v, px, pz, k, Math.atan2(a, -b)) || [[px, pz, v]];
      // os arbustos e as ervas que lhe tocavam recuam o bastante para ficarem por trás
      const [meio, fundo] = { pedra: [0.15 * k, 0.14 * k], cepo: [0.1 * k, 0.1 * k], tronco: [0.21 * k, 0.056 * k + 0.03] }[n];
      for (const s of vivos) if (s.faixas && s.h < 0.75) { const qx = s.x - px, qz = s.z - pz, longe = qx * a + qz * b, falta = fundo + 0.9 * s.w + 0.02 - longe; if (falta > 0 && longe > -0.12 && Math.abs(qx * b) + Math.abs(qz * a) < meio + s.w) { s.x += a * falta; s.z += b * falta; } }
      for (const [x, z, v] of partes) vivos.push({ x, z, w: 0.16 * k, atras: 0, meio: [px, pz], onda: [(px + pz * 0.5) * 1.2 + 40, pz * 0.96 + 40], tex: 'soltos', formas: [v, v], riscos: [risco(v, partes.flatMap((q) => (q[2] === v ? [] : q[2])))] }); // meio: a névoa é a mesma em todas as fatias
      sombra(px, pz, n === 'tronco' ? 0.26 * k : 0.19 * k);
    }
  }

  for (const i of INIMIGOS) { const { x, y, peca = 'inimigo', alto = 0.46, em = [x + 0.5, y + 0.5], foge = [0.45, 0.5] } = i; planta(peca, em[0], em[1], alto, 2.4, -0.05); i.s = Object.assign(veste(vivos[vivos.length - 1], peca), { foge, sombra: alto * 0.55 }); } // sombra: meia largura da mancha no chão, que se desfaz com a figura

  for (let i = vivos.length - 1; i >= 0; i--) if (vivos[i].so === false || vivos[i].so === null) vivos.splice(i, 1); // saem os arbustos e as árvores cujo lugar a sebe tomou (so); nascem na mesma, para a sorte das outras plantas não mudar

  // as árvores que nascem da sebe (dentro): o tronco acaba onde encontra as folhas, gomo a gomo, e desfaz-se nos últimos pontos. Inteiro até ao chão, ficava à frente de umas fatias e atrás de outras, e via-se cortado a direito
  function nasce(s) {
    const [a, b] = s.lado, longo = (x, z) => x * Math.abs(b) + z * Math.abs(a), fora = (x, z) => (x - s.x) * a + (z - s.z) * b, aqui = longo(s.x, s.z);
    s.toca = vivos.filter((q) => q.sebe && q.lado[0] === a && q.lado[1] === b && Math.abs(fora(q.x, q.z)) < 0.4 && Math.abs(longo(q.x, q.z) - aqui) < 0.32); // as fatias a que se encosta
    const sebe = (x, z) => { // altura da sebe nesse ponto do chão
      const l = longo(x, z), f = fora(x, z); let perto = null, menos = 9;
      for (const q of s.toca) for (const j of [0, 1]) { const p = longo(q.sebe[2][j][0], q.sebe[2][j][2]), r = longo(q.sebe[2][j + 1][0], q.sebe[2][j + 1][2]), t = (l - p) / (r - p), d = Math.max(0, -t, t - 1); if (d < menos) { menos = d; perto = [q.sebe, j, Math.max(0, Math.min(1, t))]; } }
      const [K, j, t] = perto, linha = K.map((p) => { const [x0, y0, z0] = p[j], [x1, y1, z1] = p[j + 1]; return [fora(x0 + (x1 - x0) * t, z0 + (z1 - z0) * t), y0 + (y1 - y0) * t]; });
      if (f <= linha[0][0]) return linha[0][1];
      for (let i = 1; i < linha.length; i++) if (f <= linha[i][0]) return linha[i - 1][1] + ((linha[i][1] - linha[i - 1][1]) * (f - linha[i - 1][0])) / (linha[i][0] - linha[i - 1][0]);
      return 0;
    };
    const { aneis } = s.tubo, PASSOS = [0, 0.3, 0.55, 0.75, 0.94, 1];
    const gomos = aneis[0].pontos.map((_, j) => { // cada gomo, do cimo até às folhas
      const em = (y) => { let i = 1; while (i < aneis.length - 1 && aneis[i].y > y) i++; const A = aneis[i - 1], B = aneis[i], t = (A.y - y) / (A.y - B.y); return [A.pontos[j].map((v, k) => v + (B.pontos[j][k] - v) * t), A.r + (B.r - A.r) * t]; };
      let alto = aneis[0].y, baixo = Math.max(0, aneis[aneis.length - 1].y); for (let i = 0; i < 20; i++) { const y = (alto + baixo) / 2, [p] = em(y); if (sebe(p[0], p[1]) > y) baixo = y; else alto = y; }
      return PASSOS.map((u, i) => { const y = aneis[0].y + (alto - aneis[0].y) * u, [p, r] = em(y); return [...p, y, i === PASSOS.length - 1 ? 0 : 1, r]; });
    });
    s.tubo.aneis = PASSOS.map((_, i) => { const pontos = gomos.map((l) => l[i]), media = (k) => pontos.reduce((n, p) => n + p[k], 0) / pontos.length; return { pontos, y: media(6), r: media(8) }; });
  }
  for (const s of vivos) if (s.dentro && s.so) nasce(s);

  if (portao3) { tex.portao = textura(P3.pintura(img.portao)); for (const p of [portao3, ...portao3.folhas]) { p.risco = Tinta?.molda(p.sitios); p.sitios = null; } }
  else tex.portao = tex.plantas; // o antigo está na mesma folha
  const lotes = {}; { let n = 0; const tudo = []; for (const k in g) { lotes[k] = [n, g[k].length / Q]; n += g[k].length / Q; tudo.push(g[k]); } usa(fixo); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(tudo.flat()), gl.STATIC_DRAW); }

  // ---------- andar ----------
  const v = new Float32Array((48 * 6 + vivos.reduce((n, s) => n + (s.sebe ? (PERFIL.length - 1) * 12 : s.formas ? s.formas[1].length : 24 + (s.tubo ? (s.tubo.aneis.length - 1) * s.tubo.aneis[0].pontos.length * 6 : 0)), 0)) * Q); // os vértices de cada desenho: sempre a mesma memória
  const eu = { ...INICIO }; // y do mapa = z
  let vim = null, agora = 0, anim = null, segura = null, suja = true, passos = 0, pintado = 0, cena = !!document.getElementById('negro'), pe = false; // cena: ninguém manda em quem anda; onde há #negro começa assim, até tudo estar pronto
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const comeca = (o) => { anim = { t0: anim && anim.fim ? anim.fim : agora, ...o }; if (calmo.matches) anim.dur = 1; };
  function vira(s) { if (!anim || anim.fim) comeca({ dur: 240, gira: s }); }
  function anda(s) {
    if (anim && !anim.fim) return;
    const d = s > 0 ? eu.dir : (eu.dir + 2) % 4, x = eu.x + DIR[d][0], y = eu.y + DIR[d][1];
    if (livre(x, y)) { comeca({ dur: 380, x, y }); window.Sons?.toca('folhas', (pe = !pe)); if (++passos === 3) ajuda.hidden = true; return; }
    if (PORTAO && s > 0 && d === 2 && eu.x === INICIO.x && eu.y === INICIO.y) return void volta(false);
    segura = null; comeca({ dur: 140, bate: s });
  }
  function avanca() {
    if (!anim) return;
    suja = true;
    if (agora - anim.t0 < anim.dur) return;
    const a = anim;
    if (a.gira) eu.dir = (eu.dir + a.gira + 4) % 4;
    if ('x' in a) { vim = { ...eu }; eu.x = a.x; eu.y = a.y; } if ('x' in a && !a.recua) { const b = BAUS.find((b) => b.x === a.x && b.y === a.y); if (b && window.Cena) encontraBau(b); const i = window.Cena && INIMIGOS.find((i) => i.x === a.x && i.y === a.y && !i.foiSe); if (i) encontra(i); }
    if (!cena) guarda();
    anim = { fim: agora - (a.t0 + a.dur) < 60 ? a.t0 + a.dur : agora }; // com a tecla premida o passo seguinte não soluça
    if (segura) segura();
    if (anim.fim) anim = null;
  }

  // ---------- os baús ----------
  // ao chegar ao fundo do beco vê-se o baú de perto, com a floresta desfocada por trás, como no esgoto; abre-se uma vez
  const espera = (ms) => new Promise((f) => setTimeout(f, ms));
  async function encontraBau(b) {
    cena = true; larga(); ajuda.hidden = true; document.body.classList.add('cena');
    if (b.aberto) await Cena.fala('', 'O baú está vazio.');
    else {
      document.body.classList.add('bau-perto'); Cena.mostraBau();
      await Cena.fala('', 'Há um baú escondido entre as árvores.', { escolhas: ['Abrir'] });
      if (b.estrelas) { await Cena.bauCarta(b.estrelas); await Cena.fala('', 'Recebeste uma carta.'); }
      else await Cena.abreBau(b.escudos);
      b.aberto = true;
    }
    document.body.classList.remove('bau-perto'); await Cena.cala(); cena = false; suja = true; document.body.classList.remove('cena'); guarda();
  }

  // ---------- quem se encontra ----------
  // As falas, os duelos e as regras são os de corredores.js: da primeira vez não se pode recusar; quem não ganha ouve o adversário troçar (perdeu, à vez, ou empate: rascunhos, por aprovar) e tenta novamente ou sai, um passo para trás; quem é vencido diz a sua fala e some-se, e ao voltar-se lá pergunta se se quer outro. A Moura, vencida, vai-se de vez
  // Os duelos são os da terceira etapa da campanha, De Norte a Sul (2, a contar do 0), com casas minadas como lá, e mãos com as mesmas estrelas (a Cabra-cega, que só tem 2, leva mais duas de 4, o Cravo e a Inês, para chegar às 18 do chefe; nenhuma de 5, que ainda é cedo): k = o duelo (3 = chefe); mao = as cinco cartas; premio = a carta que dá, se ainda não se tiver (senão, escolhe-se uma de três)
  // primeira e desforra = o que diz no botão "Falar", cada fala uma só vez. perde: uma lista = a partir da segunda fala, só da primeira vez que se lhe ganha (a que explica a história)
  const ENCONTROS = {
    careto: {
      nome: 'Careto', busto: 'bustoCareto', k: 0, mao: ['careto', 'concertina_1', 'castanhas', 'uvas', 'tremocos'],
      chega: 'Ouve-se uma gargalhada entre as árvores.',
      falas: [['Buuu! Assustei-te? Nesta floresta é Entrudo o ano inteiro, e eu ando à solta!', '!']],
      desafio: 'Quem se cruza com um Careto não passa sem levar. Mas eu deixo-te escolher: ou levas com os chocalhos, ou jogas comigo!',
      perdeu: ['Ah, ah, ah! Nem no Entrudo se viu coisa tão engraçada!', 'Queres a minha máscara? Com esse jogo, eu também escondia a cara.'], empate: 'Empate! Assim só me rio com metade da boca.',
      perde: ['Ora esta, tiraste-me a vontade de rir. Passa, passa... Mas olha que lá mais para dentro já não é Entrudo.', 'Andas atrás das cartas com dono? A primeira é a do Papão. A outra é a de uma cabra de olhos vendados, mesmo ao fundo.'],
      primeira: ['Debaixo da máscara? Ninguém sabe. No Entrudo, quem a põe pode fazer tudo o que quiser.', 'Vim atrás de uma cabra que fugiu da aldeia. Ela não vê nada, mas quem se perdeu fui eu.'],
      desforra: ['Se deres com a cabra, não corras. Ela não te vê, mas ouve tudo.'],
    },
    papao: {
      nome: 'Papão', busto: 'bustoPapao', k: 1, mao: ['papao', 'moinho_1', 'andorinha_1', 'cortica', 'uvas'], premio: 'papao',
      chega: 'Alguma coisa respira mesmo atrás de ti...',
      falas: [['Ainda não dormes? Quem não dorme é meu!', '!']],
      desafio: 'Antigamente bastava dizerem o meu nome. Agora já ninguém espreita debaixo da cama. Mas hoje vais ter medo de mim, nem que seja às cartas!',
      perdeu: ['Buh! Perdeste. Vai chamar a tua mãe, que eu espero.', 'Agora quem tem pena de ti sou eu. E eu sou o Papão!'], empate: 'Empate? Nem para me dares medo serves. E olha que eu assusto-me com pouco.',
      perde: ['Nem um bocadinho de medo? Nada? Pronto, leva a minha carta. Assim, ao menos, alguém se lembra de mim.', 'Era ela que não me deixava sair daqui. Agora falta-te a da Cabra-cega. Depois dela acaba a floresta, e o resto das cartas está no mar.'],
      primeira: ['Esta carta foi um homem de chapéu e óculos que ma deu. Disse que, com ela, nunca ninguém me esquecia.', 'Queres um segredo? Eu também tenho medo. Lá ao fundo há quem não precise de olhos para te encontrar.'],
      desforra: ['Ontem alguém espreitou debaixo da cama. Foste tu que lhes falaste de mim, não foste?'],
      convite: 'Voltaste? Então já tens medo de mim! Queres desafiar-me de novo?',
    },
    moura: {
      nome: 'Moura', busto: 'bustoMoura', k: 2, mao: ['evora', 'lince', 'moinho_1', 'andorinha_1', 'cortica'],
      chega: 'Conheces esta voz...',
      falas: [['Lembras-te de mim? Ao ganhares-me, quebraste o encanto. Séculos debaixo da terra, e agora tenho esta floresta inteira.'], ['Era a carta que me prendia. Cada dono que vences fica livre, como eu. Só não esperes que todos te agradeçam.'], ['Devia agradecer-te. Mas uma moura à solta já não tem um tesouro para guardar. Só tem contas para ajustar.']],
      desafio: 'A minha carta ficou contigo. Pois eu arranjei outras, e desta vez nada me prende. Joga!',
      perdeu: ['Então era só isto? No esgoto, afinal, deixei-te mesmo ganhar.', 'Esperei séculos pela liberdade. Pela tua vitória, já vi que espero outros tantos.'], empate: 'Um empate. E eu que vesti a minha melhor vingança...',
      perde: 'Outra vez! Fica lá com a vitória, que eu fico com a liberdade. Mas cuidado: quem te espera a seguir não te vê, e mesmo assim encontra-te.',
      primeira: ['Lá em baixo jogava a perder. Era a única maneira de quebrar o encanto, e tu nem deste por isso.', 'O homem de chapéu e óculos também passou por aqui. Tapou os olhos a uma cabra e deixou-a a guardar o caminho.'],
    },
    cabra: {
      nome: 'Cabra-cega', busto: 'bustoCabra', k: 3, mao: ['cabra', 'viriato', 'terramoto', 'cravo', 'ines'], premio: 'cabra', dir: 3,
      chega: 'Junto à árvore grande está uma cabra de olhos vendados. Vira a cabeça para ti.',
      falas: [['«Cabra-cega, de onde vens?» É o que todos me perguntam. Venho do escuro.', '...'], ['O homem do chapéu deixou-me aqui para pôr à prova quem traz o baralho. Se me ganhares, podes seguir para o mar.']],
      desafio: 'Não preciso de olhos. Ouço cada carta que pousas. Aqui, quem anda às cegas és tu!',
      perdeu: ['Eu tenho os olhos vendados. E tu, qual é a tua desculpa?', 'Ouvi a carta errada a pousar. Outra vez. Ouvi-as todas.'], empate: 'Nem me apanhaste, nem te apanhei. Andamos os dois às cegas, mas só eu tenho venda.',
      perde: 'Apanhaste-me. É assim o jogo: quem é apanhado passa a venda a outro. Um dia há de ser a tua vez.',
      pensa: 'O homem do chapéu anda sempre um passo à frente.',
      primeira: ['Um homem de chapéu e óculos tapou-me os olhos. Disse-me que quem aqui chegasse com as cartas tinha de jogar comigo. Não me disse porquê.', 'Trazes contigo o cheiro da taberna, do esgoto e do ouro da moura. Andaste muito para chegar aqui.', 'Às vezes ouço o mar. Daqui não se devia ouvir.'],
      desforra: ['Podia tirar a venda. Mas depois tinha de ver quem me ganhou.'],
      convite: 'Reconheço os teus passos. Queres desafiar-me de novo?',
    },
  };
  // ---------- o jogo guardado e o caminho de volta ----------
  // A floresta é outra página do mesmo jogo. Só se joga a sério quando o jogo guardado diz que se está cá (onde = 'floresta': entrou-se pelo portão da Travessa). Aberta de outra maneira, ou num salto do dev.js, joga-se com um baralho de experiência e não se guarda nada
  // trazido = o jogo como veio da cidade; guarda-se com ele o que aqui se fez (floresta) e as cartas. Guarda-se nos mesmos momentos que em corredores.js
  const CIDADE = document.documentElement.dataset.cidade; // a página da cidade (na aplicação é outra: construir-app.mjs)
  let trazido = null, trouxe = false; // trouxe = o Zé Povinho já veio cá buscar quem joga
  const ouvidas = {}; // quantas falas do "Falar" já se ouviram, como em corredores.js
  const estado = (ganhou) => ({ ...trazido, onde: 'floresta', ouvidas, cena: Cena.estado(), floresta: { eu, trouxe, vencidos: INIMIGOS.filter((i) => i.vencido || i === ganhou).map((i) => i.quem), abertos: BAUS.flatMap((b, n) => (b.aberto ? [n] : [])) } });
  function guarda(ganhou) { if (trazido) Guarda.poe(estado(ganhou)); }
  const foge = (i) => { i.foiSe = true; const n = vivos.indexOf(i.s); if (n >= 0) vivos.splice(n, 1); };
  function repoe({ eu: onde, vencidos = [], abertos = [], trouxe: ja } = {}) {
    if (onde && [onde.x, onde.y, onde.dir].every(Number.isInteger) && DIR[onde.dir] && livre(onde.x, onde.y)) Object.assign(eu, { x: onde.x, y: onde.y, dir: onde.dir });
    for (const i of INIMIGOS) if (vencidos.includes(i.quem)) { i.vencido = true; if (i.quem === 'moura') foge(i); }
    for (const n of abertos) if (BAUS[n]) { BAUS[n].aberto = true; }
    trouxe = !!ja; suja = true;
  }
  async function volta(guiado) { // para a cidade: pelo portão, ou pela mão do Zé Povinho
    cena = true; larga(); const negro = document.getElementById('negro'); negro.style.transition = 'opacity .6s';
    if (P3 && !guiado) { comeca({ dur: 1e6, portao: true }); await espera(P3.TEMPO.escuro - 600); } // abrem-se as portas e só depois escurece
    negro.classList.remove('abre'); await espera(700);
    if (guiado) for (let n = 0; n < 5; n++) { window.Sons?.toca('folhas', n % 2 === 0); await espera(650); }
    Guarda.vai(CIDADE, trazido && { ...estado(), onde: undefined, chegou: guiado ? 'guiado' : 'portao', eu: { ...trazido.eu, dir: (trazido.eu.dir + 2) % 4 } }, guiado ? 'guiado' : 'volta');
  }
  async function vemPovinho() { // vencida a Cabra-cega. Uma vez só; depois sai-se pelo portão
    const diz = (t, o) => Cena.fala('Zé Povinho', t, { busto: Evento.bustoPovinho, ...o });
    esconde(INIMIGOS[3].s, true); await Cena.fala('', 'Ouvem-se passos nas folhas. Estes já os conheces.', { segue: true }); await Cena.espera(900);
    await diz('Eu não disse que te vinha buscar? E ganhaste à Cabra-cega! Nem eu me metia nessa.');
    await diz('Conheço um atalho para a travessa, mas é segredo de família. Ata este lenço aos olhos e dá-me a mão. Agora a cabra-cega és tu!', { escolhas: ['Tapar os olhos'] });
    trouxe = true; await Cena.cala(); await volta(true);
  }

  // o vulto de quem fala some-se quando aparece a figura dele, e volta quando a conversa acaba (utilizador, 29/12/2026). Os chefes estão mais recuados: só com a distância (foge) nunca se desfaziam de todo
  const esconde = (s, fora) => { if (s && !!s.esbate?.fora !== fora) { s.esbate = { t0: agora, fora }; suja = true; } };
  const quantoVe = ({ esbate }) => { if (!esbate) return 1; const k = Math.max(0, Math.min(1, (agora - esbate.t0) / 300)); if (k < 1) suja = true; return esbate.fora ? 1 - k : k; };
  // quem sai sem ter ganho dá um passo para trás, para a casa de onde veio: o adversário continua a tapar o caminho
  async function recua() {
    if (!vim) return;
    window.Sons?.toca('folhas'); anim = null; comeca({ dur: 380, x: vim.x, y: vim.y, recua: true });
    while (anim && !anim.fim) await espera(30);
  }
  async function encontra(i) {
    const o = ENCONTROS[i.quem], diz = (t, mais) => { esconde(i.s, true); return Cena.fala(o.nome, t, { busto: Evento[o.busto], ...mais }); }, saiu = 'floresta saiu ' + i.quem, novo = !i.vencido && !ouvidas[saiu]; // saiu, em ouvidas: já se saiu sem lhe ganhar; não repete a conversa
    cena = true; larga(); ajuda.hidden = true; document.body.classList.add('cena');
    if ('dir' in o) while (eu.dir !== o.dir) { if (!anim) vira((o.dir - eu.dir + 4) % 4 === 1 ? 1 : -1); await espera(30); }
    // uma fala com botões e, entre 'antes' e 'depois', o "Falar" enquanto houver o que dizer. Devolve o número da resposta, sem contar com ele
    const conversa = async (texto, antes, depois, vez) => {
      const falas = o[vez] || [], chave = 'floresta ' + i.quem + ' ' + vez;
      for (;;) {
        const n = ouvidas[chave] || 0, ha = n < falas.length, r = await diz(texto, { escolhas: [...antes, ...(ha ? ['Falar'] : []), ...depois] });
        if (!ha || r < antes.length) return r;
        if (r > antes.length) return r - 1;
        ouvidas[chave] = n + 1; texto = falas[n]; // nenhuma se ouve duas vezes
      }
    };
    if (i.quem === 'cabra' && i.vencido && !trouxe) return vemPovinho(); // fechou-se o jogo antes de ele chegar
    let aceita = true;
    if (novo) {
      if (i.quem !== 'moura') Cena.voz(i.quem);
      await Cena.fala('', o.chega, { segue: true }); await Cena.espera(900);
      for (const [t, sinal] of o.falas) await diz(t, { sinal });
      await conversa(o.desafio, ['Continuar'], [], 'primeira');
    } else {
      if (i.quem !== 'moura') Cena.voz(i.quem);
      aceita = (await conversa(o.convite || 'Queres desafiar-me de novo?', ['Iniciar duelo'], ['Agora não'], i.vencido ? 'desforra' : '')) === 0;
    }
    for (let n = 0; aceita;) { // derrota ou empate: troça de quem joga, que tenta novamente ou sai
      const fim = await Cena.duelo(2, o.k, o.premio, true, o.mao); if (fim === 'win') { guarda(i); break; } // ganho, fica logo guardado
      if (i.vencido) guarda();
      aceita = (await diz(fim === 'draw' ? o.empate : o.perdeu[n++ % o.perdeu.length], { escolhas: ['Tentar novamente', 'Agora não'] })) === 0;
    }
    if (aceita) {
      if (i.quem === 'moura') { // ri-se e some-se de vez, como no esgoto; o vulto também
        await diz(o.perde, { segue: true }); await Cena.espera(600); await Cena.ri(); foge(i);
      } else { const [t, ...mais] = [].concat(o.perde); await diz(t); if (!i.vencido) for (const m of mais) await diz(m); await Cena.sai(); if (o.pensa && !i.vencido) await Cena.fala('', o.pensa); }
      i.vencido = true;
    }
    await Cena.cala(); if (!i.vencido) { ouvidas[saiu] = 1; await recua(); } if (i.quem === 'cabra' && i.vencido && !trouxe) return vemPovinho(); esconde(i.s, false);
    cena = false; suja = true; document.body.classList.remove('cena'); guarda();
  }

  function desenha() {
    const dpr = Math.min(1.5, devicePixelRatio || 1), w = Math.max(1, Math.round(cv.clientWidth * dpr)), h = Math.max(1, Math.round(cv.clientHeight * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; suja = true; }
    if (!suja && (calmo.matches || agora - pintado < (AJUSTE.chuva ? 32 : 64))) return; // parado, a bruma continua a mexer, a uns 15 desenhos por segundo; com chuva, o dobro
    suja = false; pintado = agora; const tempo = calmo.matches ? 0 : (agora / 9000) % 1000;
    // com menos névoa vê-se mais longe; com mais, as plantas de trás já nem se desenham
    const { brilho, nevoa, chuva } = AJUSTE, ar = AR * nevoa, bruma = BRUMA * nevoa, vista = Math.min(14, 1 + (VISTA - 1) / nevoa), borda = Math.min(4, 2 / nevoa), baixa = NEVOA.map((k) => k * brilho), alta = NEVOA_ALTO.map((k) => k * brilho);
    let a = (eu.dir * Math.PI) / 2, px = eu.x + 0.5, pz = eu.y + 0.5, rec = RECUO, alto = OLHO;
    if (anim) {
      const t = Math.max(0, Math.min(1, (agora - anim.t0) / anim.dur));
      if (anim.portao) rec -= 0.7 * P3.passa(agora - anim.t0).anda;
      if (anim.gira) a += (anim.gira * t * Math.PI) / 2;
      if ('x' in anim) { px += (anim.x - eu.x) * t; pz += (anim.y - eu.y) * t; alto += Math.sin(t * Math.PI) * 0.008; }
      if (anim.bate) rec -= Math.sin(t * Math.PI) * (anim.bate > 0 ? 0.06 : 0.03); // de costas também se é empurrado para a frente: mais para trás, a vista entrava no que está na parede
    }
    poeBussola?.(a);
    const dx = Math.sin(a), dz = -Math.cos(a), asp = w / h, tv = Math.min(Math.max(0.56, 0.6 / asp), 1.35 / Math.min(asp, 2.4)), lado = tv * asp;
    const ox = px - dx * rec, oz = pz - dz * rec;
    gl.viewport(0, 0, w, h); gl.clearColor(...baixa, 1); gl.clear(gl.COLOR_BUFFER_BIT);
    for (const { P, U } of chuva ? [CAI, FOLHAS, CHAO] : [FOLHAS, CHAO]) { gl.useProgram(P); gl.uniform3fv(U.nevoa, P === CAI.P ? alta.map((k) => k * 1.5) : baixa); gl.uniform3fv(U.alto, alta); gl.uniform1f(U.ar, ar); gl.uniform1f(U.bruma, bruma); gl.uniform1f(U.luz, AJUSTE.luz * brilho); gl.uniform3f(U.olho, ox, alto, oz); gl.uniform4f(U.rodar, dx, dz, -dz, dx); gl.uniform2f(U.lente, 1 / lado, 1 / tv); }
    gl.uniform1f(CHAO.U.tempo, tempo);

    let q0 = 0; const N = 48, ponto = (x, y, z, s, t, c, a = 1, b0 = 0, b1 = 0) => { v[q0] = x; v[q0 + 1] = y; v[q0 + 2] = z; v[q0 + 3] = s; v[q0 + 4] = t; v[q0 + 5] = c[0]; v[q0 + 6] = c[1]; v[q0 + 7] = c[2]; v[q0 + 8] = a; v[q0 + 9] = b0; v[q0 + 10] = b1; q0 += Q; };
    // à volta, só névoa
    for (let i = 0; i < N; i++) {
      const [p, q] = [i, i + 1].map((k) => [ox + 30 * Math.sin((k / N) * 2 * Math.PI), oz - 30 * Math.cos((k / N) * 2 * Math.PI)]);
      for (const [o, y] of [[p, -3], [q, -3], [q, 60], [p, -3], [q, 60], [p, 60]]) ponto(o[0], y, o[1], 0.5, 0.5, BRANCO);
    }
    const nVolta = N * 6;
    const macio = (q) => { q = Math.max(0, Math.min(1, q)); return q * q * (3 - 2 * q); };
    // as plantas à vista, das mais longe para as mais perto
    const vistas = [];
    for (const s of vivos) {
      const p = s.x - ox, q = s.z - oz, f = p * dx + q * dz; if (f <= SOME[0] || f >= vista) continue;
      const d = Math.sqrt(p * p + q * q); if (d >= vista || Math.abs(q * dx - p * dz) >= f * lado + s.w + 0.1) continue;
      s.f = f; s.d = d; s.ordem = f + s.atras; if (s.toca) for (const t of s.toca) s.ordem = Math.min(s.ordem, (t.x - ox) * dx + (t.z - oz) * dz - 0.001); vistas.push(s); // o tronco que nasce da sebe vem sempre depois das fatias a que se encosta
    }
    vistas.sort((p, q) => q.ordem - p.ordem);
    const ate = [], baus = [], sombras = []; // ate: onde acabam as plantas de cada fatia; baus: [primeiro vértice, quantos, pintura] de cada baú, pedra, cepo e tronco à vista
    for (const s of vistas) {
      const { f, r, h, faixas: fx } = s, d = s.meio ? Math.hypot(s.meio[0] - ox, s.meio[1] - oz) : s.d, some = macio((f - SOME[0]) / (SOME[1] - SOME[0])) * macio((vista - d) / borda) * quantoVe(s) * (s.foge ? macio((d - s.foge[0]) / s.foge[1]) : 1);
      if (some < 0.004) continue;
      if (s.sombra) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) sombras.push(s.x + (a * 2 - 1) * s.sombra, 0, s.z + (b * 2 - 1) * s.sombra, a, b, ...BRANCO, some, 0, 0); // com a força da figura: nunca fica sozinha no chão
      while (s.ordem < CORTES[ate.length]) ate.push(q0 / Q);
      if (s.sebe) { // névoa e desvanecer canto a canto: senão viam-se as fatias
        const K = s.sebe.map((l) => l.map(([x, y, z, u, v, luz]) => {
          const p = x - ox, q = z - oz, D = Math.sqrt(p * p + q * q), F = p * dx + q * dz, m = (x + z * 0.5) * 1.2 + 40, k = z * 0.96 + 40, n = 0.65 * nuvem(m + tempo, k + tempo * 0.3) + 0.35 * nuvem(m * 2.3 - tempo * 0.7, k * 2.3);
          return [x, y, z, u, v, s.cor.map((c) => c * luz), macio((F - SOME[0]) / (SOME[1] - SOME[0])) * macio((vista - D) / borda), Math.max(0, D - LIMPO) * ar, bruma * (0.15 + 1.3 * n) * macio((D - 0.6) / 2.6)]; }));
        for (let i = 0; i < K.length - 1; i++) for (let j = 0; j < 2; j++) for (const p of [K[i][j], K[i][j + 1], K[i + 1][j + 1], K[i][j], K[i + 1][j + 1], K[i + 1][j]]) ponto(...p);
        continue;
      }
      const rx = -dz * s.w, rz = dx * s.w; // paralela ao ecrã: ao passar por ela não roda nem estica
      const [m, k] = s.onda, n = 0.65 * nuvem(m + tempo, k + tempo * 0.3) + 0.35 * nuvem(m * 2.3 - tempo * 0.7, k * 2.3);
      const longe = Math.max(0, d - LIMPO) * ar, rasteira = bruma * (0.15 + 1.3 * n) * macio((d - 0.6) / 2.6), c = s.cor;
      if (s.formas) { const forma = s.formas[s.bau?.aberto ? 1 : 0]; baus.push([q0 / Q, forma.length, s.tex || 'bau', s.riscos[s.bau?.aberto ? 1 : 0], macio((vista - d) / borda), Math.exp(-rasteira)]); for (const [x, y, z, a, b, cor] of forma) ponto(x, y, z, a, b, cor, macio((vista - d) / borda), longe, rasteira); continue; }
      const topo = s.tubo ? s.tubo.topo : 0; if (s.tubo) fuste(s, ox, OLHO, oz, ponto, some, longe, rasteira); // a copa assenta no cimo do tronco
      for (let i = 0; i < fx.length; i++) {
        const [y0, y1, x0, x1, emenda] = fx[i], fim = emenda ? 0 : some, e = 2 * x0 - 1 - topo, g = 2 * x1 - 1 - topo, u0 = r[0] + (r[2] - r[0]) * x0, u1 = r[0] + (r[2] - r[0]) * x1, t0 = r[1] + (r[3] - r[1]) * y0, t1 = r[1] + (r[3] - r[1]) * y1;
        const cima = s.y + h * (1 - y0), baixo = s.y + h * (1 - y1), ax = s.x + rx * e, az = s.z + rz * e, bx = s.x + rx * g, bz = s.z + rz * g;
        ponto(ax, cima, az, u0, t0, c, some, longe, rasteira); ponto(bx, cima, bz, u1, t0, c, some, longe, rasteira); ponto(bx, baixo, bz, u1, t1, c, fim, longe, rasteira);
        ponto(ax, cima, az, u0, t0, c, some, longe, rasteira); ponto(bx, baixo, bz, u1, t1, c, fim, longe, rasteira); ponto(ax, baixo, az, u0, t1, c, fim, longe, rasteira);
      }
    }
    usa(movel); gl.bufferData(gl.ARRAY_BUFFER, v.subarray(0, q0), gl.DYNAMIC_DRAW);
    gl.bindTexture(gl.TEXTURE_2D, tex.relva); gl.drawArrays(gl.TRIANGLES, 0, nVolta);
    usa(fixo);
    for (const n of ['relva', 'trilho', 'mancha', 'muralha', 'portao']) {
      if (lotes[n]) { gl.bindTexture(gl.TEXTURE_2D, tex[n]); gl.drawArrays(gl.TRIANGLES, ...lotes[n]); }
      if (n === 'mancha' && sombras.length) { usa(rasto); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(sombras), gl.DYNAMIC_DRAW); gl.bindTexture(gl.TEXTURE_2D, tex.mancha); gl.drawArrays(gl.TRIANGLES, 0, sombras.length / Q); usa(fixo); }
    }
    if (portao3) { // o portão tem frente e fundo: só nele conta a profundidade, e a muralha entra nela sem se pintar outra vez
      const abre = anim?.portao ? P3.passa(agora - anim.t0).aberta : 0, vistas = portao3.folhas.map((f) => (abre ? P3.vista(f, abre, [ox, alto, oz], dx, dz) : { olho: [ox, alto, oz], rodar: [dx, dz, -dz, dx] })), pinta = (n) => gl.drawArrays(gl.TRIANGLES, ...lotes[n]);
      gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.bindTexture(gl.TEXTURE_2D, tex.relva); gl.colorMask(false, false, false, false); pinta('buraco'); gl.colorMask(true, true, true, true);
      gl.bindTexture(gl.TEXTURE_2D, tex.portao); if (abre) pinta(portao3.alem); pinta(portao3.corpo);
      portao3.folhas.forEach((f, i) => { gl.uniform3fv(CHAO.U.olho, vistas[i].olho); gl.uniform4fv(CHAO.U.rodar, vistas[i].rodar); pinta(f.lote); }); gl.uniform3f(CHAO.U.olho, ox, alto, oz); gl.uniform4f(CHAO.U.rodar, dx, dz, -dz, dx);
      const d = Math.hypot(INICIO.x + 0.5 - ox, MURO - oz), vista = { olho: [ox, alto, oz], rodar: [dx, dz, -dz, dx], lente: [1 / lado, 1 / tv], nevoa: baixa, ar, perto: LIMPO, ve: Math.exp(-bruma * 0.35 * macio((d - 0.6) / 2.6)) };
      Tinta?.risca([portao3.risco], vista); portao3.folhas.forEach((f, i) => Tinta?.risca([f.risco], { ...vista, ...vistas[i] })); gl.disable(gl.DEPTH_TEST);
    }
    gl.bindTexture(gl.TEXTURE_2D, tex.plantas);
    const folhas = (de, fim) => {
      if (fim <= de) return; gl.useProgram(FOLHAS.P); usa(movel);
      for (const [b, n, pintura, traco, alfa, ve] of baus) if (b >= de && b < fim) { // um baú tem frente e costas: só dentro dele é que conta a profundidade
        if (b > de) gl.drawArrays(gl.TRIANGLES, de, b - de);
        gl.clear(gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.bindTexture(gl.TEXTURE_2D, tex[pintura]); gl.drawArrays(gl.TRIANGLES, b, n); if (traco) Tinta.risca([traco], { olho: [ox, alto, oz], rodar: [dx, dz, -dz, dx], lente: [1 / lado, 1 / tv], nevoa: baixa, ar, perto: LIMPO, ve }, alfa); gl.disable(gl.DEPTH_TEST); gl.bindTexture(gl.TEXTURE_2D, tex.plantas); de = b + n;
      }
      if (fim > de) gl.drawArrays(gl.TRIANGLES, de, fim - de);
    };
    if (!chuva) folhas(nVolta, q0 / Q);
    else { // uma fatia de plantas, a chuva dessa fatia, e assim até quem olha
      while (ate.length <= CORTES.length) ate.push(q0 / Q);
      gl.useProgram(CAI.P); gl.uniform1f(CAI.U.tempo, calmo.matches ? 3.3 : (agora / 1000) % 1800);
      let de = nVolta;
      ate.forEach((fim, i) => {
        folhas(de, fim); de = fim;
        gl.useProgram(CAI.P); gl.bindBuffer(gl.ARRAY_BUFFER, gotas); for (const l of [0, 1]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, l * 16); }
        gl.uniform2fv(CAI.U.corte, [CORTES[i] || 0, i ? CORTES[i - 1] : 99]);
        gl.drawArrays(gl.TRIANGLES, 0, Math.round(RISCOS * chuva) * 6); for (const [de, n] of [[RISCOS, RISCOS], [2 * RISCOS, RISCOS / 2]]) gl.drawArrays(gl.TRIANGLES, de * 6, Math.round(n * chuva) * 6);
      });
    }
    if (AJUSTE.fundo || AJUSTE.lados) { // por cima de tudo
      const { P, U } = VEU; gl.useProgram(P); gl.uniform3fv(U.nevoa, baixa); gl.uniform3fv(U.alto, alta); gl.uniform2fv(U.veu, [AJUSTE.fundo, AJUSTE.lados]); gl.uniform1f(U.tempo, tempo); gl.uniform1f(U.forma, asp);
      gl.bindBuffer(gl.ARRAY_BUFFER, ecra); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
    const nome = ['Norte', 'Este', 'Sul', 'Oeste'][(eu.dir - INICIO.dir + 4) % 4]; if (rumo.textContent !== nome) rumo.textContent = nome;
  }

  // ---------- comandos (iguais aos da rua) ----------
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

  window.EXPERIMENTA?.({ AJUSTE, muda(o) { Object.assign(AJUSTE, o); suja = true; }, vai(x, y, dir) { Object.assign(eu, { x, y, dir }); anim = null; suja = true; } }); // só em floresta-luz.html; no jogo não existe
  const negro = document.getElementById('negro');
  if (window.Cena) {
    const s = Guarda.le(); let cartas = null;
    if (s?.onde === 'floresta') {
      cartas = Cena.repoe(s.cena); if (!cartas) return Guarda.vai(CIDADE, { ...s, onde: undefined }); // cartas que não se aproveitam: a cidade sabe o que fazer
      trazido = s; Object.assign(ouvidas, s.ouvidas); repoe(s.floresta);
    } else { cartas = Cena.baralho(); Cena.devColecao(cartas, 8, 1400); } // o baralho de quem acabou de vencer o Zé Povinho
    const sons = Sons.prepara(Object.keys(AMBIENTE), false).catch(() => {});
    window.FLORESTA = { poe(p) { INIMIGOS.forEach((i) => { i.vencido = false; }); repoe(p); } }; dispatchEvent(new Event('floresta')); // só para dev.js
    await Promise.all([sons, Cena.prepara(cartas)]);
    agora = performance.now(); desenha(); gl.finish();
    // como em corredores.js, não abre sem som: se o navegador ainda o prender, pede-se um toque
    if (Sons.ac && Sons.ac.state !== 'running') await new Promise((pronto) => {
      const TOQUES = ['pointerup', 'touchend', 'click', 'keydown'], acorda = () => Voz.acorda();
      const ve = () => { if (Sons.ac.state !== 'running') return; Sons.ac.removeEventListener('statechange', ve); for (const t of TOQUES) removeEventListener(t, acorda, true); negro.textContent = ''; pronto(); };
      Sons.ac.addEventListener('statechange', ve); for (const t of TOQUES) addEventListener(t, acorda, true);
      negro.innerHTML = '<p>Toca para começar</p>'; ve();
    });
    if (window.Livro) Livro.prepara({
      aqui: () => 'floresta', acabou: () => !!trazido?.cais?.adamastor, marca(m) { trazido.mapa = m; }, estado: () => trazido && estado(), livre: () => !cena && (!anim || !!anim.fim),
      ocupa(sim) { cena = sim; if (sim) { anim = null; larga(); ajuda.hidden = true; } document.body.classList.toggle('cena', sim); suja = true; if (!sim) { ajuda.hidden = passos > 2; guarda(); } },
    }); // o livro do mapa (livro.js)
    cena = false; negro.classList.add('abre'); guarda();
    const cabra = INIMIGOS[3]; if (trazido && cabra.vencido && !trouxe && eu.x === cabra.x && eu.y === cabra.y) encontra(cabra); // fechou-se o jogo logo a seguir a vencê-la
    if (!cena) window.Livro?.chega();
  }
  const quadro = (t) => {
    agora = t; requestAnimationFrame(quadro);
    if (window.Cena && Cena.tapada()) return window.Sons?.ambiente(0, 0, null); // no duelo a floresta não se vê nem se ouve
    window.Sons?.ambiente(0, 0, AMBIENTE); avanca(); desenha();
  };
  requestAnimationFrame(quadro);
})();
