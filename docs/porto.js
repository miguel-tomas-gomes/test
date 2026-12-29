// Porto: um labirinto de cais de madeira sobre o mar, de manhã. Não há paredes: entre os caminhos é água. Anda-se como na floresta e no castelo (castelo.js).
// As peças vêm de porto-pecas.js (pecas/cortar-porto.py); os vultos, de floresta-vultos.js.
// O sítio está todo em MAPA; x cresce para este, z para sul, uma letra = 1 passo.
// Em porto.html é o jogo: encontros, baús com prémio e jogo guardado (JOGO). As páginas de experiências (porto-luz, porto-agua, adamastor) correm este mesmo ficheiro sem nada disso.
(async function () {
  // . cais, anda-se   ~ mar
  // começa-se a nordeste, virado para oeste: um anel à volta da água, quatro becos e, no fim, um cais comprido a direito para sul, até à nau
  const MAPA = [
    '~~~~~~~~~~~~~~~.~',
    '~~~~~~..~~......~',
    '~~~~~~~.~~.~~.~.~',
    '~~~~~......~~.~~~',
    '~~~~~.~~~~......~',
    '~~~...~~.~~~~~~~~',
    '~~~~~.~~.~~~~~~~~',
    '~~~~~.......~~~~~',
    '~~~~~~~~~~~.~~~~~',
    '~~~~~~~~~~~.~~~~~',
    '~~~~~~~~~~~.~~~~~',
    '~~~~~~~~~~~.~~~~~',
    '~~~~~~~~~~...~~~~',
    '~~~~~~~~~~...~~~~',
    '~~~~~~~~~~~~~~~~~',
  ];
  const INICIO = { x: 15, y: 1, dir: 3 }; // dir: 0 norte, 1 este, 2 sul, 3 oeste. É o meio de um cais largo à porta da cidade: por trás está a muralha, com o portão que dá para a Viela (volta)
  // a cidade: um bairro cercado, a sair da água a este dos cais (muralha.js). x: a face com o portão; z: de onde a onde; alto: da muralha, das torres do portão e das dos cantos; portao: altura dele, maior do que os das ruas, à medida do porto
  const CIDADE = window.Muralha && Pecas.muralha ? { x: 16, z: [-5, 7], alto: 2.3, torres: 3, cantos: 2.75, portao: 1.5 } : null; // sem as peças (na cena do Adamastor) não há cidade
  const P3 = CIDADE && window.Portao3D; // o portão maciço (portao-3d.js), o mesmo das ruas e da floresta. Sem esse ficheiro fica o antigo, liso
  // a terra no horizonte, a este: sai de trás da cidade e chega à torre onde a muralha acaba. A oeste e a sul é mar aberto
  // COSTA: a beira da água, de norte para sul; nas duas pontas a terra baixa até ao mar. ENCOSTA: quanto cada degrau fica para lá da beira, a que altura, e a altura das árvores nele (0 = sem árvores)
  const TERRA = CIDADE && Pecas.pinheiro_alto; // as peças vêm de horizonte-pecas.js (pecas/horizonte.py)
  const COSTA = [[8, -40], [18, -35], [28, -26], [35, -14], [36, -3], [36, 6], [40, 11], [46, 15], [54, 21], [60, 32], [60, 46], [54, 58], [46, 66]];
  const ENCOSTA = [[0, -0.4, 0], [1.2, -0.12, 0], [4, 0.5, 2.3], [9, 1.7, 2.6], [17, 3.8, 2.7], [28, 6.2, 2.8]];
  // um ao fundo de cada beco, a 7, 13, 16 e 21 passos do começo. estrelas = dá uma carta desse valor, das que ainda não se têm; escudos = dá esses. Um pouco acima da floresta (2, 300 escudos, 2 e 3)
  const BAUS = [{ x: 15, y: 4, estrelas: 3 }, { x: 6, y: 1, escudos: 500 }, { x: 3, y: 5, estrelas: 3 }, { x: 8, y: 5, estrelas: 4 }];
  // os quatro duelos, os da etapa O Mar (3, a contar do 0): Gil Eanes, Pedro Álvares Cabral, Bartolomeu Dias e, chefe, Vasco da Gama, em casas por onde se passa sempre. Ao longe são vultos, que se desfazem ao chegar; as falas estão em ENCONTROS
  // quem, mao e premio: com quem se joga, as suas cinco cartas (as estrelas somadas são as do jogo) e a carta que dá, que só se ganha a essa pessoa e que mais ninguém tem depois (utilizador, 28/12/2026)
  // x, y: a casa onde se dá o encontro; em: onde está o vulto, se não for no meio dela; foge: a que distância se desfaz e em quanto
  // window.PALCO (adamastor.js): outra gente no lugar desta, e quem anda é a página, não as teclas daqui. semSombra: sem a mancha no chão, para quem aparece e desaparece
  const INIMIGOS = window.PALCO?.inimigos || [
    { quem: 'eanes', premio: 'eanes', mao: ['eanes', 'nau', 'moliceiro', 'astrolabio_1', 'andorinha_1'], x: 9, y: 3, alto: 0.5, foge: [0.45, 0.5] },
    { quem: 'cabral', premio: 'cabral', mao: ['cabral', 'nau', 'armilar', 'moliceiro', 'astrolabio_1'], x: 6, y: 7, alto: 0.5, foge: [0.45, 0.5] },
    { quem: 'bartolomeu', premio: 'bartolomeu', mao: ['bartolomeu', 'belem', 'nau', 'armilar', 'moliceiro'], x: 11, y: 8, alto: 0.56, foge: [0.45, 0.5] },
    { quem: 'vasco', premio: 'vasco', mao: ['vasco', 'infante', 'magalhaes', 'belem', 'nau'], x: 11, y: 13, alto: 0.66, em: [11.5, 13.6], foge: [0.3, 0.4] },
  ];
  // as caravelas, três a navegar ao longe e a do Vasco atracada ao pé, maciças (ver 'caravela'). h: altura; fundo: que parte dela fica debaixo de água; balanca: quanto sobe e desce; rumo: para onde aponta a proa (0 = este, a crescer para sul); l: para que lado se viram as velas, 1 ou -1
  // volta: as que navegam dão voltas sem parar, em oval, com x e z no meio: [até onde vai para este e oeste, para norte e sul, segundos por volta (negativo = ao contrário; tem de caber certo em 3600, senão salta de hora a hora), onde começa, em radianos]. As ovais não tocam nos cais, na muralha, na costa nem umas nas outras
  const CARAVELAS = [
    { x: -14, z: 4, h: 4.4, fundo: 0.05, balanca: 0.03, rumo: -1.13, l: 1, volta: [6, 13, -200, 0.6] }, // a oeste, em frente de quem começa
    { x: 27, z: 16, h: 3.6, fundo: 0.05, balanca: 0.03, rumo: -1.72, l: -1, volta: [8, 4.5, 180, 2.6] }, // na baía a sul da cidade
    { x: 9, z: 32, h: 4.4, fundo: 0.05, balanca: 0.03, rumo: 0, l: 1, volta: [17, 5.5, 240, 3.6] }, // no mar aberto a sul
    { x: 11.5, z: 16.1, h: 7.6, fundo: 0.05, balanca: 0.02, rumo: 3.26, l: 1, vasco: true }, // a do Vasco, atracada ao fim do cais, à medida das pessoas: uns 7,5 passos de comprido
  ];
  // os barcos pequenos, também maciços (ver 'barquinho') e parados no sítio: peça, x, z, altura, quanto fica debaixo de água (parte da altura), quanto balança, rumo e l, como nas caravelas
  const NO_MAR = [
    ['bote', 12, 3, 0.36, 0.16, 0.012, -0.35, 1], ['barco', 14.3, 7.2, 0.95, 0.1, 0.015, -0.7, -1], ['barco', 9.1, 10.7, 0.95, 0.1, 0.015, 0.75, -1], ['bote', 13.2, 11.3, 0.36, 0.16, 0.012, 0.9, 1], ['bote', 2.3, 9.3, 0.36, 0.16, 0.012, 0.5, 1],
  ];
  // a Torre de Belém, maciça (torre.js), ao longe, junto à praia a norte, como numa fotografia do utilizador: a frente e os lados dentro de água, um leque de areia molhada a ligá-la à terra e uma ponte de madeira da praia até à porta
  // x, z: o meio da torre; h: altura; vira: a frente para o mar, com a muralha comprida ao longo da costa; clareira: a que distância dela começam as árvores da primeira fila; tom: a pedra, mais escura e menos alaranjada do que na carta (utilizador: estava clara demais). areal e ponte contam-se a partir da torre, em passos: [para a direita de quem a vê de frente, para a frente dela]
  // areal: [de, até] ao lado, junto à torre, e [de, até] junto à terra; ponte: [ao lado, à frente, altura] de cada ponto por onde passa. Só onde a página traz torre.js e torre-dados.js (porto.html)
  const TORRE = TERRA && window.Torre && window.PecasTorre ? { x: 16.8, z: -29.6, h: 7, vira: -0.59, clareira: 9, tom: [0.68, 0.72, 0.84, 1], areal: [[-5.6, 3.6], [-10, 15]], ponte: [[-0.6, 2.25, 0.07], [3.15, 2.25, 0.07], [9.2, -5.4, 0.15]] } : null;
  const MAR = 0.32, TABUA = 1.2, ONDA = 2.6; // a água fica MAR abaixo das tábuas; passos que cobre uma imagem da madeira e da água
  // a luz de cada altura do sol (seno: -1 meia-noite, 0 no horizonte, 1 meio-dia): céu à sombra, sol, tom do céu pintado, névoa; claro: quanta luz têm as nuvens da chuva
  const HORAS = [
    { e: -0.35, ceu: [0.16, 0.2, 0.32], tom: [0.1, 0.13, 0.24], sol: [0.6, 0.3, 0.12], nevoa: [0.1, 0.12, 0.19], claro: 0.17 },
    { e: 0, ceu: [0.4, 0.36, 0.46], tom: [0.96, 0.62, 0.52], sol: [0.8, 0.36, 0.14], nevoa: [0.7, 0.5, 0.44], claro: 0.6 },
    { e: 0.7, ceu: [0.58, 0.61, 0.7], tom: [1.03, 1, 0.97], sol: [0.8, 0.7, 0.48], nevoa: [0.82, 0.84, 0.84], claro: 1 },
    { e: 1, ceu: [0.62, 0.66, 0.74], tom: [1, 1, 1], sol: [0.82, 0.78, 0.64], nevoa: [0.8, 0.85, 0.88], claro: 1 },
  ];
  const NASCE = 6, POE = 19, LUAR = [0.17, 0.21, 0.32]; // horas a que o sol nasce e se põe; a luz da lua
  const AJUSTE = { hora: 12, clima: 0, nevoa: 0, sol: 1, luz: 1, fundo: 0.02, redes: [0.25, 0.4, 0, 0.12], malha: 2.45, pintado: 0.35, grosso: 1.7, ondula: 2, veloz: 1.35 }; // fundo: até onde descem as juntas das tábuas, em passos (0 = chão liso); pintado: a água de lisa (0) a aguarela (1); grosso: do risco branco; ondula: quanto as redes ondulam a mais; veloz: 1 = como era (experimentadas em copias/porto-agua-antes-2026-12-29/porto-pintura.html). redes: na água, força da branca e da escura, e quanto se esbate a beira de cada uma; malha: tamanho das malhas, em passos (o risco cresce com elas); hora: de 0 a 24, move o sol e muda o céu; clima: 0 = limpo, até 0.35 só nuvens, daí a 1 chove cada vez mais; nevoa: de 0 a 1, até 0.1 só esbate o que está muito longe, daí para cima tapa também o mar e o céu. Experimentam-se em porto-luz.html
  const AR = 0.2, SECO = 0.35, NEVOA_CHUVA = [0.57, 0.6, 0.64]; // AR: a névoa mais forte; SECO: até onde o clima são só nuvens
  const OLHO = 0.42, RECUO = 0.42, LUZ_BAU = 1.7, SOME = [0.06, 0.24];

  const AMBIENTE = { porto: 1 }; // som de fundo (ambiente-porto.js: o mar, as velas e as gaivotas) e a sua força
  // a viagem para o castelo, depois de vencido o Vasco (zarpa): do fim do cais, vê-se a caravela dele ir para oeste, enquanto o dia passa a noite
  // dura: em ms; b e c: a curva por onde vai, a partir de onde está atracada; não toca nas voltas das outras. ate: a hora a que se chega, e noite: em que parte da viagem; preto: em que parte começa a escurecer o ecrã, e escurece: em quantos ms; alto: os olhos de quem vê; parada: com movimento reduzido, em que ponto da curva está, sem andar
  const VIAGEM = { dura: 20000, b: [1.57, 14.92], c: [-26, 24], ate: 21, noite: 0.8, preto: 0.86, escurece: 2600, alto: 0.85, parada: 0.45 };
  const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]], L = MAPA[0].length, A = MAPA.length;
  const letra = (x, z) => (MAPA[z] || '')[x] || '~', livre = (x, z) => letra(x, z) === '.', cais = (x, z) => letra(x, z) !== '~', terra = (x, z) => cais(x, z) || !!(CIDADE && x >= CIDADE.x && z >= CIDADE.z[0] && z < CIDADE.z[1]);
  let semente = 23; const sorte = () => { semente = (semente * 16807) % 2147483647; return semente / 2147483647; }, entre = (a, b) => a + (b - a) * sorte(); // sempre igual

  const cv = document.getElementById('c'), ajuda = document.getElementById('ajuda'), rumo = document.getElementById('rumo'), poeBussola = window.Bussola?.(INICIO.dir), dedos = document.getElementById('dedos');
  const negro = document.getElementById('negro'), JOGO = !!(negro && window.Cena && window.Guarda); // só em porto.html
  const gl = cv.getContext('webgl', { alpha: false, antialias: true });
  if (!gl) { ajuda.textContent = 'Este navegador não consegue mostrar as docas (falta WebGL).'; return; }

  // ---------- desenho em 3D ----------
  // três programas com os mesmos vértices: as peças, o céu e o mar. sol: x = quanto apanha de sol, y = quanto apanha do céu
  const CIMA = `attribute vec3 p; attribute vec2 t; attribute vec4 c; attribute vec2 s; uniform vec3 olho; uniform vec4 rodar; uniform vec2 lente; varying vec2 uv; varying vec4 cor; varying vec2 sol; varying vec3 longe;
    void main() { vec3 q = p - olho; float z = q.x * rodar.x + q.z * rodar.y, x = q.x * rodar.z + q.z * rodar.w; uv = t; cor = c; sol = s; longe = q; gl_Position = vec4(x * lente.x, q.y * lente.y, z * 1.0004 - 0.04, z); }`;
  const BAIXO = `precision highp float; varying vec2 uv; varying vec4 cor; varying vec2 sol; varying vec3 longe; uniform sampler2D img, margem, rede; uniform vec3 nevoa, corSol, corCeu, tom, astro, corAstro, cinza; uniform float ar, luz, noite, tempo, tapa, bruma;
    float sorte(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
    float grao(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(sorte(i), sorte(i + vec2(1.0, 0.0)), f.x), mix(sorte(i + vec2(0.0, 1.0)), sorte(i + 1.0), f.x), f.y); }
    vec3 embacia(vec3 k, float r) { return mix(nevoa, k, exp(-max(0.0, r - 1.0) * bruma)); } // a névoa no mar e no céu; no horizonte conta-se sempre a mesma distância, 79
    vec3 marLonge() { return mix(vec3(0.15, 0.42, 0.54), vec3(0.34, 0.42, 0.46), 0.7 * tapa) * (corCeu + 0.5 * corSol) * luz; } // a cor do mar no horizonte: a mesma no céu e na água, para não haver emenda
    `;
  const PECA = `void main() { vec4 c = texture2D(img, uv); if (c.a < 0.02) discard;
      vec3 k = c.rgb * cor.rgb * (corCeu * sol.y + corSol * sol.x) * luz; gl_FragColor = vec4(mix(nevoa, k, exp(-max(0.0, length(longe) - 1.0) * ar)), c.a * cor.a); }`;
  // as tábuas dos cais com relevo (parallax), como o chão de castelo.js: segue o olhar para dentro da pintura até bater na altura de 'alt' (branco = à face, preto = 'fundo' para baixo). Longe fica liso
  const podeRelevo = gl.getExtension('OES_standard_derivatives') && gl.getExtension('EXT_shader_texture_lod'); // sem elas fica tudo liso
  const SOALHO = `uniform sampler2D alt; uniform float fundo;
    void main() { vec3 c = texture2D(img, uv).rgb; float r = length(longe);
      #ifdef RELEVO
      vec2 a = dFdx(uv), b = dFdy(uv), passo = longe.xz / max(-longe.y, 0.3 * r) / vec2(${(TABUA * 1.25).toFixed(3)}, ${TABUA.toFixed(3)}) * fundo * clamp((6.0 - r) / 2.5, 0.0, 1.0);
      if (fundo > 0.0 && r < 6.0) {
        #define FALTA(q) (1.0 - texture2DLodEXT(alt, uv + passo * (q), 0.0).r > (q))
        float k = 0.0, m = 0.025;
        for (int i = 0; i < 20; i++) { if (!FALTA(k)) break; k += 0.05; }
        if (k > 0.0) { k -= 0.025; for (int i = 0; i < 6; i++) { m *= 0.5; k += FALTA(k) ? m : -m; } }
        c = texture2DGradEXT(img, uv + passo * clamp(k, 0.0, 1.0), a, b).rgb;
      }
      #endif
      vec3 k = c * cor.rgb * (corCeu * sol.y + corSol * sol.x) * luz; gl_FragColor = vec4(mix(nevoa, k, exp(-max(0.0, r - 1.0) * ar)), 1.0); }`;
  // BOLOR.forca: 0 = pedra limpa, 1 = muito bolor (0.75: do utilizador, 29/12/2026; os outros níveis vêem-se em porto-bolor.html)
  const BOLOR = { forca: 0.75 };
  // a muralha com humidade, bolor e musgo por cima da pedra. Conta-se pelo sítio no mundo, por isso não se repete com a imagem; cor.a: a altura do cimo da parede, de onde escorre a água, mais 100 nas viradas a norte ou a sul, para o desenho não se espelhar nos cantos
  const PAREDE = `uniform vec3 olho; uniform float bolor;
    float nuvem(vec2 p) { return 0.55 * grao(p) + 0.28 * grao(p * 2.1 + 17.0) + 0.17 * grao(p * 4.7 + 41.0); }
    void main() { vec3 c = texture2D(img, uv).rgb, P = longe + olho; float r = length(longe), lado = step(50.0, cor.a), S = P.x + P.z + 60.0 + 37.3 * lado, Y = P.y + ${MAR}, desce = cor.a - 100.0 * lado - P.y; vec2 w = vec2(S, P.y + 20.0);
      if (bolor > 0.0) {
        float perto = 1.0 - smoothstep(5.0, 16.0, r), n = nuvem(w * 2.3), fino = mix(0.5, nuvem(w * 15.0), perto), po = mix(0.5, nuvem(w * 62.0), 1.0 - smoothstep(1.5, 6.0, r)), l = dot(c, vec3(0.3, 0.59, 0.11)), junta = 1.0 - smoothstep(0.16, 0.4, l);
        float d = (0.12 + 1.15 * bolor * nuvem(vec2(S * 1.3, 5.0))) - Y + 0.14 * (fino - 0.5); // a humidade que sobe da água
        float molhado = smoothstep(-0.03, 0.07, d) * (0.5 + 0.5 * smoothstep(0.0, 0.6, d));
        float pinga = smoothstep(0.42, 0.7, grao(vec2(S * 13.0, P.y * 0.8 + 9.0))) * clamp(1.0 - desce / (0.15 + 1.5 * bolor * grao(vec2(S * 4.0, 31.0))), 0.0, 1.0) * step(0.0, desce) * smoothstep(0.35, 0.6, grao(vec2(S * 1.7, 71.0)) + 0.25 * bolor);
        float q = 0.62 * n + 0.38 * fino + 0.24 * smoothstep(1.2, 0.0, Y) + 0.13 * smoothstep(0.5, 0.0, abs(desce)) + 0.1 * junta + 0.1 * pinga + 0.16 * (po - 0.5), lim = mix(0.76, 0.555, bolor);
        float mancha = smoothstep(lim - 0.03, lim + 0.13, q), pinta = smoothstep(0.6, 0.8, nuvem(w * 48.0)) * smoothstep(lim - 0.1, lim + 0.04, q) * perto;
        c *= mix(vec3(1.0), vec3(0.6, 0.68, 0.55), molhado * 0.85); c *= 1.0 - 0.12 * exp(-pow(d / 0.025, 2.0)) * perto; // escurece, com um risco onde a água parou
        c = mix(c, vec3(0.17, 0.2, 0.14) * (0.5 + l), pinga * 0.62);
        c = mix(c, mix(vec3(0.25, 0.31, 0.18), vec3(0.45, 0.48, 0.31), smoothstep(0.3, 0.7, n)) * (0.35 + 0.7 * fino + 0.7 * po) * (0.45 + 0.95 * l), mancha * 0.74);
        c = mix(c, vec3(0.13, 0.17, 0.1), pinta * 0.42);
        float tufo = smoothstep(0.5, 0.68, 0.5 * n + 0.5 * fino + 0.2 * junta - 0.12 + 0.12 * bolor) * smoothstep(0.75 * bolor + 0.1, 0.0, Y); c = mix(c, vec3(0.29, 0.38, 0.15) * (0.2 + 0.9 * fino + 0.7 * po) * (0.6 + 0.7 * l), tufo * 0.8); // musgo, a agarrar-se às juntas
        float lodo = smoothstep(0.2, 0.05, Y - 0.12 * nuvem(vec2(S * 6.0, 3.0))); c = mix(c, vec3(0.1, 0.17, 0.11) * (0.6 + 0.8 * fino), lodo * 0.75 * min(1.0, 0.4 + bolor)); // o lodo à tona de água
      }
      vec3 k = c * cor.rgb * (corCeu * sol.y + corSol * sol.x) * luz; gl_FragColor = vec4(mix(nevoa, k, exp(-max(0.0, r - 1.0) * ar)), 1.0); }`;
  const CEU = `void main() { vec3 d = normalize(longe); if (d.y < 0.0) { gl_FragColor = vec4(embacia(marLonge(), 79.0), 1.0); return; }
      vec4 c = texture2D(img, uv); float nuvem = smoothstep(0.55, 0.95, c.r), perto = dot(d, astro); vec3 k = c.rgb * tom;
      if (noite > 0.0) { vec2 q = vec2(atan(d.x, -d.z) * 22.0, d.y * 38.0) + 80.0, i = floor(q); float h = sorte(i); vec2 l = fract(q) - 0.3 - 0.4 * vec2(sorte(i + 3.1), sorte(i + 7.7)); k += vec3(0.8, 0.85, 1.0) * step(0.8, h) * (1.0 - smoothstep(0.03, 0.09, length(l))) * (0.3 + 3.5 * (h - 0.8)) * noite * (1.0 - nuvem) * smoothstep(0.05, 0.3, d.y); }
      k += corAstro * (smoothstep(0.9988, 0.9992, perto) + 0.28 * pow(max(perto, 0.0), 60.0) + 0.12 * pow(max(perto, 0.0), 8.0)) * (1.0 - 0.45 * nuvem);
      k = mix(k, cinza * (0.75 + 0.3 * c.r), 0.9 * tapa); gl_FragColor = vec4(embacia(k, min(79.0, 1.0 + 6.0 / max(d.y, 0.01))), 1.0); }`; // tapa: quanto as nuvens da chuva escondem o céu
  // o mar: da água pintada fica só a cor, toda esbatida; por cima, uma rede branca de malhas grandes e irregulares (ver 'rede', nas texturas) e, mais ao fundo, a mesma rede em escuro, mais larga e desviada. margem = distância aos cais: sombra e um fio de espuma
  const AGUA = `uniform vec3 olho; uniform vec4 casas, redes; uniform vec3 pincelada; uniform float malha; // pincelada: pintado, grosso e ondula, de AJUSTE
    void main() { vec2 P = longe.xz + olho.xz, m = P * 1.7 + 200.0; float r = length(longe);
      vec2 mexe = 0.035 * vec2(sin(P.y * 2.1 + tempo * 1.3) + sin(P.x * 1.3 - tempo * 0.9), sin(P.x * 1.9 + tempo * 1.1) + sin(P.y * 1.1 + tempo * 0.7));
      vec3 k = texture2D(img, P / casas.z * 0.23, 7.0).rgb * mix(vec3(0.3, 0.86, 0.92), vec3(0.42, 1.08, 1.08), smoothstep(0.1, 0.9, grao(m * 0.35 + tempo * 0.03)));
      // manchas de aguarela, um pouco mais cinzentas; pincel: riscos de grossura e tinta desiguais, de beira mole e da cor do mar
      float pintado = pincelada.x, aguada = 0.6 * grao(P * 1.1 + mexe * 3.0 + tempo * 0.03 + 60.0) + 0.4 * grao(P * 2.9 - tempo * 0.04 + 90.0), pincel = 0.67 * grao(P * 2.2 + mexe * 2.0 + 120.0) + 0.33 * grao(P * 5.3 + 150.0);
      k *= 1.0 + pintado * (0.7 * (aguada - 0.5) + 0.2 * (grao(P * 11.0 + mexe * 8.0) - 0.5) * (1.0 - smoothstep(3.0, 9.0, r))); k = mix(k, dot(k, vec3(0.3, 0.59, 0.11)) * vec3(0.7, 1.08, 1.2), 0.25 * pintado);
      mexe += pincelada.z * vec2(0.03 * sin(P.y * 6.0 + tempo * 0.9) + 0.016 * sin(P.y * 11.0 + P.x * 3.0 - tempo * 1.2), 0.03 * sin(P.x * 5.5 - tempo * 0.8) + 0.016 * sin(P.x * 12.0 - P.y * 2.0 + tempo * 1.1));
      vec2 g = (P + casas.w) / (casas.xy + 2.0 * casas.w); float dentro = step(0.0, g.x) * step(g.x, 1.0) * step(0.0, g.y) * step(g.y, 1.0), q = texture2D(margem, g).r * dentro;
      vec2 n = (P + mexe * 2.0) / malha; float e = r * 7.5 / malha, macio = 0.012 + 0.012 * e, some = 1.0 - smoothstep(6.0, 20.0, r); // a rede guarda a distância ao risco: 1 = um quarto de malha. O risco nunca é mais fino do que um ponto dela, senão partia-se
      vec2 f = (P + longe.xz * 0.22 - mexe * 1.5) / malha + vec2(0.055, 0.035); // longe.xz * 0.22 põe-na abaixo da superfície, por isso desliza ao andar
      k *= mix(vec3(1.0), vec3(0.52, 0.68, 0.8), redes.y * some * (1.0 - smoothstep(0.15 + 0.006 * e - 0.4 * redes.w, 0.15 + 0.006 * e + macio + redes.w, texture2D(rede, f - tempo * 0.0008).r)));
      float risco = (0.026 * pincelada.y + 0.006 * e) * mix(1.0, 0.3 + 1.4 * pincel, pintado);
      k = mix(k, mix(vec3(0.93, 0.99, 0.98), vec3(0.74, 0.93, 0.94), pintado), redes.x * some * mix(1.0, smoothstep(0.2, 0.62, pincel), 0.8 * pintado) * (1.0 - smoothstep(risco, risco + macio * (1.0 + 1.5 * pintado) + redes.z, texture2D(rede, n + tempo * 0.001).r)));
      k *= 1.0 - 0.5 * q; float fio = q + 0.1 * (grao(m * 5.0 + tempo * 0.5) - 0.5) + 0.03 * sin(tempo * 1.2 + m.x); k = mix(k, vec3(0.92, 0.98, 0.97), 0.4 * mix(1.0, smoothstep(0.3, 0.6, pincel), pintado) * smoothstep(0.86, 0.93, fio) * (1.0 - smoothstep(0.95, 1.0, fio)));
      k = mix(k, vec3(dot(k, vec3(0.3, 0.5, 0.2))), 0.45 * tapa) * (corCeu + 0.55 * corSol) * luz; // sem sol, o mar fica mais cinzento
      vec3 d = normalize(longe), R = vec3(d.x, -d.y, d.z); k += corAstro * pow(max(dot(R, astro), 0.0), 24.0) * smoothstep(0.62, 0.8, grao(m * 7.0 + vec2(tempo, -tempo * 0.8))) * 0.8;
      gl_FragColor = vec4(embacia(mix(k, marLonge(), smoothstep(3.0, 34.0, r)), min(r, 79.0)), 1.0); }`;
  // a linha de água dos barcos e navios: riscos brancos que nascem no casco, alargam e se desfazem. uv.x: ao comprido do casco (1 = ponta), uv.y: do casco para quem olha; cor.x: cada um a seu tempo
  const ESPUMA = `void main() { float a = 0.0, f = cor.x;
      for (int i = 0; i < 4; i++) { float n = float(i), q = i == 0 ? 0.04 : fract(tempo * 0.2 + f + n / 3.0), X = uv.x / (0.84 + 0.32 * q); if (abs(X) >= 1.0) continue; // o primeiro fica sempre junto ao casco
        float y = 0.07 + 0.85 * q * sqrt(1.0 - X * X) + 0.035 * sin(uv.x * 8.0 + tempo * 2.2 + n * 2.1 + f * 9.0), largo = 0.085 - 0.035 * q;
        float falha = i == 0 ? 1.0 : smoothstep(0.22, 0.36, grao(vec2(uv.x * 3.0 + n * 17.0 + f * 40.0, tempo * 0.35)));
        a = max(a, (1.0 - smoothstep(largo * 0.55, largo * 1.3, abs(uv.y - y))) * (i == 0 ? 0.95 : smoothstep(0.0, 0.12, q) * (1.0 - q * q)) * falha * (1.0 - smoothstep(0.85, 1.0, abs(X)))); }
      if (a < 0.01) discard; gl_FragColor = vec4(vec3(0.95, 1.0, 0.99) * min(vec3(1.0), (corCeu + 0.55 * corSol) * luz), a * exp(-max(0.0, length(longe) - 1.0) * bruma)); }`;
  const NOMES = ['olho', 'rodar', 'lente', 'nevoa', 'corSol', 'corCeu', 'tom', 'astro', 'corAstro', 'ar', 'luz', 'noite', 'tempo', 'margem', 'rede', 'casas', 'redes', 'pincelada', 'malha', 'cinza', 'tapa', 'bruma', 'bolor', 'alt', 'fundo'];
  function programa(fs, antes = '') { // antes: as linhas #extension, que têm de vir primeiro
    const P = gl.createProgram(), U = {};
    [[gl.VERTEX_SHADER, CIMA], [gl.FRAGMENT_SHADER, antes + BAIXO + fs]].forEach(([tipo, txt]) => { const s = gl.createShader(tipo); gl.shaderSource(s, txt); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(P, s); });
    ['p', 't', 'c', 's'].forEach((n, i) => gl.bindAttribLocation(P, i, n)); gl.linkProgram(P); gl.useProgram(P);
    for (const n of NOMES) U[n] = gl.getUniformLocation(P, n);
    gl.uniform1i(U.margem, 1); gl.uniform1i(U.rede, 2); gl.uniform1i(U.alt, 3); return { P, U };
  }
  const pecaP = programa(PECA), soalhoP = programa(SOALHO, podeRelevo ? '#extension GL_OES_standard_derivatives : enable\n#extension GL_EXT_shader_texture_lod : enable\n#define RELEVO\n' : ''), paredeP = CIDADE && programa(PAREDE), ceuP = programa(CEU), aguaP = programa(AGUA), espumaP = programa(ESPUMA), BORDA = 2;
  gl.useProgram(aguaP.P); gl.uniform4f(aguaP.U.casas, L, A, ONDA, BORDA); // sem o useProgram, o valor não chega à água e faltam a sombra e a espuma à beira dos cais
  const Q = 11, F = 9, fixo = gl.createBuffer(), luzes = gl.createBuffer(), movel = gl.createBuffer(); // números por vértice: Q no que se mexe, F no que está parado, com o sol e o céu à parte, em 'luzes'
  const campos = (b, passo, quais) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const [l, q, o] of quais) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, q, gl.FLOAT, false, passo * 4, o * 4); } };
  const usaFixo = () => { campos(fixo, F, [[0, 3, 0], [1, 2, 3], [2, 4, 5]]); campos(luzes, 2, [[3, 2, 0]]); }, usaMovel = () => campos(movel, Q, [[0, 3, 0], [1, 2, 3], [2, 4, 5], [3, 2, 9]]);
  gl.polygonOffset(-1, -2);

  // a chuva do castelo (castelo.js); aqui cai nos cais e, mais abaixo, na água
  const LE_MARGEM = gl.getParameter(gl.MAX_VERTEX_TEXTURE_IMAGE_UNITS) > 0; // sem isto não se sabe onde é água: há riscos, mas não salpicos
  const CHUVA = [`attribute vec4 a, b; uniform sampler2D margem; uniform vec4 rodar, casas; uniform vec3 olho; uniform vec2 lente; uniform float tempo, ar, mar; varying vec4 v;
    float sorte(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
    float chao(vec2 P) { return ${LE_MARGEM ? '-mar * (1.0 - step(0.985, texture2DLod(margem, (P + casas.w) / (casas.xy + 2.0 * casas.w), 0.0).r))' : '-mar'}; } // 0 nas tábuas, -mar na água
    void main() {
      const float B = 9.0, H = 2.6; const vec2 vento = vec2(0.1, 0.05); vec2 meio = olho.xz + rodar.xy * 3.0; float salpico = b.z; // caixa à frente de quem olha, que se repete. salpico: 0 = risco, 1 = pingos, 2 = anel
      float f = a.y + tempo * (2.7 + 0.9 * a.w) / H, n = floor(f); f = fract(f); if (salpico > 0.5) { n -= 1.0; f = min(f / 0.33, 1.0); } n = mod(n, 89.0); // o salpico é da gota que acabou de cair, no sítio onde ela caiu
      vec2 s = a.xz + vec2(sorte(n + a.w * 31.0), sorte(n * 1.7 + a.x * 17.0));
      vec2 e = fract(s - meio / B) - 0.5; float beira = 1.0 - smoothstep(0.36, 0.5, max(abs(e.x), abs(e.y))); vec3 p = vec3(0.0); p.xz = meio + e * B; // beira: a chuva acaba aos poucos, para não se ver a caixa a rodar com a vista
      float y0 = chao(p.xz);
      if (salpico > 0.5) { float m = (0.03 + 0.03 * a.w) * step(f, 0.999); if (salpico > 1.5) { p.xz += vec2(b.x, b.y * 2.0 - 1.0) * m; p.y = y0 + 0.006; } else { p.xz += rodar.zw * b.x * m; p.y = y0 + 0.004 + b.y * m; } } // o anel fica deitado no chão; os pingos, de pé
      else { p.y = y0 + (H - y0) * (1.0 - f); p.xz -= vento * (p.y - y0); p -= vec3(vento.x, -1.0, vento.y) * (0.09 + 0.09 * a.w) * b.y; p.xz += rodar.zw * b.x * max(0.0014, max(dot(p.xz - olho.xz, rodar.xy), 0.0) * 0.0011); }
      vec3 q = p - olho; float z = dot(q.xz, rodar.xy), x = dot(q.xz, rodar.zw), r = length(q);
      v = vec4(b.x, b.y, f, beira * smoothstep(0.2, 0.6, z) * exp(-max(0.0, r - 1.0) * ar * 0.7)); if (salpico > 0.5) v.w = -v.w; if (salpico > 1.5) { v.y = b.y * 2.0 - 1.0; v.z += 2.0; } // w negativo: salpico; z de 2 para cima: anel
      gl_Position = vec4(x * lente.x, q.y * lente.y, z * 1.0004 - 0.04, z);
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
  ['a', 'b'].forEach((n, i) => gl.bindAttribLocation(CAI, i, n)); gl.linkProgram(CAI); gl.useProgram(CAI); for (const n of ['olho', 'rodar', 'lente', 'nevoa', 'ar', 'tempo', 'mar', 'casas', 'margem']) UC[n] = gl.getUniformLocation(CAI, n);
  gl.uniform1i(UC.margem, 1); gl.uniform1f(UC.mar, MAR); gl.uniform4f(UC.casas, L, A, ONDA, BORDA);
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
  // duas folhas de 2048 por 2048: o que está nos cais e o que está no mar
  const FOLHAS = { doca: [['tampa', 'saco'], ['cepo', 'cesto'], ['corda', 'inimigo']], mar: [['caravela'], ['barco'], ['bote']] }, img = {};
  await Promise.all(['madeira', 'agua', 'ceu', 'caixote', 'barril', ...(CIDADE ? ['muralha', 'portao_cidade'] : []), ...(TERRA ? ['relva', 'pinheiro_alto', 'carvalho_raizes', 'carvalho_torto', 'carvalho_grande', 'arbusto_redondo', 'arbusto_folhas'] : []), ...Object.values(FOLHAS).flat(2)].map(async (n) => { const i = new Image(); i.src = Pecas[n]; await i.decode(); img[n] = i; }));
  const BAU = window.Evento?.bau; // o baú de perto (bau-dados.js); os do chão são os de bau-chao.js
  const ONDE = {}, tex = {}; // ONDE: em que folha ficou cada peça, e em que sítio dela
  for (const folha in FOLHAS) tex[folha] = textura(tela(2048, 2048, (c) => {
    let y = 8;
    for (const fila of FOLHAS[folha]) {
      let x = 8, alto = 0;
      for (const n of fila) { const i = img[n]; c.drawImage(i, x, y); ONDE[n] = { folha, r: [x / 2048, y / 2048, (x + i.width) / 2048, (y + i.height) / 2048], asp: i.width / i.height }; x += i.width + 8; alto = Math.max(alto, i.height); }
      y += alto + 8;
    }
  }));
  const macio = (q) => { q = Math.max(0, Math.min(1, q)); return q * q * (3 - 2 * q); };
  Object.assign(tex, {
    madeira: textura(img.madeira, true, true), ceu: textura(img.ceu, true), agua: textura(img.agua, true, true), caixote: textura(img.caixote), barril: textura(img.barril, true),
    mancha: textura(tela(64, 64, (c) => { const g = c.createRadialGradient(32, 32, 0, 32, 32, 32); for (const [k, a] of [[0, 1], [0.35, 0.5], [0.7, 0.13], [1, 0]]) g.addColorStop(k, `rgba(26,20,24,${a})`); c.fillStyle = g; c.fillRect(0, 0, 64, 64); })),
    tinta: textura(tela(1, 1, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 1, 1); })),
    rede: textura(tela(512, 512, (c) => { // a rede branca do mar: malhas à volta de pontos ao acaso, com os riscos ondulados e os cantos cheios e redondos. Guarda a distância ao risco; repete sem emenda
      const N = 512, M = 6, R = 0.13, { sin, sqrt, floor, abs } = Math, d = c.createImageData(N, N), D = d.data, V = (2 * Math.PI) / M; let s = 77; const acaso = () => (s = (s * 16807) % 2147483647) / 2147483647; // R: quanto se arredondam os cantos
      const G = M + 6, X = new Float64Array(G * G), Z = new Float64Array(G * G), C = Array.from({ length: 2 * M * M }, () => 0.5 + 0.84 * (acaso() - 0.5)); // os pontos, com três filas a mais de cada lado, para a repetição
      for (let f = 0; f < G; f++) for (let e = 0; e < G; e++) { const k = 2 * (((f + 2 * M - 3) % M) * M + ((e + 2 * M - 3) % M)); X[f * G + e] = e - 3 + C[k]; Z[f * G + e] = f - 3 + C[k + 1]; }
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const a = ((i + 0.5) / N) * M, b = ((j + 0.5) / N) * M; let x = a + 0.1 * sin(2 * V * b + 1) + 0.045 * sin(5 * V * b + 2 * V * a), z = b + 0.1 * sin(2 * V * a + 4) + 0.045 * sin(6 * V * a - 2 * V * b); x -= M * floor(x / M); z -= M * floor(z / M);
        const o = (floor(z) + 3) * G + floor(x) + 3; let perto = 9, p = o;
        for (let f = -G; f <= G; f += G) for (let e = -1; e < 2; e++) { const k = o + f + e, u = X[k] - x, w = Z[k] - z, q = u * u + w * w; if (q < perto) { perto = q; p = k; } }
        let m = 9; const cx = X[p], cz = Z[p];
        for (let f = -2 * G; f <= 2 * G; f += G) for (let e = -2; e < 3; e++) { const n = p + f + e; if (n === p) continue; const u = X[n] - x, w = Z[n] - z, g = X[n] - cx, h = Z[n] - cz, k = (u * u + w * w - perto) / (2 * sqrt(g * g + h * h)), y = R - abs(m - k); m = m < k ? m : k; if (y > 0) m -= (y * y) / (4 * R); }
        const k = (j * N + i) * 4; D[k] = D[k + 1] = D[k + 2] = 1020 * m; D[k + 3] = 255; // o que passa de 255 fica em 255
      }
      c.putImageData(d, 0, 0);
    }), true, true),
    margem: textura(tela(256, 256, (c) => { // quão perto está cada ponto da água do cais mais próximo
      const N = 256, d = c.createImageData(N, N);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const x = ((i + 0.5) / N) * (L + 2 * BORDA) - BORDA, z = ((j + 0.5) / N) * (A + 2 * BORDA) - BORDA; let m = 1;
        for (let b = -1; b < 2; b++) for (let a = -1; a < 2; a++) { const p = Math.floor(x) + a, q = Math.floor(z) + b; if (terra(p, q)) m = Math.min(m, Math.hypot(Math.max(0, p - x, x - p - 1), Math.max(0, q - z, z - q - 1))); }
        const k = (j * N + i) * 4; d.data[k] = d.data[k + 1] = d.data[k + 2] = 255 * (1 - macio(m / 0.6)); d.data[k + 3] = 255;
      }
      c.putImageData(d, 0, 0);
    })),
  });

  // as alturas das tábuas, medidas na pintura da madeira (1024 por 1024): as juntas e os buracos dos pregos. Mudando a pintura, mudam estes números
  const JUNTAS = [-2, 207, 411, 619, 821, 1022], TOPOS = [210, 700, 430, 90, 860], PREGOS = [[724, 106], [944, 518], [603, 717], [348, 928]]; // TOPOS: onde acaba uma tábua e começa outra, em cada fila
  tex.soalho = tex.madeira;
  tex.alt_soalho = textura(tela(1024, 1024, (c) => {
    const cinza = (q) => { const k = Math.round(255 * q); c.fillStyle = `rgb(${k},${k},${k})`; }; cinza(1); c.fillRect(0, 0, 1024, 1024);
    for (let i = 12; i >= 0; i--) { // da beira para o fundo, às fatias
      const q = macio(i / 13); cinza(0.45 + 0.55 * q); for (const [x, y] of PREGOS) { c.beginPath(); c.ellipse(x, y, 3 + 0.6 * i, 7 + 0.7 * i, 0, 0, 2 * Math.PI); c.fill(); }
      cinza(q); for (const y of JUNTAS) c.fillRect(0, y - 4 - 0.7 * i, 1024, 8 + 1.9 * i);
      TOPOS.forEach((x, f) => c.fillRect(x - 3 - 0.45 * i, JUNTAS[f], 6 + 0.9 * i, JUNTAS[f + 1] - JUNTAS[f]));
    }
  }), true, true); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); // só para ler, sem mipmaps

  if (CIDADE) Object.assign(tex, { muralha: textura(img.muralha, true, true), portao: textura(P3 ? P3.pintura(img.portao_cidade) : tela(1024, 1024, (c) => c.drawImage(img.portao_cidade, 0, 0, 1024, 1024))) });

  if (TERRA) { // a mata ao longe: uma faixa de árvores juntas, que se repete para os lados; a segunda, já desmaiada pela distância
    const mata = (ar, s) => tela(2048, 512, (c) => {
      const acaso = () => (s = (s * 16807) % 2147483647) / 2147483647, cobre = (cor) => { c.globalCompositeOperation = 'source-atop'; c.fillStyle = cor; c.fillRect(0, 0, 2048, 512); c.globalCompositeOperation = 'source-over'; };
      const fila = (nomes, n, h0, h1) => { for (let i = 0; i < n; i++) { const k = img[nomes[Math.floor(acaso() * nomes.length)]], h = h0 + (h1 - h0) * acaso(), w = (h * k.width) / k.height, x = ((i + acaso() * 0.8) / n) * 2048 - w / 2; for (const d of [-2048, 0, 2048]) c.drawImage(k, x + d, 512 - h, w, h); } };
      const ALTAS = ['pinheiro_alto', 'carvalho_raizes', 'pinheiro_alto', 'carvalho_torto'];
      fila(ALTAS, 34, 400, 495); cobre('rgba(18,30,26,0.5)'); // as de trás, mais escuras
      fila([...ALTAS, 'carvalho_grande'], 26, 290, 420); cobre('rgba(18,30,26,0.2)');
      fila(['arbusto_redondo', 'arbusto_folhas'], 40, 90, 170);
      c.fillStyle = '#2c3a24'; c.globalCompositeOperation = 'destination-over'; c.fillRect(0, 440, 2048, 72); c.globalCompositeOperation = 'source-over'; // nada se vê por entre os pés
      cobre(`rgba(150,178,190,${ar})`);
    });
    Object.assign(tex, { relva: textura(img.relva, true, true), areia: textura(tela(1, 1, (c) => { c.fillStyle = '#d2bd92'; c.fillRect(0, 0, 1, 1); })), mata: textura(mata(0.14, 11), true), mata_longe: textura(mata(0.4, 29), true) });
  }

  // ---------- luz ----------
  const SOL = { de: [0, 1], sobe: 1, astro: [0, 1, 0], forca: 0 }; // para onde está o sol (ou a lua) agora: ver aHora. Não há paredes: só conta para onde cada coisa está virada
  const apanha = (n) => (SOL.forca > 0 ? (n ? Math.max(0, (n[0] * SOL.de[0] + n[1] * SOL.sobe + n[2] * SOL.de[1]) / Math.hypot(1, SOL.sobe)) : 0.6) : 0);

  // ---------- montar ----------
  const g = {}, riscos = [], riscosBau = [], pontos = []; const Tinta = window.Contorno?.(gl), risco = (faz, grosso) => (Tinta ? Tinta.apanha(g, F, faz, grosso) : (faz(), null)); // o contorno a tinta do que é maciço (contorno.js)
  // lote -> vértices e o ponto de cada um; pontos: para onde está virado e quanto céu apanha; a luz conta-se depois, em aHora
  // uma superfície às fatias, para a luz mudar aos poucos: P(s, t) e uv(s, t) com s, t de 0 a 1. n: para onde está virada (null = não apanha sol); tom: [r, g, b, opaco]; claro(s, t): quanto apanha do céu
  function pano(lote, nu, nv, P, uv, n, tom = [1, 1, 1, 1], claro = () => 1) {
    const { v, q } = (g[lote] = g[lote] || { v: [], q: [] }), pts = [], q0s = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const s = i / nu, t = j / nv, p = P(s, t); pts.push([...p, ...uv(s, t, p), ...tom]); q0s.push(pontos.push({ n: typeof n === 'function' ? n(s, t) : n, e: claro(s, t, p) }) - 1); }
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i; for (const m of [k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1]) { v.push(...pts[m]); q.push(q0s[m]); } }
  }
  const TINTA = [0.13, 0.09, 0.08, 1], RISCO = 0.004, PARDO = [0.9, 0.86, 0.82, 1]; // RISCO: meia grossura dos contornos; PARDO: as tábuas, já gastas do sal
  const mancha = (x, z, m) => pano('mancha', 1, 1, (s, t) => [x + (s * 2 - 1) * m, 0.004, z + (t * 2 - 1) * m], (s, t) => [s, t], null, [0.3, 0.3, 0.3, 0.75]);
  const pe = (t) => 0.62 + 0.38 * macio(t); // mais escuro ao pé do chão

  function caixote(x, y, z, lado, roda, tom) {
    const m = lado / 2, c = Math.cos(roda), q = Math.sin(roda), P = (a, h, b) => [x + a * c - b * q, y + h, z + a * q + b * c], vira = sorte() < 0.5;
    for (const [a, b] of DIR) pano('caixote', 1, 3, (s, t) => P(a * m - b * (s - 0.5) * lado, lado * (1 - t), b * m + a * (s - 0.5) * lado), (s, t) => (vira ? [t, s] : [s, t]), [a * c - b * q, 0, a * q + b * c], tom, (s, t) => (y ? 0.86 + 0.14 * (1 - t) : pe(((1 - t) * lado) / 0.3)));
    pano('caixote', 1, 1, (s, t) => P((s - 0.5) * lado, lado, (t - 0.5) * lado), (s, t) => [s, t], [0, 1, 0], tom);
  }
  function barril(x, y, z, H, tom) {
    const R = (t) => H * (0.33 + 0.07 * Math.sin(t * Math.PI)), a = (s) => s * 2 * Math.PI, { r } = ONDE.tampa, B = H * 0.31;
    pano('barril', 16, 4, (s, t) => [x + R(t) * Math.cos(a(s)), y + H * (1 - t), z + R(t) * Math.sin(a(s))], (s, t) => [s * 3, t], (s) => [Math.cos(a(s)), 0, Math.sin(a(s))], tom, (s, t) => (y ? 1 : pe(((1 - t) * H) / 0.3)));
    pano('barril', 16, 1, (s, t) => { const k = t ? B : R(0); return [x + k * Math.cos(a(s)), y + H, z + k * Math.sin(a(s))]; }, (s) => [s * 3, 0.03], [0, 1, 0], tom);
    pano('doca', 16, 1, (s, t) => [x + B * t * Math.cos(a(s)), y + H - 0.012, z + B * t * Math.sin(a(s))], (s, t) => [(r[0] + r[2]) / 2 + (r[2] - r[0]) * 0.48 * t * Math.cos(a(s)), (r[1] + r[3]) / 2 + (r[3] - r[1]) * 0.48 * t * Math.sin(a(s))], [0, 1, 0], tom, () => 0.9);
  }
  const tomDe = () => { const k = entre(0.8, 1.06), f = entre(-0.05, 0.05); return [k * (1 + f), k, k * (1 - f), 1]; }; // cada caixote com a sua madeira

  // ---------- cepos, sacos, cestos e cordas, maciços ----------
  // Só as formas são novas: as cores vêm das pinturas de cada um. Medidas em pontos da pintura; k passa-as a passos. gira: para que lado fica virado
  const VOLTA = 2 * Math.PI, mede = (a, b, t) => a + (b - a) * t, vaivem = (s) => (s < 0.25 ? 4 * s : s < 0.75 ? 2 - 4 * s : 4 * s - 4); // vaivem: a pintura vai e volta à roda, sem emenda
  const dePintura = (n, uv) => (s, t) => { const { r } = ONDE[n], [a, b] = uv(s, t); return [r[0] + a / 2048, r[1] + b / 2048]; };
  const aoPe = (y) => pe(0.35 + y / 0.12); // como 'pe', para coisas baixas
  /** Uma peça de torno. perfil: [linha da pintura, raio, altura], de cima para baixo; uv(s, linha, raio). */
  function torno(n, x, z, k, gira, perfil, uv, forma = () => 1) {
    for (let i = 1; i < perfil.length; i++) {
      const [l0, r0, y0] = perfil[i - 1], [l1, r1, y1] = perfil[i], w = (s) => s * VOLTA + gira, [n0, n1] = [i - 1, i].map((j) => { const [, ra, ya] = perfil[Math.max(0, j - 1)], [, rb, yb] = perfil[Math.min(perfil.length - 1, j + 1)], m = Math.hypot(ya - yb, rb - ra) || 1; return [(ya - yb) / m, (rb - ra) / m]; }); // a luz passa de uma fatia para a outra sem degraus
      pano('doca', 24, 1, (s, t) => { const R = mede(r0, r1, t) * k * forma(s * VOLTA); return [x + R * Math.cos(w(s)), mede(y0, y1, t) * k, z + R * Math.sin(w(s))]; },
        dePintura(n, (s, t) => uv(s, mede(l0, l1, t), mede(r0, r1, t))), (s, t) => { const fora = mede(n0[0], n1[0], t); return [fora * Math.cos(w(s)), mede(n0[1], n1[1], t), fora * Math.sin(w(s))]; }, undefined, (s, t) => aoPe(mede(y0, y1, t) * k));
    }
  }
  /** Um cabo redondo. em(s): por onde passa; r(s): a grossura; uv(s, q): a pintura, com q de -1 (por dentro e por cima) a 1 (por fora e por baixo): o meio da pintura fica virado para quem olha. */
  function cabo(n, partes, em, r, uv) {
    const lado = (s) => { const a = em(s - 0.01), b = em(s + 0.01), m = Math.hypot(b[0] - a[0], b[2] - a[2]); return [(b[2] - a[2]) / m, (a[0] - b[0]) / m]; };
    pano('doca', partes, 8, (s, t) => { const p = em(s), [a, b] = lado(s), c = Math.cos(t * VOLTA) * r(s); return [p[0] + a * c, p[1] + Math.sin(t * VOLTA) * r(s), p[2] + b * c]; },
      dePintura(n, (s, t) => uv(s, Math.cos(t * VOLTA + VOLTA / 8))), (s, t) => { const [a, b] = lado(s), c = Math.cos(t * VOLTA); return [a * c, Math.sin(t * VOLTA), b * c]; }, undefined, (s, t) => 0.8 + 0.2 * Math.sin(t * VOLTA));
  }
  const porPontos = (P) => (s) => { const u = Math.max(0, Math.min(1, s)) * (P.length - 1), i = Math.min(P.length - 2, Math.floor(u)); return P[i].map((v, j) => mede(v, P[i + 1][j], s < 0 || s > 1 ? (s < 0 ? s : 1 + (s - 1)) * (P.length - 1) - i : u - i)); }; // para lá das pontas segue a direito
  const arco = (q) => Math.sqrt(1 - q * q); // as linhas à roda estão pintadas em arco: descem a meio
  // Igual ao de aderecos.js (mudar nos dois); a pintura daqui é a mesma, a 0.603 do tamanho. O saco. Da frente, que é o lado de quem passa, leva a pintura inteira, com as pregas a nascer das costuras dos lados; atrás, só pano liso. Medidas em pontos da pintura (428 por 498)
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
  const MACICOS = {
    cepo(x, z, h, gira) { // madeira, com as duas voltas de cabo salientes, a ponta do cabo pousada nas tábuas
      const k = h / 300, corda = (l) => (l > 121 && l < 181 ? 91 + 13 * Math.abs(Math.sin(((l - 121) / 60) * VOLTA / 2 * 2)) : 91), perfil = [[42, 86, 236], [46, 91, 231]];
      for (let l = 121; l <= 181; l += 5) perfil.push([l, corda(l), 231 - (l - 46) * 1.12]);
      perfil.push([248, 93, 0]);
      torno('cepo', x, z, k, gira, perfil, (s, l) => { const q = -0.4 + 0.4 * vaivem(s); return [104 + 91 * q, l + 36 * arco(q)]; });
      pano('doca', 24, 1, (s, t) => [x + 86 * k * t * Math.cos(s * VOLTA + gira), 236 * k, z + 86 * k * t * Math.sin(s * VOLTA + gira)], dePintura('cepo', (s, t) => [104 + 76 * t * Math.cos(s * VOLTA), 38 + 26 * t * Math.sin(s * VOLTA)]), [0, 1, 0]);
      const P = [[88, 95, 0], [104, 62, 10], [116, 24, 26], [138, 11, 40], [166, 10, 46]].map(([d, y, l]) => [x + k * (d * Math.cos(gira) - l * Math.sin(gira)), y * k, z + k * (d * Math.sin(gira) + l * Math.cos(gira))]);
      const risco = porPontos([[197, 212], [208, 236], [226, 249], [247, 255], [272, 260]]);
      cabo('cepo', 10, porPontos(P), (s) => k * (s < 0.7 ? 10 : 10 - 7 * (s - 0.7)), (s, q) => { const [a, b] = risco(s); return [a + 5 * q, b - 8 * q]; });
    },
    saco(x, z, h, gira) { // gira: para onde está a frente, o lado das tábuas
      const k = h / 464, F = [Math.cos(gira), Math.sin(gira)], S = (lado, s) => lado + s * 0.4999 + 0.00005, em = ([a, y, b]) => [x + k * (a * F[1] + b * F[0]), y * k, z + k * (-a * F[0] + b * F[1])];
      for (let i = 1; i < SACO.length; i++) for (const lado of [0, 0.5]) {
        const [, r0, y0] = SACO[i - 1], [, r1, y1] = SACO[i], sobe = (r1 - r0) / (Math.hypot(r1 - r0, y0 - y1) || 1), n = (s) => { const [a, , b] = formaSaco(S(lado, s), i, 1), m = Math.hypot(a, b) || 1, f = Math.sqrt(Math.max(0, 1 - sobe * sobe)); return [(f * (a * F[1] + b * F[0])) / m, i < 3 ? 1 : sobe, (f * (-a * F[0] + b * F[1])) / m]; };
        pano('doca', 24, 1, (s, t) => em(formaSaco(S(lado, s), i, t)), dePintura('saco', (s, t) => { const v = formaSaco(S(lado, s), i, t); return [v[3] * 0.603, v[4] * 0.603]; }), n, undefined, (s, t) => formaSaco(S(lado, s), i, t)[5]);
        pano('contorno', 24, 1, (s, t) => em(formaSaco(lado + s / 2, i, t, 6)), () => [0.5, 0.5], null, TINTA); // o contorno a tinta: a mesma forma, mais gorda, de que só se vê a parte de trás
      }
    },
    cesto(x, z, h, gira) { // entrançado, com a beira redonda e os peixes em monte
      const k = (h * 1.08) / 300;
      torno('cesto', x, z, k, gira, [[116, 166, 146], [160, 154, 98], [205, 138, 50], [250, 118, 0]], (s, l) => { const q = 0.8 * vaivem(s); return [184 + mede(182, 118, (l - 116) / 134) * q, l + 38 * arco(q)]; });
      cabo('cesto', 36, (s) => [x + 170 * k * Math.cos(s * VOLTA + gira), 148 * k, z + 170 * k * Math.sin(s * VOLTA + gira)], () => 13 * k, (s, q) => { const u = 0.76 * vaivem((s + 1) % 1); return [184 + 184 * u, 95 + 43 * arco(u) + 9 * q]; });
      pano('doca', 24, 6, (s, t) => [x + 162 * k * t * Math.cos(s * VOLTA + gira), (150 + 48 * (1 - t * t)) * k, z + 162 * k * t * Math.sin(s * VOLTA + gira)], dePintura('cesto', (s, t) => [190 + 126 * t * Math.cos(s * VOLTA), 101 - 74 * t * Math.abs(Math.sin(s * VOLTA))]),
        (s, t) => { const q = 0.55 * t, m = Math.hypot(1, q); return [(q * Math.cos(s * VOLTA + gira)) / m, 1 / m, (q * Math.sin(s * VOLTA + gira)) / m]; }, undefined, (s, t) => 1 - 0.3 * macio((t - 0.7) / 0.3));
    },
    corda(x, z, h, gira) { // voltas de cabo empilhadas; cada uma repete o mesmo bocado da pintura, cortado pelos riscos da torcedura
      const k = h / 240, G = 13;
      for (const [R, y, dx, dz] of [[122, 0, 0, 0], [120, 22, 3, -2], [116, 44, -3, 2], [97, 6, 0, 1], [96, 28, -2, -2], [93, 49, 2, 2]]) {
        const N = Math.round((VOLTA * R) / 46), g0 = gira + R + y;
        for (let i = 0; i < N; i++) cabo('corda', 3, (s) => { const w = ((i + s) / N) * VOLTA + g0; return [x + k * (dx + R * Math.cos(w)), k * (G + y), z + k * (dz + R * Math.sin(w))]; }, () => G * k, (s, q) => [mede(134, 178, s) - 10 * q, mede(153, 158, s) + 9 * q]);
      }
      const risco = porPontos([[92, 178], [104, 192], [118, 206], [136, 219]]), P = [[122, 0], [128, 34], [142, 62], [160, 86]].map(([a, b]) => [x + k * (a * Math.cos(gira) - b * Math.sin(gira)), k * 12, z + k * (a * Math.sin(gira) + b * Math.cos(gira))]);
      cabo('corda', 8, porPontos(P), (s) => k * mede(12, 11, s), (s, q) => { const [a, b] = risco(s), m = mede(8, 13, s); return [a + 0.7 * m * q, b - 0.7 * m * q]; });
    },
  };
  // ---------- fim dos maciços ----------

  // ---------- o pano das velas, que ondula ----------
  // Ao contrário do resto, a forma conta-se outra vez em cada desenho, e com ela o contorno. Mexe-se a vela toda, cantos incluídos; a verga roda com ela à volta do mastro e os cabos vão atrás da ponta a que estão atados
  // VENTO: em partes da barriga da vela. respira: enche e esvazia toda; onda: as pregas que descem por ela; beira: os dois lados; cantos: a parte de baixo, para a frente, para os lados e para cima; roda: quanto a verga roda, em radianos; veloz: 1 = brisa; luz: quanto as pregas clareiam e escurecem
  const VENTO = { respira: 0.2, onda: 0.18, beira: 0.16, cantos: 0.4, roda: 0.045, veloz: 1, luz: 0.09 }, VELA = [12, 14]; // VELA: em quantas fatias se corta cada uma, de lado e de alto
  /** nos: [{ p: o sítio no mundo, m: a cor, d: como se mexe (ver 'prega' em caravela; null = quieto) }]; ordem: os vértices de g[lote], pelo número do nó; riscados: quantos dos primeiros levam contorno. */
  function veste(lote, nos, ordem, riscados, grosso) {
    const pos = []; for (let i = 0; i < riscados; i++) pos.push(...nos[ordem[i]].p);
    const buf = gl.createBuffer(), dados = new Float32Array(ordem.length * 7), molde = Tinta?.molda(pos, [], grosso, true) || null; gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferData(gl.ARRAY_BUFFER, dados, gl.DYNAMIC_DRAW);
    const qual = new Map(nos.map((n, k) => [n.p.join(), k])), quais = []; if (molde) for (let i = 0; i < molde.v.length; i += 3) quais.push(qual.get(molde.v.slice(i, i + 3).join()));
    return { lote, nos, ordem, buf, dados, molde, quais, risco: new Float32Array(quais.length * 3), agora: nos.map(() => [0, 0, 0, 0]) };
  }
  function ondula({ nos, ordem, buf, dados, molde, quais, risco, agora: aqui }, tempo, fase) {
    const { sin, cos } = Math, T = tempo * VENTO.veloz;
    nos.forEach(({ p, m: cor, d }, k) => {
      const q = aqui[k]; q[0] = p[0]; q[1] = p[1]; q[2] = p[2]; q[3] = cor; if (!d) return;
      const { s, t, f, eixo, para, lado, sobe, meio } = d, F = fase + f, w = T * 1.9 - t * 5 + s * 2.2 + F, C = VENTO.cantos, b = 2 * s - 1, baixo = t ** 1.5; // b: de que lado do mastro
      const roda = VENTO.roda * (1 + 0.5 * t) * (0.7 * sin(T * 0.55 + F - t * 0.7) + 0.3 * sin(T * 0.93 + F * 1.7 - t * 0.7)); // em baixo vai um pouco atrasada
      const frente = meio * (VENTO.respira * (0.65 * sin(T * 0.8 + F) + 0.35 * sin(T * 1.37 + F * 1.7)) + VENTO.onda * sin(w)) + b * b * sin(Math.PI * t) * VENTO.beira * sin(T * 2.3 - t * 6 + F + s * 2)
        + C * baixo * (0.8 + 0.5 * sin(T * 0.9 + F) + 0.7 * b * sin(T * 1.25 + F * 1.3)); // a meio só para a frente, para não entrar no mastro
      const desvia = 0.5 * C * t * sin(T * 0.7 + F + 1);
      q[0] += para[0] * frente + lado[0] * desvia - roda * eixo[1]; q[1] += sobe * 0.35 * C * t * t * sin(T * 0.9 + F); q[2] += para[1] * frente + lado[1] * desvia + roda * eixo[0]; q[3] = cor * (1 + VENTO.luz * meio * cos(w));
    });
    for (let i = 0, o = 0; i < ordem.length; i++, o += 7) { const q = aqui[ordem[i]]; dados[o] = q[0]; dados[o + 1] = q[1]; dados[o + 2] = q[2]; dados[o + 3] = dados[o + 4] = dados[o + 5] = q[3]; dados[o + 6] = 1; }
    gl.bindBuffer(gl.ARRAY_BUFFER, buf); gl.bufferSubData(gl.ARRAY_BUFFER, 0, dados);
    if (molde) { for (let i = 0, o = 0; i < quais.length; i++, o += 3) { const q = aqui[quais[i]]; risco[o] = q[0]; risco[o + 1] = q[1]; risco[o + 2] = q[2]; } Tinta.mexe(molde, risco); }
  }
  function mostraVela({ lote, buf }) { const [de, n] = lotes[lote]; campos(buf, 7, [[0, 3, 0], [2, 4, 3]]); campos(fixo, F, [[1, 2, de * F + 3]]); campos(luzes, 2, [[3, 2, de * 2]]); gl.drawArrays(gl.TRIANGLES, 0, n); usaFixo(); } // a pintura e a luz são as de sempre

  // ---------- caravelas, maciças ----------
  // As formas seguem a pintura (752 por 760 pontos), que é um navio visto de lado: x e y são os dela, z é a largura, que ela não mostra. Cada ponto do casco e das velas leva a cor do ponto da pintura onde calha
  /** x, z: o sítio; h: a altura; fundo: que parte fica debaixo de água; rumo: para onde aponta a proa (0 = este, a crescer para sul); l: 1 ou -1, o lado para que se viram as velas. */
  function caravela(lote, { x: x0, z: z0, h, fundo, rumo: g, l }) {
    const { sin, cos, abs, min, max, hypot } = Math, k = h / 760, NIVEL = 760 * (1 - fundo), MEIO = 374, c = cos(g), q = sin(g), { r } = ONDE.caravela;
    const em = ([x, y, z]) => [x0 + k * ((x - MEIO) * c - z * q), -MAR + (NIVEL - y) * k, z0 + k * ((x - MEIO) * q + z * c)];
    const segue = (P, v, i = 0) => { let n = 1; while (n < P.length - 1 && P[n][i] < v) n++; const a = P[n - 1], b = P[n], t = max(0, min(1, (v - a[i]) / (b[i] - a[i]))); return mede(a[1 - i], b[1 - i], t); }; // i = 0: dá y para um x; i = 1: x para um y
    const POPA = [[3, 540], [4, 582], [28, 601], [125, 737], [148, 760]], PROA = [[750, 540], [749, 547], [620, 737], [604, 760]], CINTA = [[28, 601], [47, 608], [179, 648], [282, 664], [409, 668], [517, 657], [562, 645], [695, 610], [707, 607]]; // as duas pontas do casco e a linha do convés
    const re = (y) => segue(POPA, y, 1), vante = (y) => segue(PROA, y, 1), cinta = (x) => segue(CINTA, x), cimoRe = (x) => 556 + 0.2545 * x, cimoVante = (x) => 573 - 0.181 * (x - 606), FIM = 752;
    const aoLongo = (x, y) => max(0, min(1, (x - re(y)) / (vante(y) - re(y))));
    const meia = (x, y) => { const u = 2 * aoLongo(x, y) - 1, w = cinta(x), t = max(0, (y - w) / (FIM - w)); return 105 * (u < 0 ? 1 - 0.45 * (-u) ** 2.2 : 1 - u ** 2.4) * (1 - 0.5 * t ** 1.7); }; // meia largura: cheio atrás, em bico à frente, mais estreito em baixo
    const daqui = (x, y) => [mede(re(y) + 8, vante(y) - 18, aoLongo(x, y)), min(y + 2, 750)]; // um nada para dentro do contorno, que lá fora a pintura é transparente
    const vai = (s) => abs(((s % 2) + 2) % 2 - 1), tabua = (a, b) => { const x = 45 + 95 * vai(a); return [x, cimoRe(x) + 12 + 14 * b]; }, roxo = (a, b) => [250 + 140 * vai(a), 625 + 14 * b]; // madeira do castelo da popa e o roxo do convés
    const pele = (nu, nv, P, uv, lado, m = 1, onde = lote) => pano(onde, nu, nv, (s, t) => em(P(s, t)), (s, t) => { const [a, b] = uv(s, t, P(s, t)); return [r[0] + a / 2048, r[1] + b / 2048]; }, (s, t) => { const [a, y, b] = lado(s, t); return [a * c - b * q, y, a * q + b * c]; }, [m, m, m, 1]);
    const CIMA_ = () => [0, 1, 0], costado = (d) => (s) => { const a = 1.2 * (s - 0.5), m = hypot(a, 1); return [(0.6 * a) / m, 0.8, (0.6 * d) / m]; }; // a sombra já vem pintada: a luz só a ajuda

    const TRACO_NAVIO = 0.0042 * h, tracos = [risco(() => { // o contorno a tinta: o casco e, mais abaixo, os mastros e as velas. Os cabos não: são finos e já escuros. TRACO_NAVIO: a grossura, à medida do navio
    for (const d of [1, -1]) {
      const n = costado(d), cor = (s, t, [x, y]) => daqui(x, y);
      pele(32, 7, (s, t) => { const x = mede(28, 707, s), w = cinta(x), u = aoLongo(x, w), y = mede(w, FIM, t), X = mede(re(y), vante(y), u); return [X, y, d * meia(X, y)]; }, cor, n);
      const tras = (s, t) => { const x = mede(4, 165, s), y = mede(cimoRe(x), x < 35 ? 582 + (x - 4) * 0.75 : cinta(x) + 4, t); return [x, y]; }, frente = (s, t) => { const b = mede(560, 704, s), a = mede(606, 748, s); return [mede(a, b, t), mede(cimoVante(a), cinta(b) + 4, t)]; };
      for (const [f, w] of [[tras, 0.62], [frente, 0.62]]) {
        pele(12, 3, (s, t) => { const [x, y] = f(s, t); return [x, y, d * (meia(x, y) + 3)]; }, cor, n);
        pele(12, 1, (s, t) => { const [x, y] = f(s, t * 0.5); return [x, y, d * max(0, meia(x, y) - 5)]; }, (s, t) => roxo(s * 2, t), costado(-d), w);
      }
      pele(16, 1, (s, t) => { const x = mede(160, 600, s), y = cinta(x) + 16 * t; return [x, y, d * (meia(x, y) - 5)]; }, (s, t) => roxo(s * 3, t), costado(-d), 0.8);
      for (const [a, b, y] of [[4, 166, cimoRe], [606, 748, cimoVante], [166, 562, cinta]]) { // os corrimãos
        const P = (x, y1, fora) => [x, y1, d * max(0, meia(x, y(x)) + fora)];
        pele(14, 1, (s, t) => { const x = mede(a, b, s); return P(x, y(x) - 3, mede(6, -8, t)); }, (s, t) => tabua(s * 3, 0.3 * t), CIMA_, 1.05);
        pele(14, 1, (s, t) => { const x = mede(a, b, s); return P(x, y(x) - 3 + 8 * t, 6); }, (s, t) => tabua(s * 3, 0.5 + 0.3 * t), n, 0.8);
      }
    }
    for (const [a, b, y] of [[5, 163, (x) => cimoRe(x) + 17], [155, 610, (x) => cinta(x) + 15], [600, 746, (x) => cimoVante(x) + 16]]) pele(16, 2, (s, t) => { const x = mede(a, b, s), y1 = y(x); return [x, y1, mede(-1, 1, t) * max(0, meia(x, y1) - 4)]; }, (s, t) => roxo(s * 3, t), CIMA_, 0.95); // os três conveses
    const travessa = (nv, x, y, fora, uv, lado, m) => pele(4, nv, (s, t) => { const y1 = y(t), x1 = x(y1); return [x1, y1, mede(-1, 1, s) * (meia(x1, y1) + fora)]; }, uv, () => lado, m);
    travessa(3, () => 165, (t) => mede(598, 662, t), 2, (s, t) => tabua(s, t), [0.6, 0.8, 0], 0.72);
    travessa(3, (y) => 606 - (y - 573) * 0.62, (t) => mede(573, 660, t), 2, (s, t) => tabua(s, t), [-0.6, 0.8, 0], 0.72);
    travessa(10, re, (t) => mede(556, FIM, t), 3, (s, t) => (t < 0.25 ? tabua(s, t * 4) : [230 + 200 * s, 703 + 42 * t]), [-0.6, 0.8, 0], 0.88); // o painel da popa
    for (const d of [1, -1]) pele(1, 8, (s, t) => { const y = mede(543, FIM, t); return [vante(y) + mede(-14, 6, s), y, 6 * d]; }, (s, t) => tabua(t * 2, s), costado(d), 0.8); // a roda da proa
    pele(1, 8, (s, t) => { const y = mede(543, FIM, t); return [vante(y) + 6, y, mede(-6, 6, s)]; }, (s, t) => tabua(t * 2, s), () => [0.6, 0.8, 0], 0.9);
    pele(1, 1, (s, t) => [vante(543) + mede(-14, 6, t), 543, mede(-6, 6, s)], (s, t) => tabua(t, s), CIMA_, 1);
    }, TRACO_NAVIO)];

    /** Um pau ou um cabo redondo, de A a B. grossura(s): o raio; uv(s, f), com f de -1 a 1 de um lado ao outro. */
    function pau(A, B, partes, lados, grossura, uv, m = 1, faz = pele) {
      const v = B.map((b, i) => b - A[i]), M = hypot(...v), [a, b, e] = v.map((n) => n / M), w = hypot(a, b) || 1, U = [b / w, -a / w, 0], V = [-e * U[1], e * U[0], a * U[1] - b * U[0]]; // U: de través, no plano da pintura
      const roda = (t) => { const w1 = t * VOLTA; return U.map((u, i) => u * cos(w1) + V[i] * sin(w1)); };
      faz(partes, lados, (s, t) => { const n = roda(t), R = grossura(s); return A.map((p, i) => p + v[i] * s + n[i] * R); }, (s, t) => uv(s, 1 - 4 * abs(t - 0.5)), (s, t) => { const n = roda(t); return [0.7 * n[0], 0.5 - 0.5 * n[1], 0.7 * n[2]]; }, m);
    }
    // o que se mexe com o vento: fica num lote à parte (ver 'veste'). quem(s, t, ponto): como se mexe cada ponto
    const VIVO = 'velas_' + lote, nos = [], ordem = [], vivo = (quem) => (nu, nv, P, uv, lado, m = 1) => {
      pele(nu, nv, P, uv, lado, m, VIVO); const de = nos.length;
      for (let b = 0; b <= nv; b++) for (let a = 0; a <= nu; a++) { const p = P(a / nu, b / nv); nos.push({ p: em(p), m, d: quem(a / nu, b / nv, p) }); }
      for (let b = 0; b < nv; b++) for (let a = 0; a < nu; a++) { const n = de + b * (nu + 1) + a; ordem.push(n, n + 1, n + nu + 2, n, n + nu + 2, n + nu + 1); } // como em 'pano'
    };
    const INCLINA = 0.61, tan = Math.tan(INCLINA), ENCHE = 2.6; // quanto as vergas rodam à volta do mastro: visto de lado, tudo calha onde está pintado. ENCHE: quanto as velas se enchem para a frente, em barrigas
    // pe e cimo: do mastro; pinta: onde está ele à vista na pintura, [x, de y, a y], em baixo e em cima da vela; esq e dir: as beiras da vela, de cima para baixo; sobe: o arco de baixo; d: quanto a vela fica à frente do mastro
    const MASTROS = [
      { pe: [167, 668], cimo: [176, 143], raio: [13, 5], pinta: [[168, 505, 590], [176, 152, 235]], gavea: [248, 15], verga: [[120, 269], [240, 255]], esq: [[127, 272], [111, 335], [101, 385], [97, 436], [113, 495]], dir: [[228, 261], [218, 310], [217, 375], [220, 427], [235, 500]], sobe: 19, d: 19, barriga: 20 },
      { pe: [512, 672], cimo: [536, 1], raio: [17, 6], pinta: [[512, 510, 630], [536, 8, 108]], gavea: [125, 20], verga: [[436, 157], [667, 124]], esq: [[446, 162], [413, 249], [390, 329], [383, 400], [399, 490]], dir: [[651, 134], [625, 226], [606, 305], [596, 400], [601, 521]], sobe: 28, d: 25, barriga: 34 },
    ];
    let naVela; tracos.push(risco(() => { naVela = MASTROS.map(({ pe, cimo, raio, pinta: [baixo, alto], gavea, verga, esq, dir, sobe, d, barriga }, i) => {
      const eixo = (y) => segue([cimo, pe], y, 1), meioV = eixo((verga[0][1] + verga[1][1]) / 2), plano = (x, y, fora = d) => [x + (fora - d) * sin(INCLINA), y, l * (fora * cos(INCLINA) - (x - meioV) * tan)];
      const corMastro = (y, f) => { const [x, a, b] = y > gavea[0] ? baixo : alto, R = y > gavea[0] ? raio[0] : raio[1], p = y > a && y < b ? y : a + (b - a) * vai((y - a) / (b - a) + 1); return [x + 0.75 * R * f, p]; };
      pau([pe[0], pe[1], 0], [cimo[0], cimo[1], 0], 24, 10, (s) => mede(raio[0], raio[1], s), (s, f) => corMastro(mede(pe[1], cimo[1], s), f));
      const [yG, rG] = gavea, xG = eixo(yG), escuro = (s, f) => [alto[0] + 3 * f, mede(alto[1], alto[2], 0.8 + 0.15 * s)]; // o cesto da gávea
      pau([xG, yG + 7, 0], [xG, yG - 7, 0], 2, 12, () => rG, escuro, 1.3); pele(12, 1, (s, t) => [xG + rG * t * cos(s * VOLTA), yG - 7, rG * t * sin(s * VOLTA)], escuro, CIMA_, 1.5);
      const corVerga = (s, f) => { const u = mede(0.55, 0.92, s); return [mede(verga[0][0], verga[1][0], u), mede(verga[0][1], verga[1][1], u) + 2 * f]; };
      const curva = (P, t) => { const u = t * 4, i = min(3, Math.floor(u)), f = u - i, [a, b, e, o] = [-1, 0, 1, 2].map((j) => P[max(0, min(4, i + j))]); return [0, 1].map((j) => 0.5 * (2 * b[j] + (e[j] - a[j]) * f + (2 * a[j] - 5 * b[j] + 4 * e[j] - o[j]) * f * f + (3 * b[j] - a[j] - 3 * e[j] + o[j]) * f * f * f)); };
      const pano2 = (s, t) => { const a = curva(esq, t), b = curva(dir, t); return [mede(a[0], b[0], s), mede(a[1], b[1], s) - sobe * 4 * s * (1 - s) * t ** 3]; };
      // na pintura o vento leva as velas para a esquerda, que aqui é a popa: dela só fica a cor (pano2). As beiras descem a direito da verga, sem a inclinação para trás que têm na pintura (torta), e a vela enche para a frente, para o lado da proa
      const torta = (esq[0][0] + dir[0][0] - esq[4][0] - dir[4][0]) / 2, reta = (P, y) => mede(P[0][0], P[4][0] + torta, (y - P[0][1]) / (P[4][1] - P[0][1])), pano3 = (s, t) => [mede(reta(esq, curva(esq, t)[1]), reta(dir, curva(dir, t)[1]), s), pano2(s, t)[1]];
      const P = (s, t) => plano(...pano3(s, t), d + 2 + barriga * (ENCHE * sin(Math.PI * t) + 0.5 * t) + barriga * 4 * s * (1 - s) * sin(Math.PI * (0.08 + 0.86 * t))), fx = sin(INCLINA), fz = l * cos(INCLINA);
      const B = barriga * k, para = [B * (fx * c - fz * q), B * (fx * q + fz * c)], lado = [-para[1], para[0]];
      const prega = (s, t, [x, y, z]) => { const [X, , Z] = em([x, y, z]), [X0, , Z0] = em([eixo(y), y, 0]); return { s, t, f: i * 1.3, eixo: [X - X0, Z - Z0], para, lado, sobe: B, meio: 4 * s * (1 - s) * min(1, t * 3) * (0.6 + 0.4 * t) }; }; // s, t: que ponto da vela; eixo: do mastro até ele
      const naVerga = (s, t, p) => prega(0.5, 0, p), naBeira = (s, y) => { let a = 0, b = 1; for (let n = 0; n < 30; n++) { const m = (a + b) / 2; if (pano2(s, m)[1] < y) a = m; else b = m; } const p = P(s, a); return [p, prega(s, a, p)]; }; // naBeira: o ponto de um lado da vela à altura y, e como se mexe
      const vela = () => {
        vivo((s, t, p) => prega(s, t, p))(...VELA, P, (s, t) => pano2(mede(0.02, 0.98, s), mede(0.015, 0.985, t)), CIMA_, 0.9);
        pau(plano(...verga[0]), plano(...verga[1]), 8, 8, (s) => 6 - 2.5 * abs(2 * s - 1), corVerga, 1, vivo(naVerga));
      };
      return { plano, eixo, corVerga, vela, naVerga, naBeira };
    }); }, TRACO_NAVIO));
    for (const v of naVela) v.vela(); const riscados = ordem.length; // daqui para baixo, só cabos, que não levam contorno
    const cabo = (A, B, dA = null, dB = null) => pau(A, B, 1, 5, () => 1.7, naVela[1].corVerga, 1, dA || dB ? vivo((s) => (s ? dB : dA)) : pele), naBorda = (x, y, d) => [x, y, d * (meia(x, y) + 2)], [mez, gr] = naVela; // dA e dB: como se mexe cada ponta (null = quieta)
    for (const [v, topo, pontas] of [[mez, 195, [[143, 262], [213, 254]]], [gr, 48, [[474, 149], [625, 128]]]]) for (const p of pontas) cabo([v.eixo(topo), topo, 0], v.plano(...p), null, v.naVerga(0, 0, v.plano(...p)));
    for (const d of [1, -1]) { { const [A, dA] = mez.naBeira(1, 285); cabo(A, naBorda(409, 666, d), dA); } cabo([mez.eixo(285), 285, 0], naBorda(48, 566, d)); }
    { const [A, dA] = gr.naBeira(1, 262); cabo(A, [742, 546, 0], dA); } // os da frente saem da beira das velas, como na pintura, para não as furarem
    for (const [v, s, a, b] of [[mez, 0, [113, 495], [90, 578]], [mez, 1, [235, 500], [318, 665]], [gr, 0, [399, 490], [447, 663]], [gr, 1, [601, 521], [640, 566]]]) { const [A, dA] = v.naBeira(s, a[1]); cabo(A, naBorda(...b, Math.sign(A[2]) || 1), dA); }
    const velas = veste(VIVO, nos, ordem, riscados, TRACO_NAVIO); tracos.push(velas.molde);

    const linha = []; for (let i = 0; i <= 16; i++) { const x = mede(re(NIVEL), vante(NIVEL), i / 16), [X, , Z] = em([x, NIVEL, 0]), z = meia(x, NIVEL) * k; linha.push([X, Z, -q * z, c * z, i / 8 - 1]); } // a linha de água, para a espuma: o meio, a meia largura e onde vai, de -1 a 1
    return Object.assign(linha, { tracos, velas });
  }
  // ---------- fim das caravelas ----------

  // ---------- botes e barcos, maciços ----------
  // Como as caravelas: x e y são os da pintura de cada um, z é a largura. As pinturas mostram-nos de lado; o bote, um pouco de cima, por isso a sua beira (BEIRA) não é a que lá está (PINTADA)
  // FORA e DENTRO: as duas beiras do pau de cada ponta, atrás e à frente; BASE: até onde há casco pintado; FIM: onde o casco acaba, já debaixo de água; CHAO: o fundo por dentro, sempre acima da água, senão via-se o mar lá dentro; TRAVE: os bancos, [x, y, largura]
  const CASCOS = {
    bote: { comprido: 806, alto: 220, meia: 122, FIM: 200, CHAO: 166, TRAVE: [[290, 114, 30]],
      FORA: [[[2, 12], [2, 24], [10, 58], [25, 100], [50, 150], [92, 200]], [[803, 6], [800, 14], [780, 60], [748, 115], [715, 150], [650, 200]]], DENTRO: [[[25, 12], [27, 24], [33, 45], [38, 80], [55, 112], [75, 150], [115, 200]], [[778, 6], [772, 14], [755, 62], [735, 95], [710, 132], [680, 165], [625, 200]]],
      BEIRA: [[26, 38], [110, 62], [200, 77], [330, 87], [430, 89], [540, 85], [640, 72], [720, 54], [764, 40]], PINTADA: [[38, 52], [75, 74], [110, 97], [150, 116], [200, 130], [250, 135], [275, 139], [300, 147], [325, 146], [345, 142], [400, 141], [500, 135], [550, 129], [600, 121], [650, 106], [700, 87], [750, 64]], BASE: [[97, 186], [180, 192], [250, 202], [330, 209], [430, 210], [520, 203], [570, 197], [640, 193]],
      bordo: (a, b) => { const x = 105 + 145 * a; return [x, (x < 150 ? 88 + (x - 100) * 0.36 : x < 200 ? 106 + (x - 150) * 0.26 : 119 + (x - 200) * 0.1) + 2.5 * b]; }, dentro: (a, b) => { const x = 118 + 56 * a; return [x, mede(52, 78 + (x - 118) * 0.3, b)]; }, banco: (a, b) => [264 + 42 * a + 4.5 * (2 * b - 1), 72 + 48 * a - 4 * (2 * b - 1)] },
    barco: { comprido: 899, alto: 460, meia: 138, FIM: 440, CHAO: 380, TRAVE: [[432, 356, 34], [655, 346, 30]],
      FORA: [[[2, 164], [20, 215], [50, 280], [100, 360], [150, 418], [175, 440]], [[894, 227], [865, 285], [830, 345], [795, 410], [774, 440]]], DENTRO: [[[6, 164], [34, 205], [42, 235], [62, 275], [90, 320], [120, 365], [188, 440]], [[886, 227], [866, 238], [852, 270], [850, 285], [820, 330], [780, 385], [734, 440]]],
      BEIRA: [[34, 224], [50, 231], [100, 257], [150, 279], [200, 297], [250, 311], [300, 321], [350, 328], [400, 333], [475, 336], [550, 334], [600, 330], [650, 323], [700, 313], [750, 301], [800, 285], [856, 266]], PINTADA: [[50, 243], [100, 270], [150, 292], [200, 310], [250, 324], [300, 334], [350, 341], [400, 346], [475, 349], [550, 347], [600, 343], [650, 336], [700, 326], [750, 314], [800, 298], [850, 280]], BASE: [[190, 432], [270, 426], [320, 427], [400, 444], [500, 450], [600, 446], [700, 442], [740, 440]],
      bordo: (a, b) => { const x = 200 + 300 * a; return [x, 343.7 - 36 * ((475 - x) / 275) ** 2 + 3 * b]; }, dentro: (a, b) => [330 + 260 * a, mede(362, 424, b)], banco: (a, b) => [430 + 130 * a, 362 + 10 * b] },
  };
  /** n: 'bote' ou 'barco'; o resto, como em 'caravela'. */
  function barquinho(lote, { n: qual, x: x0, z: z0, h, fundo, rumo: g, l }) {
    const CLARO = 0.84, { sin, cos, abs, min, max, hypot } = Math, C = CASCOS[qual], { FIM, CHAO } = C, k = h / C.alto, NIVEL = C.alto * (1 - fundo), c = cos(g), q = sin(g), { r } = ONDE[qual]; // CLARO: ao sol, com a claridade que tinham as imagens
    const em = ([x, y, z]) => [x0 + k * ((x - C.comprido / 2) * c - z * q), -MAR + (NIVEL - y) * k, z0 + k * ((x - C.comprido / 2) * q + z * c)];
    const segue = (P, v, i = 0) => { let j = 1; while (j < P.length - 1 && P[j][i] < v) j++; const a = P[j - 1], b = P[j], t = max(0, min(1, (v - a[i]) / (b[i] - a[i]))); return mede(a[1 - i], b[1 - i], t); }; // i = 0: dá y para um x; i = 1: x para um y
    const beira = (x) => segue(C.BEIRA, x), [re, vante] = [0, 1].map((p) => (y) => mede(segue(C.FORA[p], y, 1), segue(C.DENTRO[p], y, 1), 0.6)); // o casco nasce de dentro dos paus das pontas
    const aoLongo = (x, y) => max(0, min(1, (x - re(y)) / (vante(y) - re(y)))), vai = (s) => abs(((s % 2) + 2) % 2 - 1);
    const meia = (x, y) => { const w = beira(x), t = max(0, (y - w) / (FIM - w)); return C.meia * (1 - abs(2 * aoLongo(x, y) - 1) ** 2.3) * (1 - 0.5 * t ** 1.7); }; // meia largura: em bico nas duas pontas, mais estreito em baixo
    const casco = (x, y) => { const w = beira(x), b = mede(segue(C.PINTADA, x), segue(C.BASE, x), max(0, min(1, (y - w) / (FIM - w)))); return [mede(segue(C.DENTRO[0], b, 1) + 4, segue(C.DENTRO[1], b, 1) - 4, aoLongo(x, y)), b]; };
    const pele = (nu, nv, P, uv, lado, m = 1) => pano(lote, nu, nv, (s, t) => em(P(s, t)), (s, t) => { const [a, b] = uv(s, t, P(s, t)); return [r[0] + a / 2048, r[1] + b / 2048]; }, (s, t) => { const [a, y, b] = lado(s, t); return [a * c - b * q, y, a * q + b * c]; }, [m * CLARO, m * CLARO, m * CLARO, 1]);
    const CIMA_ = () => [0, 1, 0], costado = (d) => (s) => { const a = 1.2 * (s - 0.5), m = hypot(a, 1); return [(0.6 * a) / m, 0.8, (0.6 * d) / m]; };
    /** Um pau redondo, de A a B, com as pontas tapadas. grossura(s): o raio, ou [de alto, de largo]; uv(s, a, b), com a e b de -1 a 1, de alto e de largo. */
    function pau(A, B, partes, lados, grossura, uv, m = 1) {
      const v = B.map((b, i) => b - A[i]), M = hypot(...v), [a, b, e] = v.map((n) => n / M), w = hypot(a, b) || 1, U = [b / w, -a / w, 0], V = [-e * U[1], e * U[0], a * U[1] - b * U[0]];
      const roda = (t, R) => { const w1 = t * VOLTA, [f, o] = [R].flat(); return U.map((u, i) => u * cos(w1) * f + V[i] * sin(w1) * (o ?? f)); }, em1 = (s, t, R) => { const n = roda(t, R); return A.map((p, i) => p + v[i] * s + n[i]); };
      pele(partes, lados, (s, t) => em1(s, t, grossura(s)), (s, t) => uv(s, cos(t * VOLTA), sin(t * VOLTA)), (s, t) => { const n = roda(t, 1); return [0.7 * n[0], 0.5 - 0.5 * n[1], 0.7 * n[2]]; }, m);
      for (const s of [0, 1]) pele(lados, 1, (t, f) => em1(s, t, [grossura(s)].flat().map((R) => R * f)), (t, f) => uv(s, f * cos(t * VOLTA), f * sin(t * VOLTA)), () => [0.3, 0.8, 0.3], m);
    }

    const [x1, x2] = [C.BEIRA[0][0], C.BEIRA[C.BEIRA.length - 1][0]], tracos = [risco(() => { // o contorno a tinta, como nas caravelas: tudo menos os cabos
      for (const d of [1, -1]) {
        const naBeira = (s, fora, desce) => { const x = mede(x1, x2, s), y = beira(x); return [x, y + desce, d * max(0, meia(x, y) + fora)]; };
        const parede = (y0, y1, fora) => (s, t) => { const x = mede(x1, x2, s), w = beira(x), u = aoLongo(x, w), y = mede(w + y0, y1, t), X = mede(re(y), vante(y), u); return [X, y, d * max(0, meia(X, y) + fora)]; };
        pele(28, 7, parede(4, FIM, 0), (s, t, [x, y]) => casco(x, y), costado(d));
        pele(28, 3, parede(4, CHAO, -8), (s, t) => C.dentro(vai(s * 6), t), costado(-d), 0.86); // a espessura das tábuas: menos do que isto e os riscos de dentro viam-se por fora
        pele(28, 1, (s, t) => naBeira(s, mede(5, -14, t), -3), (s, t) => C.bordo(vai(s * 2), 2 * t - 1), CIMA_, 1.05); // a borda, por cima, por fora e por dentro
        pele(28, 1, (s, t) => naBeira(s, 5, -3 + 8 * t), (s, t) => C.bordo(vai(s * 2), t), costado(d), 0.85); pele(28, 1, (s, t) => naBeira(s, -14, -3 + 8 * t), (s, t) => C.bordo(vai(s * 2), t), costado(-d), 0.7);
        if (qual === 'bote') for (const x of [125, 215, 370, 470, 580, 675]) { // as cavernas, que a pintura mostra por dentro
          const P = (X, fora) => (t) => { const y = mede(beira(x) + 4, CHAO, t); return [X, y, d * max(0, meia(X, y) + fora)]; }, cor = (s, t) => [181 + 5 * s, 58 + 44 * t];
          pele(1, 3, (s, t) => P(x - 4 + 8 * s, -14)(t), cor, costado(-d), 0.8); for (const e of [-4, 4]) pele(1, 3, (s, t) => P(x + e, -8 - 6 * s)(t), cor, () => [e / 8, 0.6, 0], 0.6);
        }
      }
      pele(20, 2, (s, t) => { const x = mede(re(CHAO), vante(CHAO), s); return [x, CHAO, mede(-1, 1, t) * max(0, meia(x, CHAO) - 8)]; }, (s, t) => C.dentro(vai(s * 4), mede(0.55, 0.95, t)), CIMA_, 0.68);
      for (const p of [0, 1]) { // os dois paus das pontas, com o alto de fora
        const cimo = C.FORA[p][0][1], fora = (y) => segue(C.FORA[p], y, 1), dentro = (y) => segue(C.DENTRO[p], y, 1), y = (t) => mede(cimo, FIM, t), n = p ? 1 : -1, cor = (s, t) => { const b = mede(cimo + 16, FIM - 14, t); return [mede(fora(b) - 5 * n, dentro(b) + 4 * n, s), b]; };
        for (const d of [1, -1]) pele(1, 10, (s, t) => [mede(fora(y(t)), dentro(y(t)), s), y(t), 7 * d], cor, costado(d));
        for (const [f, s1] of [[fora, 0.35], [dentro, 0.65]]) pele(1, 10, (s, t) => [f(y(t)), y(t), 7 * (2 * s - 1)], (s, t) => cor(s1, t), () => [f === fora ? 0.6 * n : -0.6 * n, 0.8, 0], 0.92);
        pele(1, 1, (s, t) => [mede(fora(cimo), dentro(cimo), s), cimo, 7 * (2 * t - 1)], (s) => cor(mede(0.3, 0.7, s), 0.03), CIMA_, 1.08);
      }
      for (const [x, y, largo] of C.TRAVE) { // os bancos
        const P = (a, b, y1) => { const X = x + largo * (a - 0.5); return [X, y1, (2 * b - 1) * (meia(X, y1) - 9)]; };
        pele(1, 4, (s, t) => P(s, t, y), (s, t) => C.banco(t, s), CIMA_); for (const e of [0, 1]) pele(4, 1, (s, t) => P(e, s, y + 7 * t), (s, t) => C.banco(s, t), () => [e ? 0.6 : -0.6, 0.6, 0], 0.7);
      }
    }, 0.005)];

    if (qual === 'bote') tracos.push(risco(() => { // os dois remos, pousados como na pintura: um de borda a borda, o outro com o punho no fundo
      const cabo = (s, a) => [mede(530, 372, s), mede(119, 62, s) + 2.5 * a], pa = (s, a, b) => [mede(358, 308, s) + 2 * b, mede(55, 40, s) + 6 * b];
      for (const [A, B] of [[[545, 79, meia(545, 85) - 2], [300, 78, -152]], [[405, 160, 48], [662, 50, -112]]]) {
        const meio = A.map((v, i) => mede(v, B[i], 0.74));
        pau(A, meio, 6, 8, () => 4, cabo); pau(meio, B, 6, 10, (s) => [3, 4 + 10 * macio(s / 0.45) - 3 * macio((s - 0.8) / 0.2)], pa);
      }
    }, 0.005));
    if (qual === 'barco') { // o mastro, a verga com a vela enrolada, a cruzá-lo à frente, e os cabos
      const INCLINA = 0.35, MASTRO = 432, d = 24, plano = (x, y) => [x, y, l * (d * cos(INCLINA) - (x - MASTRO) * Math.tan(INCLINA))], EIXO = [[228, 8], [250, 20.5], [300, 38], [350, 59], [400, 73], [450, 94], [500, 115.5], [550, 132], [600, 154], [620, 160]], eixo = (x) => segue(EIXO, x);
      tracos.push(risco(() => {
        pau([MASTRO, CHAO, 0], [MASTRO + 5, 2, 0], 16, 10, (s) => mede(9.5, 6.5, s), (s, a) => { const y = mede(CHAO, 2, s); return [432 + 6 * a, y > 320 ? 640 - y : y > 125 ? y : 250 - y]; });
        pau(plano(224, 4), plano(242, 13), 1, 8, () => 6, (s, a) => [mede(252, 262, s), 22 + 3 * s + 6 * a]);
        pau(plano(238, 11), plano(620, 159), 24, 12, (s) => (15 - 2.5 * s + 1.3 * sin(s * 26)) * (s < 0.02 || s > 0.98 ? 0.8 : 1), (s, a) => { const x = mede(250, 606, s); return [x, eixo(x) + 10.5 * a]; });
      }, 0.005));
      const cabo = (A, B) => pau(A, B, 1, 5, () => 1.7, (s, a) => [435 + 3 * a, 104 + 3 * s]), topo = [436, 20, 0]; // da cor do nó escuro por baixo da verga
      for (const x of [330, 472, 560]) cabo(topo, plano(x, eixo(x) - 11)); for (const e of [1, -1]) cabo([435, 26, 0], [168, beira(168) - 2, e * meia(168, beira(168))]); cabo(plano(618, 160), [848, 266, 0]);
    }

    const linha = []; for (let i = 0; i <= 16; i++) { const x = mede(re(NIVEL), vante(NIVEL), i / 16), [X, , Z] = em([x, NIVEL, 0]), z = meia(x, NIVEL) * k; linha.push([X, Z, -q * z, c * z, i / 8 - 1]); } // a linha de água, como nas caravelas
    return Object.assign(linha, { tracos });
  }
  // ---------- fim dos botes e barcos ----------

  tex.contorno = tex.tinta;
  const vivos = []; // imagens de pé, viradas para quem olha
  function poe(n, x, z, h, extra = {}) { const { r, asp, folha } = ONDE[n], s = { x, z, w: (h * asp) / 2, h, r, folha, y: -h * 0.01, balanca: 0, tom: 1, fase: x * 1.7 + z, ...extra }; if (extra.vira ?? sorte() < 0.5) s.r = [r[2], r[1], r[0], r[3]]; vivos.push(s); return s; }
  const noChao = (n, x, z, h, extra) => { const s = poe(n, x, z, h, extra); s.sombra = Math.max(s.w * 1.1, 0.14); return s; }; // sombra: meia largura da mancha no chão, desenhada a cada quadro
  const soltos = []; // os maciços: guardam-se aqui e só se montam depois dos baús, que tiram os que lhes ficam no sítio
  const solto = (n, [x, z], h, [a, b]) => { const { asp } = ONDE[n]; sorte(); soltos.push({ n, x, z, h, w: (h * asp) / 2, a, b }); }; // a, b: para que lado está a água. Gasta-se o sorteio que virava a imagem, para o resto não mudar de sítio

  for (let z = 0; z < A; z++) for (let x = 0; x < L; x++) {
    if (!cais(x, z)) continue;
    pano('soalho', 1, 1, (s, t) => [x + s, 0, z + t], (s, t) => [(x + s) / (TABUA * 1.25), (z + t) / TABUA], [0, 1, 0], PARDO);
    for (let d = 0; d < 4; d++) {
      const [a, b] = DIR[d]; if (terra(x + a, z + b)) continue; // a beira do cais, sobre a água: uma trave, o escuro por baixo, estacas e o contorno a tinta
      const em = (s, fora) => [x + 0.5 + a * (0.5 + fora) - b * (s - 0.5), z + 0.5 + b * (0.5 + fora) + a * (s - 0.5)], n = [a, 0, b];
      const face = (s0, s1, fora, y1, y0, lote, tom, claro) => pano(lote, 1, 1, (s, t) => { const [p, q] = em(s0 + (s1 - s0) * s, fora); return [p, y1 + (y0 - y1) * t, q]; }, (s, t) => (y1 - y0 > 0.2 ? [t * 0.3, (s0 + (s1 - s0) * s) * 0.6] : [((a ? z : x) + s0 + (s1 - s0) * s) / 1.5, 0.02 + 0.17 * t]), n, tom, () => claro);
      face(0, 1, -0.12, -0.05, -MAR - 0.05, 'madeira', [0.2, 0.17, 0.16, 1], 0.7);
      face(0, 1, 0.006, 0, -0.11, 'madeira', [0.72, 0.66, 0.62, 1], 0.95);
      for (const s of [0.1, 0.9]) { face(s - 0.045, s + 0.045, 0.012, -0.11, -MAR - 0.05, 'madeira', [0.6, 0.54, 0.5, 1], 0.85); for (const k of [-0.045, 0.045]) face(s + k - RISCO, s + k + RISCO, 0.014, -0.11, -MAR - 0.05, 'tinta', TINTA, 1); }
      for (const y of [0, -0.106]) face(0, 1, 0.01, y, y - 0.008, 'tinta', TINTA, 1);
      pano('tinta', 1, 1, (s, t) => { const [p, q] = em(s, 0.008 - 0.012 * t); return [p, 0.003, q]; }, () => [0.5, 0.5], null, TINTA);
    }
    if (x === INICIO.x && z <= INICIO.y + 1) { if (z === INICIO.y) semente = 1534816388; continue; } // o largo do portão fica livre; a semente é a que cá ficava antes de ele existir, para o resto não mudar de sítio
    const bau = BAUS.some((b) => b.x === x && b.y === z);
    for (const [a, b] of DIR) if (!cais(x + a, z + b)) { // à beira da água: um cepo aqui e ali, um cabo, um cesto; de longe a longe, um caixote ou um barril. Nada a meio, que é onde fica quem olha
      const em = (fora, s) => [x + 0.5 + a * (0.5 - fora) - b * s, z + 0.5 + b * (0.5 - fora) + a * s], lado = sorte() < 0.5 ? 1 : -1, k = sorte();
      if (sorte() < 0.5) solto('cepo', em(0.07, -lado * entre(0.2, 0.32)), 0.19, [a, b]);
      if (k < 0.14 && !bau) { // carga, só para enfeitar
        const [p, q] = em(0.15, lado * 0.32), tom = tomDe(); mancha(p, q, 0.2);
        if (sorte() < 0.4) riscos.push(risco(() => barril(p, 0, q, 0.27, tom))); else { const m = entre(0.19, 0.23); riscos.push(risco(() => caixote(p, 0, q, m, entre(-0.2, 0.2), tom))); if (sorte() < 0.35) riscos.push(risco(() => caixote(p, m, q, m * 0.72, entre(-0.4, 0.4), tomDe()))); }
      } else if (k >= 0.31 && k < 0.37) sorte(); // aqui havia covos de barro
      else if (k < 0.42) { const [n, h] = k < 0.24 ? ['corda', 0.11] : k < 0.31 ? ['cesto', 0.17] : ['saco', 0.22]; solto(n, em(0.1, lado * 0.29), h, [a, b]); } else if (k < 0.45) sorte(); // aqui havia âncoras; gasta-se o sorteio para o resto ficar no sítio
    }
  }

  let portao3 = null; // só no jogo, para se verem as portas a abrir ao voltar à Viela: quantos vértices tem o arco e cada porta em lotes.portao, por esta ordem, e os riscos das portas
  if (CIDADE) { // três lados à vista, da água para cima; os cantos são torres
    const { x, z: [z0, z1], alto, torres, cantos, portao } = CIDADE, PEDRA = 1.25, base = -MAR - 0.05, meio = INICIO.y + 0.5 - z0, h = portao, w = (h * img.portao_cidade.width) / img.portao_cidade.height;
    const { muro } = Muralha((p, q, y0, y1, n, tinta, u0, u1) => P3 && !tinta && n[0] < 0 && u1 - u0 > 10 ? P3.parede(-meio, z1 - z0 - meio, y0, y1, h, 6).forEach((c) => { // a face do portão, com a boca do arco aberta
      const em = (s, t) => [0, 1].map((i) => (c[0][i] * (1 - s) + c[1][i] * s) * (1 - t) + (c[3][i] * (1 - s) + c[2][i] * s) * t);
      pano('muralha', 1, 1, (s, t) => { const [l, y] = em(s, t); return [x, y, z0 + meio + l]; }, (s, t) => { const [l, y] = em(s, t); return [(meio + l) / PEDRA, -y / PEDRA]; }, [n[0], 0, n[1]], [0.98, 0.95, 0.9, y1], (s, t, e) => 0.6 + 0.4 * macio((e[1] + MAR) / 0.7));
    }) : pano(tinta ? 'tinta' : 'muralha', 1, tinta ? 1 : 6, (s, t) => [p[0] + (q[0] - p[0]) * s, y1 + (y0 - y1) * t, p[1] + (q[1] - p[1]) * s], (s, t, e) => [(u0 + (u1 - u0) * s) / PEDRA, -e[1] / PEDRA], [n[0], 0, n[1]], tinta ? TINTA : [0.98, 0.95, 0.9, (y1 - y0 < 0.3 ? y0 : y1) + (n[1] ? 100 : 0)], (s, t, e) => 0.6 + 0.4 * macio((e[1] + MAR) / 0.7)));
    const longo = 23, fim = [[longo - 1.7, longo, 0.4, cantos, 0.7]]; // acaba numa torre, já em terra e antes das primeiras árvores (COSTA)
    muro({ de: [x, z0], ao: [1, 0], fora: [0, -1], longo, base, alto, torres: fim }); muro({ de: [x, z1], ao: [1, 0], fora: [0, 1], longo, base, alto, torres: fim });
    muro({ de: [x, z0], ao: [0, 1], fora: [-1, 0], longo: z1 - z0, base, alto, torres: [[-0.35, 0.6, 0.35, cantos, 0.6], [meio - 2.4, meio - 1.55, 0.3, torres], [meio + 1.55, meio + 2.4, 0.3, torres], [z1 - z0 - 0.6, z1 - z0 + 0.35, 0.35, cantos, 0.6]] });
    if (P3) {
      const f = P3.forma({ meio: [x, z0 + meio], fora: [-1, 0], alto: h, soleira: true }), { v, q } = (g.portao = { v: [], q: [] });
      for (const l of [f.corpo, ...f.folhas.map((p) => p.v)]) { for (let i = 0; i < l.length; i += 9) { v.push(l[i], l[i + 1], l[i + 2], l[i + 3], l[i + 4], 1, 1, 1, 1); q.push(pontos.push({ n: [l[i + 6], l[i + 7], l[i + 8]], e: l[i + 5] }) - 1); } if (Tinta) riscos.push(Tinta.molda(P3.sitios(l))); }
      if (JOGO) { // o escuro para lá das portas vai à parte: só se desenha com elas a abrir
        const dela = Tinta ? riscos.slice(-f.folhas.length) : []; portao3 = { corpo: f.corpo.length / 9, folhas: f.folhas.map(({ v: l, lado, gonzo }, i) => ({ lado, gonzo, n: l.length / 9, risco: dela[i] })) };
        const l = f.alem, o = (g.portao_alem = { v: [], q: [] }); for (let i = 0; i < l.length; i += 9) { o.v.push(l[i], l[i + 1], l[i + 2], l[i + 3], l[i + 4], 1, 1, 1, 1); o.q.push(pontos.push({ n: [l[i + 6], l[i + 7], l[i + 8]], e: l[i + 5] }) - 1); }
      }
    } else pano('portao', 1, 6, (s, t) => [x - 0.006, h * (1 - t), z0 + meio + (s - 0.5) * w], (s, t) => [s, t], [-1, 0, 0], [1, 1, 1, 1], (s, t) => 0.85 + 0.15 * macio((1 - t) / 0.3));
  }

  if (TERRA) { // cada degrau da encosta segue a costa, afastado do meio dos cais; do mais longe para o mais perto, que as árvores são transparentes à volta
    const N = 72, MEIO = [L / 2, A / 2], beira = [], ao = [0];
    for (let i = 0; i <= N; i++) { // uma curva macia pelos pontos de COSTA
      const u = (i / N) * (COSTA.length - 1), k = Math.min(COSTA.length - 2, Math.floor(u)), t = u - k, [a, b, c, d] = [-1, 0, 1, 2].map((j) => COSTA[Math.max(0, Math.min(COSTA.length - 1, k + j))]);
      beira.push([0, 1].map((j) => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * t * t * t)));
      if (i) ao.push(ao[i - 1] + Math.hypot(beira[i][0] - beira[i - 1][0], beira[i][1] - beira[i - 1][1]));
    }
    const cheia = (i) => macio(Math.min(i, N - i) / (N * 0.16)), FUNDO = ENCOSTA[0][1]; // 0 nas pontas, 1 no meio
    const sitio = (k, i) => { const [fora, y] = ENCOSTA[k], [x, z] = beira[i], r = Math.hypot(x - MEIO[0], z - MEIO[1]), m = cheia(i), f = 1 + (fora * (0.25 + 0.75 * m)) / r, onda = y > 0 ? 1 + 0.22 * Math.sin(ao[i] * 0.11 + k * 2.1) + 0.12 * Math.sin(ao[i] * 0.27 + k * 4) : 1; return [MEIO[0] + (x - MEIO[0]) * f, FUNDO + (y * onda - FUNDO) * m, MEIO[1] + (z - MEIO[1]) * f]; };
    for (let k = ENCOSTA.length - 1; k > 0; k--) {
      const longe = k / (ENCOSTA.length - 1), h = ENCOSTA[k][2], em = (s) => Math.round(s * N);
      pano(k === 1 ? 'areia' : 'relva', N, 1, (s, t) => sitio(t ? k - 1 : k, em(s)), (s, t, p) => [p[0] / 3, p[2] / 3], [0, 1, 0], k === 1 ? [1, 1, 1, 1] : [0.72 + 0.3 * longe, 0.74 + 0.3 * longe, 0.8 + 1.1 * longe, 1]); // ao longe, mais azulada
      if (h) pano(k > 3 ? 'mata_longe' : 'mata', N, 1, (s, t) => { const i = em(s), [x, y, z] = sitio(k, i), clareira = k === 2 ? macio(0.75 + Math.sin(ao[i] * 0.16)) * (TORRE ? macio((Math.hypot(x - TORRE.x, z - TORRE.z) - TORRE.clareira) / 2.5) : 1) : 1; return [x, y - 0.12 + (1 - t) * h * cheia(i) * clareira, z]; }, (s, t) => [ao[em(s)] / (h * 4) + k * 0.37, t], [0, 1, 0]); // junto à água há clareiras
    }
  }

  if (window.BauChao) { // no fundo do beco, a um canto: do lado contrário à única saída (bau-chao.js)
    tex.bau = textura(await BauChao.folha());
    BAUS.forEach((b, i) => {
      const o = { x: b.x, z: b.y, dir: (DIR.findIndex(([a, c]) => livre(b.x + a, b.y + c)) + 2) % 4 }, tapam = (vira) => { const [x, z] = BauChao.meio({ ...o, vira }); return soltos.filter((s) => Math.hypot(s.x - x, s.z - z) < 0.17 + s.w * 0.6); };
      if (tapam(-1).length < tapam(1).length) o.vira = -1; // no canto mais livre; o que ainda lá estiver sai
      for (const s of tapam(o.vira)) soltos.splice(soltos.indexOf(s), 1);
      mancha(...BauChao.meio(o), 0.2);
      riscosBau[i] = []; for (const aberto of [0, 1]) riscosBau[i][aberto] = risco(() => BauChao.monta({ ...o, aberto }, (nu, nv, P, uv, n, claro) => pano(`bau${i}${aberto}`, nu, nv, P, uv, n, [LUZ_BAU, LUZ_BAU, LUZ_BAU, 1], claro)));
    });
  }
  const RECUA = { cesto: 0.025 }; // o cesto é largo: um nada mais para dentro, para não sair das tábuas
  for (const { n, x, z, h, w, a, b } of soltos) { // a ponta solta dos cabos fica para o lado das tábuas
    const p = x - a * (RECUA[n] || 0), q = z - b * (RECUA[n] || 0), para = Math.atan2(-b, -a) + 0.5 * Math.sin(x * 37 + z * 91);
    if (n === 'saco') MACICOS[n](p, q, h, para); else riscos.push(risco(() => MACICOS[n](p, q, h, para))); mancha(p, q, Math.max(w * 1.1, 0.14));
  }
  for (const i of INIMIGOS) { const { x, y, alto, em = [x + 0.5, y + 0.5], foge } = i; i.s = (i.semSombra ? poe : noChao)('inimigo', em[0], em[1], alto, { foge, vira: false }); }
  const navios = img.caravela.width < 100 ? [] : CARAVELAS.map((o, i) => ({ ...o, lote: 'caravela' + i, linha: caravela('caravela' + i, o), fase: o.x * 1.7 + o.z })); // na cena do Adamastor a pintura vem vazia: não há caravelas
  NO_MAR.forEach(([n, x, z, h, fundo, balanca, rumo, l], i) => { const o = { n, x, z, h, fundo, balanca, rumo, l }, lote = 'barquinho' + i; navios.push({ ...o, lote, linha: barquinho(lote, o), fase: x * 1.7 + z, raio: (h * ONDE[n].asp) / 2, orla: 0.16 * h * ONDE[n].asp }); }); // raio: meio comprimento; orla: até onde vai a espuma

  if (TORRE) {
    const { x, z, h, vira, tom, areal, ponte } = TORRE, pintura = new Image(); pintura.src = PecasTorre; await pintura.decode(); tex.torre = textura(pintura);
    riscos.push(risco(() => Torre.monta({ x, y: -MAR - 0.05, z, h, vira }, (nu, nv, P, uv, n, claro, tinta) => (tinta ? pano('tinta', nu, nv, P, () => [0.5, 0.5], n, TINTA, claro) : pano('torre', nu, nv, P, (s, t) => uv(s, t).map((k) => k / 1024), n, tom, claro))), 0.003 * h));
    const c = Math.cos(vira), q = Math.sin(vira), em = ([a, b, y]) => [x + a * c + b * q, y, z + b * c - a * q];
    // o areal: nasce da água ao lado da torre e alarga até à praia; as beiras descem para dentro de água, com a areia mais escura onde está molhada
    const areia = (s, t) => { const e = Math.abs(2 * s - 1), beira = 1 - macio((e - 0.6) / 0.4), sobe = macio(t / 0.25), onda = 0.35 * Math.sin(t * 9 + s * 4) * t, k = Math.pow(t, 0.7); return em([mede(mede(areal[0][0], areal[1][0], k), mede(areal[0][1], areal[1][1], k), s) + onda, mede(-1, -9.5, t), mede(-MAR - 0.12, mede(-0.2, 0.02, t), beira * sobe)]); };
    pano('areia', 32, 20, areia, () => [0.5, 0.5], [0, 1, 0], [1, 1, 1, 1], (s, t, p) => 0.68 + 0.32 * macio((p[1] + MAR) / 0.22));
    // a ponte: tabuleiro, estacas de par em par até ao fundo e corrimão dos dois lados
    const MADEIRA = [0.62, 0.55, 0.49, 1], trave = (A, B, l, a) => { // uma trave de A a B (o meio dela), l de largo e a de alto
      const m = Math.hypot(B[0] - A[0], B[2] - A[2]) || 1, d = [(B[0] - A[0]) / m, (B[2] - A[2]) / m], n = [-d[1], d[0]], P = (t, i, j) => [mede(A[0], B[0], t) + (n[0] * i * l) / 2, mede(A[1], B[1], t) + (j * a) / 2, mede(A[2], B[2], t) + (n[1] * i * l) / 2];
      for (const i of [-1, 1]) pano('madeira', 1, 1, (s, t) => P(s, i, 1 - 2 * t), (s, t) => [s * m, 0.02 + 0.15 * t], [n[0] * i, 0, n[1] * i], MADEIRA, () => 0.9);
      for (const j of [-1, 1]) pano('madeira', 1, 1, (s, t) => P(s, 2 * t - 1, j), (s, t) => [t * l, s * m * 1.2], [0, j, 0], MADEIRA, () => (j > 0 ? 1 : 0.5));
      for (const e of [0, 1]) pano('madeira', 1, 1, (s, t) => P(e, 2 * s - 1, 1 - 2 * t), (s, t) => [s * l, 0.02 + 0.15 * t], [d[0] * (2 * e - 1), 0, d[1] * (2 * e - 1)], MADEIRA, () => 0.9);
    };
    const poste = ([X, , Z], y0, y1, l) => { for (const [a, b] of DIR) pano('madeira', 1, 1, (s, t) => [X + a * l / 2 - b * (s - 0.5) * l, mede(y1, y0, t), Z + b * l / 2 + a * (s - 0.5) * l], (s, t) => [t * (y1 - y0), 0.02 + 0.15 * s], [a, 0, b], MADEIRA, () => 0.85); };
    const LARGO = 0.6, nos = ponte.map(em), lado = nos.map((p, i) => { // para que lado fica a beira do tabuleiro em cada ponto; nas curvas, a meio das duas
      const a = nos[Math.max(0, i - 1)], b = nos[Math.min(nos.length - 1, i + 1)], n = (u, v) => { const m = Math.hypot(v[0] - u[0], v[2] - u[2]); return [-(v[2] - u[2]) / m, (v[0] - u[0]) / m]; }, u = n(a === p ? p : a, a === p ? b : p), v = n(b === p ? a : p, b), k = 1 + u[0] * v[0] + u[1] * v[1]; return [(u[0] + v[0]) / k, (u[1] + v[1]) / k];
    });
    for (let i = 1; i < nos.length; i++) {
      const A = nos[i - 1], B = nos[i], longo = Math.hypot(B[0] - A[0], B[2] - A[2]), N = Math.max(1, Math.round(longo / 0.95)), ao = (t, l, y = 0) => [0, 1, 2].map((j) => mede(A[j], B[j], t) + (j === 1 ? y : (l * LARGO / 2) * mede(lado[i - 1][j / 2], lado[i][j / 2], t)));
      riscos.push(risco(() => { pano('madeira', N, 1, (s, t) => ao(s, 2 * t - 1), (s, t) => [t * 0.6, s * longo * 1.2], [0, 1, 0], MADEIRA); for (const l of [-1, 1]) pano('madeira', N, 1, (s, t) => ao(s, l, -0.09 * t), (s, t) => [s * longo, 0.02 + 0.15 * t], [lado[i][0] * l, 0, lado[i][1] * l], MADEIRA, () => 0.9); }, 0.014));
      for (const l of [-1, 1]) { for (const y of [0.13, 0.25]) trave(ao(0, l, y), ao(1, l, y), 0.035, 0.035); for (let k = i > 1 ? 1 : 0; k <= N; k++) poste(ao(k / N, l), -MAR - 0.2, ao(k / N, l, 0.27)[1], 0.065); }
      for (let k = 1; k < N; k++) trave(ao(k / N, -1, -0.12), ao(k / N, 1, -0.12), 0.07, 0.07);
    }
  }

  { // o céu: uma cúpula, com a imagem duas vezes à volta; por baixo do horizonte, a cor do mar ao longe
    const N = 32, R = 10; pano('ceu', N, 10, (s, t) => { const e = Math.max(-0.2, (1 - t * 1.13) * Math.PI / 2), k = s * 2 * Math.PI; return [Math.cos(e) * Math.sin(k) * R, Math.sin(e) * R, -Math.cos(e) * Math.cos(k) * R]; }, (s, t, p) => [s * 2, Math.min(0.995, 1 - Math.asin(Math.max(0, p[1] / R)) / (Math.PI / 2))], null);
    pano('agua', 8, 8, (s, t) => [s * 180 - 80, -MAR, t * 180 - 80], (s, t) => [s, t], null);
  }
  const lotes = {}, dePonto = []; {
    let n = 0; for (const k in g) { lotes[k] = [n, g[k].q.length]; n += g[k].q.length; }
    const tudo = new Float32Array(n * F); for (const k in g) { tudo.set(g[k].v, lotes[k][0] * F); for (const q of g[k].q) dePonto.push(q); g[k] = null; }
    gl.bindBuffer(gl.ARRAY_BUFFER, fixo); gl.bufferData(gl.ARRAY_BUFFER, tudo, gl.STATIC_DRAW);
  }

  // ---------- a hora ----------
  let H = null, feita = null, contada = 0; const claridades = new Float32Array(dePonto.length * 2);
  function aHora() { // põe o sol ou a lua no sítio, escolhe as cores e volta a contar as sombras
    if (AJUSTE.hora === feita) return; feita = AJUSTE.hora;
    const h = ((AJUSTE.hora % 24) + 24) % 24, dia = h >= NASCE && h <= POE, volta = dia ? ((h - NASCE) / (POE - NASCE)) * Math.PI : ((((h - POE) + 24) % 24) / (24 - POE + NASCE)) * Math.PI, e = dia ? Math.sin(volta) : -Math.sin(volta);
    const i = Math.max(1, HORAS.findIndex((k) => k.e >= e)), a = HORAS[i - 1], b = HORAS[i], t = Math.max(0, Math.min(1, (e - a.e) / (b.e - a.e)));
    H = Object.fromEntries(['ceu', 'tom', 'sol', 'nevoa'].map((k) => [k, a[k].map((v, j) => v + (b[k][j] - v) * t)]));
    H.claro = a.claro + (b.claro - a.claro) * t;
    const alto = Math.sin(volta) * (Math.PI / 4); SOL.de = [Math.cos(volta), Math.sin(volta)]; // nasce a este, passa a sul, põe-se a oeste
    SOL.sobe = Math.max(0.05, Math.tan(alto)); SOL.forca = macio(Math.sin(volta) / 0.2); SOL.astro = [SOL.de[0] * Math.cos(alto), Math.sin(alto), SOL.de[1] * Math.cos(alto)];
    if (!dia) H.sol = LUAR; H.noite = macio((-e - 0.05) / 0.3); H.astro = (dia ? [1, 0.86, 0.6] : [0.5, 0.56, 0.68]).map((v) => v * macio((Math.sin(volta) + 0.02) / 0.1));
    if (viagem && agora - contada < 120) return; contada = agora; // na viagem a hora não para: as cores mudam sempre, e as sombras só de vez em quando
    const conta = pontos.map((p) => (p.n ? p.e * apanha(p.n) : 0)); dePonto.forEach((p, k) => { claridades[k * 2] = conta[p]; claridades[k * 2 + 1] = pontos[p].e; });
    gl.bindBuffer(gl.ARRAY_BUFFER, luzes); gl.bufferData(gl.ARRAY_BUFFER, claridades, gl.DYNAMIC_DRAW);
    for (const s of vivos) s.sol = apanha(null);
  }

  // ---------- andar ----------
  const v = new Float32Array((vivos.length + navios.length * 18) * 6 * Q); // 18: os bocados de espuma de cada caravela ou barco; os vértices de cada desenho: sempre a mesma memória
  const eu = { ...INICIO }; // y do mapa = z
  let viagem = null, antes = null, agora = 0, anim = null, segura = null, suja = true, passos = 0, pintado = 0, cena = JOGO || !!window.PALCO, pes = false; // cena: ninguém manda em quem anda; no jogo começa assim, até tudo estar pronto
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const comeca = (o) => { anim = { t0: anim && anim.fim ? anim.fim : agora, ...o }; if (calmo.matches) anim.dur = 1; };
  function vira(s) { if (!anim || anim.fim) comeca({ dur: 240, gira: s }); }
  function anda(s) {
    if (anim && !anim.fim) return;
    const d = s > 0 ? eu.dir : (eu.dir + 2) % 4, x = eu.x + DIR[d][0], y = eu.y + DIR[d][1];
    if (livre(x, y)) { comeca({ dur: 380, x, y }); window.Sons?.toca('madeira', (pes = !pes)); if (++passos === 3) ajuda.hidden = true; return; }
    if (JOGO && CIDADE && s > 0 && d === 1 && eu.x === INICIO.x && eu.y === INICIO.y) return void volta();
    segura = null; comeca({ dur: 140, bate: s });
  }
  function avanca() {
    if (!anim) return;
    suja = true;
    if (agora - anim.t0 < anim.dur) return;
    const a = anim;
    if (a.gira) eu.dir = (eu.dir + a.gira + 4) % 4;
    if ('x' in a) { antes = { ...eu }; eu.x = a.x; eu.y = a.y; } if ('x' in a && !a.recua) { const b = BAUS.find((b) => b.x === a.x && b.y === a.y); if (JOGO) { const i = INIMIGOS.find((i) => i.x === a.x && i.y === a.y); if (b) abreBau(b); else if (i) encontra(i); } else if (b && !b.aberto && perto) encontraBau(b); }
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
    await pede('Há um baú ao fundo do cais.', 'Abrir');
    botao.hidden = true; som('bauAbre', 0.9); await espera(250);
    if (!calmo.matches) for (let q = 1; q < 23; q++) { mostra(q); await espera(1250 / 23); }
    mostra(23); som('vitoria', 0.22); b.aberto = true; suja = true;
    await pede(`Tesouro ${BAUS.filter((k) => k.aberto).length} de ${BAUS.length}.`, 'Continuar');
    perto.hidden = true; document.body.classList.remove('bau-perto'); cena = false;
  }

  // ---------- o jogo: baús, quem se encontra, o que se guarda ----------
  // Tudo como em floresta.js, que explica as regras. Os duelos são os da quarta etapa da campanha, O Mar (3, a contar do 0), com casas minadas; k = o duelo (3 = chefe). A mão e o prémio de cada um estão em INIMIGOS
  // Falas: rascunhos, por aprovar. primeira e desforra = o que diz no botão "Falar", cada fala uma só vez
  // busto: a figura do peito para cima, em Evento. Enquanto não houver as do utilizador, usa-se o vulto (prepara)
  const ENCONTROS = {
    eanes: {
      nome: 'Gil Eanes', busto: 'bustoEanes', k: 0,
      chega: 'Alguém canta no meio do cais, virado para o mar.',
      falas: [['Ora viva! Disseram-me que ali acabava o mundo. Afinal não acabava. Continuava.', '!']],
      desafio: 'Antes de mim, quinze viagens voltaram para trás. Vamos lá ver se tu também voltas!',
      perdeu: ['Quinze viagens voltaram para trás. Contigo já são dezasseis!', 'Tens a certeza de que não enjoas? Ainda nem saíste do cais.'], empate: 'Empate. Nem para a frente, nem para trás. Isso não é navegar, é boiar!',
      perde: ['Passaste! Vês? Do outro lado há sempre mais mar. Leva a minha carta, que a ti também já ninguém te para.', 'Aqui no cais ainda te faltam três. O último é o Vasco da Gama. É ele que tem o barco, e daqui para a frente só se vai de barco.'],
      primeira: ['O medo é como o nevoeiro. Entra-se nele e, do outro lado, está sol.', 'Esta carta foi um homem de chapéu e óculos que ma deu. Quis saber o que havia depois do cabo. Eu disse-lhe a verdade: areia.'],
      desforra: ['Desde que te dei a carta, o horizonte parece mais perto. Deve ser da luz.'],
    },
    cabral: {
      nome: 'Pedro Álvares Cabral', busto: 'bustoCabral', k: 1,
      chega: 'Alguém estuda um mapa. Vira-o ao contrário e continua a estudar.',
      falas: [['Eu ia para a Índia e dei com o Brasil. Há quem lhe chame engano. Eu chamo-lhe descobrir.']],
      desafio: 'Perdido, eu? Nunca. Às vezes chego é a outro sítio. Mas a ti encontrei-te à primeira. Joga!',
      perdeu: ['E depois quem anda perdido sou eu!', 'Eu enganei-me e achei o Brasil. Tu enganas-te e não achas nada.'], empate: 'Empate. Até eu, com o mapa ao contrário, chegava mais longe.',
      perde: ['Não era aqui que eu queria chegar. Mas já me enganei no caminho e deu um país inteiro. Fica com a minha carta.', 'O Bartolomeu está mais à frente. Viu qualquer coisa no mar e nunca me quis dizer o quê. Pode ser que a ti te conte.'],
      primeira: ['Quando vi terra, julguei que era uma ilha. Chamei-lhe Ilha de Vera Cruz. Só que a ilha nunca mais acabava.'],
      desforra: ['Se me emprestares o teu mapa, eu devolvo-to. O meu só tem sítios onde eu não queria ir.'],
    },
    bartolomeu: {
      nome: 'Bartolomeu Dias', busto: 'bustoBartolomeu', k: 2, iguais: true, semMinas: true, // ensina os números iguais, e por isso joga sem casas minadas (utilizador, 29/12/2026)
      chega: 'Alguém olha para o mar e não tira os olhos dele.',
      falas: [['Passei o cabo que ninguém se atrevia a passar. Chamaram-lhe Cabo das Tormentas. Eu sei porquê.', '...'], ['No mar, quando as forças são iguais, ganha quem se atreve primeiro.']],
      desafio: 'Dali para a frente, o mar não é só água. Se queres passar, mostra-me primeiro que não tremes.',
      perdeu: ['Tremeste. E isto era só uma mesa, não era o cabo.', 'O mar lá fora não te vai dar outra oportunidade. Eu dou, que tenho pena.'], empate: 'Empate. As ondas também vão e voltam, e não saem do mesmo sítio.',
      perde: ['Dobraste o teu cabo, como eu dobrei o meu. O caminho está aberto. Só não sei se isso é bom. Leva a minha carta.', 'Mas falta-te a do Adamastor, o gigante do cabo. Vi-o há muito tempo. Hoje já ninguém tem medo dele, e já ninguém o encontra.'],
      pensa: 'Um gigante no mar... Aqueles olhos, na noite da chegada!',
      primeira: ['Naquela noite as ondas tinham olhos. Os meus homens dizem que era a lua. Não havia lua.', 'O rei mudou-lhe o nome para Cabo da Boa Esperança. O rei não estava lá.'],
      desforra: ['Esta noite voltei a sonhar com o cabo. Há anos que não sonhava com ele.'],
    },
    vasco: {
      nome: 'Vasco da Gama', busto: 'bustoVasco', k: 3, dir: 2, iguais: true, // daqui para a frente, sempre as duas regras
      chega: 'No fim do cais, alguém está à tua espera.',
      zarpa: 'Procuras o Adamastor? D. Afonso Henriques guarda a única porta que leva até ele. A minha caravela deixa-te no castelo.',
      falas: [['Vasco da Gama. O Bartolomeu abriu o caminho. Eu fui até ao fim dele.', '!']],
      desafio: 'Dez meses de mar até à Índia, e nunca mandei voltar para trás. Não vai ser por ti que começo!',
      perdeu: ['Cheguei à Índia em dez meses. Tu nem ao fim do cais chegas!', 'Os poetas fizeram-me uma epopeia. A ti, com sorte, fazem uma quadra.'], empate: 'Empate? Ninguém escreve versos sobre um empate.',
      perde: 'Nem as tormentas me fizeram parar. Paraste-me tu, e a dois passos de terra. A carta é tua.',
      primeira: ['Fui à Índia buscar canela e pimenta. A glória veio depois, com os poetas.', 'Na volta perdi o meu irmão Paulo. Dessa parte da viagem ninguém faz canções.'],
      desforra: ['Já dei a volta a meio mundo. Perder contigo outra vez é só mais uma milha.'],
    },
  };
  // onde = 'porto' no jogo guardado: está-se cá. Aberta de outra maneira, ou num salto do dev.js, a página usa um baralho de experiência e não guarda nada. trazido = o jogo como veio da cidade. Chega-se e volta-se pelo portão da Viela, que o guarda abre depois de vencida a Cabra-cega (utilizador, 29/12/2026)
  const VIELA = document.documentElement.dataset.cidade; let trazido = null, acabou = false, porVer = false; const ouvidas = {}; // acabou: já se venceu o Adamastor (cais.adamastor, em adamastor.js), e o Vasco já não leva ao castelo; porVer: a última cena ainda está por ver
  const estado = (ganhou) => ({ ...trazido, onde: 'porto', ouvidas, cena: Cena.estado(), porto: { eu, vencidos: INIMIGOS.filter((i) => i.vencido || i === ganhou).map((i) => i.quem), abertos: BAUS.flatMap((b, n) => (b.aberto ? [n] : [])) } });
  function guarda(ganhou) { if (trazido) Guarda.poe(estado(ganhou)); }
  function repoe({ eu: onde, vencidos = [], abertos = [], ultima } = {}) { // ultima: só dev.js
    if (onde && [onde.x, onde.y, onde.dir].every(Number.isInteger) && DIR[onde.dir] && livre(onde.x, onde.y)) Object.assign(eu, { x: onde.x, y: onde.y, dir: onde.dir });
    for (const i of INIMIGOS) i.vencido = vencidos.includes(i.quem);
    if (ultima) acabou = porVer = true;
    for (const n of abertos) if (BAUS[n]) { BAUS[n].aberto = true; }
    suja = true;
  }
  async function volta() { // para a Viela, pelo portão, como em floresta.js
    entraCena(); negro.style.transition = 'opacity .6s';
    if (portao3) { comeca({ dur: 1e6, portao: true }); await espera(P3.TEMPO.escuro - 600); } // abrem-se as portas e só depois escurece
    negro.classList.remove('abre'); await espera(700);
    Guarda.vai(VIELA, trazido && { ...estado(), onde: undefined, chegou: 'portao', eu: { ...trazido.eu, dir: (trazido.eu.dir + 2) % 4 } }, 'voltaPorto');
  }
  const entraCena = () => { cena = true; larga(); ajuda.hidden = true; document.body.classList.add('cena'); };
  const saiCena = async () => { await Cena.cala(); cena = false; suja = true; document.body.classList.remove('cena'); guarda(); };
  async function abreBau(b) {
    entraCena();
    if (b.aberto) await Cena.fala('', 'O baú está vazio.');
    else {
      document.body.classList.add('bau-perto'); Cena.mostraBau();
      await Cena.fala('', 'Há um baú ao fundo do cais.', { escolhas: ['Abrir'] });
      if (b.estrelas) { await Cena.bauCarta(b.estrelas); await Cena.fala('', 'Recebeste uma carta.'); }
      else await Cena.abreBau(b.escudos);
      b.aberto = true;
    }
    document.body.classList.remove('bau-perto'); await saiCena();
  }
  // o vulto de quem fala some-se quando aparece a figura dele, e volta quando a conversa acaba (utilizador, 29/12/2026). Os chefes estão mais recuados: só com a distância (foge) nunca se desfaziam de todo
  const esconde = (s, fora) => { if (s && !!s.esbate?.fora !== fora) { s.esbate = { t0: agora, fora }; suja = true; } };
  const quantoVe = ({ esbate }) => { if (!esbate) return 1; const k = Math.max(0, Math.min(1, (agora - esbate.t0) / 300)); if (k < 1) suja = true; return esbate.fora ? 1 - k : k; };
  // quem sai sem ter ganho dá um passo para trás, para a casa de onde veio: o adversário continua a tapar o caminho
  async function recua() {
    if (!antes) return;
    window.Sons?.toca('madeira'); anim = null; comeca({ dur: 380, x: antes.x, y: antes.y, recua: true });
    while (anim && !anim.fim) await espera(30);
  }
  // Vencido o Vasco, a caravela dele leva ao castelo (castelo.html), e de lá não se volta (utilizador, 29/12/2026). zarpa, em ENCONTROS = o que ele diz ao oferecê-la; também está nas respostas de quem volta a falar com ele
  async function zarpa(i) {
    esconde(i.s, true); guarda(); await Cena.cala();
    negro.style.transition = 'opacity .8s'; negro.classList.remove('abre'); await espera(1300); // embarca-se às escuras
    viagem = { t0: agora, k: 0, hora: AJUSTE.hora, nau: navios.find((s) => s.vasco) };
    negro.style.transition = 'opacity 1.4s ease-out, visibility 1.4s'; negro.classList.add('abre');
    while (viagem.k < VIAGEM.preto) await espera(50);
    negro.style.transition = `opacity ${VIAGEM.escurece}ms`; negro.classList.remove('abre'); await espera(VIAGEM.escurece + 400);
    Guarda.vai('castelo.html', trazido && { ...estado(), onde: 'castelo', castelo: { ...trazido.castelo, eu: null } }, 'castelo'); // eu: null = começa-se lá à entrada
  }
  function passaViagem() { // onde vai a caravela e que horas são
    const { b, c, dura, ate, noite, parada } = VIAGEM, { nau, hora, t0 } = viagem, k = (viagem.k = Math.min(1, (agora - t0) / dura)), u = calmo.matches ? parada : Math.pow(k, 1.5), a = [nau.x, nau.z]; // parte devagar
    const em = (i) => (1 - u) ** 2 * a[i] + 2 * u * (1 - u) * b[i] + u * u * c[i], vai = (i) => (1 - u) * (b[i] - a[i]) + u * (c[i] - b[i]);
    nau.rota = [em(0), em(1), Math.atan2(vai(1), vai(0))]; AJUSTE.hora = hora + (ate - hora) * Math.min(1, k / noite); suja = true;
  }
  async function encontra(i) {
    const o = ENCONTROS[i.quem], diz = (t, mais) => { esconde(i.s, true); return Cena.fala(o.nome, t, { busto: Evento[o.busto], ...mais }); }, saiu = 'porto saiu ' + i.quem, novo = !i.vencido && !ouvidas[saiu]; // saiu, em ouvidas: já se saiu sem lhe ganhar; não repete a conversa
    entraCena();
    if ('dir' in o) while (eu.dir !== o.dir) { if (!anim) vira((o.dir - eu.dir + 4) % 4 === 1 ? 1 : -1); await espera(30); }
    const conversa = async (texto, antes, depois, vez) => { // como em floresta.js: devolve o número da resposta, sem contar com o "Falar"
      const falas = o[vez] || [], chave = 'porto ' + i.quem + ' ' + vez;
      for (;;) {
        const n = ouvidas[chave] || 0, ha = n < falas.length, r = await diz(texto, { escolhas: [...antes, ...(ha ? ['Falar'] : []), ...depois] });
        if (!ha || r < antes.length) return r;
        if (r > antes.length) return r - 1;
        ouvidas[chave] = n + 1; texto = falas[n];
      }
    };
    let aceita = true, parte = false;
    if (novo) {
      await Cena.fala('', o.chega, { segue: true }); await Cena.espera(900);
      for (const [t, sinal] of o.falas) await diz(t, { sinal });
      await conversa(o.desafio, ['Continuar'], [], 'primeira');
    } else {
      const barco = i.vencido && o.zarpa && !acabou ? ['Ir para o castelo'] : [], r = await conversa('Queres desafiar-me de novo?', ['Iniciar duelo', ...barco], ['Agora não'], i.vencido ? 'desforra' : '');
      aceita = r === 0; parte = barco.length > 0 && r === 1; if (parte) await Cena.sai();
    }
    if (aceita && o.iguais && !ouvidas.iguais) { await Cena.afasta(); await Cena.regras(['iguais'], true); ouvidas.iguais = 1; } // a página das Regras, uma vez só, como a das casas minadas no Zé Povinho
    for (let n = 0; aceita;) { // derrota ou empate: troça de quem joga, que tenta novamente ou sai
      const fim = await Cena.duelo(3, o.k, i.premio, !o.semMinas, i.mao, !!o.iguais); if (fim === 'win') { guarda(i); break; } // ganho, fica logo guardado
      if (i.vencido) guarda();
      aceita = (await diz(fim === 'draw' ? o.empate : o.perdeu[n++ % o.perdeu.length], { escolhas: ['Tentar novamente', 'Agora não'] })) === 0;
    }
    if (aceita) {
      const [t, ...mais] = [].concat(o.perde), primeira = !i.vencido; await diz(t); if (primeira) for (const m of mais) await diz(m); // mais: só da primeira vez
      i.vencido = true; if (o.zarpa && !acabou) parte = (await diz(o.zarpa, { escolhas: ['Embarcar', 'Agora não'] })) === 0;
      await Cena.sai(); if (primeira && o.pensa) await Cena.fala('', o.pensa);
    }
    else if (!i.vencido) { ouvidas[saiu] = 1; await Cena.cala(); await recua(); }
    if (parte && (await Cena.fala('', 'Se partires agora, já não podes voltar.', { escolhas: ['Partir', 'Ficar'] })) === 0) return void zarpa(i); // o aviso não é de ninguém (utilizador)
    esconde(i.s, false); await saiCena();
  }
  // ---------- a última cena ----------
  // Vencido o Adamastor, o branco abre-se na mesma casa do cais, já no presente. O Poeta está onde costuma estar o Vasco (é o vulto dele). Fica tudo preto e, quando volta a abrir, o Poeta e o cão já lá não estão, e anda-se à vontade. As falas são as de GUIAO-historia.md
  async function ultimaCena() {
    const vulto = INIMIGOS.find((i) => i.quem === 'vasco').s, diz = (t, mais) => { esconde(vulto, true); return Cena.fala('Poeta', t, { busto: Evento.bustoPessoa, ...mais }); };
    await espera(2300); document.documentElement.classList.remove('branco'); // daqui para a frente os escuros são pretos
    await Cena.fala('', 'O nevoeiro desapareceu. É o mesmo cais, mas estás outra vez no presente.');
    await Cena.fala('', 'Ao fundo, um homem de chapéu olha para o mar.');
    await diz('Voltaste... Com a carta do Adamastor!');
    await diz('Sozinha, cada carta prendia o seu dono. Juntas, lembram-se umas das outras. Já ninguém tem de ficar para trás.');
    if ((await diz('Guarda tu o baralho. Fui eu que o fiz, mas foste tu que o juntaste.', { escolhas: ['Continuar', 'Falar'] })) === 1) await diz('O D. Sebastião? Passou por aqui há bocado. Só me perguntou onde ficava a taberna.');
    Cena.ladra(); await Cena.fala('Cão', 'ÃO ÃO!', { busto: Evento.bustoCao });
    await Cena.fala('', 'O cão senta-se ao lado dele.');
    await diz('Agora já sei quem sou... Sou quem fica.');
    negro.style.transition = 'opacity 2s'; negro.classList.remove('abre'); await espera(2300); await Cena.cala();
    porVer = false; if (trazido) trazido.cais = { ...trazido.cais, visto: true }; esconde(vulto, false);
    negro.style.transition = 'opacity 1.4s ease-out, visibility 1.4s'; negro.classList.add('abre'); await saiCena();
  }
  const poeLivro = () => window.Livro && Livro.prepara({
    aqui: () => 'porto', acabou: () => acabou, marca(m) { trazido.mapa = m; }, estado: () => trazido && estado(), livre: () => !cena && (!anim || !!anim.fim),
    ocupa(sim) { cena = sim; if (sim) { anim = null; larga(); ajuda.hidden = true; } document.body.classList.toggle('cena', sim); suja = true; if (!sim) { ajuda.hidden = passos > 2; guarda(); } },
  }); // o livro do mapa (livro.js)
  async function prepara() { // o ecrã fica preto até estar tudo lido e o som a correr, como em corredores.js
    const s = Guarda.le(); let cartas;
    if (s?.onde === 'porto') {
      cartas = Cena.repoe(s.cena); if (!cartas) { Guarda.vai(VIELA, { ...s, onde: undefined }); return false; } // cartas que não se aproveitam: a cidade sabe o que fazer
      trazido = s; Object.assign(ouvidas, s.ouvidas); repoe(s.porto); acabou = !!s.cais?.adamastor; porVer = acabou && !s.cais.visto;
    } else { cartas = Cena.baralho(); Cena.devColecao(cartas, 12, 1900); } // mais ou menos o baralho de quem acabou a floresta
    const vulto = tela(560, 480, (c) => c.drawImage(img.inimigo, 0, 0, 140, 120, 0, 0, 560, 480)).toDataURL(); for (const { busto } of Object.values(ENCONTROS)) Evento[busto] = Evento[busto] || vulto;
    window.PORTO = { poe: repoe }; dispatchEvent(new Event('porto')); // só para dev.js
    await Promise.all([Sons.prepara(Object.keys(AMBIENTE), false).catch(() => {}), Cena.prepara(cartas)]);
    agora = performance.now(); desenha(); gl.finish();
    if (Sons.ac && Sons.ac.state !== 'running') await new Promise((pronto) => {
      const TOQUES = ['pointerup', 'touchend', 'click', 'keydown'], acorda = () => Voz.acorda();
      const ve = () => { if (Sons.ac.state !== 'running') return; Sons.ac.removeEventListener('statechange', ve); for (const t of TOQUES) removeEventListener(t, acorda, true); negro.textContent = ''; pronto(); };
      Sons.ac.addEventListener('statechange', ve); for (const t of TOQUES) addEventListener(t, acorda, true);
      negro.innerHTML = '<p>Toca para começar</p>'; ve();
    });
    poeLivro();
    if (porVer) { entraCena(); guarda(); negro.style.transition = 'opacity 2s ease-out, visibility 2s'; negro.classList.add('abre'); ultimaCena(); return true; } // cais.visto só fica guardado no fim: quem fechar o jogo a meio volta a vê-la
    document.documentElement.classList.remove('branco'); cena = false; negro.classList.add('abre'); guarda(); window.Livro?.chega(); return true;
  }

  // quanto se vê do que está de pé, a f passos à frente da vista e a 'fora' para o lado. A vista fica RECUO atrás de quem anda: o que calha entre as duas, mesmo a meio, some-se de todo, para não a tapar quando se anda para trás ou se vira
  const mostra = (f, fora, [a, b] = SOME) => { const meio = 1 - macio((fora - 0.24) / 0.12), a1 = a + (Math.max(a, 0.36) - a) * meio, b1 = b + (Math.max(b, 0.5) - b) * meio; return macio((f - a1) / (b1 - a1)); };
  const forcaDe = (s, f, ox, oz, dx, dz) => mostra(f, Math.abs((s.z - oz) * dx - (s.x - ox) * dz)) * quantoVe(s) * (s.foge ? macio((Math.hypot(s.x - ox, s.z - oz) - s.foge[0]) / s.foge[1]) : 1); // quanto se vê de cada coisa de pé; a sombra das figuras usa a mesma
  // onde está cada navio (px, pz) e a vista como se vê a partir dele. Foram montados uma só vez, em x, z e virados para 'rumo': para os mover e rodar, move-se e roda-se a vista ao contrário
  function navega(s, tempo, ox, alto, oz, dx, dz) {
    let c = 1, q = 0; s.px = s.x; s.pz = s.z;
    if (s.volta) { const [rx, rz, dura, parte] = s.volta, w = parte + (tempo / dura) * Math.PI * 2, d = Math.sign(dura), g = Math.atan2(d * rz * Math.cos(w), -d * rx * Math.sin(w)) - s.rumo; s.px += rx * Math.cos(w); s.pz += rz * Math.sin(w); c = Math.cos(g); q = Math.sin(g); } // a proa vai sempre para onde ele anda
    if (s.rota) { const g = s.rota[2] - s.rumo; [s.px, s.pz] = s.rota; c = Math.cos(g); q = Math.sin(g); } // na viagem
    const X = ox - s.px, Z = oz - s.pz, a = dx * c + dz * q, b = dz * c - dx * q; s.f = -(X * dx + Z * dz); s.c = c; s.q = q;
    s.olho = [s.x + X * c + Z * q, alto - s.balanca * Math.sin(tempo * 0.9 + s.fase), s.z + Z * c - X * q]; s.rodar = [a, b, -b, a];
  }
  function desenha() {
    const dpr = Math.min(1.5, devicePixelRatio || 1), w = Math.max(1, Math.round(cv.clientWidth * dpr)), h = Math.max(1, Math.round(cv.clientHeight * dpr));
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; suja = true; }
    if (!suja && (calmo.matches || agora - pintado < (AJUSTE.clima > SECO ? 32 : 50))) return; // parado, a água e os barcos continuam a mexer, a uns 20 desenhos por segundo (30 com chuva)
    suja = false; pintado = agora; const tempo = calmo.matches ? 0 : (agora / 1000) % 3600;
    let a = (eu.dir * Math.PI) / 2, px = eu.x + 0.5, pz = eu.y + 0.5, rec = RECUO, alto = OLHO;
    if (anim) {
      const t = Math.max(0, Math.min(1, (agora - anim.t0) / anim.dur));
      if (anim.portao) rec -= 0.7 * P3.passa(agora - anim.t0).anda;
      if (anim.gira) a += (anim.gira * t * Math.PI) / 2;
      if ('x' in anim) { px += (anim.x - eu.x) * t; pz += (anim.y - eu.y) * t; alto += Math.sin(t * Math.PI) * 0.008; }
      if (anim.bate) rec -= Math.sin(t * Math.PI) * (anim.bate > 0 ? 0.06 : 0.03); // de costas também se é empurrado para a frente: mais para trás, a vista entrava no que está na parede
    }
    if (viagem) { const [x, z] = viagem.nau.rota; a = Math.atan2(x - px, pz - z); alto = VIAGEM.alto; rec = 0; } // sempre virada para a caravela
    poeBussola?.(a);
    const dx = Math.sin(a), dz = -Math.cos(a), asp = w / h, tv = Math.min(Math.max(0.56, 0.6 / asp), 1.35 / Math.min(asp, 2.4)), lado = tv * asp, ox = px - dx * rec, oz = pz - dz * rec;
    aHora(); const { clima } = AJUSTE, chuva = Math.max(0, (clima - SECO) / (1 - SECO)), tapa = macio(clima / 0.5), nevoa = H.nevoa.map((k, i) => k + (NEVOA_CHUVA[i] * H.claro - k) * tapa);
    const ar = AR * AJUSTE.nevoa + 0.05 * chuva, bruma = Math.max(0, ar - 0.02), sol = SOL.forca * AJUSTE.sol * (1 - 0.9 * tapa) * Math.exp(-3 * bruma); // tapa: quanto as nuvens escondem o sol
    gl.viewport(0, 0, w, h); gl.depthMask(true); gl.clearColor(...nevoa, 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    for (const { P, U } of [ceuP, aguaP, espumaP, ...(CIDADE ? [paredeP] : []), soalhoP, pecaP]) {
      gl.useProgram(P); gl.uniform4f(U.rodar, dx, dz, -dz, dx); gl.uniform2f(U.lente, 1 / lado, 1 / tv); if (P === ceuP.P) gl.uniform3f(U.olho, 0, 0, 0); else gl.uniform3f(U.olho, ox, alto, oz); // o céu anda com quem olha
      gl.uniform3fv(U.nevoa, nevoa); gl.uniform3fv(U.corSol, H.sol.map((k) => k * sol)); gl.uniform3fv(U.corCeu, H.ceu); gl.uniform3fv(U.tom, H.tom); gl.uniform3fv(U.astro, SOL.astro); gl.uniform3fv(U.corAstro, H.astro.map((k) => k * (1 - 0.95 * tapa)));
      gl.uniform3fv(U.cinza, [0.6, 0.62, 0.66].map((k) => k * H.claro)); gl.uniform1f(U.tapa, tapa); gl.uniform1f(U.bruma, bruma); gl.uniform1f(U.ar, ar); gl.uniform1f(U.luz, AJUSTE.luz); gl.uniform1f(U.noite, H.noite); gl.uniform1f(U.tempo, P === aguaP.P ? tempo * AJUSTE.veloz : tempo); gl.uniform4f(U.redes, ...AJUSTE.redes); gl.uniform3f(U.pincelada, AJUSTE.pintado, AJUSTE.grosso, AJUSTE.ondula); gl.uniform1f(U.malha, AJUSTE.malha * 6);
    }
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, tex.margem); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, tex.rede); gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, tex.alt_soalho); gl.activeTexture(gl.TEXTURE0);
    const abre = portao3 && anim?.portao ? P3.passa(agora - anim.t0).aberta : 0, portas = abre ? portao3.folhas.map((f) => P3.vista(f, abre, [ox, alto, oz], dx, dz)) : []; // cada porta a abrir tem a sua vista
    const pintaPortao = () => {
      gl.bindTexture(gl.TEXTURE_2D, tex.portao); let [k] = lotes.portao; gl.drawArrays(gl.TRIANGLES, ...lotes.portao_alem); gl.drawArrays(gl.TRIANGLES, k, portao3.corpo); k += portao3.corpo;
      portao3.folhas.forEach(({ n }, i) => { gl.uniform3fv(pecaP.U.olho, portas[i].olho); gl.uniform4fv(pecaP.U.rodar, portas[i].rodar); gl.drawArrays(gl.TRIANGLES, k, n); k += n; });
      gl.uniform3f(pecaP.U.olho, ox, alto, oz); gl.uniform4f(pecaP.U.rodar, dx, dz, -dz, dx);
    };
    const lote = (n) => { gl.bindTexture(gl.TEXTURE_2D, tex[n]); gl.drawArrays(gl.TRIANGLES, ...lotes[n]); };
    usaFixo(); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST); gl.useProgram(ceuP.P); lote('ceu');
    const molhada = AJUSTE.luz * (1 - 0.28 * Math.min(1, chuva * 4)); gl.enable(gl.DEPTH_TEST); gl.useProgram(soalhoP.P); gl.uniform1f(soalhoP.U.luz, molhada); gl.uniform1f(soalhoP.U.fundo, AJUSTE.fundo); lote('soalho');
    gl.useProgram(pecaP.P); gl.uniform1f(pecaP.U.luz, molhada); lote('madeira'); gl.uniform1f(pecaP.U.luz, AJUSTE.luz); for (const n of ['caixote', 'barril', 'doca', ...(TERRA ? ['relva', 'areia'] : []), ...(TORRE ? ['torre'] : [])]) lote(n); if (CIDADE) { gl.useProgram(paredeP.P); gl.uniform1f(paredeP.U.bolor, BOLOR.forca); lote('muralha'); gl.useProgram(pecaP.P); if (abre) pintaPortao(); else if (P3) lote('portao'); } // molhadas, as tábuas escurecem; // 'doca': as tampas dos barris
    if (lotes.contorno) { gl.enable(gl.CULL_FACE); gl.cullFace(gl.BACK); lote('contorno'); gl.disable(gl.CULL_FACE); } // o dos sacos
    if (tex.bau) { gl.bindTexture(gl.TEXTURE_2D, tex.bau); BAUS.forEach((b, i) => gl.drawArrays(gl.TRIANGLES, ...lotes[`bau${i}${b.aberto ? 1 : 0}`])); }
    if (navios.length) {
      gl.bindTexture(gl.TEXTURE_2D, tex.mar);
      for (const s of navios) { navega(s, tempo, ox, alto, oz, dx, dz); if (s.f < -(s.raio || s.h)) continue; gl.uniform3fv(pecaP.U.olho, s.olho); gl.uniform4fv(pecaP.U.rodar, s.rodar); gl.drawArrays(gl.TRIANGLES, ...lotes[s.lote]); if (s.linha.velas) { ondula(s.linha.velas, tempo, s.fase); mostraVela(s.linha.velas); } }
      gl.uniform3f(pecaP.U.olho, ox, alto, oz); gl.uniform4f(pecaP.U.rodar, dx, dz, -dz, dx);
    }
    gl.useProgram(aguaP.P); lote('agua'); gl.useProgram(pecaP.P);
    gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL);
    if (TERRA) for (const n of ['mata_longe', 'mata']) lote(n);
    for (const n of ['tinta', ...(CIDADE && !P3 ? ['portao'] : []), 'mancha']) lote(n);
    // a sombra de cada figura: desfaz-se e volta com ela, na mesma conta (forcaDe), para nunca ficar sozinha no chão
    const sombras = vivos.flatMap((s) => {
      const f = (s.x - ox) * dx + (s.z - oz) * dz, k = s.sombra && f > SOME[0] ? forcaDe(s, f, ox, oz, dx, dz) : 0; if (k < 0.004) return [];
      return [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]].flatMap(([a, b]) => [s.x + (a * 2 - 1) * s.sombra, 0.004, s.z + (b * 2 - 1) * s.sombra, a, b, 0.3, 0.3, 0.3, 0.75 * k, 0, 1]);
    });
    if (sombras.length) { usaMovel(); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(sombras), gl.DYNAMIC_DRAW); gl.bindTexture(gl.TEXTURE_2D, tex.mancha); gl.drawArrays(gl.TRIANGLES, 0, sombras.length / Q); usaFixo(); }
    gl.disable(gl.POLYGON_OFFSET_FILL);
    Tinta?.risca([...(abre ? riscos.filter((m) => !portao3.folhas.some((f) => f.risco === m)) : riscos), ...BAUS.map((b, i) => riscosBau[i]?.[b.aberto ? 1 : 0])], { olho: [ox, alto, oz], rodar: [dx, dz, -dz, dx], lente: [1 / lado, 1 / tv], nevoa, ar }); // depois da água, para ela não o tapar
    portas.forEach((p, i) => Tinta?.risca([portao3.folhas[i].risco], { ...p, lente: [1 / lado, 1 / tv], nevoa, ar }));
    for (const s of navios) if (s.f >= -(s.raio || s.h)) Tinta?.risca(s.linha.tracos, { olho: s.olho, rodar: s.rodar, lente: [1 / lado, 1 / tv], nevoa, ar }); // mexidas como lá em cima
    // o que está de pé, do mais longe para o mais perto; os caixotes tapam o que lhes fica atrás
    let q0 = 0; const ponto = (x, y, z, s, t, s2, k) => { v[q0] = x; v[q0 + 1] = y; v[q0 + 2] = z; v[q0 + 3] = s; v[q0 + 4] = t; v[q0 + 5] = v[q0 + 6] = v[q0 + 7] = s2.tom; v[q0 + 8] = k; v[q0 + 9] = s2.sol; v[q0 + 10] = 1; q0 += Q; };
    const vistas = [], partes = []; // partes: [folha, primeiro vértice, quantos]
    for (const s of vivos) { s.f = (s.x - ox) * dx + (s.z - oz) * dz; const fora = Math.abs((s.z - oz) * dx - (s.x - ox) * dz); if (s.f > SOME[0] && fora < (s.f + s.w) * lado + s.w + 0.1) vistas.push(s); }
    vistas.sort((p, q) => q.f - p.f);
    for (const s of navios) if (s.f > 0.5) { // a espuma das caravelas e dos barcos segue a linha de água do casco, do lado de quem olha; passa um pouco das duas pontas
      const vx = s.olho[0] - s.x, vz = s.olho[2] - s.z, m = Math.hypot(vx, vz), { linha } = s, lado = vx * linha[8][2] + vz * linha[8][3] > 0 ? 1 : -1, D = Math.min(0.45 * s.f, ((s.orla || 0.16 * s.h) * s.f) / (alto + MAR)), cor = { tom: (((s.fase * 0.37) % 1) + 1) % 1, sol: SOL.forca > 0 ? 0.6 : 0 };
      const ponta = (a, b) => [a[0] * 1.125 - b[0] * 0.125, a[1] * 1.125 - b[1] * 0.125, 0, 0, a[4] * 1.25], P = [ponta(linha[0], linha[16]), ...linha, ponta(linha[16], linha[0])];
      const em = (p, b) => { const X = p[0] - s.x + lado * p[2] + (vx / m) * (b - 0.05) * D, Z = p[1] - s.z + lado * p[3] + (vz / m) * (b - 0.05) * D; ponto(s.px + X * s.c - Z * s.q, -MAR + 0.003, s.pz + X * s.q + Z * s.c, p[4], b, cor, 1); }; // contas feitas no navio, postas depois no mundo
      for (let i = 1; i < P.length; i++) { const a = P[i - 1], b = P[i]; em(a, 0); em(b, 0); em(b, 1.1); em(a, 0); em(b, 1.1); em(a, 1.1); }
    }
    if (q0) { gl.useProgram(espumaP.P); gl.enable(gl.POLYGON_OFFSET_FILL); usaMovel(); gl.bufferData(gl.ARRAY_BUFFER, v.subarray(0, q0), gl.DYNAMIC_DRAW); gl.drawArrays(gl.TRIANGLES, 0, q0 / Q); gl.disable(gl.POLYGON_OFFSET_FILL); gl.useProgram(pecaP.P); q0 = 0; }
    for (const s of vistas) {
      const some = forcaDe(s, s.f, ox, oz, dx, dz); if (some < 0.004) continue;
      const ex = -dz, ez = dx, y0 = s.y + (s.balanca ? s.balanca * Math.sin(tempo * 0.9 + s.fase) : 0), y1 = y0 + s.h, r = s.r, ax = s.x - ex * s.w, az = s.z - ez * s.w, bx = s.x + ex * s.w, bz = s.z + ez * s.w, antes = q0 / Q;
      ponto(ax, y1, az, r[0], r[1], s, some); ponto(bx, y1, bz, r[2], r[1], s, some); ponto(bx, y0, bz, r[2], r[3], s, some); ponto(ax, y1, az, r[0], r[1], s, some); ponto(bx, y0, bz, r[2], r[3], s, some); ponto(ax, y0, az, r[0], r[3], s, some);
      const u = partes[partes.length - 1]; if (u && u[0] === s.folha) u[2] += 6; else partes.push([s.folha, antes, 6]);
    }
    if (q0) { usaMovel(); gl.bufferData(gl.ARRAY_BUFFER, v.subarray(0, q0), gl.DYNAMIC_DRAW); for (const [folha, de, n] of partes) { gl.bindTexture(gl.TEXTURE_2D, tex[folha]); gl.drawArrays(gl.TRIANGLES, de, n); } }
    if (chuva) {
      gl.useProgram(CAI); gl.uniform3f(UC.olho, ox, alto, oz); gl.uniform4f(UC.rodar, dx, dz, -dz, dx); gl.uniform2f(UC.lente, 1 / lado, 1 / tv); gl.uniform3fv(UC.nevoa, nevoa.map((k) => Math.min(1, k * 1.45))); gl.uniform1f(UC.ar, ar); gl.uniform1f(UC.tempo, calmo.matches ? 3.3 : (agora / 1000) % 1800);
      gl.bindBuffer(gl.ARRAY_BUFFER, gotas); for (const l of [2, 3]) gl.disableVertexAttribArray(l); for (const l of [0, 1]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, l * 16); }
      gl.drawArrays(gl.TRIANGLES, 0, Math.round(RISCOS * chuva) * 6); if (LE_MARGEM) for (const [de, n] of [[RISCOS, RISCOS], [2 * RISCOS, RISCOS / 2]]) gl.drawArrays(gl.TRIANGLES, de * 6, Math.round(n * chuva) * 6);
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
  window.EXPERIMENTA?.({ AJUSTE, muda(o) { Object.assign(AJUSTE, o); suja = true; }, vai(x, y, dir) { Object.assign(eu, { x, y, dir }); anim = null; suja = true; } }); // só para experiências; no jogo não existe
  const quadro = (t) => { agora = t; requestAnimationFrame(quadro); if (JOGO && Cena.tapada()) return Sons.ambiente(0, 0, null); // no duelo o porto não se vê nem se ouve
    window.Sons?.ambiente(0, 0, AMBIENTE); avanca(); if (viagem) passaViagem(); desenha(); };
  requestAnimationFrame(quadro);
})();
