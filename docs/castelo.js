// Castelo: um labirinto de muralhas a céu aberto, de noite. Anda-se como na floresta (floresta.js).
// As peças vêm de castelo-pecas.js (pecas/cortar-castelo.py); os vultos, de floresta-vultos.js.
// Em castelo.html é o jogo: encontros, baús com prémio e jogo guardado (JOGO). As páginas de experiências (castelo-luz, castelo-sons, vultos-castelo) correm este mesmo ficheiro sem nada disso.
// O sítio está todo em MAPA; x cresce para este, z para sul, uma letra = 1 passo.
(async function () {
  // . anda-se   # muralha
  // dá-se a volta por dentro das muralhas, em caracol, até à porta grande, no meio: começa-se a sul, virado para oeste, e segue-se por oeste, norte e este
  // o caminho tem 32 passos: um inimigo de 8 em 8 (um por lado, e o chefe) e, a meio de cada troço, um desvio de 3 passos para um baú. Três cantos são salas de 2 por 2, sem nada no meio
  const MAPA = [
    '###############',
    '#.###########.#',
    '#.............#',
    '###..#####..###',
    '###.##...##.###',
    '###.##...##.###',
    '###.###.###.###',
    '###.###.....###',
    '###..#####.####',
    '###......#..###',
    '####.##########',
    '####..#########',
    '###############',
  ];
  const INICIO = { x: 8, y: 9, dir: 3 }; // dir: 0 norte, 1 este, 2 sul, 3 oeste
  // um ao fundo de cada beco, por ordem de caminho. estrelas = dá uma carta desse valor, das que ainda não se têm
  // Só cartas, sem escudos: daqui já não se volta à cidade, onde se gastam (utilizador, 29/12/2026)
  const BAUS = [{ x: 5, y: 11, estrelas: 3 }, { x: 1, y: 1, estrelas: 3 }, { x: 13, y: 1, estrelas: 4 }, { x: 11, y: 9, estrelas: 4 }];
  // os quatro duelos, os da etapa A História (4, a contar do 0): dois guardas, com mãos à sorte (sem mao: maoComum, em duelo-lusitano/ligacao/maos.ts), D. Teresa e, chefe, à frente da porta, D. Afonso Henriques, em casas por onde se passa sempre. Ao longe são vultos, que se desfazem ao chegar; as falas estão em ENCONTROS
  // quem, mao e premio: com quem se joga, as suas cinco cartas (as estrelas somadas são as do jogo) e a carta que dá, que só se ganha a essa pessoa e que mais ninguém tem depois (utilizador, 28/12/2026)
  // x, y: a casa onde se dá o encontro; em: onde está o vulto, se não for no meio dela; foge: a que distância se desfaz e em quanto
  const INIMIGOS = [
    { quem: 'guarda1', x: 3, y: 6, alto: 0.5, foge: [0.45, 0.5] },
    { quem: 'guarda2', x: 7, y: 2, alto: 0.5, foge: [0.45, 0.5] },
    { quem: 'teresa', premio: 'teresa', mao: ['teresa', 'ines', 'filipa', 'coimbra', 'cavalo'], x: 11, y: 6, alto: 0.5, foge: [0.45, 0.5] },
    { quem: 'afonso', premio: 'afonso', mao: ['afonso', 'nuno', 'viriato', 'dinis', 'isabel'], x: 7, y: 4, alto: 0.7, em: [7.5, 4.45], foge: [0.3, 0.4] },
  ];

  // o que está nas paredes: casa, para que lado se olha (como dir), peça
  const TAMANHO = { seteira: [0.5, 0.6], janela_dupla: [0.5, 0.56], estandarte: [0.95, 0.3], tocha: [0.34, 0.48], escudo: [0.36, 0.54], grade: [0.9, 0], portao_grande: [1.34, 0] }; // altura, distância ao chão
  const PAREDES = [
    // sul: a entrada, a primeira sala e o primeiro beco
    [8, 9, 1, 'grade'], [7, 9, 0, 'tocha'], [7, 9, 2, 'estandarte'], [6, 9, 2, 'seteira'], [5, 9, 0, 'escudo'], [5, 9, 2, 'tocha'], [3, 9, 3, 'janela_dupla'], [3, 9, 2, 'estandarte'], [3, 8, 3, 'tocha'], [4, 8, 1, 'seteira'], [4, 8, 0, 'escudo'],
    [4, 10, 3, 'tocha'], [4, 11, 2, 'seteira'], [5, 11, 0, 'estandarte'], [5, 11, 2, 'janela_dupla'],
    // oeste, e a sala e o beco do canto
    [3, 7, 1, 'estandarte'], [3, 7, 3, 'seteira'], [3, 6, 3, 'janela_dupla'], [3, 6, 1, 'escudo'], [3, 5, 1, 'tocha'], [3, 5, 3, 'estandarte'], [3, 4, 3, 'seteira'], [3, 4, 1, 'estandarte'],
    [3, 3, 3, 'tocha'], [4, 3, 1, 'janela_dupla'], [4, 3, 2, 'escudo'], [4, 2, 0, 'seteira'], [3, 2, 0, 'estandarte'], [2, 2, 0, 'tocha'], [2, 2, 2, 'escudo'], [1, 2, 3, 'janela_dupla'], [1, 2, 2, 'estandarte'], [1, 1, 1, 'seteira'],
    // norte, e a sala e o beco do outro canto
    [5, 2, 2, 'tocha'], [6, 2, 0, 'janela_dupla'], [6, 2, 2, 'estandarte'], [7, 2, 0, 'estandarte'], [7, 2, 2, 'escudo'], [8, 2, 0, 'janela_dupla'], [8, 2, 2, 'estandarte'], [9, 2, 2, 'tocha'],
    [10, 2, 0, 'seteira'], [11, 2, 0, 'estandarte'], [10, 3, 3, 'janela_dupla'], [10, 3, 2, 'escudo'], [11, 3, 1, 'tocha'], [12, 2, 0, 'tocha'], [12, 2, 2, 'escudo'], [13, 2, 1, 'janela_dupla'], [13, 2, 2, 'estandarte'], [13, 1, 3, 'seteira'],
    // este, e o último beco
    [11, 4, 1, 'seteira'], [11, 4, 3, 'estandarte'], [11, 5, 3, 'tocha'], [11, 5, 1, 'estandarte'], [11, 6, 1, 'janela_dupla'], [11, 6, 3, 'escudo'], [11, 7, 1, 'tocha'], [11, 7, 2, 'seteira'], [10, 7, 0, 'estandarte'], [9, 7, 0, 'janela_dupla'], [9, 7, 2, 'tocha'], [8, 7, 0, 'escudo'], [8, 7, 2, 'estandarte'], [7, 7, 3, 'seteira'], [7, 7, 2, 'tocha'],
    [10, 8, 1, 'tocha'], [10, 8, 3, 'seteira'], [10, 9, 3, 'janela_dupla'], [10, 9, 2, 'estandarte'], [11, 9, 2, 'escudo'],
    // o pátio do meio: a porta, entre duas tochas para se ver o chefe
    [7, 4, 0, 'portao_grande'], [6, 4, 0, 'tocha'], [8, 4, 0, 'tocha'], [6, 4, 3, 'janela_dupla'], [8, 4, 1, 'janela_dupla'], [6, 5, 3, 'estandarte'], [8, 5, 1, 'estandarte'], [6, 5, 2, 'tocha'], [8, 5, 2, 'tocha'],
  ];
  // o que está de pé: peça, x, z, altura e, nas armaduras e nas lanças, para que lado olham (0 = este, 90 = sul): as da sala do chefe para quem chega, as dos cantos para o meio da casa
  const PE = [
    // colunas, só na sala do chefe (pedido)
    ['coluna', 6.2, 4.28, 1.32], ['coluna', 8.8, 4.28, 1.32], ['braseiro', 6.34, 5.58, 0.42], ['braseiro', 8.66, 5.58, 0.42], ['armadura', 7.19, 6.5, 0.82, 90], ['armadura', 7.81, 6.5, 0.82, 90],
    ['armadura', 1.26, 2.72, 0.82, -45], ['armadura', 13.74, 2.72, 0.82, -135], ['lancas', 3.3, 9.72, 0.62, -90], ['lancas', 10.3, 9.72, 0.62, -90],
  ];
  const ALTO = 1.5, AMEIA = 0.2, PEDRA = 1.25, LAJE = 2; // altura das muralhas e das ameias; passos que cobre uma imagem da pedra e das lajes
  const FOGO = [0.75, 0.4, 0.15]; // a luz das tochas
  // a luz de cada altura do sol (seno: -1 meia-noite, 0 no horizonte, 1 meio-dia): céu à sombra, sol, tom do céu pintado, névoa, tochas, claridade
  const HORAS = [
    { e: -0.35, ceu: [0.13, 0.16, 0.26], sol: [0.6, 0.3, 0.12], tom: [0.1, 0.13, 0.24], nevoa: [0.1, 0.12, 0.19], fogo: 1.9, claro: 0.17 },
    { e: 0, ceu: [0.36, 0.32, 0.42], sol: [0.8, 0.36, 0.14], tom: [0.92, 0.6, 0.52], nevoa: [0.62, 0.46, 0.42], fogo: 1.4, claro: 0.6 },
    { e: 0.7, ceu: [0.56, 0.57, 0.66], sol: [0.84, 0.68, 0.4], tom: [1.04, 0.97, 0.9], nevoa: [0.8, 0.75, 0.7], fogo: 1, claro: 1 },
    { e: 1, ceu: [0.6, 0.64, 0.72], sol: [0.84, 0.78, 0.62], tom: [1, 1, 1], nevoa: [0.76, 0.79, 0.82], fogo: 1, claro: 1 },
  ];
  const NASCE = 6, POE = 19, LUAR = [0.17, 0.21, 0.32]; // horas a que o sol nasce e se põe; a luz da lua
  // hora: de 0 a 24, move o sol e a lua e muda o céu; sol: força da luz direta; musgo, nevoa e chuva vão de 0 (nenhum) a 1; luz: tudo menos o céu. relevo: vãos e chão com fundo. Experimentam-se em castelo-luz.html
  const AJUSTE = { hora: 0, sol: 0.65, musgo: 0.9, nevoa: 0, chuva: 0, luz: 0.9, relevo: true }; // a noite escolhida pelo utilizador (28/12/2026)
  const FUNDO = { laje: 0.012, pecas: 0.045, portao: 0.05 }, GROSSA = 0.09; // até onde o relevo entra, em passos; GROSSA: grossura da parede nas janelas
  const NEVOA_CHUVA = [0.57, 0.6, 0.64], AR = 0.2, OLHO = 0.4, RECUO = 0.42, LUZ_BAU = 1.7, SOME = [0.06, 0.24];

  // a força de cada som; experimentam-se em castelo-sons.html
  const AMBIENTE = { castelo: 0.58, tambores: 0.33 }; // sons de fundo: a noite no castelo (ambiente-castelo.js) e, por cima, os tambores de guerra (ambiente-tambores.js)
  const SOM = { passos: 1.8, bauAbre: 0.9, vitoria: 0.22 }; // passos, só no castelo (1 = como na rua), o baú a abrir e o toque do tesouro
  const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]], L = MAPA[0].length, A = MAPA.length;
  const livre = (x, z) => (MAPA[z] || '')[x] === '.';
  const CHEIO = Uint8Array.from([...MAPA.join('')].map((c) => (c === '.' ? 0 : 1)));
  const cv = document.getElementById('c'), ajuda = document.getElementById('ajuda'), rumo = document.getElementById('rumo'), poeBussola = window.Bussola?.(INICIO.dir), dedos = document.getElementById('dedos');
  const negro = document.getElementById('negro'), JOGO = !!(negro && window.Cena && window.Guarda); // só em castelo.html
  const gl = cv.getContext('webgl', { alpha: false, antialias: true });
  if (!gl) { ajuda.textContent = 'Este navegador não consegue mostrar o castelo (falta WebGL).'; return; }

  // ---------- desenho em 3D ----------
  // a luz é calculada uma só vez, canto a canto (luzEm), e segue com os vértices
  const PROG = gl.createProgram();
  // as janelas e as seteiras têm o céu lá dentro: onde o relevo bate no fundo do vão, pinta-se o céu dessa direção
  const podeRelevo = gl.getExtension('OES_standard_derivatives') && gl.getExtension('EXT_shader_texture_lod'); // sem elas fica tudo liso
  [[gl.VERTEX_SHADER, `attribute vec3 p; attribute vec2 t; attribute vec4 c; attribute vec2 s; uniform vec3 olho; uniform vec4 rodar; uniform vec2 lente; varying vec2 uv; varying vec4 cor; varying vec2 sol; varying vec3 longe;
    void main() { vec3 q = p - olho; float z = q.x * rodar.x + q.z * rodar.y, x = q.x * rodar.z + q.z * rodar.w; uv = t; cor = c; sol = s; longe = q; gl_Position = vec4(x * lente.x, q.y * lente.y, z * 1.002 - 0.04, z); }`],
   [gl.FRAGMENT_SHADER, `${podeRelevo ? '#extension GL_OES_standard_derivatives : enable\n#extension GL_EXT_shader_texture_lod : enable\n#define RELEVO' : ''}
    precision highp float; varying vec2 uv; varying vec4 cor; varying vec2 sol; varying vec3 longe; uniform sampler2D img, alt, ceu, pedra; uniform vec3 olho, nevoa, corSol, corCeu, tom, cinza, astro, corAstro; uniform float ar, luz, fundo, vaos, eCeu, veu, chuva, fogo, noite, musgo, noChao;
    // sol: x = quanto apanha de sol, y = quanto apanha do céu. cor: a luz das tochas
    float sorte(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float grao(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(sorte(i), sorte(i + vec2(1.0, 0.0)), f.x), mix(sorte(i + vec2(0.0, 1.0)), sorte(i + 1.0), f.x), f.y); }
    vec3 fecha(vec3 c, vec3 d) { // o céu pintado, à hora que é: com estrelas, sol ou lua; com chuva fica cinzento e com névoa some-se
      float nuvem = smoothstep(0.55, 0.95, c.r), perto = dot(d, astro); vec3 k = c * tom;
      if (noite > 0.0) { vec2 q = vec2(atan(d.x, -d.z) * 22.0, d.y * 38.0), i = floor(q); float h = sorte(i); vec2 l = fract(q) - 0.3 - 0.4 * vec2(sorte(i + 3.1), sorte(i + 7.7)); k += vec3(0.8, 0.85, 1.0) * step(0.8, h) * (1.0 - smoothstep(0.03, 0.09, length(l))) * (0.3 + 3.5 * (h - 0.8)) * noite * (1.0 - nuvem) * smoothstep(0.05, 0.3, d.y); }
      k += corAstro * (smoothstep(0.9988, 0.9992, perto) + 0.28 * pow(max(perto, 0.0), 60.0) + 0.12 * pow(max(perto, 0.0), 8.0)) * (1.0 - 0.45 * nuvem);
      return mix(mix(k, cinza * (0.75 + 0.3 * c.r), chuva), nevoa, veu);
    }
    void main() {
      vec2 onde = uv; vec4 c = texture2D(img, uv);
      if (eCeu > 0.5) { gl_FragColor = vec4(fecha(c.rgb, normalize(longe)), 1.0); return; }
      vec3 claridade = (cor.rgb * fogo + corCeu * sol.y + corSol * sol.x) * luz, P = longe + olho;
      #ifdef RELEVO
      if (fundo > 0.0) { // como em corredores.js: segue o olhar para dentro da imagem até bater na altura (vermelho de 'alt': claro = à face)
        vec3 X = dFdx(longe), Y = dFdy(longe); vec2 a = dFdx(uv), b = dFdy(uv);
        vec3 N = normalize(cross(X, Y)), d = normalize(longe); float dn = dot(d, N); if (dn < 0.0) { N = -N; dn = -dn; }
        vec3 L = (d - N * dn) / max(dn, 0.3);
        float xx = dot(X, X), xy = dot(X, Y), yy = dot(Y, Y), D = xx * yy - xy * xy;
        vec2 passo = (a * (dot(L, X) * yy - dot(L, Y) * xy) + b * (dot(L, Y) * xx - dot(L, X) * xy)) / D * fundo * clamp((6.0 - length(longe)) / 2.5, 0.0, 1.0);
        #define FALTA(q) (1.0 - texture2DLodEXT(alt, uv + passo * (q), 0.0).r > (q))
        float k = 0.0, m = 0.025;
        for (int i = 0; i < 20; i++) { if (!FALTA(k)) break; k += 0.05; }
        if (k > 0.0) { k -= 0.025; for (int i = 0; i < 6; i++) { m *= 0.5; k += FALTA(k) ? m : -m; } }
        onde = uv + passo * clamp(k, 0.0, 1.0); c = texture2DGradEXT(img, onde, a, b);
      }
      #endif
      if (c.a < 0.02) discard;
      if (musgo > 0.0) { // musgo: às manchas, junto ao chão e aos cantos, e a subir pelas juntas
        vec2 m = noChao > 0.5 ? P.xz : vec2(P.x + P.z, P.y); float l = dot(c.rgb, vec3(0.3, 0.59, 0.11)), fino = grao(m * 46.0);
        float n = 0.55 * grao(m * 2.3 + 9.0) + 0.3 * grao(m * 6.1) + 0.15 * grao(m * 19.0), junta = 1.0 - smoothstep(0.22, 0.52, l);
        float humido = noChao > 0.5 ? 0.5 * (1.0 - smoothstep(0.72, 0.96, sol.y)) : 0.55 * (1.0 - smoothstep(0.0, 0.5, P.y)) + 0.18 * smoothstep(1.2, 1.5, P.y);
        float q = smoothstep(0.7, 0.9, n * 0.78 + humido * 0.6 + junta * 0.2 + 0.1 * (fino - 0.5) + 0.16 * (musgo - 0.5));
        c.rgb = mix(c.rgb, mix(vec3(0.21, 0.25, 0.12), vec3(0.44, 0.48, 0.25), 0.35 * fino + 0.65 * l), q * min(0.85, musgo * 1.15));
      }
      float some = exp(-max(0.0, length(longe) - 1.0) * ar); vec3 f = mix(nevoa, c.rgb * claridade, some);
      if (vaos > 0.5) { // janelas e seteiras: a abertura atravessa a parede. O olhar entra por ela e bate no lado de pedra, no colunelo ou, se passar, no céu
        float dentro = smoothstep(0.35, 0.65, texture2D(alt, uv).g) * (1.0 - smoothstep(0.35, 0.65, texture2D(alt, uv).b));
        vec3 d = normalize(longe); vec2 q = vec2(atan(d.x, -d.z) / 3.14159265, min(0.995, 1.0 - asin(clamp(d.y, 0.0, 1.0)) / 1.5707963));
        #ifdef RELEVO
        vec3 k = fecha(texture2DLodEXT(ceu, q, 0.0).rgb, d), X = dFdx(longe), Y = dFdy(longe); vec2 a = dFdx(uv), b = dFdy(uv);
        vec3 N = normalize(cross(X, Y)); float dn = dot(d, N); if (dn < 0.0) { N = -N; dn = -dn; }
        vec3 L = (d - N * dn) / max(dn, 0.05); float xx = dot(X, X), xy = dot(X, Y), yy = dot(Y, Y), D = xx * yy - xy * xy, grossa = ${GROSSA.toFixed(3)};
        vec2 passo = (a * (dot(L, X) * yy - dot(L, Y) * xy) + b * (dot(L, Y) * xx - dot(L, X) * xy)) / D * grossa;
        float t = 0.0, passa = 0.0; vec3 bate = vec3(0.0);
        #define ABERTA(t) texture2DLodEXT(alt, uv + passo * (t), 0.0)
        for (int i = 0; i < 32; i++) {
          vec4 h = ABERTA(t); if (h.g < 0.5) { passa = 1.0; break; } if (h.b > 0.5 && t < 0.2) { passa = 2.0; break; }
          t += 0.03125;
        }
        if (passa > 1.5) bate = vec3(0.4, 0.36, 0.32);
        else if (passa > 0.5) {
          float m = 0.03125; t -= m; for (int i = 0; i < 5; i++) { m *= 0.5; if (ABERTA(t + m).g >= 0.5) t += m; }
          float e = t * grossa; vec3 T = vec3(-N.z, 0.0, N.x), O = P + L * e; vec2 r = vec2(dot(O, T) + e, -O.y + e) / 1.25; // pedra dos lados: a mesma das paredes
          bate = texture2DGradEXT(pedra, r, vec2(0.002, 0.0), vec2(0.0, 0.002)).rgb * (0.62 + 0.3 * t) * (1.0 - 0.6 * smoothstep(0.93, 0.98, t)); // mais clara para fora; a beira de lá, a tinta
        }
        if (passa > 0.5) k = mix(nevoa, bate * (cor.rgb * fogo + corCeu * sol.y * 1.1 + corSol * sol.x * 0.35) * luz, some);
        #else
        vec3 k = fecha(texture2D(ceu, q, -8.0).rgb, d);
        #endif
        f = mix(f, k, dentro);
      }
      gl_FragColor = vec4(f, c.a * cor.a);
    }`],
  ].forEach(([tipo, txt]) => { const s = gl.createShader(tipo); gl.shaderSource(s, txt); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(PROG, s); });
  ['p', 't', 'c', 's'].forEach((n, i) => gl.bindAttribLocation(PROG, i, n)); gl.linkProgram(PROG); gl.useProgram(PROG);
  const U = {}; for (const n of ['olho', 'rodar', 'lente', 'nevoa', 'ar', 'corSol', 'luz', 'fundo', 'vaos', 'eCeu', 'veu', 'chuva', 'alt', 'ceu', 'pedra', 'corCeu', 'tom', 'cinza', 'astro', 'corAstro', 'fogo', 'noite', 'musgo', 'noChao']) U[n] = gl.getUniformLocation(PROG, n);
  gl.uniform1i(U.alt, 1); gl.uniform1i(U.ceu, 2); gl.uniform1i(U.pedra, 3);
  const Q = 11, F = 9, fixo = gl.createBuffer(), luzes = gl.createBuffer(), movel = gl.createBuffer(); // números por vértice: Q no que se mexe, F no que está parado, com o sol e o céu à parte, em 'luzes'
  const campos = (b, passo, quais) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const [l, q, o] of quais) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, q, gl.FLOAT, false, passo * 4, o * 4); } };
  const usaFixo = () => { campos(fixo, F, [[0, 3, 0], [1, 2, 3], [2, 4, 5]]); campos(luzes, 2, [[3, 2, 0]]); }, usaMovel = () => campos(movel, Q, [[0, 3, 0], [1, 2, 3], [2, 4, 5], [3, 2, 9]]);
  gl.polygonOffset(-1, -2);

  // a chuva da floresta (floresta.js); aqui as muralhas tapam-na sozinhas
  const CHUVA = [`attribute vec4 a, b; uniform vec4 rodar; uniform vec3 olho; uniform vec2 lente; uniform float tempo, ar; varying vec4 v;
    float sorte(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
    void main() {
      const float B = 9.0, H = 2.6; const vec2 vento = vec2(0.1, 0.05); vec2 meio = olho.xz + rodar.xy * 3.0; float salpico = b.z; // caixa à frente de quem olha, que se repete. salpico: 0 = risco, 1 = pingos, 2 = anel
      float f = a.y + tempo * (2.7 + 0.9 * a.w) / H, n = floor(f); f = fract(f); if (salpico > 0.5) { n -= 1.0; f = min(f / 0.33, 1.0); } n = mod(n, 89.0); // o salpico é da gota que acabou de cair, no sítio onde ela caiu
      vec2 s = a.xz + vec2(sorte(n + a.w * 31.0), sorte(n * 1.7 + a.x * 17.0));
      vec2 e = fract(s - meio / B) - 0.5; float beira = 1.0 - smoothstep(0.36, 0.5, max(abs(e.x), abs(e.y))); vec3 p = vec3(0.0); p.xz = meio + e * B; // beira: a chuva acaba aos poucos, para não se ver a caixa a rodar com a vista
     
      if (salpico > 0.5) { float m = (0.03 + 0.03 * a.w) * step(f, 0.999); if (salpico > 1.5) { p.xz += vec2(b.x, b.y * 2.0 - 1.0) * m; p.y = 0.006; } else { p.xz += rodar.zw * b.x * m; p.y = 0.004 + b.y * m; } } // o anel fica deitado no chão; os pingos, de pé
      else { p.y = H * (1.0 - f); p.xz -= vento * p.y; p -= vec3(vento.x, -1.0, vento.y) * (0.09 + 0.09 * a.w) * b.y; p.xz += rodar.zw * b.x * max(0.0014, max(dot(p.xz - olho.xz, rodar.xy), 0.0) * 0.0011); }
      vec3 q = p - olho; float z = dot(q.xz, rodar.xy), x = dot(q.xz, rodar.zw), r = length(q);
      v = vec4(b.x, b.y, f, beira * smoothstep(0.2, 0.6, z) * exp(-max(0.0, r - 1.0) * ar * 0.7)); if (salpico > 0.5) v.w = -v.w; if (salpico > 1.5) { v.y = b.y * 2.0 - 1.0; v.z += 2.0; } // w negativo: salpico; z de 2 para cima: anel
      gl_Position = vec4(x * lente.x, q.y * lente.y, z * 1.002 - 0.04, z);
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
    }`];
  const CAI = gl.createProgram(), UC = {}, gotas = gl.createBuffer(), RISCOS = 4300;
  CHUVA.forEach((txt, i) => { const s = gl.createShader(i ? gl.FRAGMENT_SHADER : gl.VERTEX_SHADER); gl.shaderSource(s, txt); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(CAI, s); });
  ['a', 'b'].forEach((n, i) => gl.bindAttribLocation(CAI, i, n)); gl.linkProgram(CAI); for (const n of ['olho', 'rodar', 'lente', 'nevoa', 'ar', 'tempo']) UC[n] = gl.getUniformLocation(CAI, n);
  {
    const g = [], G = Array.from({ length: RISCOS }, () => [Math.random(), Math.random(), Math.random(), Math.random()]); for (const [n, salpico] of [[RISCOS, 0], [RISCOS, 2], [RISCOS / 2, 1]]) for (let i = 0; i < n; i++) { const q = G[i]; for (const [s, t] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) g.push(...q, s, t, salpico, 0); }
    gl.bindBuffer(gl.ARRAY_BUFFER, gotas); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(g), gl.STATIC_DRAW);
  }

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
  const FILAS = [['coluna', 'armadura', 'estandarte', 'braseiro', 'escudo', 'lancas'], ['grade', 'janela_dupla', 'seteira', 'tocha', 'inimigo'], []], VAOS = ['grade', 'janela_dupla', 'seteira'], img = {};
  await Promise.all(['laje', 'pedra', 'ceu', 'portao_grande', 'laje_alto', 'portao_grande_alto', ...VAOS.map((n) => n + '_alto'), ...FILAS.flat()].map(async (n) => { const i = new Image(); i.src = Pecas[n]; await i.decode(); img[n] = i; }));
  const BAU = window.Evento?.bau; // o baú de perto (bau-dados.js); os do chão são os de bau-chao.js
  const ONDE = { portao_grande: { r: [0, 0, 1, 1], asp: img.portao_grande.width / img.portao_grande.height } }; // onde ficou cada peça na imagem que as junta
  const pecas = tela(2048, 2048, (c) => {
    let y = 8;
    for (const fila of FILAS) {
      let x = 8, alto = 0;
      for (const n of fila) { const i = img[n]; c.drawImage(i, x, y); ONDE[n] = { r: [x / 2048, y / 2048, (x + i.width) / 2048, (y + i.height) / 2048], asp: i.width / i.height }; x += i.width + 8; alto = Math.max(alto, i.height); }
      y += alto + 8;
    }
  });
  // as alturas do relevo, nos mesmos sítios: vermelho = altura, verde = céu. Só para ler, sem mipmaps
  const altura = (fonte, repete) => { const t = textura(fonte, repete, repete); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); return t; };
  const alturas = tela(2048, 2048, (c) => { c.fillStyle = '#f00'; c.fillRect(0, 0, 2048, 2048); for (const n of VAOS) { const [x, y] = ONDE[n].r; c.drawImage(img[n + '_alto'], x * 2048, y * 2048); } });
  const redondo = (cor) => tela(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [k, a] of [[0, 1], [0.35, 0.5], [0.7, 0.13], [1, 0]]) g.addColorStop(k, `rgba(${cor},${a})`); c.fillStyle = g; c.fillRect(0, 0, 64, 64); });
  const tex = {
    laje: textura(img.laje, true, true), pedra: textura(img.pedra, true, true), ceu: textura(img.ceu, true), pecas: textura(pecas),
    portao: textura(tela(1024, 1024, (c) => c.drawImage(img.portao_grande, 0, 0, 1024, 1024))),
    alt_laje: altura(img.laje_alto, true), alt_pecas: altura(alturas), alt_portao: altura(tela(1024, 1024, (c) => c.drawImage(img.portao_grande_alto, 0, 0, 1024, 1024))),
    mancha: textura(redondo('26,20,24')), brilho: textura(redondo('255,178,92')), tinta: textura(tela(1, 1, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 1, 1); })),
  };

  // ---------- luz ----------
  const macio = (q) => { q = Math.max(0, Math.min(1, q)); return q * q * (3 - 2 * q); };
  const parede = (x, z) => !livre(Math.floor(x), Math.floor(z));
  const SOL = { de: [0, 1], sobe: 1, astro: [0, 1, 0], forca: 0 }; let RAIOS = [], COMP = 1; // para onde está o sol (ou a lua) agora: ver aHora
  const abreRaios = () => { COMP = Math.hypot(1, SOL.sobe); RAIOS = [[0, 0], [0.07, 0.03], [-0.07, -0.03], [0.03, -0.07], [-0.03, 0.07]].map(([a, k]) => { const c = Math.cos(a), s = Math.sin(a), [x, z] = SOL.de; return [x * c - z * s, x * s + z * c, Math.max(0.05, SOL.sobe * (1 + k * 1.6))]; }); }; // cinco, para a beira da sombra ser macia
  function sol(x, y, z) { // de 0 (à sombra) a 1
    let v = 0;
    for (const [a, b, s] of RAIOS) { // de quadrado em quadrado, até bater numa muralha ou passar por cima delas
      const fim = (ALTO - y) / s, pa = a > 0 ? 1 : -1, pb = b > 0 ? 1 : -1, da = Math.abs(1 / a), db = Math.abs(1 / b); let i = Math.floor(x), k = Math.floor(z), ta = (a > 0 ? i + 1 - x : x - i) * da, tb = (b > 0 ? k + 1 - z : z - k) * db, tapa = false;
      while (!tapa) { if (Math.min(ta, tb) >= fim) break; if (ta < tb) { i += pa; ta += da; } else { k += pb; tb += db; } tapa = CHEIO[k * L + i] === 1; }
      if (!tapa) v += 0.2;
    }
    return v;
  }
  const lumes = []; // chamas: x, y, z
  const noMeio = (x, z, d, fora, lado = 0) => { const [a, b] = DIR[d]; return [x + 0.5 + a * (0.5 - fora) - b * lado, z + 0.5 + b * (0.5 - fora) + a * lado]; }; // um ponto junto à parede; lado: para a direita de quem olha para ela
  for (const [x, z, d, n] of PAREDES) if (n === 'tocha') { const [h, y] = TAMANHO.tocha, [p, q] = noMeio(x, z, d, (127 * h) / img.tocha.height); lumes.push([p, y + h * 0.82, q]); } // 127: do espelho ao meio do copo, na pintura (montaTocha)
  for (const [n, x, z, h] of PE) if (n === 'braseiro') lumes.push([x, h * 0.75, z]);
  const vesse = (x, z, a, b) => { const d = Math.hypot(a - x, b - z), n = Math.ceil(d / 0.1); for (let i = 1; i < n; i++) if (parede(x + ((a - x) * i) / n, z + ((b - z) * i) / n)) return false; return true; };
  const comDe = (c, de) => { c.de = de; return c; }, escala = (c, k) => comDe([c[0] * k, c[1] * k, c[2] * k, c[3], c[4], c[5] * k], c.de);
  const apanha = ([x, y, z, n]) => { const frente = n ? Math.max(0, (n[0] * SOL.de[0] + n[1] * SOL.sobe + n[2] * SOL.de[1]) / COMP) : 0.55; return frente > 0 && SOL.forca > 0 ? frente * sol(x, y, z) : 0; };
  // [r, g, b das tochas, opaco, sol, céu]; o sol conta-se depois, em ensombra, porque muda com a hora. n: para onde está virada a superfície; null = uma figura de pé
  function luzEm(x, y, z, n, escuro = 1) {
    const cor = [0, 0, 0];
    for (const [a, h, b] of lumes) {
      const r = Math.hypot(a - x, h - y, b - z); if (r > 2.4 || !vesse(x, z, a, b)) continue;
      const f = (n ? 0.45 + 0.55 * Math.max(0, (n[0] * (a - x) + n[1] * (h - y) + n[2] * (b - z)) / Math.max(r, 0.01)) : 0.8) * macio((2.4 - r) / 2.4) / (1 + (r / 0.5) ** 2);
      for (let i = 0; i < 3; i++) cor[i] += FOGO[i] * f;
    }
    return comDe([...cor, 1, 0, escuro], [x, y, z, n]);
  }

  // ---------- montar ----------
  const g = {}, riscos = [], riscosBau = [], pontos = []; const Tinta = window.Contorno?.(gl), risco = (faz) => (Tinta ? Tinta.apanha(g, F, faz) : (faz(), null)); // o contorno a tinta do que é maciço (contorno.js)
  // lote -> vértices e o ponto de cada um; pontos: onde se mede a luz
  // uma superfície às fatias, para a luz mudar aos poucos: P(s, t) e uv(s, t) com s, t de 0 a 1
  function pano(lote, nu, nv, P, uv, cor) {
    const { v, q } = (g[lote] = g[lote] || { v: [], q: [] }), pts = [], q0s = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const p = P(i / nu, j / nv), c = cor(p, i / nu, j / nv); pts.push([...p, ...uv(i / nu, j / nv, p), c[0], c[1], c[2], c[3] ?? 1]); q0s.push(pontos.push({ de: c.de, e: c[5] ?? 0 }) - 1); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i; for (const m of [k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1]) { v.push(...pts[m]); q.push(q0s[m]); } }
  }
  const casas = []; for (let z = 0; z < A; z++) for (let x = 0; x < L; x++) if (livre(x, z)) casas.push([x, z]);
  const TINTA = () => [0, 0, 0, 1, 0, 0.21], RISCO = 0.0035; // meia grossura dos contornos
  const mancha = (x, z, m) => pano('mancha', 1, 1, (s, t) => [x + (s * 2 - 1) * m, 0.004, z + (t * 2 - 1) * m], (s, t) => [s, t], () => [0, 0, 0, 0.75, 0, 1.7]);

  for (const [x, z] of casas) {
    // chão: mais escuro ao pé das paredes
    const canto = (p, q) => { let m = 1; for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) if (!livre(x + a, z + b)) m = Math.min(m, Math.hypot(Math.max(0, x + a - p, p - x - a - 1), Math.max(0, z + b - q, q - z - b - 1))); return 0.7 + 0.3 * macio(m / 0.3); };
    const dentro = (k, c) => Math.max(c + 0.001, Math.min(c + 0.999, k)); // a luz mede-se um nada para dentro da casa
    pano('laje', 10, 10, (s, t) => [x + s, 0, z + t], (s, t) => [(x + s) / LAJE, (z + t) / LAJE], (p) => luzEm(dentro(p[0], x), 0.005, dentro(p[2], z), [0, 1, 0], canto(p[0], p[2])));
    for (let d = 0; d < 4; d++) {
      const [a, b] = DIR[d]; if (livre(x + a, z + b)) continue;
      // de e (canto esquerdo, para quem olha para a parede) até ao direito
      const e = [x + 0.5 + a / 2 + b / 2, z + 0.5 + b / 2 - a / 2], ponto = (s, fora = 0) => [e[0] - b * s - a * fora, e[1] + a * s - b * fora];
      const n = [-a, 0, -b], U0 = (p) => (-b * p[0] + a * p[2]) / PEDRA, V0 = (p) => (ALTO - p[1]) / PEDRA;
      const esq = !livre(x + b, z - a), dir = !livre(x - b, z + a); // há parede a fazer canto de cada lado
      const sombra = (s, y) => (0.74 + 0.26 * macio(y / 0.28)) * (esq ? 0.8 + 0.2 * macio(s / 0.2) : 1) * (dir ? 0.8 + 0.2 * macio((1 - s) / 0.2) : 1);
      const luz = (s, y) => { const [p, q] = ponto(Math.max(0.004, Math.min(0.996, s)), 0.004); return luzEm(p, y, q, n, sombra(s, y)); };
      pano('pedra', 8, 12, (s, t) => { const [p, q] = ponto(s); return [p, ALTO * (1 - t), q]; }, (s, t, p) => [U0(p), V0(p)], (p, s) => luz(s, p[1]));
      // ameias: três blocos por casa
      for (const m of [1 / 6, 1 / 2, 5 / 6]) {
        const m0 = m - 0.095, m1 = m + 0.095, F = 0.14, cima = luzEm(...(([p, q]) => [p, ALTO + 0.1, q])(ponto(m, 0.004)), n);
        const bloco = (s0, f0, s1, f1, k) => pano('pedra', 1, 1, (s, t) => { const [p, q] = ponto(s0 + (s1 - s0) * s, f0 + (f1 - f0) * s); return [p, ALTO + AMEIA * (1 - t), q]; }, (s, t, p) => [(U0(p) + (f0 + (f1 - f0) * s) / PEDRA), V0(p)], () => escala(cima, k));
        bloco(m0, 0, m1, 0, 1); bloco(m0, -F, m0, 0, 0.8); bloco(m1, 0, m1, -F, 0.8); bloco(m0, -F, m1, -F, 0.75);
        for (const s of [m0, m1]) pano('tinta', 1, 1, (u, t) => { const [p, q] = ponto(s + (u * 2 - 1) * RISCO, 0.002); return [p, ALTO + AMEIA * (1 - t), q]; }, () => [0.5, 0.5], TINTA);
        pano('tinta', 1, 1, (s, t) => { const [p, q] = ponto(m0 + (m1 - m0) * s, 0.002); return [p, ALTO + AMEIA - t * 2 * RISCO, q]; }, () => [0.5, 0.5], TINTA);
      }
      // contornos a tinta: ao pé da parede, no cimo e nos cantos, nunca entre casas da mesma parede
      for (const y of [0, ALTO - RISCO]) pano('tinta', 1, 1, (s, t) => { const [p, q] = ponto(s, 0.002); return [p, y + 2 * RISCO * (1 - t), q]; }, () => [0.5, 0.5], TINTA);
      const segue = (lado) => livre(x + lado * -b, z + lado * a) && !livre(x + lado * -b + a, z + lado * a + b); // a mesma parede continua na casa ao lado
      for (const [s, lado] of [[0, -1], [1, 1]]) if (!segue(lado)) pano('tinta', 1, 1, (u, t) => { const [p, q] = ponto(s ? 1 - 2 * RISCO * u : 2 * RISCO * u, 0.002); return [p, ALTO * (1 - t), q]; }, () => [0.5, 0.5], TINTA);
    }
  }
  const chamas = []; // as chamas das tochas: a pintura, sempre virada para quem olha (entram em 'vivos')
  // a tocha em 3D, com as cores da própria pintura, que a mostra de lado. Medidas em pontos dessa imagem (207 por 420): 34 = o meio do espelho, que fica na parede; 161 = o meio do copo
  function montaTocha(x, z, d) {
    const [h, y0] = TAMANHO.tocha, { r } = ONDE.tocha, k = h / img.tocha.height, [a, b] = DIR[d], EIXO = 34, SAI = 161 - EIXO, Y = (l) => y0 + h - l * k;
    const cor = (px, py) => [r[0] + px / 2048, r[1] + py / 2048], em = (fora, lado, l) => { const [p, q] = noMeio(x, z, d, fora * k, lado * k); return [p, Y(l), q]; }; // fora: da parede para cá; l: linha da pintura
    const vaivem = (s) => (s < 0.25 ? 4 * s : s < 0.75 ? 2 - 4 * s : 4 * s - 4), ferro = (s, t) => cor(32 + 6 * vaivem(s), 222 + 38 * t); // vaivem: a pintura vai e volta à roda, sem emenda
    const junto = (p, n, claro) => escala(luzEm(p[0], p[1], p[2], n), claro);
    // o espelho, liso na parede: a metade esquerda da pintura e o seu reflexo
    pano('pecas', 2, 4, (s, t) => { const [p, q] = noMeio(x, z, d, 0.004, (s - 0.5) * 64 * k); return [p, Y(104 + 316 * t), q]; }, (s, t) => cor(EIXO - Math.abs(s * 2 - 1) * 32, 104 + 316 * t), (p) => junto(p, [-a, 0, -b], 1.15));
    riscos.push(risco(() => { // sem as volutas, que são pinturas recortadas
    // peças redondas à volta do meio do copo: da linha l0, com raio r0, à linha l1, com raio r1
    const roda = (l0, r0, l1, r1, uv, claro, cima) => pano('tochas', 16, 1, (s, t) => { const R = r0 + (r1 - r0) * t, w = s * 2 * Math.PI; return em(SAI + R * Math.cos(w), R * Math.sin(w), l0 + (l1 - l0) * t); }, uv,
      (p, s) => { const c = Math.cos(s * 2 * Math.PI), e = Math.sin(s * 2 * Math.PI); return junto(p, cima ? [0, 1, 0] : [-a * c - b * e, 0, -b * c + a * e], claro); });
    const COPO = [[119, 33], [150, 32], [172, 25], [234, 18]], madeira = () => cor(165, 204), escuro = () => cor(161, 121);
    for (let i = 1; i < COPO.length; i++) { const [l0, r0] = COPO[i - 1], [l1, r1] = COPO[i]; roda(l0, r0, l1, r1, (s, t) => cor(161 + 0.86 * (r0 + (r1 - r0) * t) * vaivem(s), 130 + ((l0 + (l1 - l0) * t - 119) * 104) / 115), 1.1); }
    roda(119, 33, 119, 27, madeira, 1, true); roda(119, 27, 124, 27, escuro, 0.8); roda(124, 27, 124, 0, escuro, 0.6, true); // a beira e o fundo do copo
    roda(244, 18, 238, 41, ferro, 0.75); roda(238, 41, 233, 41, ferro, 1.1); roda(233, 41, 237, 18, ferro, 1, true); // o prato
    // o braço, maciço, da parede ao copo
    for (const l of [238, 246]) pano('tochas', 2, 1, (s, t) => em(SAI * s, 8 * t - 4, l), ferro, (p) => junto(p, [0, l === 238 ? 1 : -1, 0], l === 238 ? 1 : 0.7));
    for (const e of [-4, 4]) pano('tochas', 2, 1, (s, t) => em(SAI * s, e, 238 + 8 * t), ferro, (p) => junto(p, null, 0.95));
    }));
    // as volutas: a pintura recortada, de perfil para a parede, em cinco folhas para ter grossura. Sem o prato nem o copo pintados
    for (const e of [-3, -1.5, 0, 1.5, 3]) for (const [x0, x1, l0, l1] of [[EIXO, 124, 180, 350], [124, 172, 254, 350]]) pano('tochas', 2, 2, (s, t) => em(x0 + (x1 - x0) * s - EIXO, e, l0 + (l1 - l0) * t), (s, t) => cor(x0 + (x1 - x0) * s, l0 + (l1 - l0) * t), (p) => junto(p, null, 1.15));
    const [p, q] = noMeio(x, z, d, SAI * k), y = Y(118); // a chama, com o pé um nada dentro do copo
    chamas.push({ x: p, z: q, y, w: 45 * k, h: 112 * k, r: [...cor(116, 0), ...cor(206, 112)], cor: escala(luzEm(p, y + 50 * k, q, null), 1.4) });
  }
  for (const [x, z, d, n] of PAREDES) {
    if (n === 'tocha') { montaTocha(x, z, d); continue; }
    const [h, y0] = TAMANHO[n], { r, asp } = ONDE[n], w = h * asp, [a, b] = DIR[d];
    const macico = window.Solidos && { escudo: ['escudo', 350, 380], estandarte: ['bandeira', 223, 700] }[n]; // o nome em solidos.js, e a largura e a altura da pintura
    if (macico) { // na fila das tochas
      const [peca, LARGO, ALTA] = macico, k = h / ALTA, em = (px, l, sai) => { const [p, q] = noMeio(x, z, d, 0.003 + sai * k, (px - LARGO / 2) * k); return [p, y0 + h - l * k, q]; }, vira = ([l, c, f]) => [-b * l - a * f, c, a * l - b * f]; // l: para a direita; c: para cima; f: para fora da parede
      riscos.push(risco(() => Solidos[peca](em, vira, (nu, nv, P, uv, para, claro) => pano('tochas', nu, nv, P, (s, t) => { const [p, q] = uv(s, t); return [r[0] + p / 2048, r[1] + q / 2048]; }, (p, s, t) => escala(luzEm(p[0], p[1], p[2], para(s, t)), claro(s, t)))))); continue;
    }
    pano(n === 'portao_grande' ? 'portao' : 'pecas', 4, 6, (s, t) => { const [p, q] = noMeio(x, z, d, 0.004, (s - 0.5) * w); return [p, y0 + h * (1 - t), q]; }, (s, t) => [r[0] + (r[2] - r[0]) * s, r[1] + (r[3] - r[1]) * t], (p) => luzEm(p[0], p[1], p[2], [-a, 0, -b]));
  }

  const vivos = [...chamas]; // o que está de pé: imagens sempre paralelas ao ecrã. y: a que altura do chão começa, se não estiver pousado
  tex.tochas = tex.pecas;
  function poe(n, x, z, h, luz = 1, extra = {}) { const { r, asp } = ONDE[n], s = { x, z, w: (h * asp) / 2, h, r, cor: escala(luzEm(x, 0.35, z, null), luz), ...extra }; vivos.push(s); const m = Math.max(s.w * 1.15, 0.16); if (s.foge) s.sombra = m; else mancha(x, z, m); return s; } // sombra: a das figuras, que se desfaz com elas
  // o que é maciço (solidos.js): feito uma vez, com a luz de cada sítio, e desenhado na fila do que está de pé
  function solido(s, n, luz, monta) {
    const { r } = ONDE[n]; s.solido = 'solido_' + n + vivos.indexOf(s);
    s.risco = risco(() => monta({ x: s.x, z: s.z, h: s.h }, (nu, nv, P, uv, vira, claro) => pano(s.solido, nu, nv, P, (a, b) => { const [p, q] = uv(a, b); return [r[0] + p / 2048, r[1] + q / 2048]; }, (p, a, b) => escala(luzEm(p[0], p[1], p[2], vira(a, b)), luz * claro(a, b)))));
  }
  for (const [n, x, z, h, olha = 0] of PE) {
    const s = poe(n, x, z, h); if (!window.Solidos) continue;
    if (n === 'coluna') solido(s, n, 1, (o, face) => Solidos.coluna('castelo', o, face));
    if (n === 'braseiro') solido(s, n, 1, Solidos.braseiro);
    if (n === 'lancas') solido(s, n, 1, (o, face) => Solidos.lancas({ ...o, vira: (olha * Math.PI) / 180 }, face));
    if (n === 'armadura') solido(s, n, 1, (o, face) => Solidos.armadura({ ...o, vira: (olha * Math.PI) / 180 }, face));
  }
  if (window.BauChao) { // no fundo do beco, a um canto: do lado contrário à única saída (bau-chao.js)
    tex.bau = textura(await BauChao.folha());
    BAUS.forEach((b, i) => {
      const o = { x: b.x, z: b.y, dir: (DIR.findIndex(([a, c]) => livre(b.x + a, b.y + c)) + 2) % 4 }; mancha(...BauChao.meio(o), 0.2);
      riscosBau[i] = []; for (const aberto of [0, 1]) riscosBau[i][aberto] = risco(() => BauChao.monta({ ...o, aberto }, (nu, nv, P, uv, n, claro) => pano(`bau${i}${aberto}`, nu, nv, P, uv, (p, s, t) => escala(luzEm(p[0], p[1], p[2], n && n(s, t)), LUZ_BAU * claro(s, t)))));
    });
  }
  for (const i of INIMIGOS) { const { x, y, alto, em = [x + 0.5, y + 0.5], foge } = i; i.s = poe('inimigo', em[0], em[1], alto, 0.9, { foge }); }

  { // o céu: uma cúpula (mais de 20 de raio ficava para lá do que a lente mostra), com a imagem duas vezes à volta
    const N = 32, R = 10; pano('ceu', N, 10, (s, t) => { const e = Math.max(-0.12, (1 - t * 1.1) * Math.PI / 2), k = s * 2 * Math.PI; return [Math.cos(e) * Math.sin(k) * R, Math.sin(e) * R, -Math.cos(e) * Math.cos(k) * R]; }, (s, t, p) => [s * 2, Math.min(0.995, 1 - Math.asin(Math.max(0, p[1] / R)) / (Math.PI / 2))], () => [1.04, 0.97, 0.9]);
  }
  const lotes = {}, dePonto = []; {
    let n = 0; for (const k in g) { lotes[k] = [n, g[k].q.length]; n += g[k].q.length; }
    const tudo = new Float32Array(n * F); for (const k in g) { tudo.set(g[k].v, lotes[k][0] * F); for (const q of g[k].q) dePonto.push(q); g[k] = null; }
    gl.bindBuffer(gl.ARRAY_BUFFER, fixo); gl.bufferData(gl.ARRAY_BUFFER, tudo, gl.STATIC_DRAW);
  }
  // ---------- a hora ----------
  let H = null, feita = null; const claridades = new Float32Array(dePonto.length * 2);
  function aHora() { // põe o sol ou a lua no sítio, escolhe as cores e volta a contar as sombras
    if (AJUSTE.hora === feita) return; feita = AJUSTE.hora;
    const h = ((AJUSTE.hora % 24) + 24) % 24, dia = h >= NASCE && h <= POE, volta = dia ? ((h - NASCE) / (POE - NASCE)) * Math.PI : ((((h - POE) + 24) % 24) / (24 - POE + NASCE)) * Math.PI, e = dia ? Math.sin(volta) : -Math.sin(volta);
    const i = Math.max(1, HORAS.findIndex((k) => k.e >= e)), a = HORAS[i - 1], b = HORAS[i], t = Math.max(0, Math.min(1, (e - a.e) / (b.e - a.e))), entre = (p, q) => (Array.isArray(p) ? p.map((v, j) => v + (q[j] - v) * t) : p + (q - p) * t);
    H = Object.fromEntries(Object.keys(a).map((k) => [k, entre(a[k], b[k])]));
    const alto = Math.sin(volta) * (Math.PI / 4); SOL.de = [Math.cos(volta), Math.sin(volta)]; { const m = Math.hypot(...SOL.de); SOL.de = SOL.de.map((v) => v / m); } // nasce a este, passa a sul, põe-se a oeste
    SOL.sobe = Math.max(0.05, Math.tan(alto)); SOL.forca = macio(Math.sin(volta) / 0.2); SOL.astro = [SOL.de[0] * Math.cos(alto), Math.sin(alto), SOL.de[1] * Math.cos(alto)];
    if (!dia) H.sol = LUAR; H.noite = macio((-e - 0.05) / 0.3); H.astro = (dia ? [1, 0.86, 0.6] : [0.5, 0.56, 0.68]).map((v) => v * macio((Math.sin(volta) + 0.02) / 0.1));
    abreRaios();
    const conta = pontos.map((p) => (p.de ? p.e * apanha(p.de) : 0)); dePonto.forEach((p, k) => { claridades[k * 2] = conta[p]; claridades[k * 2 + 1] = pontos[p].e; });
    gl.bindBuffer(gl.ARRAY_BUFFER, luzes); gl.bufferData(gl.ARRAY_BUFFER, claridades, gl.DYNAMIC_DRAW);
    for (const s of vivos) s.cor[4] = s.cor[5] * apanha(s.cor.de);
  }

  // ---------- andar ----------
  const v = new Float32Array((vivos.length + lumes.length) * 6 * Q); // os vértices de cada desenho: sempre a mesma memória
  const eu = { ...INICIO }; // y do mapa = z
  let vim = null, agora = 0, anim = null, segura = null, suja = true, passos = 0, pintado = 0, cena = JOGO, pe = false; // vim: de onde se veio (recua); cena: ninguém manda em quem anda; no jogo começa assim, até tudo estar pronto
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const comeca = (o) => { anim = { t0: anim && anim.fim ? anim.fim : agora, ...o }; if (calmo.matches) anim.dur = 1; };
  function vira(s) { if (!anim || anim.fim) comeca({ dur: 240, gira: s }); }
  function anda(s) {
    if (anim && !anim.fim) return;
    const d = s > 0 ? eu.dir : (eu.dir + 2) % 4, x = eu.x + DIR[d][0], y = eu.y + DIR[d][1];
    if (livre(x, y)) { comeca({ dur: 380, x, y }); window.Sons?.toca('passada', (pe = !pe), SOM.passos); if (++passos === 3) ajuda.hidden = true; return; }
    if (JOGO && s > 0 && d === 0 && eu.x === CHEFE.x && eu.y === CHEFE.y && CHEFE.vencido) return void passaPorta();
    segura = null; comeca({ dur: 140, bate: s });
  }
  function avanca() {
    if (!anim) return;
    suja = true;
    if (agora - anim.t0 < anim.dur) return;
    const a = anim;
    if (a.gira) eu.dir = (eu.dir + a.gira + 4) % 4;
    if ('x' in a) { vim = { ...eu }; eu.x = a.x; eu.y = a.y; } if ('x' in a && !a.recua) { const b = BAUS.find((b) => b.x === a.x && b.y === a.y); if (JOGO) { const i = INIMIGOS.find((i) => i.x === a.x && i.y === a.y); if (b) abreBau(b); else if (i) encontra(i); } else if (b && !b.aberto && perto) encontraBau(b); }
    if (JOGO && !cena) guarda();
    anim = { fim: agora - (a.t0 + a.dur) < 60 ? a.t0 + a.dur : agora }; // com a tecla premida o passo seguinte não soluça
    if (segura) segura();
    if (anim.fim) anim = null;
  }

  // ---------- os baús das páginas de experiências, sem prémio; os do jogo estão em abreBau ----------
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
    await pede('Há um baú encostado à muralha.', 'Abrir');
    botao.hidden = true; som('bauAbre', SOM.bauAbre); await espera(250);
    if (!calmo.matches) for (let q = 1; q < 23; q++) { mostra(q); await espera(1250 / 23); }
    mostra(23); som('vitoria', SOM.vitoria); b.aberto = true; suja = true;
    await pede(`Tesouro ${BAUS.filter((k) => k.aberto).length} de ${BAUS.length}.`, 'Continuar');
    perto.hidden = true; document.body.classList.remove('bau-perto'); cena = false;
  }

  // ---------- o jogo: baús, quem se encontra, o que se guarda ----------
  // Tudo como em porto.js e floresta.js, que explicam as regras. Os duelos são os da quinta etapa da campanha, A História (4, a contar do 0), com casas minadas e números iguais; k = o duelo (3 = chefe). A mão e o prémio de cada um estão em INIMIGOS; os guardas não os têm: jogam com mãos à sorte e dão uma carta à escolha entre três
  // Falas: rascunhos, por aprovar. primeira e desforra = o que diz no botão "Falar", cada fala uma só vez; perdeu, à vez, e empate = quando quem joga não ganha
  // busto: a figura do peito para cima, em Evento. Os dois guardas ainda não têm a sua: usa-se o vulto (prepara; utilizador, 29/12/2026)
  const ENCONTROS = {
    guarda1: {
      nome: 'Guarda', busto: 'bustoGuardaCastelo1', k: 0,
      chega: 'Uma figura sai da sombra da muralha.',
      falas: [['Alto! Daqui ninguém passa sem ordem de D. Afonso Henriques.', '!']],
      desafio: 'Não trazes ordem nenhuma, pois não? Trazes cartas. Também serve. Joga!',
      perdeu: ['Esta muralha aguentou cercos inteiros. Tu nem chegaste a arranhá-la.', 'Volta quando souberes jogar. Ou não voltes, que eu durmo melhor.'], empate: 'Empate. Ordens são ordens: quem empata fica do lado de fora.',
      perde: ['Passa. Se alguém perguntar, eu estava a olhar para o outro lado.', 'Se vens pela carta do rei, ele está lá ao fundo, em frente da porta grande. A mãe dele também tem uma, e vais dar com ela primeiro.'],
      primeira: ['Fico aqui a noite toda, a guardar uma porta que nunca vi aberta. Não pergunto. Pagam-me para não perguntar.', 'Os tambores tocam todas as noites. Não é para a guerra. É para ninguém adormecer.'],
      desforra: ['O outro guarda diz que também perdeu. Assim já não fico mal visto sozinho.'],
    },
    guarda2: {
      nome: 'Guarda', busto: 'bustoGuardaCastelo2', k: 1,
      chega: 'Outra figura espera-te no meio do corredor. Já sabia que vinhas.',
      falas: [['Passaste pelo meu colega? Ele adormece em pé. Eu não.']],
      desafio: 'Mais dez passos e davas com a mãe do rei. Acredita, estou a fazer-te um favor. Joga!',
      perdeu: ['Nem precisei de pousar a lança.', 'Já vi portas fechadas com mais imaginação do que tu.'], empate: 'Empate. Nem eu te prendo, nem tu passas. Vamos ficar aqui até de manhã?',
      perde: ['Está bem, avança. Mas a D. Teresa não te vai receber com a minha simpatia.', 'E não penses que o rei guarda a porta por causa de ladrões. A última pessoa que passou por ela nunca mais voltou.'],
      primeira: ['O rei quase não dorme. Fica em frente da porta, de espada na mão, a olhar para ela.', 'Dizem que ele tem medo de alguma coisa. Eu cá não digo nada.'],
      desforra: ['Voltaste? O meu colega ganhou a aposta. Eu disse que não tinhas coragem.'],
    },
    teresa: {
      nome: 'D. Teresa', busto: 'bustoTeresa', k: 2,
      chega: 'Uma mulher de manto comprido vira-se devagar para ti.',
      falas: [['Eu assinava como rainha muito antes de o meu filho pensar em ser rei. Não te esqueças disso quando falares comigo.']],
      desafio: 'Perdi um condado para o meu próprio filho. Não vou perder mais nada esta noite. Joga!',
      perdeu: ['Em São Mamede, ao menos, perdi contra um exército. Tu perdeste contra cinco cartas.', 'O meu filho também era teimoso. Mas ele ganhava.'], empate: 'Empate. Nem eu fico com o condado, nem tu com a coroa.',
      perde: ['Mais uma batalha perdida. Já devia estar habituada. Leva a minha carta e vai ter com o meu filho.', 'Ele guarda a porta, e a carta prende-o a ela. Se lha ganhares, talvez finalmente consiga dormir.'],
      primeira: ['Falam sempre da mãe que perdeu a batalha. Nunca falam dos anos em que governei sozinha.', 'O Afonso não me deixa chegar perto daquela porta. Diz que é para meu bem. Foi o que eu lhe dizia em pequeno.'],
      desforra: ['Se o vires, diz-lhe que durma. Não digas que fui eu que mandei.'],
    },
    afonso: {
      nome: 'D. Afonso Henriques', busto: 'bustoAfonso', k: 3, dir: 0, abre: 'A porta grande está aberta.',
      chega: 'À frente da porta grande, alguém espera-te de espada na mão.',
      falas: [['Fiz um reino com a espada, terra a terra, castelo a castelo. Para chegares até mim, tiveste de passar pelos meus.', '!']],
      desafio: 'Nem a minha própria mãe me impediu de ser rei. Pensas que um punhado de cartas me vai deter?',
      perdeu: ['Um reino não se ganha com sorte. E tu nem sorte trouxeste.', 'Volta para trás, enquanto a porta está fechada. É o melhor conselho que te posso dar.'], empate: 'Empate. A porta continua fechada. Por mim, está bem assim.',
      perde: ['Venceste-me com honra. Leva a minha carta. Eu não guardava um reino. Guardava uma porta.', 'Atrás dela há uma esfera que te leva ao Adamastor. O último a usá-la foi um rei. Nunca mais voltou.', 'Se mesmo assim queres ir, já não te posso impedir. O fim do mar chama por ti.'],
      primeira: ['Toda a gente me pergunta como se faz um reino. Ninguém me pergunta o que se faz para o manter a dormir em paz.', 'Um homem de chapéu e óculos já me pediu que abrisse esta porta. Pediu com muito bons modos. Disse-lhe que não com os mesmos.'],
      desforra: ['Já não tenho a carta, mas continuo aqui. É o costume.'],
    },
  };
  // onde = 'castelo' no jogo guardado: está-se cá. Aberta de outra maneira, ou num salto do dev.js, a página usa um baralho de experiência e não guarda nada. trazido = o jogo como veio do porto. Chega-se na caravela do Vasco (zarpa, em porto.js), e de cá não se volta (utilizador)
  const PAGINA_CIDADE = document.documentElement.dataset.cidade; let trazido = null; const ouvidas = {};
  const estado = (ganhou) => ({ ...trazido, onde: 'castelo', ouvidas, cena: Cena.estado(), castelo: { eu, vencidos: INIMIGOS.filter((i) => i.vencido || i === ganhou).map((i) => i.quem), abertos: BAUS.flatMap((b, n) => (b.aberto ? [n] : [])) } });
  function guarda(ganhou) { if (trazido) Guarda.poe(estado(ganhou)); }
  function repoe({ eu: onde, vencidos = [], abertos = [] } = {}) {
    if (onde && [onde.x, onde.y, onde.dir].every(Number.isInteger) && DIR[onde.dir] && livre(onde.x, onde.y)) Object.assign(eu, { x: onde.x, y: onde.y, dir: onde.dir });
    for (const i of INIMIGOS) i.vencido = vencidos.includes(i.quem);
    for (const n of abertos) if (BAUS[n]) BAUS[n].aberto = true;
    suja = true;
  }
  const entraCena = () => { cena = true; larga(); ajuda.hidden = true; document.body.classList.add('cena'); };
  const saiCena = async () => { await Cena.cala(); cena = false; suja = true; document.body.classList.remove('cena'); guarda(); };
  // a porta grande, atrás de D. Afonso Henriques: vencido ele, dá para o começo da biblioteca (utilizador, 29/12/2026)
  const CHEFE = INIMIGOS[INIMIGOS.length - 1];
  async function passaPorta() {
    entraCena(); Sons.toca('portao'); comeca({ dur: 1e6, porta: true }); await espera(500);
    negro.style.transition = 'opacity .6s'; negro.classList.remove('abre'); await espera(700);
    Guarda.vai('biblioteca.html', trazido && { ...estado(), onde: 'biblioteca', biblioteca: { ...trazido.biblioteca, eu: null } }, 'biblioteca'); // eu: null = começa-se lá à entrada
  }
  async function abreBau(b) {
    entraCena();
    if (b.aberto) await Cena.fala('', 'O baú está vazio.');
    else {
      document.body.classList.add('bau-perto'); Cena.mostraBau();
      await Cena.fala('', 'Há um baú encostado à muralha.', { escolhas: ['Abrir'] });
      await Cena.bauCarta(b.estrelas); await Cena.fala('', 'Recebeste uma carta.');
      b.aberto = true;
    }
    document.body.classList.remove('bau-perto'); await saiCena();
  }
  // o vulto de quem fala some-se quando aparece a figura dele, e volta quando a conversa acaba, como no porto
  const esconde = (s, fora) => { if (s && !!s.esbate?.fora !== fora) { s.esbate = { t0: agora, fora }; suja = true; } };
  const quantoVe = ({ esbate }) => { if (!esbate) return 1; const k = Math.max(0, Math.min(1, (agora - esbate.t0) / 300)); if (k < 1) suja = true; return esbate.fora ? 1 - k : k; };
  // quem sai sem ter ganho dá um passo para trás, para a casa de onde veio: o adversário continua a tapar o caminho
  async function recua() {
    if (!vim) return;
    window.Sons?.toca('passada', (pe = !pe), SOM.passos); anim = null; comeca({ dur: 380, x: vim.x, y: vim.y, recua: true });
    while (anim && !anim.fim) await espera(30);
  }
  async function encontra(i) {
    const o = ENCONTROS[i.quem], diz = (t, mais) => { esconde(i.s, true); return Cena.fala(o.nome, t, { busto: Evento[o.busto], ...mais }); }, saiu = 'castelo saiu ' + i.quem, novo = !i.vencido && !ouvidas[saiu]; // saiu, em ouvidas: já se saiu sem lhe ganhar; não repete a conversa
    entraCena();
    if ('dir' in o) while (eu.dir !== o.dir) { if (!anim) vira((o.dir - eu.dir + 4) % 4 === 1 ? 1 : -1); await espera(30); }
    const conversa = async (texto, antes, depois, vez) => { // como em floresta.js: devolve o número da resposta, sem contar com o "Falar"
      const falas = o[vez] || [], chave = 'castelo ' + i.quem + ' ' + vez;
      for (;;) {
        const n = ouvidas[chave] || 0, ha = n < falas.length, r = await diz(texto, { escolhas: [...antes, ...(ha ? ['Falar'] : []), ...depois] });
        if (!ha || r < antes.length) return r;
        if (r > antes.length) return r - 1;
        ouvidas[chave] = n + 1; texto = falas[n];
      }
    };
    let aceita = true;
    if (novo) {
      await Cena.fala('', o.chega, { segue: true }); await Cena.espera(900);
      for (const [t, sinal] of o.falas) await diz(t, { sinal });
      await conversa(o.desafio, ['Continuar'], [], 'primeira');
    } else aceita = (await conversa('Queres desafiar-me de novo?', ['Iniciar duelo'], ['Agora não'], i.vencido ? 'desforra' : '')) === 0;
    for (let n = 0; aceita;) { // derrota ou empate: troça de quem joga, que tenta novamente ou sai
      const fim = await Cena.duelo(4, o.k, i.premio, true, i.mao, true); if (fim === 'win') { guarda(i); break; } // ganho, fica logo guardado
      if (i.vencido) guarda();
      aceita = (await diz(fim === 'draw' ? o.empate : o.perdeu[n++ % o.perdeu.length], { escolhas: ['Tentar novamente', 'Agora não'] })) === 0;
    }
    if (aceita) { const [t, ...mais] = [].concat(o.perde); await diz(t); if (!i.vencido) for (const m of mais) await diz(m); await Cena.sai(); if (o.abre && !i.vencido) { Sons.toca('trancada'); await Cena.fala('', o.abre); } i.vencido = true; }
    else if (!i.vencido) { ouvidas[saiu] = 1; await Cena.cala(); await recua(); }
    esconde(i.s, false); await saiCena();
  }
  async function prepara() { // o ecrã fica preto até estar tudo lido e o som a correr, como em corredores.js
    const s = Guarda.le(); let cartas;
    if (s?.onde === 'castelo') {
      cartas = Cena.repoe(s.cena); if (!cartas) { Guarda.vai(PAGINA_CIDADE, { ...s, onde: undefined }); return false; } // cartas que não se aproveitam: a cidade sabe o que fazer
      trazido = s; Object.assign(ouvidas, s.ouvidas); repoe(s.castelo);
    } else { cartas = Cena.baralho(); Cena.devColecao(cartas, 16, 2800); } // mais ou menos o baralho de quem acabou o porto
    const vulto = tela(560, 480, (c) => c.drawImage(img.inimigo, 0, 0, 140, 120, 0, 0, 560, 480)).toDataURL(); for (const { busto } of Object.values(ENCONTROS)) Evento[busto] = Evento[busto] || vulto;
    window.CASTELO = { poe: repoe }; dispatchEvent(new Event('castelo')); // só para dev.js
    await Promise.all([Sons.prepara(Object.keys(AMBIENTE), false).catch(() => {}), Cena.prepara(cartas)]);
    // o navegador só deixa tocar som depois de um toque: se o tiver travado, pede-se um
    if (Sons.ac && Sons.ac.state !== 'running') await new Promise((pronto) => {
      const TOQUES = ['pointerup', 'touchend', 'click', 'keydown'], acorda = () => Voz.acorda();
      const ve = () => { if (Sons.ac.state !== 'running') return; Sons.ac.removeEventListener('statechange', ve); for (const t of TOQUES) removeEventListener(t, acorda, true); negro.textContent = ''; pronto(); };
      Sons.ac.addEventListener('statechange', ve); for (const t of TOQUES) addEventListener(t, acorda, true);
      negro.innerHTML = '<p>Toca para começar</p>'; ve();
    });
    if (window.Livro) Livro.prepara({
      aqui: () => 'castelo', acabou: () => !!trazido?.cais?.adamastor, marca(m) { trazido.mapa = m; }, estado: () => trazido && estado(), livre: () => !cena && (!anim || !!anim.fim),
      ocupa(sim) { cena = sim; if (sim) { anim = null; larga(); ajuda.hidden = true; } document.body.classList.toggle('cena', sim); suja = true; if (!sim) { ajuda.hidden = passos > 2; guarda(); } },
    }); // o livro do mapa (livro.js)
    cena = false; negro.classList.add('abre'); guarda(); window.Livro?.chega(); return true;
  }

  // quanto se vê do que está de pé, a f passos à frente da vista e a 'fora' para o lado. A vista fica RECUO atrás de quem anda: o que calha entre as duas, mesmo a meio, some-se de todo, para não a tapar quando se anda para trás ou se vira
  const mostra = (f, fora, [a, b] = SOME) => { const meio = 1 - macio((fora - 0.24) / 0.12), a1 = a + (Math.max(a, 0.36) - a) * meio, b1 = b + (Math.max(b, 0.5) - b) * meio; return macio((f - a1) / (b1 - a1)); };
  const forcaDe = (s, f, ox, oz, dx, dz) => mostra(f, Math.abs((s.z - oz) * dx - (s.x - ox) * dz)) * quantoVe(s) * (s.foge ? macio((Math.hypot(s.x - ox, s.z - oz) - s.foge[0]) / s.foge[1]) : 1); // quanto se vê de cada coisa de pé; a sombra das figuras usa a mesma
  function desenha() {
    const dpr = Math.min(1.5, devicePixelRatio || 1), w = Math.max(1, Math.round(cv.clientWidth * dpr)), h = Math.max(1, Math.round(cv.clientHeight * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; suja = true; }
    if (!suja && (calmo.matches || agora - pintado < (AJUSTE.chuva ? 32 : 80))) return; // parado, só mexem as chamas e a chuva
    suja = false; pintado = agora;
    let a = (eu.dir * Math.PI) / 2, px = eu.x + 0.5, pz = eu.y + 0.5, rec = RECUO, alto = OLHO;
    if (anim) {
      const t = Math.max(0, Math.min(1, (agora - anim.t0) / anim.dur));
      if (anim.gira) a += (anim.gira * t * Math.PI) / 2;
      if ('x' in anim) { px += (anim.x - eu.x) * t; pz += (anim.y - eu.y) * t; alto += Math.sin(t * Math.PI) * 0.008; }
      if (anim.porta) rec -= 0.6 * macio((agora - anim.t0) / 1100); // chega-se à porta
      if (anim.bate) rec -= Math.sin(t * Math.PI) * (anim.bate > 0 ? 0.06 : 0.03); // de costas também se é empurrado para a frente: mais para trás, a vista entrava no que está na parede
    }
    poeBussola?.(a);
    const dx = Math.sin(a), dz = -Math.cos(a), asp = w / h, tv = Math.min(Math.max(0.56, 0.6 / asp), 1.35 / Math.min(asp, 2.4)), lado = tv * asp, ox = px - dx * rec, oz = pz - dz * rec;
    aHora(); const { chuva } = AJUSTE, tapa = Math.min(1, chuva * 1.6), nevoa = H.nevoa.map((k, i) => k + (NEVOA_CHUVA[i] * H.claro - k) * tapa), ar = AR * AJUSTE.nevoa + 0.05 * chuva; // tapa: quanto as nuvens da chuva escondem o sol e o céu
    gl.viewport(0, 0, w, h); gl.depthMask(true); gl.useProgram(PROG); gl.clearColor(...nevoa, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(U.rodar, dx, dz, -dz, dx); gl.uniform2f(U.lente, 1 / lado, 1 / tv);
    gl.uniform3fv(U.nevoa, nevoa); gl.uniform1f(U.chuva, tapa * 0.9); gl.uniform1f(U.veu, 1 - Math.exp(-Math.max(0, ar - 0.03) * 9)); gl.uniform1f(U.luz, AJUSTE.luz); gl.uniform3fv(U.corSol, H.sol.map((k) => k * SOL.forca * AJUSTE.sol * (1 - 0.9 * tapa)));
    gl.uniform3fv(U.corCeu, H.ceu); gl.uniform3fv(U.tom, H.tom); gl.uniform3fv(U.cinza, [0.6, 0.62, 0.66].map((k) => k * H.claro)); gl.uniform3fv(U.astro, SOL.astro); gl.uniform3fv(U.corAstro, H.astro); gl.uniform1f(U.fogo, H.fogo); gl.uniform1f(U.noite, H.noite);
    gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tex.pedra);
    gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex.ceu); gl.activeTexture(gl.TEXTURE0);
    const relevo = (n) => { gl.uniform1f(U.fundo, n && AJUSTE.relevo && podeRelevo ? FUNDO[n] : 0); gl.uniform1f(U.vaos, n === 'pecas' ? 1 : 0); if (n) { gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex['alt_' + n]); gl.activeTexture(gl.TEXTURE0); } };
    const lote = (n) => { gl.bindTexture(gl.TEXTURE_2D, tex[n]); gl.drawArrays(gl.TRIANGLES, ...lotes[n]); };
    usaFixo(); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); relevo(); gl.uniform1f(U.eCeu, 1); gl.uniform3f(U.olho, 0, 0, 0); lote('ceu'); gl.uniform1f(U.eCeu, 0); // o céu anda com quem olha
    gl.enable(gl.DEPTH_TEST); gl.uniform1f(U.ar, ar); gl.uniform3f(U.olho, ox, alto, oz); gl.uniform1f(U.musgo, AJUSTE.musgo); gl.uniform1f(U.noChao, 0); lote('pedra'); gl.uniform1f(U.luz, AJUSTE.luz * (1 - 0.28 * tapa)); gl.uniform1f(U.noChao, 1); relevo('laje'); lote('laje'); relevo(); gl.uniform1f(U.musgo, 0); gl.uniform1f(U.luz, AJUSTE.luz); // molhadas, as lajes escurecem
    if (tex.bau) { gl.bindTexture(gl.TEXTURE_2D, tex.bau); BAUS.forEach((b, i) => gl.drawArrays(gl.TRIANGLES, ...lotes[`bau${i}${b.aberto ? 1 : 0}`])); }
    // o que está colado às paredes e ao chão
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL);
    for (const n of ['tinta', 'mancha']) lote(n);
    // a sombra de cada figura: desfaz-se e volta com ela, na mesma conta (forcaDe), para nunca ficar sozinha no chão
    const sombras = vivos.flatMap((s) => {
      const f = (s.x - ox) * dx + (s.z - oz) * dz, k = s.sombra && f > SOME[0] ? forcaDe(s, f, ox, oz, dx, dz) : 0; if (k < 0.004) return [];
      return [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]].flatMap(([a, b]) => [s.x + (a * 2 - 1) * s.sombra, 0.004, s.z + (b * 2 - 1) * s.sombra, a, b, 0, 0, 0, 0.75 * k, 0, 1.7]);
    });
    if (sombras.length) { usaMovel(); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(sombras), gl.DYNAMIC_DRAW); gl.bindTexture(gl.TEXTURE_2D, tex.mancha); gl.drawArrays(gl.TRIANGLES, 0, sombras.length / Q); usaFixo(); }
    for (const n of ['pecas', 'portao']) { relevo(n); lote(n); } relevo();
    gl.disable(gl.POLYGON_OFFSET_FILL);
    gl.depthMask(true); lote('tochas'); gl.depthMask(false); const vista = { olho: [ox, alto, oz], rodar: [dx, dz, -dz, dx], lente: [1 / lado, 1 / tv], nevoa, ar, fundura: 1.002 }; Tinta?.risca([...riscos, ...BAUS.map((b, i) => riscosBau[i]?.[b.aberto ? 1 : 0])], vista); // e os escudos e as bandeiras; em 3D: tapam-se a si próprias e tapam o pé da chama
    // o que está de pé, do mais longe para o mais perto
    let q0 = 0; const ponto = (x, y, z, s, t, c, k) => { v[q0] = x; v[q0 + 1] = y; v[q0 + 2] = z; v[q0 + 3] = s; v[q0 + 4] = t; v[q0 + 5] = c[0]; v[q0 + 6] = c[1]; v[q0 + 7] = c[2]; v[q0 + 8] = k; v[q0 + 9] = c[4] ?? 0; v[q0 + 10] = c[5] ?? 0; q0 += Q; };
    const chapa = (x, y0, y1, z, m, r, c, k) => { const ax = x + dz * m, az = z - dx * m, bx = x - dz * m, bz = z + dx * m; ponto(ax, y1, az, r[0], r[1], c, k); ponto(bx, y1, bz, r[2], r[1], c, k); ponto(bx, y0, bz, r[2], r[3], c, k); ponto(ax, y1, az, r[0], r[1], c, k); ponto(bx, y0, bz, r[2], r[3], c, k); ponto(ax, y0, az, r[0], r[3], c, k); };
    // os clarões das chamas vão na mesma fila: quem está à frente de uma tocha tapa-lhe o clarão
    for (const s of vivos) s.f = (s.x - ox) * dx + (s.z - oz) * dz;
    for (const l of lumes) l.f = (l[0] - ox) * dx + (l[2] - oz) * dz - 0.02;
    const fila = [...vivos, ...lumes].sort((p, q) => q.f - p.f), partes = []; // partes: [clarão?, primeiro vértice, quantos]
    for (const s of fila) {
      const antes = q0 / Q, clarao = Array.isArray(s);
      if (clarao) {
        if (s.f <= 0.2) continue;
        // o clarão não se corta na parede onde a tocha está; em vez disso apaga-se quando a chama deixa de se ver
        const [x, y, z] = s, i = lumes.indexOf(s), k = calmo.matches ? 1 : 1 + 0.1 * Math.sin(agora / 90 + i * 2.1) + 0.07 * Math.sin(agora / 41 + i * 5.3), m = 0.3 * k;
        let ve = 0; for (const o of [-0.1, -0.05, 0, 0.05, 0.1]) if (vesse(x, z, ox - dz * o, oz + dx * o)) ve += 0.2;
        if (ve) chapa(x, y - m, y + m, z, m, [0, 0, 1, 1], [1, 1, 1], 0.42 * k * ve * macio((s.f - 0.2) / 0.4));
      } else {
        if (s.f <= SOME[0]) continue;
        const some = forcaDe(s, s.f, ox, oz, dx, dz);
        if (some > 0.004 && s.solido) partes.push([s.solido, some, s.risco]); else if (some > 0.004) chapa(s.x, s.y ?? -s.h * 0.01, (s.y ?? -s.h * 0.01) + s.h, s.z, s.w, s.r, s.cor, some);
      }
      const n = q0 / Q - antes, u = partes[partes.length - 1]; if (n) { if (u && u[0] === clarao) u[2] += n; else partes.push([clarao, antes, n]); }
    }
    if (partes.length) {
      usaMovel(); gl.bufferData(gl.ARRAY_BUFFER, v.subarray(0, q0), gl.DYNAMIC_DRAW);
      for (const [clarao, de, n] of partes) { // o clarão soma-se ao que está por trás
        if (typeof clarao === 'string') { // maciço; de = quanto se vê. A meio de se desfazer, primeiro só a fundura, para não se verem as costas através da frente
          gl.uniform1f(U.ar, ar); gl.uniform1f(U.luz, AJUSTE.luz); gl.uniform1f(U.fogo, H.fogo); gl.enable(gl.DEPTH_TEST); gl.depthMask(true); usaFixo(); gl.bindTexture(gl.TEXTURE_2D, tex.pecas);
          if (de < 0.996) { gl.colorMask(false, false, false, false); gl.drawArrays(gl.TRIANGLES, ...lotes[clarao]); gl.colorMask(true, true, true, true); gl.depthFunc(gl.LEQUAL); gl.blendColor(0, 0, 0, de); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); } else gl.disable(gl.BLEND);
          gl.drawArrays(gl.TRIANGLES, ...lotes[clarao]); gl.enable(gl.BLEND); gl.depthFunc(gl.LESS); gl.depthMask(false); if (n) Tinta.risca([n], vista, de); usaMovel(); continue;
        }
        gl.uniform1f(U.ar, clarao ? 0 : ar); gl.uniform1f(U.luz, clarao ? 1 : AJUSTE.luz); gl.uniform1f(U.fogo, clarao ? 1 : H.fogo);
        gl.blendFunc(gl.SRC_ALPHA, clarao ? gl.ONE : gl.ONE_MINUS_SRC_ALPHA); if (clarao) gl.disable(gl.DEPTH_TEST); else gl.enable(gl.DEPTH_TEST);
        gl.bindTexture(gl.TEXTURE_2D, clarao ? tex.brilho : tex.pecas); gl.drawArrays(gl.TRIANGLES, de, n);
      }
      gl.enable(gl.DEPTH_TEST); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
    }
    if (chuva) {
      gl.useProgram(CAI); gl.uniform3f(UC.olho, ox, alto, oz); gl.uniform4f(UC.rodar, dx, dz, -dz, dx); gl.uniform2f(UC.lente, 1 / lado, 1 / tv); gl.uniform3fv(UC.nevoa, nevoa.map((k) => Math.min(1, k * 1.45))); gl.uniform1f(UC.ar, ar); gl.uniform1f(UC.tempo, calmo.matches ? 3.3 : (agora / 1000) % 1800);
      gl.bindBuffer(gl.ARRAY_BUFFER, gotas); for (const l of [2, 3]) gl.disableVertexAttribArray(l); for (const l of [0, 1]) gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, l * 16);
      gl.drawArrays(gl.TRIANGLES, 0, Math.round(RISCOS * chuva) * 6); for (const [de, n] of [[RISCOS, RISCOS], [2 * RISCOS, RISCOS / 2]]) gl.drawArrays(gl.TRIANGLES, de * 6, Math.round(n * chuva) * 6);
      gl.useProgram(PROG);
    }
    const nome = ['Norte', 'Este', 'Sul', 'Oeste'][(eu.dir - INICIO.dir + 4) % 4]; if (rumo.textContent !== nome) rumo.textContent = nome;
  }

  // ---------- comandos (iguais aos da floresta) ----------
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
  window.EXPERIMENTA?.({ // só em castelo-luz.html e castelo-sons.html; no jogo não existe
    AMBIENTE, SOM, som, AJUSTE, muda(o) { Object.assign(AJUSTE, o); suja = true; }, vai(x, y, dir) { Object.assign(eu, { x, y, dir }); anim = null; suja = true; },
    async pisa(n) { // troca o chão por um dos de castelo-chaos.js; sem nome, volta ao da página
      const [a, b] = n ? await Promise.all([Chaos[n], Chaos[n + '_alto']].map(async (u) => { const i = new Image(); i.src = u; await i.decode(); return i; })) : [img.laje, img.laje_alto];
      gl.deleteTexture(tex.laje); gl.deleteTexture(tex.alt_laje); tex.laje = textura(a, true, true); tex.alt_laje = altura(b, true); suja = true;
    },
  });
  const quadro = (t) => { agora = t; requestAnimationFrame(quadro); if (JOGO && Cena.tapada()) return Sons.ambiente(0, 0, null); // no duelo o castelo não se vê nem se ouve
    window.Sons?.ambiente(0, 0, AMBIENTE); avanca(); desenha(); };
  requestAnimationFrame(quadro);
})();
