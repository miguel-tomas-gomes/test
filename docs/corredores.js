// Corredores: um canto de cidade velha à noite (rua, travessa, beco e viela) e, por uma porta, duas filas de esgoto. Anda-se como na rua (rua.js).
// Tudo o que é do sítio está em SITIOS; x cresce para este, z para sul, uma letra do mapa = 1.
(async function () {
  const DIR = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // norte, este, sul, oeste
  const RECUO = 0.42, OLHO = 0.38, PORTA = 0.68, PORTAO = 1.04, PERTO = 1.7, FUNDO = { chao: 0.01, vaos: 0.045, portao: 0.045 }, CALCADA = 1.5, PEDRA_MURALHA = 1.25; // FUNDO: até onde o relevo entra; CALCADA: lado que uma imagem da calçada cobre
  // PERTO: distância a partir da qual os contornos deixam de engrossar
  const cv = document.getElementById('c'), ajuda = document.getElementById('ajuda'), rumo = document.getElementById('rumo'), onde = document.getElementById('onde').firstChild;
  const gl = cv.getContext('webgl', { alpha: false, antialias: true });
  if (!gl) { ajuda.textContent = 'Este navegador não consegue mostrar os corredores (falta WebGL).'; ajuda.hidden = false; document.getElementById('negro')?.remove(); return; }

  // ---------- os sítios ----------
  const SITIOS = [
    // '.' anda-se; cada letra é um prédio só, '#' é o que nunca se vê. Só corredores, sem largo: rua de entrada, travessa,
    // beco sem saída a oeste (entre F e C, com o portão em G), e a leste a viela que desce para a porta do esgoto. Três curvas.
    // Todos têm a mesma altura. Se um for mais alto, só a meio de uma parede direita, nunca num canto
    { nome: 'Viela', z: 0, nevoa: [0.86, 0.85, 0.8], ar: 0.03,
      mapa: ['AAABBDDD####',
             'A......D####',
             '#FFFFF.D####',
             '#####F.D####',
             '##FFFF.HHHH#',
             '##G........H',
             '###CCKKKLL.M',
             '#########L.M',
             '##########M#'],
      // cor do reboco, altura (mais de 1.6 dá mais um andar), janelas de cima (portadas ou janela) e tinta das portas e portadas: uma por cor de parede (utilizador): amarela verde, rosa azul, branca azul, creme vermelha, terracota verde, azul azul; cinzenta e esverdeada, madeira
      casas: {
        A: { cor: [1.03, 0.93, 0.76], alto: 1.34, cima: 'portadas', tinta: 'vermelha' }, B: { cor: [1.06, 0.76, 0.66], alto: 1.34, cima: 'portadas', tinta: 'azul' },
        D: { cor: [0.98, 1, 1.04], alto: 1.34, cima: 'janela', tinta: 'azul' }, F: { cor: [1.05, 0.84, 0.58], alto: 1.34, cima: 'janela', tinta: 'verde' },
        G: { cor: [1.05, 0.84, 0.58], alto: 1.34, cima: 'janela' }, // a parede do portão: da cor de F, mas à parte, senão as outras paredes de F viradas para o mesmo lado contavam como frente e ganhavam janelas
        K: { cor: [1.05, 0.97, 0.88], alto: 1.34, cima: 'portadas', tinta: 'vermelha' },
        C: { cor: [1.05, 0.84, 0.58], alto: 1.34, cima: 'fechada', baixo: 'fechada', tinta: 'escura' }, // a casa abandonada, do amarelo de F (utilizador); o reboco estalado vem de pecas/bolor.py
        H: { cor: [0.98, 0.72, 0.56], alto: 1.34, cima: 'portadas', tinta: 'verde' }, L: { cor: [0.8, 0.92, 1.02], alto: 1.34, cima: 'janela', tinta: 'azul' },
        M: { cor: [0.86, 0.84, 0.8], alto: 1.34, cima: 'janela' },
      },
      amb: [0.189, 0.204, 0.312], // noite: a luz que há sem as lanternas
      forca: 0.79, lua: [0.054, 0.074, 0.115], borda: 0, // forca = força das lanternas; lua = luar frio, mais nas paredes altas viradas a sudoeste; borda = quanto escurecem os cantos do ecrã
      acesas: [[2, 1, 2]], // janelas de baixo sempre acesas: x, z, lado (as outras são ao acaso)
      // portas trancadas, uma por casa: x, z, lado (0 norte, 1 este, 2 sul, 3 oeste)
      fechadas: [[2, 1, 0], [4, 1, 0], [3, 1, 2], [6, 2, 1], [9, 5, 0], [8, 5, 2], [4, 5, 2], [1, 1, 3]], // abrem a primeira, a segunda, a quinta (a taberna) e a sétima (ver CASAS); a última é o portão do porto (PORTO)
      semJanela: [[9, 5, 0]], // por cima da porta da taberna não há janela: é onde ficam a tabuleta (aderecos.js) e, mais acima, a lanterna
      semPorta: [[6, 5, 2]], // frentes sem porta: o meio leva uma janela apagada, igual às dos lados
      lanternas: [[10, 7, 2], [4, 1, 0], [3, 5, 3, 1.2], [9, 5, 0, 0.96], [6, 2, 3], [1, 1, 3, 1.2]], lanterna: 0.75, musica: 0.2, ambiente: { noite: 0.22, grilos: 0.12 } }, // ambiente = sons gravados e a força de cada um (ambiente-viela.js: noite de aldeia, cães ao longe; ambiente-grilos.js: grilos por cima). Lanternas: 12 no máximo, por cima das portas; a primeira marca a que abre
    { nome: 'Esgoto', z: 20, alto: 0.88, cor: [0.74, 0.8, 0.66], nevoa: [0.025, 0.04, 0.04], ar: 0.3,
      // um anel à entrada, quatro becos com baú (BAUS) e, no fim, a linha direita até à Moura. Os dois guardas e o morto-vivo estão em casas por onde se passa sempre
      mapa: ['################',
             '#...##.........#',
             '#.#.##.#########',
             '#...#....#######',
             '#.#.#.##########',
             '#.#......#######',
             '#######.########',
             '#######.########',
             '################'],
      // o último número de cada lanterna é o calor: 0 = quase branca, um nada quente; 0.5 = laranja; 1 = vermelha, e mais forte. Sobe de E1 (0) pelos becos até E26, a casa da Moura. A meio da linha direita há uma só (E9, a do morto-vivo; utilizador), apagada até a Moura perder (utilizador): o 0 a seguir ao calor é a força (sem ele, 1). Vencida a Moura, ficam todas como a de E1 (ver 'coro')
      // nivel = toda a luz do esgoto; vermelho = só a lanterna de calor 1, a da casa da Moura (E26); alcance = até onde essa chega (2 = o dobro). 1 = como estava. Experimentam-se em esgoto-luz.html
      nivel: 1.6, vermelho: 2.45, alcance: 5,
      amb: [0.1, 0.108, 0.115], lanternas: [[1, 21, 3, 0.755, 0.29], [3, 23, 1, , , 0.25], [1, 25, 2, , , 0.25], [5, 23, 0, , , 0.4], [7, 25, 0, , , 0.5], [7, 27, 2, , , 0.5], [6, 22, 3, , , 0.6], [10, 21, 0, , , 0, 0], [14, 21, 1, , , 1]], lanterna: 0.47, fria: 0.4, passo: 'pedraMolhada', musica: 0.035, agua: 0.09, ambiente: { fundo: 1.1, pingos: 0.3, coro: 0.19 }, // agua = volume da água a correr; ambiente = força de cada som gravado (ambiente-esgoto.js; ambiente-coro.js: vozes de mulher ao longe); quase breu: a luz que cai das grades e nove lanternas fracas; a primeira, por cima da porta de saída, tem altura e distância à parede próprias por causa da abóbada (fria = força no esgoto; as da rua têm 0.79, em 'forca')
      // correntes: x, z da primeira casa e os rumos por onde a água vai (N, E, S, O); o primeiro é o rumo com que entra e o último o rumo com que sai.
      // Juntas têm de passar por todas as casas. Onde uma passa por cima de outra já posta, as duas misturam-se
      // Nascem na porta, na Moura e nos becos, e vão todas dar ao beco mais fundo. Onde três braços se juntam, a que passa a direito vem primeiro
      rios: [[1, 21, 'NEESSSSEEEESSS'], [1, 21, 'OSSEES'], [1, 25, 'NNNE'], [8, 23, 'OOOOSSE'], [14, 21, 'OOOOOOOOOSSO'], [8, 25, 'OOS']],
      grades: [[1, 23], [4, 25], [8, 23], [8, 25], [3, 21]] }, // aberturas no teto, por onde entra luz. Com as nove lanternas são 14 (13 enquanto a de E9 está apagada), e só se desenham 12 de cada vez: se estiverem todas à vista, ficam de fora as mais longe (ver 'vao', em desenha)
    // rua pequena entre duas portas, à mesma luz da Viela: a de leste dá para a Viela, a de oeste para a floresta. A meio abre-se num largo de cinco por cinco, com uma fonte e duas árvores (praca.js)
    { nome: 'Travessa', z: 40, nevoa: [0.86, 0.85, 0.8], ar: 0.03,
      mapa: ['#VVVPP####',
             'U.....N###',
             'U.....NNN#',
             'U........S',
             'U.....QQQ#',
             'U.....Q###',
             '#XXRRR####'],
      casas: {
        N: { cor: [1.05, 0.84, 0.58], alto: 1.34, cima: 'portadas', tinta: 'verde' }, P: { cor: [0.98, 1, 1.04], alto: 1.34, cima: 'janela', tinta: 'azul' },
        Q: { cor: [1.06, 0.76, 0.66], alto: 1.34, cima: 'portadas', tinta: 'azul' }, R: { cor: [1.03, 0.93, 0.76], alto: 1.34, cima: 'janela', tinta: 'vermelha' },
        S: { cor: [0.86, 0.84, 0.8], alto: 1.34, cima: 'janela' }, U: { cor: [0.98, 0.95, 0.9], alto: 1.66, muralha: true }, // U: a muralha da cidade, vista de dentro (utilizador, 29/12/2026)
       
        V: { cor: [0.98, 0.72, 0.56], alto: 1.34, cima: 'portadas', tinta: 'verde' }, X: { cor: [0.8, 0.92, 1.02], alto: 1.34, cima: 'janela', tinta: 'azul' }, // as duas casas novas
      },
      amb: [0.189, 0.204, 0.312], forca: 0.79, lua: [0.054, 0.074, 0.115], borda: 0, // os da Viela: mudar nos dois
      acesas: [[6, 43, 0]],
      fechadas: [[7, 43, 0], [4, 41, 0], [5, 44, 1], [4, 45, 2], [2, 41, 0], [2, 45, 2], [1, 43, 3]], // só a segunda continua trancada (ver CASAS); a última é a saída de oeste
      semPorta: [],
      lanternas: [[8, 43, 1, 1.2], [1, 43, 3, 1.2], [4, 41, 0], [5, 44, 1], [2, 45, 2]], lanterna: 0.75, musica: 0.2, ambiente: { noite: 0.22, grilos: 0.12 } },
  ];
  window.EXPERIMENTA?.(SITIOS); // só nas páginas de experiências (portas-cores.html); no jogo não existe
  // manhã (sinais.manha): vencida a Moura, ao sair do esgoto. Vale para tudo o que é ao ar livre: lanternas e janelas apagadas, céu da manhã. Experimenta-se em manha-luz.html
  // luz = a luz de todo o lado, e tom a sua cor (0 azul, 1 quente); sol = força do sol, e calor a sua cor (0 pálida, 1 laranja); altura e lado do sol em graus (90 = leste, 180 = sul); ceu = quanto rosa e dourado; molha = brilho do chão molhado
  const MANHA = { luz: 0.3, tom: 1, sol: 0.6, calor: 0.85, altura: 35, lado: 225, ceu: 1, molha: 0 };
  const AMANHECE = { espera: 500, dura: 1500 }; // ao sair do esgoto ainda é noite; meio segundo depois de a porta abrir, amanhece depressa (milésimos)
  const SOM_DA_MANHA = { praca: 0.15 }; // ao nascer do sol calam-se os grilos e a noite da aldeia, e chega devagar uma praça ao longe (ambiente-praca.js), baixinho
  if (window.Chuva) Chuva.entra(SITIOS, MANHA, SOM_DA_MANHA); // chuva.js: chove um pouco de manhã, nunca de noite; muda a luz da manhã e junta-lhe o som da chuva
  // meio-dia (utilizador, 29/12/2026): quando o Zé Povinho traz o jogador da floresta, para de chover e a cidade passa ao meio-dia das docas (AJUSTE.hora 12 e HORAS, em porto.js): amb = o céu à sombra; lua = o sol; astro = de que lado ele vem, a sul e a 45 graus. Fica assim até ao fim do jogo
  const MEIO_DIA = { amb: [0.62, 0.66, 0.74], lua: [0.82, 0.78, 0.64], astro: [0.09, 0.7, 0.71], dura: 4000 }; // dura: quanto leva a mudar (milésimos)
  const SOM_DO_DIA = { praca: SOM_DA_MANHA.praca }; // o da manhã, sem a chuva
  const luzDaManha = () => { // o mesmo que cada sítio tem para a noite: amb, lua (aqui, o sol) e a força das lanternas
    const { luz, tom, sol, calor } = MANHA, h = (MANHA.altura * Math.PI) / 180, l = (MANHA.lado * Math.PI) / 180;
    return { amb: [0.9 + 0.25 * tom, 1, 1.25 - 0.45 * tom].map((v) => v * luz), lua: [1, 0.95 - 0.4 * calor, 0.85 - 0.7 * calor].map((v) => v * sol), astro: [Math.cos(h) * Math.sin(l), Math.sin(h), -Math.cos(h) * Math.cos(l)], forca: 0 };
  };
  // de uma porta para a outra: x, z, lado da parede
  const PASSAGEM = [[10, 7, 2], [1, 21, 3]]; // Viela e esgoto: a que pede chave
  const PASSAGENS = [PASSAGEM, [[3, 5, 3], [8, 43, 1]]]; // todas; a segunda liga a Viela (o beco) à Travessa. o portão do beco só abre depois de vencido o segundo Bandido (ver 'abre')
  const PORTOES = new Set([[3, 5, 3], [8, 43, 1], [1, 43, 3], [1, 1, 3]].map(String)); // entre zonas: em vez de porta, o portão, que enche quase a parede (sem janelas por cima; a lanterna fica acima dele)
  const ABREM = new Set(['2,1,0', '4,1,0', '9,5,0', '4,5,2', '7,43,0', '5,44,1', '4,45,2', '2,41,0', '2,45,2', ...PASSAGEM.map(String)]); // portas que se veem abrir (portao-3d.js): as das casas onde se entra (as mesmas de CASAS) e a do esgoto, dos dois lados. As trancadas ficam só pintadas

  const sitio = (z) => SITIOS[z >= 40 ? 2 : z >= 20 ? 1 : 0];
  const OCUPADAS = window.Praca ? { '3,43': 'Uma fonte.', '1,41': 'Uma árvore.', '1,45': 'Uma árvore.', ...Object.fromEntries(Praca.BANCOS.map((b) => [b.casa, 'Um banco.'])) } : {}; // no largo da Travessa (praca.js): vê-se por cima, mas não se passa
  const livre = (x, z) => (sitio(z).mapa[z - sitio(z).z] || '')[x] === '.';
  const casa = (x, z) => sitio(z).casas[sitio(z).mapa[z - sitio(z).z][x]];
  const acaso = (...n) => { const v = Math.sin(n.reduce((s, q, i) => s + q * [12.9898, 78.233, 37.719, 9.151][i], 1.7)) * 43758.5453; return v - Math.floor(v); }; // sempre o mesmo para o mesmo sítio
  const fechadas = new Set(SITIOS.flatMap((S) => S.fechadas || []).map(String));
  const portas = {};
  for (const par of PASSAGENS) par.forEach(([x, z, d], i) => { const [X, Z, D] = par[1 - i]; portas[[x, z, d]] = { x: X, y: Z, dir: (D + 2) % 4 }; });

  // ---------- desenho em 3D ----------
  // o relevo pede duas extensões que quase todos têm; sem elas fica tudo liso, como antes
  const podeRelevo = gl.getExtension('OES_standard_derivatives') && gl.getExtension('EXT_shader_texture_lod');
  // a água do esgoto (utilizador, 29/12/2026), uma rede como a do porto. pintado: 0 = lisa, 1 = aguarela; claridade: do verde; linhas: força da rede branca; grosso: do risco; malha: largura de uma malha, em passos; onda: quanto ondulam;
  // fundura: força da rede escura, por baixo; lodo: manchas a correr; espuma: junto à pedra; abafa: quanto a luz forte apaga as linhas brancas (debaixo das grades encandeavam)
  const AGUA = { pintado: 0.6, claridade: 0.6, linhas: 0.2, grosso: 0.65, malha: 0.3, onda: 0.7, fundura: 0.35, lodo: 0.3, espuma: 0.1, abafa: 0.5 }, VELOZ = 1.7; // VELOZ: 1 = um passo em 6 segundos
  const PROG = gl.createProgram();
  [[gl.VERTEX_SHADER, `attribute vec3 p; attribute vec2 t; attribute vec3 c; uniform vec3 olho; uniform vec4 rodar; uniform vec2 lente, corre;
    varying vec2 uv; varying vec3 cor, longe;
    void main() { vec3 q = p - olho; float z = q.x * rodar.x + q.z * rodar.y, x = q.x * rodar.z + q.z * rodar.w;
      uv = t + corre; cor = c; longe = q; gl_Position = vec4(x * lente.x, q.y * lente.y, z * 1.0004 - 0.04, z); }`],
   [gl.FRAGMENT_SHADER, (podeRelevo ? '#extension GL_OES_standard_derivatives : enable\n#extension GL_EXT_shader_texture_lod : enable\n#define RELEVO\n' : '') + `precision highp float; uniform sampler2D alt, planta; uniform float fundo, acesas, desfaz; uniform vec4 liga, luzes[12]; uniform vec4 tintas[12]; uniform vec3 olho, amb; uniform vec2 canto, lados; varying vec2 uv; varying vec3 cor, longe; uniform sampler2D img; uniform vec3 nevoa; uniform float ar, claro, perto, molha, tom, borda; uniform vec2 ecra; uniform float rio, tempo;
    #ifdef RELEVO
    #define LE(t, q) texture2DLodEXT(t, q, 0.0).r
    #else
    #define LE(t, q) texture2D(t, q).r
    #endif
    // sombra de uma lanterna: já vem feita de quando a página abriu (ver 'sombras guardadas'). q = em que faixa da imagem está e em que cor; à esquerda a do chão e da água, à direita a do resto
    uniform sampler2D sombras; uniform vec2 lugares[12]; uniform float faixa;
    float guardada(vec3 P, vec2 q) {
      vec2 e = (P.xz - canto) / lados * vec2(0.5, faixa) + vec2(P.y < 0.005 ? 0.0 : 0.5, q.x);
      #ifdef RELEVO
      vec4 k = texture2DLodEXT(sombras, e, 0.0);
      #else
      vec4 k = texture2D(sombras, e);
      #endif
      return dot(k, vec4(equal(vec4(q.y), vec4(0.0, 1.0, 2.0, 3.0))));
    }
    uniform vec3 lua, astro; // astro: de que lado vem a luz do céu
    ${Object.entries(AGUA).map(([n, v]) => `const float ${n.toUpperCase()} = ${v.toFixed(3)};`).join(' ')}
    // água do esgoto. Mede-se ao longo da corrente (u, em passos) e a partir da margem esquerda (v), por isso dobra com ela nas curvas. A rede vem em 'img'
    uniform sampler2D beira; uniform vec2 corre; uniform float corrida; // beira: vermelho = distância à pedra (1 = meio do rego), verde = perto do meio de um encontro; corrida: passos que a água já andou
    // sorteAgua e não sorte: chuva.js junta a este programa uma função com esse nome, e com duas iguais ele não compila (ecrã preto)
    float sorteAgua(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
    float grao(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(sorteAgua(i), sorteAgua(i + vec2(1.0, 0.0)), f.x), mix(sorteAgua(i + vec2(0.0, 1.0)), sorteAgua(i + 1.0), f.x), f.y); }
    float nuvem(vec2 p) { return 0.67 * grao(p) + 0.33 * grao(p * 2.1 + 19.7); }
    // quão longe está o risco mais perto (1 = um quarto de malha). s: ao longo da corrente; q: a partir do meio do encontro, onde a rede roda devagar; g: quanto conta o encontro
    float aoRisco(vec2 s, vec2 q, float g) { float a = -corrida * 0.8, co = cos(a), se = sin(a); return mix(texture2D(img, s / vec2(1.6, 1.0) / (MALHA * 6.0)).r, texture2D(img, vec2(q.x * co - q.y * se, q.x * se + q.y * co) / (MALHA * 6.0) + 0.37).r, g); }
    // quanto as linhas ondulam: um tremor pequeno e, por cima, ondas que vão com a corrente e mudam devagar
    vec2 ondas(vec2 s) {
      return 0.006 * vec2(sin(s.y * 21.0 + corrida * 5.0) + sin(s.x * 9.0 + corrida * 6.0), sin(s.x * 13.0 + corrida * 8.0) + sin(s.x * 7.0 + corrida))
        + ONDA * vec2(0.008 * sin(s.y * 20.0 + s.x * 6.0 + corrida * 3.0), 0.02 * sin(s.x * 24.0 + corrida * 2.5) + 0.01 * sin(s.x * 41.0 + s.y * 9.0 - corrida * 3.5));
    }
    // xyz: a cor, ainda sem as linhas brancas; w: quanto há de linha branca. As linhas põem-se depois de se saber a luz, por causa de ABAFA
    vec4 aguaDoEsgoto() {
      vec2 P = longe.xz + olho.xz, frente = vec2(cos(cor.b), sin(cor.b)), lado = vec2(-frente.y, frente.x);
      vec2 b = texture2D(beira, (P - canto) / lados).rg; float r = length(longe), some = 1.0 - smoothstep(3.0, 9.0, r); // ao longe os pormenores desfazem-se, senão cintilavam
      float u = (uv.x - corre.x) / 0.8, v = (uv.y - 0.284) / 1.3, m = u - corrida; // o contrário de 'uv', em 'correntes'
      // o verde, com manchas de aguarela; pincel: linhas de grossura e tinta desiguais
      float aguada = nuvem(vec2(m * 3.0, v * 9.0) + 160.0), pincel = nuvem(vec2(m * 6.0, v * 8.0) + 200.0);
      vec3 k = vec3(0.14, 0.27, 0.2) * CLARIDADE * (1.0 + PINTADO * (0.9 * (aguada - 0.5) + 0.4 * (grao(vec2(m * 22.0, v * 50.0)) - 0.5) * some));
      k = mix(k, dot(k, vec3(0.3, 0.59, 0.11)) * vec3(0.72, 1.1, 1.05), 0.4 * PINTADO);
      // lodo comprido, ao correr da água: duas camadas, a do meio mais depressa do que a das margens. Onde as correntes se encontram, dá a volta devagar
      float torce = 0.8 * (grao(vec2(u * 3.0 - corrida * 2.0, v * 5.0) + 7.0) - 0.5);
      float l = mix(nuvem(vec2((u - corrida * 0.5) * 2.2, v * 11.0 + torce) + 80.0), nuvem(vec2(m * 2.2, v * 11.0 + torce)), smoothstep(0.15, 0.85, b.r));
      vec2 q = P - floor(P) - 0.5; float a = 14.0 * length(q) - corrida * 4.0, co = cos(a), se = sin(a);
      l = mix(l, nuvem(vec2(q.x * co - q.y * se, q.x * se + q.y * co) * vec2(8.0, 14.0) + 120.0), 0.8 * b.g);
      k *= 1.0 - 0.35 * LODO * some * (1.0 - smoothstep(0.25, 0.48, l));
      k = mix(k, vec3(0.36, 0.41, 0.24), 0.75 * LODO * some * smoothstep(0.46, 0.72, l));
      // por baixo, a rede em escuro, mais larga, mais lenta e desviada; está abaixo da superfície, por isso desliza ao andar (como em porto.js)
      vec2 mexe = ondas(vec2(m, v)), roda = ondas(P), baixo = longe.xz * 0.22, desvio = MALHA * vec2(0.33, 0.21); float g = r * 1.25 / MALHA;
      float f = aoRisco(vec2(u - corrida * 0.85 + dot(baixo, frente), v + dot(baixo, lado)) + mexe * 0.75 + desvio, q + roda * 0.75 + baixo + desvio, b.g);
      k *= mix(vec3(1.0), vec3(0.34, 0.47, 0.52), FUNDURA * some * (1.0 - smoothstep(0.1 + 0.006 * g, 0.282 + 0.018 * g, f)));
      // junto à pedra, aqui e ali, uma escuma baça e sem contorno
      float e = b.r + 0.3 * (grao(P * 16.0 + corrida * 0.6) - 0.5), falha = smoothstep(0.42, 0.68, grao(P * 4.0 + 9.0));
      k = mix(k, vec3(0.5, 0.52, 0.38), ESPUMA * falha * some * smoothstep(0.0, 0.08, b.r) * (1.0 - smoothstep(0.12, 0.42, e)));
      // por cima, a rede branca
      float risco = (0.0026 + 0.0012 * r) * GROSSO * mix(1.0, 0.3 + 1.4 * pincel, PINTADO), macio = (0.0015 + 0.0025 * r) * (0.4 + 0.6 * GROSSO) * (1.0 + 1.5 * PINTADO), d = 0.25 * MALHA * aoRisco(vec2(m, v) + mexe, q + roda, b.g); // d: passos até ao risco mais perto
      return vec4(k * 4.4, LINHAS * some * mix(1.0, smoothstep(0.25, 0.65, pincel), 0.8 * PINTADO) * (1.0 - smoothstep(risco, risco + macio, d))); // 4.4: as cores foram escolhidas sem luz; assim ficam mais ou menos iguais no escuro e acendem debaixo das grades e das lanternas
    }
    void main() { vec2 w = uv, onde = uv; if (perto > 0.0) w.y = 1.0 - (1.0 - uv.y) * max(1.0, perto / length(longe)); // contornos: a menos de 'perto' já não engrossam
      // água (rio = 1): 'cor' traz a luz, quanto desta corrente se vê e o rumo dela. uv.x corre com a água e dá a volta em 1, por isso só entra em voltas inteiras
      vec3 cr = cor; vec2 inclina = vec2(0.0); float branco = 0.0;
      if (rio > 0.5) {
        float u = uv.x * 6.2832, v = uv.y * 6.2832;
        float a = 4.0 * u + 2.0 * v - tempo * 1.1, b = 7.0 * u - 3.0 * v + tempo * 0.8, e = 2.0 * u + 5.0 * v - tempo * 0.7;
        inclina = 0.07 * vec2(cos(a) + 0.8 * cos(b), 0.6 * cos(a) - 0.5 * cos(b) + cos(e)); // ondas pequenas, para os reflexos
        cr = vec3(0.72 * cor.r);
      }
      vec4 c = texture2D(img, w); if (rio > 0.5) { c = aguaDoEsgoto(); branco = c.a; c.a = cor.g; }
      #ifdef RELEVO
      // relevo (parallax): segue o olhar para dentro da imagem até bater na altura pintada em 'alt' (branco = à face, preto = 'fundo' para dentro)
      if (fundo > 0.0) {
        vec3 X = dFdx(longe), Y = dFdy(longe); vec2 a = dFdx(uv), b = dFdy(uv);
        vec3 N = normalize(cross(X, Y)), d = normalize(longe); float dn = dot(d, N); if (dn < 0.0) { N = -N; dn = -dn; }
        vec3 L = (d - N * dn) / max(dn, 0.3);
        float xx = dot(X, X), xy = dot(X, Y), yy = dot(Y, Y), D = xx * yy - xy * xy;
        vec2 passo = (a * (dot(L, X) * yy - dot(L, Y) * xy) + b * (dot(L, Y) * xx - dot(L, X) * xy)) / D * fundo * clamp((5.0 - length(longe)) / 2.5, 0.0, 1.0);
        #define FALTA(q) (1.0 - texture2DLodEXT(alt, (uv + passo * (q)) * liga.xy + liga.zw, 0.0).r > (q))
        float k = 0.0, m = 0.025;
        for (int i = 0; i < 20; i++) { if (!FALTA(k)) break; k += 0.05; }
        if (k > 0.0) { k -= 0.025; for (int i = 0; i < 6; i++) { m *= 0.5; k += FALTA(k) ? m : -m; } } // afina o sítio onde bateu
        onde = uv + passo * clamp(k, 0.0, 1.0); c = texture2DGradEXT(img, onde, a, b);
        // sombra dentro dos vãos (portas, janelas e portão; o chão não): quanta pedra mais alta há à volta, a de cima pesa mais. SOMBRA = força, 0 = nenhuma; experimenta-se em relevo-sombra.html
        #define SOMBRA 0.2
        #define NAIMAGEM(v) ((a * (dot(v, X) * yy - dot(v, Y) * xy) + b * (dot(v, Y) * xx - dot(v, X) * xy)) / D)
        if (SOMBRA > 0.0 && abs(N.y) < 0.5) {
          vec3 subir = vec3(0.0, 1.0, 0.0); vec2 eu = NAIMAGEM(normalize(cross(subir, N))), ev = NAIMAGEM(subir); float h0 = LE(alt, onde * liga.xy + liga.zw), s = 0.0;
          for (int i = 0; i < 8; i++) {
            float g = float(i) * 0.7854; vec2 r = vec2(cos(g), sin(g)), e = eu * r.x + ev * r.y;
            for (int j = 1; j < 6; j++) { float q = float(j) * 0.2; s += max(0.0, LE(alt, (onde + e * 0.06 * q) * liga.xy + liga.zw) - h0) * (1.0 + 0.6 * r.y) * (1.2 - q); }
          }
          c.rgb *= exp(-SOMBRA * s * 0.21 * vec3(0.92, 1.0, 1.0));
        }
      }
      #endif
       if (c.a < 0.02) discard;
      vec3 luz = cr * amb, reflexo = vec3(0.0);
      if (acesas > 0.0) { // lanternas
        vec3 P = longe + olho, N = vec3(0.0), soma = vec3(0.0);
        #ifdef RELEVO
        N = normalize(cross(dFdx(longe), dFdy(longe))); if (dot(N, longe) > 0.0) N = -N;
        bool molhado = molha > 0.0 && N.y > 0.9;
        if (fundo > 0.0 && N.y > 0.9) { // cada pedra da calçada apanha a luz do seu lado
          vec2 e = vec2(0.003, 0.0); float f = 0.7 * clamp((5.0 - length(longe)) / 2.5, 0.0, 1.0) * fundo / 0.009;
          N = normalize(vec3((LE(alt, onde - e) - LE(alt, onde + e)) * f, 1.0, (LE(alt, onde - e.yx) - LE(alt, onde + e.yx)) * f));
        }
        // chão molhado: as pedras brilham um pouco e, aqui e ali, há água parada nas juntas, lisa como um espelho
        luz += cr * lua * (max(dot(N, normalize(astro)), 0.0) * smoothstep(0.15, 1.1, P.y) + 0.12 * max(N.y, 0.0)); // luar
        vec3 V = -normalize(longe), Nm = N; float poca = 0.0, rasante = 0.0;
        if (molhado) {
          float h = fundo > 0.0 ? LE(alt, onde) : 0.6, m = sin(P.x * 2.1 + 1.3 * sin(P.z * 1.7)) * sin(P.z * 2.3 + 1.1 * sin(P.x * 1.3));
          poca = smoothstep(0.25, 0.7, m) * (1.0 - smoothstep(0.6, 0.95, h)); Nm = normalize(mix(N, vec3(0.0, 1.0, 0.0), poca * 0.9));
          if (rio > 0.5) { vec2 r = vec2(cos(cor.b), sin(cor.b)), i = r * inclina.x + vec2(-r.y, r.x) * inclina.y; poca = 0.6; Nm = normalize(vec3(-i.x, 1.0, -i.y)); }
          rasante = pow(1.0 - max(V.y, 0.0), 3.0); if (acesas < 1.5) reflexo = nevoa * rasante * (0.08 + 0.5 * poca);
        }
        #endif
        for (int i = 0; i < 12; i++) {
          vec3 D = luzes[i].xyz - P; float r = length(D), q = r / tintas[i].w; if (luzes[i].w <= 0.0) break; if (q > 3.2) continue; // tintas.w = alcance: 2 chega ao dobro da distância
          bool grade = acesas > 1.5 && luzes[i].w < 1.5; float forca = acesas > 1.5 ? (grade ? 1.0 : luzes[i].w - 2.0) : luzes[i].w; // no esgoto: 1 = grade, 2 + força = lanterna
          vec3 tinta = acesas > 1.5 ? tintas[i].rgb : vec3(1.0, 0.66, 0.32);
          float chega = guardada(P, lugares[i]), perde = 1.0 - q * q / 10.24;
          #ifdef RELEVO
          if (molhado) reflexo += (acesas > 1.5 ? tinta * forca : vec3(0.86, 0.68, 0.34)) * pow(max(dot(Nm, normalize(D / r + V)), 0.0), mix(40.0, 140.0, poca)) * (0.2 + 0.8 * rasante) * perde * perde / (0.35 + 0.6 * q * q) * chega * (0.4 + 0.8 * poca);
          #endif
          if (grade) { // grade do teto: um feixe a cair a direito e o pouco que a pedra devolve
            float feixe = 1.0 - smoothstep(0.08, 0.28 + 0.2 * D.y, length(D.xz));
            soma += tinta * (feixe * 1.7 * max(N.y, 0.12) + 0.13 * perde * perde / (0.3 + r * r) * chega); continue;
          }
          float n = dot(N, N) > 0.0 ? dot(N, D / r) : 0.7; if (n < -0.05) continue;
          soma += forca * perde * perde / (0.35 + 1.6 * q * q) * (0.2 + 0.8 * max(n, 0.0)) * smoothstep(-0.05, 0.1, n) * chega * tinta;
        }
        luz += soma / (1.0 + 0.75 * soma) * cr / max(max(cr.r, max(cr.g, cr.b)), 0.35);
      }
      if (rio > 0.5) c.rgb = mix(c.rgb, 4.4 * mix(vec3(0.93, 0.99, 0.98), vec3(0.58, 0.8, 0.74), PINTADO), branco * (1.0 - ABAFA * smoothstep(0.3, 0.8, dot(luz, vec3(0.333))))); // as linhas brancas da água
      vec3 f = mix(nevoa, c.rgb * luz + reflexo * molha, exp(-max(0.0, length(longe) - 1.2) * ar));
      if (tom > 0.0) { // cor: sombras mais azuis, luzes mais quentes, um nada de contraste
        float l = dot(f, vec3(0.3, 0.59, 0.11)); vec3 g = f * mix(vec3(0.9, 0.97, 1.12), vec3(1.0), smoothstep(0.0, 0.4, l)) * mix(vec3(1.0), vec3(1.06, 1.0, 0.9), smoothstep(0.35, 0.85, l));
        g = clamp(g, 0.0, 1.0); f = mix(f, mix(g, g * g * (3.0 - 2.0 * g), 0.15), tom);
      }
      f *= 1.0 - borda * smoothstep(0.35, 1.0, length(gl_FragCoord.xy / ecra - 0.5) * 1.414); // cantos do ecrã mais escuros
      gl_FragColor = vec4(f * claro, c.a * (1.0 - desfaz)); }`],
  ].forEach(([tipo, txt]) => { const s = gl.createShader(tipo); gl.shaderSource(s, txt); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(PROG, s); });
  gl.linkProgram(PROG); gl.useProgram(PROG);
  const U = {}; for (const n of ['olho', 'rodar', 'lente', 'corre', 'nevoa', 'ar', 'claro', 'perto', 'alt', 'fundo', 'liga', 'planta', 'acesas', 'luzes', 'tintas', 'amb', 'canto', 'lados', 'molha', 'tom', 'borda', 'ecra', 'rio', 'tempo', 'beira', 'corrida', 'lua', 'astro', 'sombras', 'lugares', 'faixa', 'desfaz']) U[n] = gl.getUniformLocation(PROG, n);
  gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.polygonOffset(-1, -4);

  const fino = gl.getExtension('EXT_texture_filter_anisotropic');
  const tela = (w, h, f) => { const k = document.createElement('canvas'); k.width = w; k.height = h; f(k.getContext('2d')); return k; };
  function textura(fonte, u, v) { // u, v: repete nesse sentido
    gl.bindTexture(gl.TEXTURE_2D, null); const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fonte); gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, u ? gl.REPEAT : gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, v ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    if (fino) gl.texParameterf(gl.TEXTURE_2D, fino.TEXTURE_MAX_ANISOTROPY_EXT, Math.min(8, gl.getParameter(fino.MAX_TEXTURE_MAX_ANISOTROPY_EXT)));
    return t;
  }
  const img = {};
  await Promise.all(Object.keys(Pecas).map(async (n) => { const i = new Image(); i.src = Pecas[n]; await i.decode(); img[n] = i; }));
  const quadrada = (i) => tela(1024, 1024, (c) => c.drawImage(i, 0, 0, 1024, 1024)); // para repetir, o WebGL quer lados de 1024
  const ONDE = {}; // onde ficou cada peça recortada
  const tex = {
    ceu: textura(img.ceu, true),
    ceuManha: textura(tela(img.ceu.width, img.ceu.height, (c) => { // o mesmo céu, dourado e rosa para baixo
      const h = img.ceu.height, g = c.createLinearGradient(0, 0, 0, h); c.drawImage(img.ceu, 0, 0);
      g.addColorStop(0, 'rgba(255,214,190,0.12)'); g.addColorStop(0.45, 'rgba(255,190,160,0.36)'); g.addColorStop(0.8, 'rgba(255,184,120,0.6)'); g.addColorStop(1, 'rgba(255,200,120,0.75)'); c.fillStyle = g; c.fillRect(0, 0, img.ceu.width, h);
    }), true),
    reboco: textura(img.reboco, true, true), muralha: textura(img.muralha || img.pedra, true, true), pedra: textura(img.pedra, true, true),
    calcada: textura(img.calcada_junta, true, true), telhado: textura(quadrada(img.telhado), true, true), madeira: textura(quadrada(img.madeira), true, true),
    // a rede da água do esgoto, feita como a do porto (porto.js): malhas à volta de pontos ao acaso, riscos ondulados e cantos cheios. Guarda a distância ao risco; repete sem emenda. O dobro dos pontos do porto: aqui o risco é mais fino e, com menos, partia-se
    rede: textura(tela(1024, 1024, (c) => {
      const N = 1024, M = 6, R = 0.13, { sin, sqrt, floor, abs } = Math, d = c.createImageData(N, N), D = d.data, V = (2 * Math.PI) / M; let s = 77; const acaso = () => (s = (s * 16807) % 2147483647) / 2147483647; // R: quanto se arredondam os cantos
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
    vaos: textura(tela(2048, 512, (c) => { let x = 8; for (const n of ['porta', 'janela', 'portadas', 'fechada']) { const i = img[n]; c.drawImage(i, x, 8); ONDE[n] = { r: [x / 2048, 8 / 512, (x + i.width) / 2048, (8 + i.height) / 512], asp: i.width / i.height }; x += i.width + 8; } })),
    // lanterna: à esquerda o vidro aceso com caixilho de ferro, à direita só ferro
    lanterna: textura(tela(128, 64, (c) => {
      c.fillStyle = '#2a1c18'; c.fillRect(0, 0, 128, 64);
      const g = c.createRadialGradient(32, 38, 2, 32, 34, 34); g.addColorStop(0, '#fffbe0'); g.addColorStop(0.45, '#ffd98a'); g.addColorStop(1, '#e8963e'); c.fillStyle = g; c.fillRect(7, 6, 50, 52);
      c.fillStyle = '#2a1c18'; c.fillRect(29, 6, 5, 52); c.fillStyle = '#4a3a36'; c.fillRect(70, 6, 52, 12);
    })),
    halo: textura(tela(128, 128, (c) => { c.fillStyle = '#000'; c.fillRect(0, 0, 128, 128); const g = c.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgb(150,100,46)'); g.addColorStop(0.25, 'rgb(74,46,18)'); g.addColorStop(0.6, 'rgb(20,12,4)'); g.addColorStop(1, '#000'); c.fillStyle = g; c.fillRect(0, 0, 128, 128); })),
    // feixe de luz: estreito e claro em cima, largo e apagado no chão
    feixe: textura(tela(64, 64, (c) => { const d = c.createImageData(64, 64); for (let i = 0; i < 4096; i++) { const v = (i >> 6) / 63, u = Math.abs((i % 64) - 31.5) / 31.5, w = 0.5 + 0.42 * v, q = Math.max(0, Math.min(1, (w - u) / (w * 0.6))), l = q * q * (3 - 2 * q) * 0.42 * (1 - v); d.data.set([150 * l, 195 * l, 225 * l, 255], i * 4); } c.putImageData(d, 0, 0); })),
    // risco de tinta: cheio do lado da aresta (em baixo), com a grossura a tremer do outro
    tinta: textura(tela(512, 64, (c) => {
      c.fillStyle = '#24150f'; const o = (x, n, f) => Math.sin((x / 512) * 2 * Math.PI * n + f);
      for (let x = 0; x < 512; x++) c.fillRect(x, 64 - (42 + 7 * o(x, 2, 1) + 5 * o(x, 5, 4) + 4 * o(x, 11, 2) + 2 * o(x, 23, 0)), 1, 64);
    }), true),
    grade: textura(tela(128, 128, (c) => { // abertura no teto, com grades
      c.fillStyle = '#15110f'; c.fillRect(0, 0, 128, 128);
      const g = c.createRadialGradient(64, 64, 8, 64, 64, 70); g.addColorStop(0, '#f6fbf4'); g.addColorStop(1, '#a9c3bd'); c.fillStyle = g; c.fillRect(12, 12, 104, 104);
      c.fillStyle = '#211a18'; for (let i = 0; i < 5; i++) c.fillRect(26 + i * 17, 10, 7, 108); c.fillRect(10, 60, 108, 8);
    })),
  };

  // bolor, humidade e musgo (bolor-dados.js, feito por pecas/bolor.py): camadas transparentes por cima das paredes que lá vêm; sem esse ficheiro, ou se uma folha não abrir, fica tudo limpo
  const bolor = window.Bolor || { onde: {}, folhas: {} };
  await Promise.all(Object.keys(bolor.folhas).map(async (n) => { try { const i = new Image(); i.src = bolor.folhas[n]; await i.decode(); tex[n] = textura(i); } catch (e) { console.warn('bolor: ' + n + ' não abriu', e); } }));

  // portas e portadas pintadas de outras cores, no mesmo arranjo de 'vaos'
  for (const [nome, cor, sombra] of [['azul', '#2f5f8f'], ['verde', '#3f6b45'], ['vermelha', '#8c2f2a'], ['cinza', '#75818e'], ['escura', '#5c554c', '#fcba8a']]) tex['vaos_' + nome] = textura(tela(2048, 512, (c) => {
    for (const n in ONDE) {
      const i = img[n], x = ONDE[n].r[0] * 2048, y = 8; c.drawImage(i, x, y); if (n === 'janela') continue;
      const p = tela(i.width, i.height, (k) => { k.drawImage(i, 0, 0); k.globalCompositeOperation = 'color'; k.fillStyle = cor; k.fillRect(0, 0, i.width, i.height); if (sombra) { k.globalCompositeOperation = 'multiply'; k.fillStyle = sombra; k.fillRect(0, 0, i.width, i.height); } k.globalCompositeOperation = 'destination-in'; k.drawImage(i, 0, 0); });
      c.save(); c.beginPath();
      if (n === 'porta') { c.moveTo(x + 62.2, y + 496); c.lineTo(x + 62.2, y + 128.6); c.ellipse(x + 150.8, y + 128.6, 88.6, 63.9, 0, Math.PI, 2 * Math.PI); c.lineTo(x + 239.4, y + 496); }
      else if (n === 'fechada') c.rect(x + 81.8, y + 40.6, 332.8, 381.3); // só as portadas, dentro da pedra; medidas em pecas/janelas-medidas.json
      else { c.rect(x + 1.1, y + 39.5, 148.9, 385.8); c.rect(x + 477.2, y + 39.5, 148.9, 385.8); } // só as portadas, sem a verga nem o peitoril
      c.clip(); c.drawImage(p, x, y); c.restore();
    }
  }));
  // os vidros das janelas acesas: o mesmo arranjo de 'vaos', só com os vidros, quentes
  tex.vidros = textura(tela(2048, 512, (c) => {
    const x = ONDE.janela.r[0] * 2048, y = ONDE.janela.r[1] * 512;
    c.beginPath(); for (const [a, b, d, e] of [[108.9, 75, 231.3, 237.5], [264.5, 75, 381.9, 237.5], [108.9, 266.8, 231.3, 398.2], [264.5, 266.8, 381.9, 398.2]]) c.rect(x + a, y + b, d - a, e - b); c.clip();
    c.drawImage(img.janela, x, y); c.globalCompositeOperation = 'multiply';
    const g = c.createRadialGradient(x + 246.5, y + 250.5, 10, x + 246.5, y + 240.5, 225); g.addColorStop(0, '#ffe3a0'); g.addColorStop(0.6, '#ffbb58'); g.addColorStop(1, '#d9802e'); c.fillStyle = g; c.fillRect(x, y, 487, 480);
  }));
  // alturas do relevo, só para ler no 'alt': sem mipmaps
  const altura = (fonte, repete) => { const t = textura(fonte, repete, repete); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); return t; };
  // portas e janelas: a pedra fica à face, o vão entra pela ombreira pintada até ao caixilho. Medidas em pixels de cada peça
  const alturaVaos = tela(2048, 512, (c) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, 2048, 512);
    const cinza = (v) => { c.fillStyle = `rgb(${[v, v, v].map((k) => Math.round(k * 255))})`; };
    const rampa = (n, A, B, v, forma) => { const o = ONDE[n].r; for (let i = 0; i <= 24; i++) { const k = i / 24, q = A.map((a, j) => a + (B[j] - a) * k); cinza(1 + (v - 1) * k); c.beginPath(); forma(c, o[0] * 2048, o[1] * 512, ...q); c.fill(); } };
    const reto = (c, x, y, x0, y0, x1, y1) => c.rect(x + x0, y + y0, x1 - x0, y1 - y0);
    const arco = (c, x, y, x0, y0, x1, y1, h) => { const m = (x0 + x1) / 2, r = (x1 - x0) / 2; c.moveTo(x + x0, y + y1); c.lineTo(x + x0, y + y0 + h); c.ellipse(x + m, y + y0 + h, r, h, 0, Math.PI, 2 * Math.PI); c.lineTo(x + x1, y + y1); };
    rampa('porta', [47.7, 39.9, 252.3, 496, 86.8], [62.2, 64.7, 239.4, 496, 63.9], 0.15, arco); // medidas de pecas/cortar-porta.py
    rampa('janela', [82.4, 41.7, 414, 421.9], [95.9, 59.2, 397.1, 421.9], 0.5, reto); // medidas de pecas/cortar-janelas.py
    rampa('portadas', [147.8, 41.7, 479.4, 421.9], [161.3, 59.2, 462.5, 421.9], 0.5, reto); rampa('fechada', [82.4, 41.7, 414, 421.9], [90.4, 49.7, 406, 421.9], 0.7, reto);
  });
  tex.alt_vaos = altura(alturaVaos); tex.alt_calcada = altura(img.calcada_junta_alto, true);
  // o portão é grande: tem imagem própria, esticada a 1024 de lado. Medidas em pixels da peça
  const PW = img.portao.width, PH = img.portao.height; ONDE.portao = { r: [0, 0, 1, 1], asp: PW / PH };
  tex.portao = textura(quadrada(img.portao));
  const P3 = window.Portao3D, Tinta = P3 && window.Contorno?.(gl), portoes = [], portas3 = {}; // portas3: as de ABREM. portao-3d.js: o portão maciço; sem esse ficheiro fica o antigo, pintado com relevo. portoes = um por parede de PORTOES
  if (P3) tex.portao3 = textura(P3.pintura(img.portao));
  tex.alt_portao = altura(tela(1024, 1024, (c) => {
    c.fillStyle = '#fff'; c.fillRect(0, 0, 1024, 1024); c.scale(1024 / PW, 1024 / PH);
    const A = [192, 165, 680], B = [212, 190, 660]; // a boca do arco e a madeira: esquerda, cimo, direita
    for (let i = 0; i <= 24; i++) { const k = i / 24, [x0, y0, x1] = A.map((a, j) => a + (B[j] - a) * k), r = (x1 - x0) / 2, v = Math.round(255 * (1 - 0.85 * k)); c.fillStyle = `rgb(${v},${v},${v})`; c.beginPath(); c.moveTo(x0, PH); c.lineTo(x0, y0 + r); c.arc(x0 + r, y0 + r, r, Math.PI, 2 * Math.PI); c.lineTo(x1, PH); c.fill(); }
  }));
  // liga o relevo para o que se desenha a seguir; liga = como passar da posição na imagem para a posição nas alturas
  const comRelevo = (qual, liga = [1, 1, 0, 0]) => { gl.uniform1f(U.fundo, qual && relevo && podeRelevo ? FUNDO[qual] : 0); if (!qual) return; gl.uniform4f(U.liga, ...liga); gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, qual === 'chao' ? tex.alt_calcada : tex['alt_' + qual]); gl.activeTexture(gl.TEXTURE0); };
  gl.uniform1i(U.alt, 1); gl.uniform1i(U.planta, 2); gl.uniform1i(U.sombras, 4); // 3 é de chuva.js
  // planta de cada sítio para as sombras: 16 pontos por casa, distância à parede mais próxima (0 = parede, 255 = meia casa ou mais)
  for (const S of SITIOS) {
    const w = S.mapa[0].length, h = S.mapa.length, d = new Uint8Array(w * h * 256);
    for (let j = 0; j < h * 16; j++) for (let i = 0; i < w * 16; i++) {
      const x = (i + 0.5) / 16, z = (j + 0.5) / 16, X = Math.floor(x), Z = Math.floor(z); let m = 0.5;
      for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (!livre(X + a, S.z + Z + b)) m = Math.min(m, Math.hypot(Math.max(X + a - x, x - X - a - 1, 0), Math.max(Z + b - z, z - Z - b - 1, 0)));
      d[j * w * 16 + i] = m * 510;
    }
    S.planta = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, S.planta); gl.texImage2D(gl.TEXTURE_2D, 0, gl.LUMINANCE, w * 16, h * 16, 0, gl.LUMINANCE, gl.UNSIGNED_BYTE, d);
    for (const [n, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, n, v);
    // cor e força de cada lanterna do esgoto, pelo seu calor
    const CALOR = [[0.56, 0.78, 0.8], [1, 0.56, 0.26], [1, 0.09, 0.04]], cor = (c) => { const i = c < 0.5 ? 0 : 1, t = c * 2 - i; return CALOR[i].map((v, j) => v + (CALOR[i + 1][j] - v) * t); };
    S.frio = S.fria ? cor(0) : [1, 1, 1]; S.tintas = S.lanternas.map(([, , , , , c = 0]) => (S.fria ? cor(c) : [1, 1, 1])); S.forcas = S.lanternas.map(([, , , , , c = 0, vezes = 1]) => (S.fria || 0) * (1 + 1.1 * c * c) * vezes);
    S.raios = (S.grades || []).map(([x, z]) => [x + 0.5, S.alto, z + 0.5]);
    S.focos = S.lanternas.map(([x, z, l, alto = S.lanterna, longe = 0.39]) => [x + 0.5 + DIR[l][0] * longe, alto, z + 0.5 + DIR[l][1] * longe]);
  }

  // ---------- sombras guardadas ----------
  // as lanternas e as grades não saem do sítio: a sombra de cada uma faz-se uma só vez, com o ecrã ainda preto, e depois só se lê. Uma imagem por sítio: quatro luzes por faixa, uma em cada cor
  // GRAO: pontos por casa do mapa. Comparado em todas as casas e direções com as contas feitas ponto a ponto
  const GRAO = 48;
  {
    const P = gl.createProgram();
    [[gl.VERTEX_SHADER, 'attribute vec2 p; attribute vec4 c; uniform vec2 lados; varying vec2 B; varying vec4 casa; void main() { B = p; casa = c; gl_Position = vec4(p / lados * 2.0 - 1.0, 0.0, 1.0); }'],
     [gl.FRAGMENT_SHADER, `precision highp float; uniform sampler2D chao; uniform vec2 lados, lanterna; uniform float noChao; varying vec2 B; varying vec4 casa;
    // anda da lanterna A até B pela planta, onde cada ponto diz a que distância está a parede mais próxima
    // passos: no chão e na água 64, que chegam sempre à parede. Nas paredes e no teto só 16, de propósito: acabam antes da parede e o vermelho da lanterna de E26 espalha-se por todo o esgoto
    float passa(vec2 A, vec2 B, int passos) {
      float T = distance(A, B), t = 0.03, s = 1.0; vec2 d = (B - A) / max(T, 1e-3);
      for (int i = 0; i < 64; i++) {
        if (i >= passos || t > T - 0.05) break;
        float q = texture2D(chao, (A + d * t) / lados).r * 0.5;
        s = min(s, q / (0.045 * min(t, T - t) + 0.002)); if (q < 0.004) return 0.0;
        t += max(q * 0.9, 0.04);
      }
      return clamp(s, 0.0, 1.0);
    }
    void main() { gl_FragColor = vec4(passa(lanterna, clamp(B, casa.xy, casa.zw), noChao > 0.5 ? 64 : 16)); }`],
    ].forEach(([tipo, txt]) => { const s = gl.createShader(tipo); gl.shaderSource(s, txt); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(P, s); });
    gl.bindAttribLocation(P, 0, 'p'); gl.bindAttribLocation(P, 1, 'c'); gl.linkProgram(P); gl.useProgram(P);
    const u = (n) => gl.getUniformLocation(P, n), lanterna = u('lanterna'), noChao = u('noChao'), quadro = gl.createFramebuffer(), b = gl.createBuffer(); gl.uniform1i(u('chao'), 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, quadro); gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const [l, q, o] of [[0, 2, 0], [1, 4, 8]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, q, gl.FLOAT, false, 24, o); }
    for (const S of SITIOS) {
      const w = S.mapa[0].length, h = S.mapa.length, todas = [...S.raios, ...S.focos], n = Math.ceil(todas.length / 4), v = [], m = 1.5 / GRAO;
      const casas = S.mapa.flatMap((l, z) => [...l].flatMap((c, x) => (c === '.' ? [[x, z]] : []))), poe = (x0, z0, x1, z1, casa) => { for (const [x, z] of [[x0, z0], [x1, z0], [x1, z1], [x0, z0], [x1, z1], [x0, z1]]) v.push(x, z, ...casa); };
      // primeiro tudo; depois, à volta de cada casa, uma beira com o valor da própria parede, para ao ler não entrar o que está dentro dela; por fim as casas
      poe(0, 0, w, h, [0, 0, w, h]); for (const e of [m, 0]) for (const [x, z] of casas) poe(x - e, z - e, x + 1 + e, z + 1 + e, [x, z, x + 1, z + 1]);
      if (window.Portao3D) for (const q of [...PORTOES, ...ABREM]) { const [x, Z, d] = q.split(',').map(Number), z = Z - S.z, [a, b] = DIR[d], f = 0.16; if (sitio(Z) === S) poe(x + (a < 0 ? -f : a), z + (b < 0 ? -f : b), x + 1 + (a > 0 ? f : a), z + 1 + (b > 0 ? f : b), [x, z, x + 1, z + 1]); } // as portas ficam para lá da parede: a mesma sombra que há à face dela
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.STATIC_DRAW); gl.uniform2f(u('lados'), w, h);
      S.sombras = gl.createTexture(); S.faixa = 1 / n; gl.bindTexture(gl.TEXTURE_2D, S.sombras); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 2 * w * GRAO, n * h * GRAO, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      for (const [k, q] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, q);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, S.sombras, 0); gl.bindTexture(gl.TEXTURE_2D, S.planta);
      todas.forEach(([x, , z], i) => { gl.colorMask(...[0, 1, 2, 3].map((c) => c === i % 4)); gl.uniform2f(lanterna, x, z - S.z); for (const c of [0, 1]) { gl.viewport(c * w * GRAO, (i >> 2) * h * GRAO, w * GRAO, h * GRAO); gl.uniform1f(noChao, 1 - c); gl.drawArrays(gl.TRIANGLES, 0, v.length / 6); } });
    }
    gl.colorMask(true, true, true, true); gl.bindFramebuffer(gl.FRAMEBUFFER, null); for (const l of [0, 1]) gl.disableVertexAttribArray(l); gl.deleteFramebuffer(quadro); gl.deleteBuffer(b); gl.deleteProgram(P); gl.useProgram(PROG);
  }

  // ---------- montar ----------
  const g = {}; // sítio|textura -> vértices
  // um pano de ns x nt quadrados; P, T e C dão a posição, a textura e a cor em cada ponto (s, t de 0 a 1; C recebe primeiro a posição)
  const pano = (n, ns, nt, P, T, C) => {
    const v = (g[n] = g[n] || []);
    for (let i = 0; i < ns; i++) for (let j = 0; j < nt; j++) for (const [a, b] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const s = (i + a) / ns, t = (j + b) / nt, p = P(s, t); v.push(...p, ...T(s, t, p), ...C(p, s, t)); }
  };
  const mede = (a, b, t) => a + (b - a) * t;
  SITIOS.forEach((S, k) => {
    const esgoto = k === 1, H = S.alto, nome = (t) => k + '|' + t;
    // luz pintada em cada ponto: no esgoto vem das grades do teto, na viela é o sol baixo
    const luzes = S.grades || [];
    // contorno de uma aresta: P(s ao longo dela, t da aresta para dentro da face), U a medida ao longo
    const W = esgoto ? 0.0055 : 0.007, risco = (P, U, n = 1, lote = 'tinta') => pano(nome(lote), n, 1, P, (s, t, p) => [U(s, p), 1 - t], () => [1, 1, 1]);
    // uma camada de bolor: 'onde' diz a folha e o pedaço; s e t de 0 a 1 dentro dele, t = 0 em baixo (no chão e no teto, a norte)
    const mancha = (id, ns, nt, P, V, C, faz = pano) => { const b = bolor.onde[id]; if (b) faz(nome(b[0]), ns, nt, P, (s, t, p) => [mede(b[1], b[3], s), mede(b[4], b[2], V(t, p))], C); };
    const claridade = (p) => { let l = 0.42; for (const [x, z] of luzes) l += 1.05 * Math.exp(-((p[0] - x - 0.5) ** 2 + (p[2] - z - 0.5) ** 2) / 0.9) * (0.75 + 0.25 * p[1] / H); return Math.min(l, 1.25); };
    S.mapa.forEach((linha, j) => [...linha].forEach((letra, x) => {
      if (letra !== '.') return;
      const z = S.z + j, cx = x + 0.5, cz = z + 0.5, fecha = DIR.map(([a, b]) => !livre(x + a, z + b));
      // sombra junto às paredes fechadas
      const cheias = []; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) if (!livre(x + a, z + b)) cheias.push([cx + a, cz + b]);
      const canto = (p) => 0.6 + 0.4 * Math.min(1, ...cheias.map(([a, b]) => Math.hypot(Math.max(0, Math.abs(p[0] - a) - 0.5), Math.max(0, Math.abs(p[2] - b) - 0.5)) / 0.25));
      const noChao = (p) => { const l = canto(p) * (esgoto ? claridade(p) : 1); return esgoto ? [0.72 * l, 0.77 * l, 0.66 * l] : [l, l * 0.97, l * 0.93]; };
      if (!esgoto) pano(nome('calcada'), 4, 4, (s, t) => [x + s, 0, z + t], (s, t) => [(x + s) / CALCADA, (z + t) / CALCADA], noChao);
      else {
        // passeio de pedra com um rego de água ao meio, que segue para onde o corredor segue
        const Q = [0, 0.34, 0.66, 1], agua = (a, b) => (a === 1 && b === 1) || (b === 0 && a === 1 && !fecha[0]) || (a === 2 && b === 1 && !fecha[1]) || (b === 2 && a === 1 && !fecha[2]) || (a === 0 && b === 1 && !fecha[3]);
        for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) {
          const X = [x + Q[a], x + Q[a + 1]], Z = [z + Q[b], z + Q[b + 1]], molhado = agua(a, b); // a água é posta mais abaixo, em 'correntes'
          if (!molhado) { pano(nome('pedra'), 2, 2, (s, t) => [mede(...X, s), 0, mede(...Z, t)], (s, t, p) => [p[0] * 0.9, p[2] * 0.9], noChao); continue; }
          for (const [da, db, P] of [[0, -1, (s, t) => [mede(...X, s), -0.05 * t, Z[0]]], [0, 1, (s, t) => [mede(...X, s), -0.05 * t, Z[1]]], [-1, 0, (s, t) => [X[0], -0.05 * t, mede(...Z, s)]], [1, 0, (s, t) => [X[1], -0.05 * t, mede(...Z, s)]]]) {
            const na = a + da, nb = b + db; if (na < 0 || na > 2 || nb < 0 || nb > 2 || agua(na, nb)) continue;
            risco((s, t) => { const p = P(s, 0); return [p[0] + da * W * t, 0, p[2] + db * W * t]; }, (s, p) => p[0] + p[2]); // borda do rego
            pano(nome('pedra'), 1, 1, P, (s, t) => [s * 0.3, 0.7 + t * 0.05], (p) => { const l = claridade(p) * 0.42; return [l, l, l * 0.9]; });
          }
        }
        pano(nome('pedra'), 4, 4, (s, t) => [x + s, H, z + t], (s, t) => [(x + s) * 0.9, (z + t) * 0.9], (p) => { const l = claridade(p) * 0.7; return [0.7 * l, 0.76 * l, 0.66 * l]; });
        mancha([x, z, 'chao'], 4, 4, (s, t) => [x + s, 0, z + t], (t) => 1 - t, noChao);
        mancha([x, z, 'teto'], 4, 4, (s, t) => [x + s, H, z + t], (t) => 1 - t, (p) => { const l = claridade(p) * 0.7; return [0.7 * l, 0.76 * l, 0.66 * l]; });
        if (luzes.some(([a, b]) => a === x && b === z)) pano(nome('grade'), 1, 1, (s, t) => [cx + (s - 0.5) * 0.42, H, cz + (t - 0.5) * 0.42], (s, t) => [s, t], () => [1, 1, 1]);
      }

      DIR.forEach(([fx, fz], d) => {
        if (!fecha[d]) return;
        const [rx, rz] = DIR[(d + 1) % 4], K = esgoto ? null : casa(x + fx, z + fz), H = K ? K.alto : S.alto; // direita de quem olha para a parede; K = a casa desta parede
        // as pontas: 1 a parede dobra para cá, -1 dobra para lá, 0 continua a direito
        const ponta = (s) => (!livre(x + rx * s, z + rz * s) ? 1 : livre(x + rx * s + fx, z + rz * s + fz) ? -1 : 0), E = ponta(-1), D = ponta(1);
        // por cima da parede (r < 0) o telhado fecha em bico se do outro lado do canto houver corredor
        const liso = (s, p) => (p === 1 && !esgoto && casa(x + rx * s, z + rz * s)?.muralha ? 0 : p), E0 = liso(-1, E), D0 = liso(1, D); // contra a muralha, que não tem beiral, o desta casa acaba a direito
        const cume = (s, p) => (p === 1 && livre(x + rx * s + fx, z + rz * s + fz) ? -1 : p), E2 = cume(-1, E), D2 = cume(1, D);
        const q = (t, r, y) => { const w = mede(-0.5 + r * (r < 0 ? E2 : r > 0.05 ? E0 : E), 0.5 - r * (r < 0 ? D2 : r > 0.05 ? D0 : D), t); return [cx + fx * (0.5 - r) + rx * w, y, cz + fz * (0.5 - r) + rz * w]; }; // r = distância da parede, para dentro do corredor
        const ao = (p) => p[0] * Math.abs(rx) + p[2] * Math.abs(rz); // medida contínua ao longo da parede
        const lado = [0.9, 0.86, 0.96, 1][d];
        // contornos: só onde a parede dobra, não entre casas do mapa. C(s) = [r, y] ao longo da esquina
        const esquinas = (C, comp, n = 1, e = E, f = D) => { for (const [lad, dobra] of [[0, e], [1, f]]) if (dobra) risco((s, t) => { const p = q(lad, ...C(s)), w = W * t * (lad ? -1 : 1); return [p[0] + rx * w, p[1], p[2] + rz * w]; }, (s) => x * 0.37 + z * 0.61 + d * 0.23 + s * comp, n, esgoto && dobra === 1 ? 'dobras' : 'tinta'); // dobras = no esgoto, onde duas pedras se encontram para dentro: um lote à parte, que 'semDobras' no sítio apaga (experimenta-se em esgoto-contornos.html)
          // esquina virada para fora: um fio de tinta na diagonal, para se ver também de lado
          if (e === E && D === -1) risco((s, t) => { const p = q(1, ...C(s)), w = W * 0.7 * t; return [p[0] + (rx - fx) * w, p[1], p[2] + (rz - fz) * w]; }, (s) => x * 0.37 + z * 0.61 + s * comp, n); };
        // parede com portão maciço: 'furado' faz o mesmo que 'pano', com a boca do arco aberta; P sobe a direito com t
        const furo = P3 && PORTOES.has([x, z, d] + '') ? P3.boca(PORTAO) : null, lados = furo ? [[0, 0.5 - furo.meia], [0.5 + furo.meia, 1]] : [[0, 1]];
        const furado = !furo ? pano : (n, ns, nt, P, T, C) => {
          const y0 = P(0, 0)[1], y1 = P(0, 1)[1], parte = (a, b, colunas, linhas, de, ate) => { const em = (s, t) => { const S = mede(a, b, s); return [S, mede(de(S), ate, t)]; }; pano(n, colunas, linhas, (s, t) => P(...em(s, t)), (s, t, p) => T(...em(s, t), p), (p, s, t) => C(p, ...em(s, t))); };
          for (const [a, b] of lados) parte(a, b, ns, nt, () => 0, 1);
          if (y1 <= furo.pe) return;
          const k = Math.ceil(((0.9 - y0) / (y1 - y0)) * nt), a = lados[0][1], b = lados[1][0]; parte(a, b, 24, 1, (S) => (furo.cimo(S - 0.5) - y0) / (y1 - y0), k / nt); parte(a, b, ns, nt - k, () => k / nt, 1); // por cima do arco até à fatia seguinte, e daí para cima com as mesmas fatias dos lados
        };
        const aoLongo = (C, onde = [[0, 1]]) => { for (const [a, b] of onde) risco((s, t) => q(mede(a, b, s), ...C(t)), (s, p) => ao(p), 1, esgoto ? 'dobras' : 'tinta'); }; // C(t) = [r, y] da aresta para dentro da face
        const vao = (n, y, alt, cor, curva = () => 0, lote = K && K.tinta ? 'vaos_' + K.tinta : 'vaos', desvio = 0) => { const { r, asp } = ONDE[n], m = (alt * asp) / 2; pano(nome(lote), 1, 8, (s, t) => { const w = desvio + mede(-m, m, s), f = 0.486 - curva(y + alt * t); return [cx + fx * f + rx * w, y + alt * t, cz + fz * f + rz * w]; }, (s, t) => [mede(r[0], r[2], s), mede(r[3], r[1], t)], cor); };
        if (esgoto) {
          const pedra = (p) => { const l = claridade(p) * lado * (0.68 + 0.32 * Math.min(1, p[1] / 0.3)); return S.cor.map((v) => v * l); };
          const Y = 0.58, R = 0.24, V = 0.9;
          pano(nome('pedra'), 4, 3, (s, t) => q(s, 0, Y * t), (s, t, p) => [ao(p) * V, 1 - p[1] * V], pedra);
          esquinas((s) => [0, Y * s], Y); aoLongo((t) => [0, W * t]); aoLongo((t) => [W * t, 0]);
          // abóbada: a parede curva até ao teto
          const c = (t) => { const a = (t * Math.PI) / 2; return [R * (1 - Math.cos(a)), Y + (H - Y) * Math.sin(a)]; };
          pano(nome('pedra'), 4, 5, (s, t) => q(s, ...c(t)), (s, t, p) => [ao(p) * V, 1 - (Y + t * 0.44) * V], (p) => pedra(p).map((v) => v * mede(1, 0.72, (p[1] - Y) / (H - Y))));
          esquinas(c, 0.42, 5);
          mancha([x, z, d], 4, 3, (s, t) => q(s, 0, Y * t), (t) => (Y * t) / 1.02, pedra);
          mancha([x, z, d], 4, 5, (s, t) => q(s, ...c(t)), (t) => (Y + t * 0.44) / 1.02, (p) => pedra(p).map((v) => v * mede(1, 0.72, (p[1] - Y) / (H - Y))));
        } else if (K.muralha) { // o lado de dentro da muralha da cidade, em vez de casa: a pedra da floresta e do porto (muralha.js), ameias, sem telhado nem janelas; o musgo vem de musgo-muralha-dados.js
          const A = 0.24, M = 0.145, F = 0.16, pedra = (p) => { const l = lado * (0.72 + 0.28 * Math.min(1, p[1] / 0.3)); return K.cor.map((v) => v * l); }, uv = (s, t, p) => [ao(p) / PEDRA_MURALHA, -p[1] / PEDRA_MURALHA]; // A, M, F: altura, meia largura e grossura das ameias
          furado(nome('muralha'), 1, 17, (s, t) => q(s, 0, H * t), uv, pedra); mancha([x, z, d], 1, 17, (s, t) => q(s, 0, H * t), (t, p) => p[1] / H, pedra, furado);
          esquinas((s) => [0, 1.34 * s], 1.34); aoLongo((t) => [0, W * t], lados); aoLongo((t) => [W * t, 0], lados); aoLongo((t) => [0, H - 0.13 + W * t]);
          const em = (w, r, y) => [cx + fx * (0.5 - r) + rx * w, y, cz + fz * (0.5 - r) + rz * w], fio = (P) => risco(P, (s, p) => ao(p) + p[1]);
          const ameias = (w0) => { for (const c of [w0 + 0.25, w0 + 0.75]) { // duas por casa
            pano(nome('muralha'), 1, 1, (s, t) => em(mede(c - M, c + M, s), 0, H + A * t), uv, pedra);
            for (const l of [-1, 1]) { pano(nome('muralha'), 1, 1, (s, t) => em(c + l * M, -F * s, H + A * t), (s, t, p) => [(F * s) / PEDRA_MURALHA, -p[1] / PEDRA_MURALHA], (p) => pedra(p).map((v) => v * 0.7)); fio((s, t) => em(c + l * (M - W * t), 0, H + A * s)); fio((s, t) => em(mede(c + l * M, c + l * 0.25, s), 0, H - W * t)); }
            fio((s, t) => em(mede(c - M, c + M, s), 0, H + A - W * t));
          } };
          ameias(-0.5);
          for (const [w0, dobra] of [[-1.5, E], [0.5, D]]) if (dobra === 1) { pano(nome('muralha'), 1, 1, (s, t) => em(w0 + s, 0, mede(1.3, H, t)), uv, pedra); ameias(w0); } // segue por trás do telhado da casa do canto
        } else {
          const reboco = (p) => { const l = lado * (0.8 + 0.2 * Math.min(1, p[1] / 0.28)) * (0.62 + 0.38 * Math.min(1, (H - p[1]) / 0.2)); return K.cor.map((v) => v * l); };
          furado(nome('reboco'), 1, 14, (s, t) => q(s, 0, H * t), (s, t, p) => [ao(p), 1 - p[1]], reboco);
          const soco = () => [lado, lado * 0.94, lado * 0.86];
          furado(nome('pedra'), 1, 1, (s, t) => q(s, 0.012, 0.09 * t), (s, t, p) => [ao(p), 0.79 - t * 0.19], soco);
          furado(nome('pedra'), 1, 1, (s, t) => q(s, 0.012 * (1 - t), 0.09), (s, t, p) => [ao(p), 0.65], soco);
          mancha([x, z, d], 1, 14, (s, t) => q(s, 0, mede(0.09, H, t)), (t, p) => p[1] / H, reboco, furado);
          mancha([x, z, d], 1, 1, (s, t) => q(s, 0.012, 0.09 * t), (t, p) => p[1] / H, soco, furado);
          // beiral: tábuas por baixo, ripa à frente e a água do telhado para trás
          const A = 0.1;
          pano(nome('madeira'), 1, 1, (s, t) => q(s, A * t, H), (s, t, p) => [ao(p), t * 0.2], () => [0.36, 0.3, 0.32]);
          pano(nome('madeira'), 1, 1, (s, t) => q(s, A, H - 0.022 + 0.034 * t), (s, t, p) => [ao(p), 0.17 - t * 0.14], () => [0.6 * lado, 0.58 * lado, 0.58 * lado]);
          pano(nome('telhado'), 1, 1, (s, t) => q(s, mede(A, -0.5, t), H + 0.012 + 0.42 * t), (s, t, p) => [ao(p) * 1.25, -t * 1.45], () => [lado, lado, lado]);
          esquinas((s) => [0, mede(0.09, H, s)], H); aoLongo((t) => [0, H - W * t]); // a parede e o encontro com o beiral
          esquinas((s) => [0.012, 0.09 * s], 0.09); aoLongo((t) => [0.012, 0.09 - W * t], lados); aoLongo((t) => [0.012, W * t], lados); aoLongo((t) => [0.012 + W * t, 0], lados); // soco e chão
          aoLongo((t) => [A, H - 0.022 + W * 0.8 * t]); aoLongo((t) => [A, H + 0.012 - W * 0.8 * t]); // ripa do beiral
          const agua = (t) => [mede(A, -0.5, t), H + 0.012 + 0.42 * t];
          if (H > 1.6 && !E && !D && !livre(x + 2 * fx, z + 2 * fz)) pano(nome('telhado'), 1, 1, (s, t) => q(s, mede(-0.5, -1.1, t), H + 0.432 - 0.42 * t), (s, t, p) => [ao(p) * 1.25, t * 1.45], () => [lado, lado, lado]); // casa alta: a água de trás
          esquinas(agua, 0.73, 1, E2, D2); aoLongo((t) => agua(1 - t * 0.02)); // rincões e cumeeira
          // onde acaba uma casa e começa outra: um risco e, se esta for mais alta, a empena à vista
          for (const [lad, s, dobra] of [[0, -1, E], [1, 1, D]]) {
            const V = dobra ? K : casa(x + rx * s + fx, z + rz * s + fz); if (V === K) continue;
            const topo = (r) => H + 0.012 + (0.42 * (A - r)) / (A + 0.5);
            risco((a, t) => { const p = q(lad, 0, mede(0.09, Math.max(H, V.alto), a)); return [p[0] - rx * s * W * t, p[1], p[2] - rz * s * W * t]; }, (a) => x * 0.37 + z * 0.61 + a * H);
            if (H <= V.alto) continue;
            pano(nome('reboco'), 1, 1, (a, t) => { const r = -0.5 * a; return q(lad, r, mede(V.alto, topo(r), t)); }, (a, t, p) => [a * 0.5, 1 - p[1]], () => K.cor.map((v) => v * 0.8));
            pano(nome('madeira'), 1, 1, (a, t) => { const r = A * a; return q(lad, r, mede(H - 0.022, topo(r), t)); }, (a, t) => [a * 0.1, t * 0.05], () => [0.5, 0.46, 0.46]);
            risco((a, t) => { const r = mede(A, -0.5, a); return q(lad, r, topo(r) - W * 1.6 * t); }, (a) => a * 0.73);
            // a outra metade da empena, para trás da cumeeira: sem ela a casa parecia uma tábua ao alto
            pano(nome('reboco'), 1, 1, (a, t) => { const r = -0.5 - 0.5 * a; return q(lad, r, mede(V.alto, topo(-1 - r), t)); }, (a, t, p) => [0.5 + a * 0.5, 1 - p[1]], () => K.cor.map((v) => v * 0.8));
            risco((a, t) => { const r = mede(-0.5, -1.1, a); return q(lad, r, topo(-1 - r) - W * 1.6 * t); }, (a) => a * 0.73);
          }
          // janelas: a frente (a parede da porta) tem uma por quadrado em cada andar e, em baixo, só ao lado da porta; as outras paredes têm poucas, só em cima
          // as portadas abertas são tábuas a sério, presas nas dobradiças e um pouco afastadas da parede. Medidas em pixels da peça (pecas/janelas-medidas.json)
          const ABRE = 0.45, TABUA = 0.008; // quanto ficam por encostar, em radianos; a grossura
          const portadas = (y, alt) => {
            const { r } = ONDE.portadas, k = alt / 480, onde = nome(K.tinta ? 'vaos_' + K.tinta : 'vaos'), cor = (px, py) => [mede(r[0], r[2], px / 627), mede(r[1], r[3], py / 480)];
            const em = (w, py, fora) => { const f = 0.486 - fora; return [cx + fx * f + rx * w, y + alt - py * k, cz + fz * f + rz * w]; }, X = (px) => (px - 313.5) * k;
            for (const [x0, x1, y0, y1] of [[0, 627, 0, 39.5], [150, 477.2, 39.5, 425.3], [0, 627, 425.3, 480]]) pano(onde, 1, 4, (s, t) => em(X(mede(x0, x1, s)), mede(y1, y0, t), 0), (s, t) => cor(mede(x0, x1, s), mede(y1, y0, t)), () => [lado, lado, lado]); // a janela, a verga e o peitoril, sem as portadas
            for (const [l, gonzo, beira] of [[-1, 150, 1.1], [1, 477.2, 626.1]]) {
              const larga = Math.abs(beira - gonzo) * k, c = Math.cos(ABRE), e = Math.sin(ABRE), P = (s, py, d) => em(X(gonzo) + l * (s * larga * c - d * e), py, 0.003 + s * larga * e + d * c), tom = (v) => () => [v, v, v].map((q) => q * lado); // s: da dobradiça à beira; d: das costas para a frente
              const pinta = (s, t) => cor(mede(gonzo + 2.5 * l, beira - 2 * l, s), mede(422, 42, t)), tinta = () => cor((gonzo + beira) / 2, 58);
              pano(onde, 1, 4, (s, t) => P(s, mede(425.3, 39.5, t), 0), pinta, tom(0.45));
              pano(onde, 1, 4, (s, t) => P(1, mede(425.3, 39.5, t), s * TABUA), tinta, tom(0.6));
              for (const [py, v] of [[39.5, 0.8], [425.3, 0.4]]) pano(onde, 1, 1, (s, t) => P(s, py, t * TABUA), tinta, tom(v));
              pano(onde, 1, 4, (s, t) => P(s, mede(425.3, 39.5, t), TABUA), pinta, tom(l < 0 ? 1 : 0.93));
            }
          };
          const janela = (n, y, alt, desvio, sorte) => {
            if (n === 'portadas') return portadas(y, alt);
            vao(n, y, alt, () => [lado, lado, lado], undefined, undefined, desvio);
            if (n !== 'janela' || sorte > 0.36) return;
            vao(n, y, alt, () => [1, 1, 1], undefined, 'vidros', desvio); // acesa
            pano(nome('brilho'), 1, 1, (s, t) => { const w = desvio + mede(-0.42, 0.42, s); return [cx + fx * 0.485 + rx * w, y + 0.19 + mede(-0.42, 0.42, t), cz + fz * 0.485 + rz * w]; }, (s, t) => [s, 1 - t], () => [0.5, 0.5, 0.5]); // clarão na parede à volta
            if (y > 1) return; // e a luz que cai na calçada, sem sair desta casa do mapa: a de cima chega mais longe e mais fraca
            const alta = y > 0.5, forca = alta ? 0.9 : 1.7, meio = alta ? 0.55 : 0.34, a0 = Math.max(-0.49, desvio - 0.42), a1 = Math.min(0.49, desvio + 0.42);
            pano(nome('poca'), 1, 1, (s, t) => { const w = mede(a0, a1, s), r = mede(0.015, 0.97, t); return [cx + fx * (0.5 - r) + rx * w, 0.003, cz + fz * (0.5 - r) + rz * w]; }, (s, t) => [0.5 + (mede(a0, a1, s) - desvio) / 0.84, 0.5 + (mede(0.015, 0.97, t) - meio) / (alta ? 0.9 : 1.2)], () => [forca, forca, forca]);
          };
          const temPorta = portas[[x, z, d]] || fechadas.has([x, z, d] + '');
          const aqui = S.mapa[z + fz - S.z][x + fx], daPorta = [...S.fechadas, ...S.semPorta, ...PASSAGENS.flat().filter((p) => sitio(p[1]) === S)].filter(([a, b, l]) => l === d && S.mapa[b + fz - S.z][a + fx] === aqui).map(([a, b]) => Math.abs(a - x) + Math.abs(b - z)), frente = daPorta.length > 0;
          if (!temPorta && daPorta.includes(0)) janela('janela', 0.32, 0.34, 0, 1);
          if (Math.min(...daPorta) === 1) janela(K.baixo || 'janela', 0.32, 0.34, 0, (S.acesas || []).some(([a, b, l]) => a === x && b === z && l === d) ? 0 : acaso(x, z, d, 2));
          const cima = K.cima === 'portadas' && acaso(x, z, d, 11) < 0.25 ? 'fechada' : K.cima; // nas casas com portadas, uma em cada quatro está fechada
          if (!PORTOES.has([x, z, d] + '') && !(S.semJanela || []).some((q) => q + '' === [x, z, d] + '') && (frente || (x + z) % 2)) for (const [y, Y] of H > 1.6 ? [[0.94, 0.88], [1.42, 1.3]] : [[0.94, 0.88]]) janela(y > 1 ? 'janela' : cima, Y, 0.34, 0, acaso(x, z, d, y + 3));
        }
        if (furo) { // o portão maciço (portao-3d.js), e a calçada a entrar nele até se perder no escuro
          const f = P3.forma({ meio: [cx + fx * 0.5, cz + fz * 0.5], fora: [-fx, -fz], alto: PORTAO }), id = [x, z, d] + '', junta = (n, v) => { const o = (g[n] = g[n] || []); for (let i = 0; i < v.length; i += 9) o.push(v[i], v[i + 1], v[i + 2], v[i + 3], v[i + 4], ...[0, 1, 2].map(() => lado * v[i + 5])); return n; };
          pano(nome('calcada'), 4, 6, (s, t) => { const w = mede(-0.49, 0.49, s), r = 0.5 + P3.FUNDO * t; return [cx + fx * r + rx * w, 0, cz + fz * r + rz * w]; }, (s, t, p) => [p[0] / CALCADA, p[2] / CALCADA], (p, s, t) => noChao(p).map((v) => v * (1 - t) ** 1.6));
          portoes.push({ k, id, corpo: junta(id + '|arco', f.corpo), alem: junta(id + '|alem', f.alem), folhas: f.folhas.map((q, i) => ({ ...q, v: null, lote: junta(id + '|folha' + i, q.v), risco: Tinta?.molda(P3.sitios(q.v)) })), risco: Tinta?.molda(P3.sitios(f.corpo)) });
        } else if (PORTOES.has([x, z, d] + '')) vao('portao', 0, PORTAO, () => [lado, lado, lado], undefined, 'portao');
        else if (portas[[x, z, d]] || fechadas.has([x, z, d] + '')) {
          const id = [x, z, d] + '', tom = (p) => { const l = esgoto ? claridade(p) * 0.85 : lado; return [l, l, l]; }, curva = (y) => (esgoto && y > 0.58 ? 0.24 * (1 - Math.sqrt(1 - ((y - 0.58) / (H - 0.58)) ** 2)) : 0), cinza = PASSAGEM.some((q) => q + '' === id) ? 'vaos_cinza' : undefined;
          vao('porta', 0, PORTA, tom, curva, cinza);
          if (P3 && ABREM.has(id)) { // a mesma porta, maciça, para quando se abre
            const fundo = podeRelevo ? FUNDO.vaos * 0.85 : 0.004, f = P3.porta({ meio: [cx + fx * 0.486, cz + fz * 0.486], fora: [-fx, -fz], alto: PORTA, fundo, curva }), { r } = ONDE.porta, chao = esgoto ? 'calcada' : cinza ? 'pedra' : 'madeira', vezes = { calcada: 1 / CALCADA, pedra: 0.9, madeira: 1.4 }[chao];
            const junta = (n) => { const v = f[n], o = (g[id + '|' + n] = []); for (let i = 0; i < v.length; i += 9) o.push(v[i], v[i + 1], v[i + 2], mede(r[0], r[2], v[i + 3]), mede(r[1], r[3], v[i + 4]), ...tom([v[i], v[i + 1], v[i + 2]]).map((c) => c * v[i + 5])); return id + '|' + n; };
            pano(id + '|chao', 4, 6, (s, t) => { const w = mede(-0.45, 0.45, s), e = 0.486 + fundo + 0.78 * t; return [cx + fx * e + rx * w, 0, cz + fz * e + rz * w]; }, (s, t, p) => [p[0] * vezes, p[2] * vezes], (p, s, t) => noChao(p).map((v) => v * (1 - t) ** 1.6)); // o chão do outro lado, a perder-se no escuro
            portas3[id] = { lado: f.lado, gonzo: f.gonzo, tinta: cinza || (K.tinta ? 'vaos_' + K.tinta : 'vaos'), chao, boca: junta('boca'), soleira: junta('soleira'), escuro: junta('escuro'), folha: junta('folha'), risco: Tinta?.molda(P3.sitios(f.folha)) };
          }
        } // no esgoto a porta acompanha a curva da abóbada; a da masmorra é cinzenta, dos dois lados
      });
    }));

    // correntes: cada uma leva a sua medida ao longo (u) e a distância à margem esquerda (v), que dobram com ela nas curvas; por isso as linhas nunca se partem.
    // Cada casa tem um meio (0.32 de lado) e um braço por saída. Se o meio já tem água, a corrente nova vai por cima ('agua2') e desfaz-se na que lá estava
    const L = 0.32, B = 0.34, ARCO = (L * Math.PI) / 4, Y = -0.05, bracos = new Set(), meios = {}, medida = {}; // V0: escolhido para as linhas da pintura baterem certo quando duas correntes se encontram de frente
    const V0 = 0.284, uv = (u, v) => [u * 0.8, V0 + v * 1.3];
    for (const [x0, z0, rumos] of S.rios || []) {
      const r = [...rumos].map((c) => 'NESO'.indexOf(c)), casas = []; let x = x0, z = z0, u = 0;
      for (let i = 0; i + 1 < r.length; i++) {
        const de = r[i], para = r[i + 1]; if (i) u += B; // u à entrada do meio
        casas.push({ x, z, de, para, u }); u += (de === para ? L : ARCO) + B; x += DIR[para][0]; z += DIR[para][1];
      }
      // acerta a medida pela corrente a que se junta ou de onde sai
      const a = casas[0], f = casas[casas.length - 1], fim = (c) => c.u + (c.de === c.para ? L : ARCO), entra = medida['e' + [a.x, a.z, a.de]], sai = medida['s' + [f.x, f.z, f.para]];
      const du = entra !== undefined ? entra - a.u : sai !== undefined ? sai - fim(f) : 0;
      casas.forEach((c, i) => {
        c.u += du; const { de, para } = c, D = DIR[de], F = DIR[para], cx = c.x + 0.5, cz = c.z + 0.5, id = [c.x, c.z] + '', rumo = Math.atan2(D[1], D[0]);
        medida['e' + [id, de]] = c.u; medida['s' + [id, para]] = fim(c);
        // troço a direito: começa a l0 do centro, no rumo h
        const reto = (h, l0, l1, u0) => { const [hx, hz] = DIR[h], a = Math.atan2(hz, hx); pano(nome('agua'), 2, 2, (s, t) => { const l = mede(l0, l1, s), w = (t - 0.5) * L; return [cx + hx * l - hz * w, Y, cz + hz * l + hx * w]; }, (s, t) => uv(u0 + (l1 - l0) * s, t * L), (p) => [claridade(p), 1, a]); };
        const novos = [];
        for (const [lado, h, l0, u0, ponta] of [[(de + 2) % 4, de, -0.5, c.u - B, i === 0], [para, para, L / 2, fim(c), i === casas.length - 1]]) {
          if (ponta || bracos.has(id + lado)) continue; // a primeira entrada e a última saída são de outra corrente
          bracos.add(id + lado); novos.push(lado); reto(h, l0, l0 + B, u0);
        }
        const antes = meios[id]; meios[id] = [...(antes || []), (de + 2) % 4, para];
        if (de === para) { if (!antes) reto(de, -L / 2, L / 2, c.u); return; }
        // por cima de outra: cheia do lado do seu braço, nada do lado do braço da outra
        const meu = DIR[novos[0]], dela = antes && DIR[antes.find((h) => h !== (de + 2) % 4 && h !== para) ?? [(de + 2) % 4, para].find((h) => h !== novos[0])];
        const peso = (p) => { if (!antes) return 1; const ate = (e) => Math.max(0, L / 2 - (p[0] - cx) * e[0] - (p[2] - cz) * e[1]), k = ate(dela) / (ate(dela) + ate(meu) + 1e-6); return k * k * (3 - 2 * k); };
        // curva: roda à volta do canto de dentro
        const esq = para === (de + 3) % 4, ix = cx + (F[0] - D[0]) * L / 2, iz = cz + (F[1] - D[1]) * L / 2, ang = (s) => (s * Math.PI) / 2;
        const raio = (s, t) => (t * L) / Math.max(Math.cos(ang(s)), Math.sin(ang(s)));
        pano(nome(antes ? 'agua2' : 'agua'), 16, 8, (s, t) => { const q = raio(s, t), a = ang(s); return [ix + (D[0] * Math.sin(a) - F[0] * Math.cos(a)) * q, Y, iz + (D[1] * Math.sin(a) - F[1] * Math.cos(a)) * q]; },
          (s, t) => uv(c.u + ARCO * s, esq ? raio(s, t) : L - raio(s, t)), (p, s) => [claridade(p), peso(p), rumo + (esq ? -1 : 1) * ang(s)]);
      });
    }
  });
  // margens do rego (0.32 de largo, ver 'passeio de pedra'): quão longe está da pedra cada ponto da água e onde três ou mais braços se juntam. Fica sempre na textura 5
  {
    const S = SITIOS[1], N = 64, C = S.mapa[0].length, F = S.mapa.length, w = C * N, h = F * N, d = new Uint8Array(w * h * 4), A = 0.34, B = 0.66;
    for (let z = 0; z < F; z++) for (let x = 0; x < C; x++) {
      if (!livre(x, z + S.z)) continue;
      const [n, e, s, o] = DIR.map(([a, b]) => livre(x + a, z + S.z + b)), junta = n + e + s + o > 2;
      const pedra = [[0, 0, A, A], [B, 0, 1, A], [0, B, A, 1], [B, B, 1, 1]]; if (!n) pedra.push([A, 0, B, A]); if (!e) pedra.push([B, A, 1, B]); if (!s) pedra.push([A, B, B, 1]); if (!o) pedra.push([0, A, A, B]);
      for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
        const p = (i + 0.5) / N, q = (j + 0.5) / N, m = Math.min(...pedra.map(([a, b, c, f]) => Math.hypot(Math.max(0, a - p, p - c), Math.max(0, b - q, q - f)))), g = junta ? Math.max(0, 1 - Math.hypot(p - 0.5, q - 0.5) / 0.22) : 0, k = ((z * N + j) * w + x * N + i) * 4;
        d[k] = 255 * Math.min(1, m / 0.16); d[k + 1] = 255 * g * g * (3 - 2 * g); d[k + 3] = 255;
      }
    }
    gl.activeTexture(gl.TEXTURE5); gl.bindTexture(gl.TEXTURE_2D, gl.createTexture()); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
    for (const [q, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR], [gl.TEXTURE_MAG_FILTER, gl.LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, q, v);
    gl.activeTexture(gl.TEXTURE0); gl.uniform1i(U.beira, 5);
  }
  // lanternas: caixa de vidro, chapéu de ferro e um braço até à parede. Um lote cada uma: a cor é dada ao desenhar
  SITIOS.forEach((S, k) => S.lanternas.forEach(([, , l], i) => {
    const [x, y, z] = S.focos[i], [fx, fz] = DIR[l], n = k + '|lanterna' + i, m = 0.034, b = 0.05, cor = (v) => () => [v, v, v], ferro = (s, t) => [0.55 + 0.4 * s, 0.1 + 0.8 * t];
    DIR.forEach(([a, c], d) => {
      const [rx, rz] = DIR[(d + 1) % 4], P = (r, w, h) => [x + a * r + rx * w, y + h, z + c * r + rz * w];
      pano(n, 1, 1, (s, t) => P(m, mede(-m, m, s), mede(-b, b, t)), (s, t) => [s * 0.5, 1 - t], cor(1));
      pano(n, 1, 1, (s, t) => P(mede(0.05, 0.008, t), mede(-1, 1, s) * mede(0.05, 0.008, t), b + 0.035 * t), ferro, cor(d % 2 ? 1.2 : 0.8));
    });
    for (const h of [-b, b]) pano(n, 1, 1, (s, t) => [x + mede(-0.05, 0.05, s) * (h > 0 ? 1 : 0.76), y + h, z + mede(-0.05, 0.05, t) * (h > 0 ? 1 : 0.76)], ferro, cor(0.7));
    pano(n, 1, 1, (s, t) => [x + fx * 0.11 * s, y + b + 0.03 + 0.016 * t, z + fz * 0.11 * s], ferro, cor(0.9));
    pano(n, 1, 1, (s, t) => [x + fx * 0.11 * s + fz * 0.016 * (t - 0.5), y + b + 0.046, z + fz * 0.11 * s + fx * 0.016 * (t - 0.5)], ferro, cor(1.1));
    pano(n, 1, 1, (s, t) => [x + fx * 0.108 + fz * 0.03 * (s - 0.5), y + b - 0.03 + 0.1 * t, z + fz * 0.108 + fx * 0.03 * (s - 0.5)], ferro, cor(0.9)); // chapa na parede
  }));
  // céu: um tambor à volta de quem olha
  for (let i = 0; i < 48; i++) pano('ceu', 1, 1, (s, t) => { const a = ((i + s) / 24) * Math.PI; return [20 * Math.sin(a), -0.1 + 31.5 * t, -20 * Math.cos(a)]; }, (s, t) => [(i + s) / 24, 1 - t], () => [1, 1, 1]);

  const fixo = gl.createBuffer(), movel = gl.createBuffer(); // movel: os halos, sempre virados para quem olha
  const lotes = {}; { let n = 0; const tudo = []; for (const k in g) { lotes[k] = [n, g[k].length / 8]; n += g[k].length / 8; tudo.push(g[k]); } gl.bindBuffer(gl.ARRAY_BUFFER, fixo); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(tudo.flat()), gl.STATIC_DRAW); }
  const usa = (b) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); [['p', 3, 0], ['t', 2, 12], ['c', 3, 20]].forEach(([n, q, o]) => { const l = gl.getAttribLocation(PROG, n); gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, q, gl.FLOAT, false, 32, o); }); };
  usa(fixo);

  // ---------- andar ----------
  const eu = { x: 1, y: 1, dir: 1 }; // y do mapa = z
  let contornos = true, luz = true, relevo = true, efeitos = true, agora = 0, anim = null, segura = null, suja = true, pe = false, antes = null; // antes: de onde se veio, para lá voltar quem sai de um duelo por ganhar (recua)
  const calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const pedidas = []; // toques dados a meio de um passo ou de uma volta: ficam à espera de vez, dois no máximo
  const OESTE = [1, 43, 3]; // o portão da floresta, no fim da Travessa (T door 6): abre-o o Zé Povinho, depois de vencido
  const PORTO = [1, 1, 3]; // o portão do porto, atrás de quem começa o jogo (V door 10): fechado, com um guarda, que o abre depois de vencida a Cabra-cega (encontraPorto); dá para o porto (porto.html)
  const abre = (q) => ((q + '' === PASSAGEM[0] + '' && !sinais.chave) || (q + '' === PASSAGENS[1][0] + '' && !sinais.portao) ? null : portas[q]); // a porta do esgoto só abre com a chave do poeta, e o portão do beco depois de vencido o segundo Bandido
  const comeca = (o) => { anim = { t0: anim && anim.fim ? anim.fim : agora, ...o }; if (calmo.matches && !o.porta && !o.portao) anim.dur = 1; };
  const tempoDe = (q) => (!P3 ? null : PORTOES.has(q) ? P3.TEMPO : portas3[q] ? P3.TEMPO_PORTA : null); // a que ritmo se abre o que está nessa parede; null: não se vê abrir. anim.portao = a parede do que se está a abrir
  function vira(s) { if (!anim || anim.fim) comeca({ dur: 200, gira: s }); }
  const pisa = (y) => Sons.toca(sitio(y).passo || 'pedra', (pe = !pe)); // o som do sítio para onde se vai
  function anda(s) {
    if (anim && !anim.fim) return;
    const d = s > 0 ? eu.dir : (eu.dir + 2) % 4, x = eu.x + DIR[d][0], y = eu.y + DIR[d][1];
    if (tapada(x, y)) { if (s > 0) encontraGuarda(); else { segura = null; comeca({ dur: 140, bate: s }); Sons.toca('bate'); } return; }
    if (livre(x, y) && !OCUPADAS[[x, y]]) { comeca({ dur: 300, x, y }); pisa(y); return; }
    segura = null;
    if (s > 0 && [eu.x, eu.y, d] + '' === OESTE + '' && window.Cena) { if (sinais.oeste) return void vaiFloresta(); if (sinais.povinho) return void encontraOeste(); }
    if (s > 0 && [eu.x, eu.y, d] + '' === PORTO + '' && window.Cena) return void (sinais.porto ? vaiPorto() : encontraPorto());
    const porta = s > 0 && abre([eu.x, eu.y, d]);
    const T = tempoDe([eu.x, eu.y, d] + ''); if (porta && T) { Sons.toca(T === P3.TEMPO ? 'portao' : 'porta'); setTimeout(() => pisa(porta.y), T.anda); return comeca({ dur: T.escuro + T.volta, meio: T.escuro, porta, portao: [eu.x, eu.y, d] + '' }); } // primeiro abrem-se as portas
    if (porta) { pisa(porta.y); Sons.toca(PORTOES.has([eu.x, eu.y, d] + '') ? 'portao' : 'porta'); return comeca({ dur: 700, porta }); }
    if (s > 0 && casaAberta([eu.x, eu.y, d])) return void entraCasa(casaAberta([eu.x, eu.y, d]));
    const trancada = s > 0 && (fechadas.has([eu.x, eu.y, d] + '') || portas[[eu.x, eu.y, d]]); // só se ouve o trinco, e a lente não aparece
    comeca({ dur: 140, bate: s }); Sons.toca(trancada ? 'trancada' : 'bate');
  }
  let porVir = false; // o livro abriu-se à chegada: ao fechar-se, vê-se se há alguém naquela casa
  function avanca() {
    if (!anim) return;
    suja = true;
    if (anim.porta && !anim.trocou && agora - anim.t0 >= (anim.meio ?? anim.dur / 2)) { // ao sair do esgoto, amanhece
      anim.trocou = true; antes = { ...eu }; Object.assign(eu, anim.porta); if (window.Cena && sinais.moura && !sinais.manha && eu.x === GUARDA.x && eu.y === GUARDA.y) { sinais.manha = true; saiu = agora; }
    }
    if (agora - anim.t0 < anim.dur) return;
    const a = anim;
    if (a.gira) eu.dir = (eu.dir + a.gira + 4) % 4;
    if ('x' in a) { antes = { ...eu }; eu.x = a.x; eu.y = a.y; }
    anim = { fim: agora - (a.t0 + a.dur) < 60 ? a.t0 + a.dur : agora }; // com a tecla premida o passo seguinte não soluça
    if (a.porta && window.Livro?.chega()) { porVir = !a.recua; return; } // da primeira vez num sítio, abre-se o livro, antes de quem esteja logo à entrada (o terceiro Bandido, na Travessa)
    if (('x' in a || a.porta) && !a.recua && acontece()) return;
    if (!cena && (a.gira || 'x' in a || a.porta)) guarda(); // a meio de uma cena, não: quem fechar o jogo aí volta ao momento antes dela
    const f = pedidas.shift() || segura; if (f) f();
    if (anim?.fim) anim = null; // uma cena que comece aqui já o tirou
  }
  // a lente, no meio do ecrã: só se vê quando há à frente alguma coisa que se possa fazer ou não, e carregar nela faz essa coisa (utilizador, 31/12/2026). alvo = o que ela faz aqui, ou null
  // O que tapa o caminho começa sozinho (acontece). Uma porta trancada, um baú já aberto ou uma parede não a mostram
  const diante = (s, dir) => (s.x === eu.x + DIR[eu.dir][0] && s.y === eu.y + DIR[eu.dir][1]) || (eu.dir === dir && s.x === eu.x && s.y === eu.y); // está na casa em frente; ou nesta, encostado ao lado 'dir', e é para lá que se olha
  const fundo = (b) => (DIR.findIndex(([a, c]) => livre(b.x + a, b.y + c)) + 2) % 4; // o lado a que um baú está encostado
  function alvo() {
    const aqui = [eu.x, eu.y, eu.dir], q = aqui + '';
    if (window.Cena && q === OESTE + '' ? sinais.oeste : window.Cena && q === PORTO + '' ? sinais.porto : abre(aqui) || casaAberta(aqui)) return () => anda(1); // uma porta que abre: o mesmo que andar para ela
    if (!window.Cena) return null;
    const bau = BAUS.find((b) => !sinais[b.sinal] && diante(b, fundo(b))); if (bau) return () => encontraBau(bau);
    if (sinais.dorminhoco && diante(DORMINHOCO)) return encontraDorminhoco; // as desforras
    if (sinais.segundo && diante(SEGUNDO)) return encontraSegundo;
    if (sinais.morto && !sinais.moura && diante(MORTO)) return encontraMorto;
    return null;
  }
  function observa() { segura = null; if (anim && !anim.fim) return; const f = alvo(); if (f) f(); }

  // ---------- quem se encontra ----------
  // Quem fala vê-se do peito para cima, por cima da caixa de fala (busto, em duelo-lusitano/ligacao/cenas.tsx), e só enquanto a cena dura. É assim para todos
  // Sinais ao lado da cabeça de quem fala (sinal: '!' susto ou ordem, '?' espanto, '...' silêncio ou sono): só quando a fala muda o ambiente, nunca o que a pontuação já diz.
  // Um por encontro, dois no máximo e nunca iguais; nunca em narração, nem quando a mesma fala se repete, nem no cão. Aparece com um som e some-se calado um segundo depois
  let cena = true; // cena: ninguém manda em quem anda; começa assim, até tudo estar pronto
  async function abreCena(dir) { // para-se e vira-se para 'dir'
    cena = true; anim = null; larga(); ajuda.hidden = true; document.body.classList.add('cena');
    while (eu.dir !== dir) { if (!anim) vira((dir - eu.dir + 4) % 4 === 1 ? 1 : -1); await Cena.espera(30); }
  }
  const fechaCena = () => { cena = false; suja = true; document.body.classList.remove('cena'); guarda(); };

  // antes da primeira curva está um cão, que ladra e traz um pacote de cartas (fala, pacote, regras e duelo são as peças do Duelo Lusitano, em duelo-lusitano/). Uma vez só
  const CAO = { x: 4, y: 1, dir: 1 }; // casa onde se para e para onde se olha
  if (window.Guarda?.aChegar) return; // jogo novo: a página já está a mudar para a chegada (chegada.html)
  let salvo = window.Cena && window.Guarda ? Guarda.le() : null; // o jogo guardado (guardar.js); sem ele, começa-se do princípio
  const cartas = window.Cena ? (salvo && Cena.repoe(salvo.cena)) || ((salvo = null), Cena.baralho()) : [];
  if (['floresta', 'porto', 'castelo', 'biblioteca'].includes(salvo?.onde)) return void Guarda.vai(salvo.onde + '.html'); // ficou-se noutra página do jogo: continua-se lá, com o ecrã ainda preto
  async function encontraCao() {
    sinais.cao = true; await abreCena(CAO.dir);
    Cena.ladra(); await Cena.fala('Cão', 'ÃO ÃO!', { busto: Evento.bustoCao });
    await Cena.fala('', 'O cão traz algo na boca.', { segue: true }); await Cena.espera(700);
    Cena.afasta();
    const arrumaCartas = await Cena.pacote(cartas); await Cena.espera(1100); await arrumaCartas(); // a última carta fica um instante sozinha
    // só com o livro aberto nas cartas é que se fala delas (utilizador); depois ele fecha-se sozinho
    const falaDelas = async () => { await Cena.fala('', 'Cartas de jogar? Parecem ser sobre a cultura portuguesa...'); await Cena.fala('', 'O baralho está incompleto. Onde estarão as outras?'); await Cena.cala(); };
    if (window.Livro) await Livro.mostraCartas(falaDelas); else await falaDelas(); if (cena) fechaCena();
  }

  // O guarda tapa a casa V19, diante da porta do esgoto (V door 1). Manda embora quem lá chega; depois disso, Fernando Pessoa aparece em V13
  // e dá a chave; com ela, o guarda sai da frente e a porta abre.
  // sinais: cao = já se viu o cão; guarda = já se foi mandado embora (faz aparecer Pessoa); chave = Pessoa deu a chave (a porta já abre); passa = o guarda saiu da frente; dorminhoco = já se ganhou ao guarda que dorme no esgoto; segundo = já se ganhou ao guarda do meio do esgoto; morto e moura = já se ganhou ao morto-vivo e à Moura; manha = já se saiu do esgoto depois disso; bandido = já se ganhou ao primeiro Bandido; portao = já se ganhou ao segundo e se tem a chave do portão do beco; bandido3 = já se ganhou ao terceiro; povinho = já se ganhou ao Zé Povinho; padeira = já se ganhou à Padeira; oeste = ele já abriu o portão da floresta; cabra = já se ganhou à Cabra-cega, na floresta (lê-se do que lá se guardou); porto = o guarda já abriu o portão do porto
  const sinais = { cao: !window.Cena, guarda: false, chave: !window.Cena, passa: !window.Cena, dorminhoco: !window.Cena, segundo: !window.Cena, morto: !window.Cena, moura: !window.Cena, manha: false, bandido: false, portao: !window.Cena, bandido3: false, povinho: false, padeira: false, oeste: false, cabra: false, porto: false, bauCasa: false, bauArmazem: false, bau1: false, bau2: false, bau3: false, bau4: false }; // bauCasa = já se abriu o baú da casa abandonada; bauArmazem = o do armazém da travessa; bau1 a bau4 = os dos becos do esgoto (BAUS)
  if (salvo) {
    for (const s in sinais) sinais[s] = !!salvo.sinais[s];
    sinais.cabra = !!salvo.floresta?.vencidos?.includes('cabra');
    const MUDOU = { '7,41': [8, 43], '6,41': [7, 43], '3,43': [4, 43], '1,42': [2, 42], '1,44': [2, 44], '3,41': [3, 42], '3,45': [3, 44] }[[salvo.eu.x, salvo.eu.y]]; if (MUDOU) [salvo.eu.x, salvo.eu.y] = MUDOU; // jogos guardados antes de haver o largo (29/12/2026): as casas da Travessa que já não existem, e as que são agora da fonte e dos bancos
    const { x, y, dir } = salvo.eu; if ([x, y, dir].every(Number.isInteger) && DIR[dir] && livre(x, y)) Object.assign(eu, { x, y, dir }); // se o mapa mudou e a casa já não existe, volta-se ao começo da viela, com tudo o resto
  }
  // Guarda sozinho: a cada passo, volta ou porta, ao fechar cada cena, e logo a seguir a cada duelo (duela). sinal = o que se acabou de ganhar e a cena só marca no fim; aMais = os escudos que ela ainda vai dar
  let mapa = salvo ? salvo.mapa : []; // os sítios já desenhados no livro (livro.js)
  function guarda(sinal, aMais) { if (window.Cena && window.Guarda) Guarda.poe({ eu, sinais: sinal ? { ...sinais, [sinal]: true } : sinais, ouvidas, floresta: salvo?.floresta, porto: salvo?.porto, castelo: salvo?.castelo, biblioteca: salvo?.biblioteca, cais: salvo?.cais, mapa, cena: Cena.estado(aMais) }); } // floresta, porto, castelo, biblioteca e cais = o que lá já se fez (floresta.js, porto.js, castelo.js, biblioteca.js, adamastor.js): passa por aqui tal como veio
  const GUARDA = { x: 10, y: 7, dir: 2 }, PESSOA = { x: 6, y: 5 };
  const tapada = (x, y) => !sinais.passa && x === GUARDA.x && y === GUARDA.y;
  async function encontraGuarda() {
    await abreCena(GUARDA.dir);
    const diz = (t, sinal) => Cena.fala('Guarda', t, { busto: Evento.bustoGuarda, sinal });
    if (sinais.chave) { await diz('Como conseguiste uma chave especial de entrada?', '?'); await diz('Vai lá, podes passar. Despacha-te, antes que eu mude de ideias!'); }
    else if (sinais.guarda) await diz('Estou a começar a perder a paciência! Já te disse que não entras aqui sem uma chave!');
    else await diz('Alto lá! Não há nada na masmorra que te diga respeito. Portanto, a não ser que tenhas uma chave para entrar, dá meia volta e vai-te embora!', '!'), await diz('E já vi que trazes cartas. Lá em baixo tudo se decide com elas, e quem perde nem sempre volta.');
    await Cena.cala(); if (sinais.chave) sinais.passa = true; sinais.guarda = true; fechaCena();
  }
  // O portão do porto, atrás de quem começa o jogo: quem lá bate ouve o guarda, sempre com a mesma fala, até ter vencido a Cabra-cega. Aí ele abre o portão e vai-se de vez, como o da masmorra, e passa-se à vontade, para lá e para cá. É o desenho do guarda da masmorra, virado ao contrário. Falas: rascunhos, por aprovar
  async function encontraPorto() {
    await abreCena(PORTO[2]);
    const diz = (t) => Cena.fala('Guarda', t, { busto: Evento.bustoGuarda, espelho: true });
    if (!sinais.cabra) await diz('As docas estão fechadas. Por aqui não passa ninguém.');
    else {
      await diz('As docas estão fechadas. Por aqui não... Espera. És tu que venceste a Cabra-cega?');
      await diz('Então passa. Quem volta daquela floresta não se assusta com um bocado de mar.');
      await diz('Há quatro navegadores no cais, cada um com a sua carta. Nenhum sai dali, e nenhum me sabe dizer porquê.');
      Sons.toca('trancada'); await Cena.sai(); await Cena.fala('', 'O portão está aberto.'); sinais.porto = true;
    }
    await Cena.cala(); fechaCena();
  }
  // três passos lentos de outra pessoa, cada um com a sua força
  async function passos(...forcas) { for (const [i, v] of forcas.entries()) { Sons.toca('passada', i % 2 === 0, v); await Cena.espera(950); } }
  async function encontraPessoa() { // é Fernando Pessoa, mas quem joga só sabe que é um poeta
    await abreCena(eu.dir);
    await Promise.all([Cena.fala('', 'Uma figura aproxima-se lentamente.', { segue: true }), passos(0.45, 0.75, 1.1)]);
    const diz = (t) => Cena.fala('Poeta', t, { busto: Evento.bustoPessoa });
    await diz('Estava de passagem e ouvi a tua conversa com o guarda. É uma chave que precisas?');
    const guardaChave = Cena.mostra(Evento.chave, 'Uma chave ferrugenta'); sinais.chave = true; await Cena.fala('', 'Recebeste uma chave.'); await guardaChave();
    await diz('Esse baralho está incompleto. Cada carta que falta tem um dono. Ganha-as, antes que o país se esqueça deles.');
    await diz('Este país anda a esquecer-se da sua própria história, e quem é esquecido desaparece. São as cartas que o impedem.');
    await conversa((t, o) => Cena.fala('Poeta', t, { busto: Evento.bustoPessoa, ...o }), 'E leva as cartas contigo. Lá em baixo há uma que nunca ninguém conseguiu obter.', ['Continuar'], [], 'pessoa', 'primeira');
    await Cena.sai(); await Promise.all([Cena.fala('', 'A figura foi-se embora. Dá a sensação que a figura é conhecida...'), passos(1.1, 0.75, 0.45)]); await Cena.cala(); fechaCena();
  }
  // O botão "Falar", antes de cada duelo e de cada desforra, e na taberna. Cada toque diz uma fala nova, com os mesmos botões por baixo; acabadas as falas, o botão desaparece, e nenhuma se ouve duas vezes.
  // Só acrescenta: o que é preciso saber está nas cenas. Sem sinais (!, ?, ...). primeira = no primeiro encontro; desforra = ao voltar lá; semMoura = ao voltar lá já com a Moura vencida. As da taberneira são por momento da história (MOMENTOS)
  const FALAR = {
    pessoa: { primeira: ['Eu? Por agora não sou ninguém importante, mas deixo-te um aviso. Há coisas muito estranhas dentro da masmorra, cuidado.'] },
    dorminhoco: {
      primeira: ['Estou aqui de guarda há tanto tempo que já nem sei quem me mandou. O ordenado também já se esqueceu de mim.', 'Às vezes ouve-se uma mulher a cantar lá ao fundo. Os meus colegas dizem que é o vento. Mas que eu saiba, o vento apenas leva as palavras.'],
      desforra: ['Ainda aqui andas? Quem vai lá ao fundo costuma demorar mais. Alguns ainda não voltaram.'],
      semMoura: ['Que silêncio... Deixou de se ouvir cantar. Agora é que eu não consigo dormir.', 'Se já não há nada para guardar, será que me posso ir embora? Vou esperar que alguém me diga.'],
    },
    segundo: {
      primeira: ['Aqui em baixo tudo se decide às cartas. Com espadas dava muito trabalho a limpar.', 'A minha melhor carta perdi-a para o morto. Ele nem pestanejou... Também já não consegue.'],
      desforra: ['Daqui para a frente não vou eu. Pagam-me para guardar o corredor, não para ser corajoso.'],
      semMoura: ['Ganhaste à senhora? Eu não conto a ninguém. Bem, talvez a um primo meu.', 'O meu primo usa chapéu e barba e conhece meio mundo. Mas é de confiança, acho eu.'], // o primo é o primeiro Bandido
    },
    morto: {
      primeira: ['Vim cá buscar o tesouro, como tu. Perdi uma partida e fiquei. Já lá vão uns trezentos anos a servir a senhora.', 'O pior não é estar morto. É já não me lembrar do meu nome.'],
      desforra: ['Ela não é má. Está presa, como eu. Só que ela ainda se lembra de tudo.'],
    },
    moura: { primeira: ['Tenho uma carta muito especial. Prometeram-me que enquanto eu a guardasse, ninguém me esqueceria.', 'Só não me avisaram que eu também não poderia sair daqui.', 'Era um homem de chapéu e óculos. Disse que não era ninguém importante.'] }, // o Poeta
    bandido: { primeira: ['Como é que eu soube? Tenho um primo lá em baixo. Não sabe guardar corredores nem segredos.', 'Eu não roubo, faço recolhas! O patrão diz que há uma grande diferença.'] },
    bandido2: { primeira: ['O patrão não é rico, não. Vive depois do portão, numa casa pequena, com um lume que mal aquece.', 'Já caiu mais vezes do que eu sei contar. E no dia seguinte lá está ele, de pé.'] },
    bandido3: { primeira: ['Os outros dois são novos nisto. Eu também vendia cartas, antes de me meter com más companhias.'] },
    povinho: {
      primeira: ['Escapaste ao primeiro, ao segundo e ao terceiro. Por isso é que eu disse que desta vez te apanhei.', 'Reis, senhores, cobradores... todos vieram cá buscar. Nunca nenhum veio dar.', 'Olha à tua volta. Com esse tesouro arranjava o telhado, e ainda sobrava para os vizinhos.', 'Porque é que não fui eu próprio à masmorra? Porque não consigo passar do portão da travessa. Não sei que raio tenho.'],
      desforra: ['Levaste-me a carta e sinto-me mais leve. Não digas a ninguém, que tenho uma fama a manter.', 'Se vires um homem de chapéu e óculos, diz-lhe que me desenhou mais gordo do que sou.'],
      oeste: ['A minha carta? Foi um homem de chapéu e óculos que ma deu. Vi-o passar uma noite destas, com um maço de cartas numa mão e uma cabra pela outra. Voltou sem nada.'], // no portão da floresta
    },
    // Rascunhos, por aprovar. A carta dela não é das que o Poeta deu: por isso ela não está presa, e não entra nas "onze" que ele diz faltarem
    padeira: {
      primeira: ['Vieste pelo pão ou pela conversa? Pela tua cara, foi pelo pão.', 'A pá? É para tirar o pão do forno. E para quem mexe no pão sem pedir.', 'Um homem de chapéu e óculos quis dar-me uma carta. Disse-lhe que já tinha a minha, e que essa ganhei-a eu à pazada.'],
      desforra: ['O pão já acabou? Tu não comes, tu fazes desaparecer as provas.', 'Os sete castelhanos só queriam esconder-se. Escolheram foi mal o sítio.'],
    },
    // Rascunhos, por aprovar
    taberneira: {
      inicio: ['Escolheste uma noite estranha para chegar. As docas estão fechadas e ninguém sabe dizer porquê.', 'Anda por aí um cão a rondar as portas. Dou-lhe ossos, mas ninguém sabe de quem ele é.', 'Vendo cartas a quem as quiser. Mas há algumas que nem eu consigo arranjar.'],
      guarda: ['O guarda da masmorra não te deixou passar? Nem a mim, e eu só lhe levava a sopa.', 'Dizem que a chave daquela porta se perdeu há anos. Mas há quem encontre coisas perdidas com muita facilidade.'],
      chave: ['Essa chave ferrugenta... Conheço-a. Esteve anos pendurada atrás deste balcão, até que uma noite desapareceu.', 'Foi na noite em que cá jantou um homem de chapéu e óculos. Pagou-me com uma carta.'],
      passa: ['Se vais descer à masmorra, leva um casaco. O frio lá de baixo sobe até à minha adega.', 'O meu avô dizia que há um tesouro lá em baixo. Nunca disse porque é que ninguém o trouxe.'],
      dorminhoco: ['Já acordaste o guarda lá de baixo? Coitado. Mando-lhe o jantar e ele adormece em cima do prato.', 'Quando a rua está calada, ouve-se cantar debaixo do chão. Os clientes acham que sou eu.'],
      segundo: ['Os guardas lá de baixo devem-me três jantares cada um. Se os vires outra vez, lembra-os disso.', 'Um deles tem um primo que também cá vem. Come fiado e conta tudo o que ouve.'],
      morto: ['Cheiras a terra velha. Encontraste alguém que já não devia andar por cá, não foi?', 'Aquele copo na prateleira está ali há trezentos anos. É de um freguês que foi à masmorra e disse que voltava já.'],
      manha: ['Esta noite deixou de se ouvir cantar debaixo do chão. Dormi bem, mas acordei com saudades.', 'Se trazes ouro no bolso, não o mostres. Andam uns homens na rua a perguntar por ti.'],
      bandido: ['O do chapéu e da barba passou por aqui a correr. Nem acabou a sopa, nem a pagou.', 'Não são maus rapazes. Falta-lhes trabalho e sobra-lhes patrão.'],
      portao: ['O portão da viela está aberto? Então já podes ir à travessa. Há lá uma casa cheia de flores que vale a pena ver.', 'O do barrete vermelho pediu-me um copo de água e um conselho. Dei-lhe os dois e mandei-o para casa.'],
      bandido3: ['O terceiro vendia cartas aqui, nesta mesa. Eram boas, mas nem todas eram dele.', 'A casa do patrão deles é a mais pobre da travessa. Se lá fores, limpa os pés. Ele repara.'],
      povinho: ['Então deitaste o Zé Povinho abaixo? Ele já se levantou. Veio cá beber um copo e até o pagou.', 'Um homem de chapéu e óculos passou por aqui. Não comprou nada, só perguntou quantas cartas já tinhas.'],
      oeste: ['Vais à floresta? Que as árvores se riam, ainda vá. O que me preocupa é não saber de quê.', 'Se vires um mascarado cheio de chocalhos, é de uma aldeia aqui perto. Foi atrás de uma cabra e nunca mais apareceu.', 'Quando eu não queria dormir, a minha mãe dizia que vinha o Papão. Nunca veio. Se calhar também tinha medo.'],
      cabra: ['Desde que voltaste da floresta, as árvores calaram-se. Agora é o mar que se ouve mais.', 'O Zé Povinho apareceu cá com folhas no cabelo. Perguntei-lhe por onde tinha andado, e ele mudou de assunto.', 'Então a cabra andava com o homem de chapéu e óculos? A mim, ele disse que viajava sozinho.'],
      porto: ['Abriram as docas? Já tinha saudades do cheiro a sal. Os peixes é que ainda não voltaram.', 'Os navegadores contam aqui sempre a mesma viagem. De cada vez, as ondas são maiores.', 'Há um que nunca conta nada. Quando alguém fala do cabo, pousa o copo e vai-se embora.'], // o Bartolomeu
      vasco: ['O Vasco da Gama foi à Índia e voltou. Tu foste ao fundo do cais e voltaste com a carta dele.', 'Ontem as ondas bateram com tanta força que os copos tremeram. E não havia vento.', 'O homem de chapéu e óculos sentou-se nessa mesa, virado para o lado do mar. Ficou até eu fechar e não disse nada.'],
      fim: ['Esteve cá um rapaz de armadura. Pediu desculpa pelo atraso e comeu três pequenos-almoços.', 'O homem de chapéu e óculos pagou a conta toda. Até a do freguês que foi à masmorra há trezentos anos.', 'As cartas com dono já são todas tuas. Das outras ainda trato eu.'], // vencido o Adamastor
    },
  };
  // Em que momento da história vai quem joga, para as falas da taberneira: o último destes sinais que já se deu (o Vasco, vencido no porto, e o Adamastor só estão no que se guardou de lá). As que ficaram por ouvir de um momento já passado não voltam
  const MOMENTOS = ['guarda', 'chave', 'passa', 'dorminhoco', 'segundo', 'morto', 'manha', 'bandido', 'portao', 'bandido3', 'povinho', 'oeste', 'cabra', 'porto'];
  const momento = () => (salvo?.cais?.adamastor ? 'fim' : salvo?.porto?.vencidos?.includes('vasco') ? 'vasco' : MOMENTOS.findLast((m) => sinais[m]) || 'inicio');
  const ouvidas = { ...salvo?.ouvidas }; // quantas falas já se ouviram de cada um, em cada vez
  // uma fala com botões e, entre 'antes' e 'depois', o "Falar" enquanto houver o que dizer. Devolve o número da resposta, sem contar com ele
  async function conversa(diz, texto, antes, depois, quem, vez, o) {
    const falas = FALAR[quem][vez], chave = quem + ' ' + vez;
    for (;;) {
      const n = ouvidas[chave] || 0, ha = n < falas.length, r = await diz(texto, { ...o, escolhas: [...antes, ...(ha ? ['Falar'] : []), ...depois] });
      if (!ha || r < antes.length) return r;
      if (r > antes.length) return r - 1;
      ouvidas[chave] = n + 1; texto = falas[n]; o = undefined; // o sinal era só da primeira fala
    }
  }
  const antesDoDuelo = (diz, texto, quem, o) => conversa(diz, texto, ['Continuar'], [], quem, 'primeira', o); // a última fala antes do primeiro duelo
  // No esgoto há quatro duelos, os da campanha: os quatro da primeira etapa (Cena.duelo(etapa, duelo), a contar do 0): a mão do adversário, a sua força e a carta que se escolhe ao ganhar.
  // Regra: da primeira vez não se pode recusar. Quem não ganha (derrota ou empate) ouve o adversário troçar (TROCA) e escolhe entre tentar novamente e sair (utilizador, 29/12/2026); é igual nas desforras.
  // Quem sai sem nunca lhe ter ganho recua para a casa de onde veio: ele continua a tapar o caminho e, ao voltar-se lá, já não repete a conversa, só pergunta se se quer outro. ouvidas['saiu ' + sinal] = já se saiu assim (guarda-se com o resto)
  // Quem já perdeu diz a sua fala e some-se; a partir daí, ao voltar à casa dele, pergunta também se se quer outro
  // perdeu = quando quem joga perde, à vez; empate = quando ninguém ganha. Rascunhos, por aprovar
  const TROCA = {
    dorminhoco: { perdeu: ['Ganhei-te ainda meio a dormir. Imagina se eu tivesse tomado café!', 'Outra vez? Olha que assim volto a adormecer.'], empate: 'Empate? Foi para isto que me acordaste?' },
    segundo: { perdeu: ['Entras sem autorização e ainda por cima jogas mal. Que vergonha!', 'Vou começar a cobrar bilhete. Ver-te perder é o melhor do meu turno.'], empate: 'Empatámos. Vou dizer aos meus colegas que ganhei eu.' },
    morto: { perdeu: ['Estou morto há trezentos anos e mesmo assim mexo-me melhor do que tu.', 'Eu também perdi uma partida aqui em baixo. Vê lá como fiquei.'], empate: 'Nem ganhas nem perdes. Estás como eu, nem vivo nem morto.' },
    moura: { perdeu: ['Séculos à espera de alguém que quebrasse o encanto... e mandam-me isto?', 'Joguei com as minhas cartas mais fracas. Achei que devias saber.'], empate: 'Um empate. O meu encanto nem deu por ti.' },
    bandido: { perdeu: ['Foste tu que venceste a moura? Ela devia estar distraída!', 'Assim nem parece um roubo. Parece que me estás a dar as cartas.'], empate: 'Empate? O patrão não me paga para empatar. A ti, pelos vistos, ninguém te paga para jogar.' },
    bandido2: { perdeu: ['Tanta fama e afinal era só isto?', 'O portão atrás de mim joga melhor do que tu. Pelo menos não deixa passar ninguém.'], empate: 'Empate. Nem eu saio daqui, nem tu passas. E eu tenho o dia todo.' },
    bandido3: { perdeu: ['O famoso craque das cartas... Famoso onde, já agora?', 'Eu vendia cartas. Se quiseres, também te vendo umas lições.'], empate: 'Empate. A fama diminuiu para metade.' },
    povinho: { perdeu: ['Toma! Queres fiado? Hoje não há, e vitórias também não.', 'Eu caio todos os dias, mas tu hoje já me levas avanço.'], empate: 'Ninguém ganha e ninguém paga. Parece um negócio do Estado!' },
    padeira: { perdeu: ['Sete castelhanos deram-me mais luta do que tu. E estavam dentro do forno!', 'Outra vez? Com essa fome, já nem vês as cartas.'], empate: 'Empate? Um empate só dá direito à côdea.' },
  };
  const PERGUNTA = 'Queres desafiar-me de novo?', novo = (sinal) => !sinais[sinal] && !ouvidas['saiu ' + sinal]; // novo: ainda não se jogou com ele, ou o jogo fechou-se antes de se sair
  async function recua() { // um passo para trás; se se veio por um portão, passa-se outra vez para o outro lado
    if (!antes) return;
    const q = antes, passo = Math.abs(q.x - eu.x) + Math.abs(q.y - eu.y) === 1; pisa(q.y);
    anim = null; comeca({ recua: true, ...(passo ? { dur: 300, x: q.x, y: q.y } : { dur: 700, porta: q }) });
    while (anim && !anim.fim) await Cena.espera(30);
  }
  async function duela(sinal, diz, duelo, perde, quem, convite = PERGUNTA) { // sinal = o que diz, em sinais, que já se lhe ganhou; quem = as suas falas em FALAR e TROCA; convite = o que diz ao voltar-se lá depois de vencido. Diz se se ganhou
    const [i, k, premio, minas, mao] = duelo, ja = sinais[sinal], botoes = [['Iniciar duelo'], ['Agora não']]; // minas: com casas minadas; mao: as cinco cartas do adversário, em vez das da campanha
    let aceita = true;
    if (ja) aceita = (await conversa(diz, convite, ...botoes, quem, sinais.moura && FALAR[quem].semMoura ? 'semMoura' : 'desforra')) === 0;
    else if (!novo(sinal)) aceita = (await diz(PERGUNTA, { escolhas: botoes.flat() })) === 0;
    for (let n = 0; aceita;) {
      const fim = await Cena.duelo(i, k, premio, minas, mao);
      if (fim === 'win') { guarda(sinal, sinal === 'moura' ? TESOURO : 0); await perde(); return true; }
      if (ja) guarda(); // por ganhar, não: guardava-se a casa dele, e ao abrir o jogo já se estava do outro lado
      const { perdeu, empate } = TROCA[quem]; aceita = (await diz(fim === 'draw' ? empate : perdeu[n++ % perdeu.length], { escolhas: ['Tentar novamente', 'Agora não'] })) === 0;
    }
    await Cena.cala();
    if (!ja) { ouvidas['saiu ' + sinal] = 1; if (!['povinho', 'padeira'].includes(sinal)) await recua(); } // o Zé Povinho e a Padeira estão em casa: sai-se pela porta
    return false;
  }
  const despede = (diz, t, pensa, mais) => async () => { await diz(t); if (mais) await diz(mais); await Cena.sai(); if (pensa) await Cena.fala('', pensa); await Cena.cala(); }; // a figura some-se, e a caixa depois dela; pensa = o que fica a pensar quem joga; mais = o que explica a história, só da primeira vez que se lhe ganha
  // Em E15, onde se juntam os dois caminhos da entrada, está um guarda a dormir
  const DORMINHOCO = { x: 3, y: 23 };
  async function encontraDorminhoco() {
    await abreCena(eu.dir);
    const diz = (t, o) => Cena.fala('Guarda', t, { busto: Evento.bustoDorminhoco, ...o });
    if (novo('dorminhoco')) {
      await diz('....zzzzZZZ...', { mudo: true, sinal: '...' });
      await Cena.fala('', 'Este guarda parece estar a dormir.');
      const convida = (ja) => conversa(diz, 'Ah! Que susto. Adormeci porque isto aqui em baixo é muito aborrecido. Olha, já que estás aqui, que tal uma partida de cartas?', ['Explica-me as regras'], ['Continuar'], 'dorminhoco', 'primeira', { ja, sinal: ja ? undefined : '!' });
      for (let r = await convida(false); r === 0; r = await convida(true)) { await Cena.afasta(); await Cena.regras(); }
    }
    if (await duela('dorminhoco', diz, [0, 0], despede(diz, 'Bolas. Boa jogada! Diz olá aos meus colegas se os vires.', '', !sinais.dorminhoco && 'Parece que há mais guardas lá mais ao fundo.'), 'dorminhoco')) sinais.dorminhoco = true; fechaCena();
  }
  // e em E17, à entrada do último beco, por onde se passa sempre, o guarda da porta, virado ao contrário
  const SEGUNDO = { x: 5, y: 23 };
  async function encontraSegundo() {
    await abreCena(eu.dir);
    const diz = (t, o) => Cena.fala('Guarda', t, { busto: Evento.bustoGuarda, espelho: true, ...o });
    if (novo('segundo')) await antesDoDuelo(diz, 'Olha olha, quem anda aqui sem autorização. E cartas, temos? Vou querer ficar com elas!', 'segundo', { sinal: '!' });
    if (await duela('segundo', diz, [0, 1], despede(diz, 'E eu que já contava ficar com as tuas cartas... Eu deixo-te passar, mas não contes isto a ninguém.', '', !sinais.segundo && 'Já vi muita gente descer atrás do que está ao fundo deste túnel. Voltar a subir é que ainda não vi ninguém.'), 'segundo')) sinais.segundo = true; fechaCena();
  }
  // em E9, a meio da linha direita, com a luz da Moura por trás, um morto-vivo
  const MORTO = { x: 10, y: 21 };
  async function encontraMorto() {
    await abreCena(eu.dir);
    const diz = (t, o) => Cena.fala('Morto-vivo', t, { busto: Evento.bustoMorto, ...o });
    if (novo('morto')) { await Cena.fala('', 'Uma figura aproxima-se...', { segue: true }); await Cena.espera(700); }
    Cena.geme();
    if (novo('morto')) await antesDoDuelo(diz, 'O que foi, nunca viste? Anda cá!', 'morto');
    if (await duela('morto', diz, [0, 2], despede(diz, 'Já morri uma vez e doeu menos do que isto. Segue, que a minha senhora está à tua espera.', !sinais.morto && 'Quem será essa senhora?', !sinais.morto && 'Há trezentos anos que sirvo esta senhora e nunca lhe ganhei uma partida. Boa sorte.'), 'morto')) sinais.morto = true; fechaCena();
  }
  // e em E26, ao fundo, a Moura: joga com a sua própria carta e quatro das mais fracas (MAO_DA_MOURA, em cenas.tsx), expõe-se muitas vezes, e dá a sua carta a quem lhe ganha. Quando perde, ri-se e some-se
  const MOURA = { x: 14, y: 21 };
  const COM_CORO = SITIOS[1].ambiente, coro = (canta) => { SITIOS[1].ambiente = canta ? COM_CORO : { ...COM_CORO, coro: 0 }; calou = canta ? null : calou ?? agora; };
  // o coro leva 2 segundos a apagar-se; só depois, noutros 2, as lanternas do esgoto passam todas à cor e à força da de E1. calou = quando se calou; sereno = quanto já mudaram, de 0 a 1
  let calou = null, sereno = 0;
  if (salvo && sinais.moura) { coro(false); calou = -Infinity; } // já vencida num jogo guardado: o esgoto abre logo calado e sereno
  const dizMoura = (t, o) => Cena.fala('Moura', t, { busto: Evento.bustoMoura, ...o });
  const TESOURO = 1200;
  async function tesouro() { // o que ela guardava
    Cena.mostraBau(); await Cena.fala('', 'Um tesouro que a moura estava a proteger.', { escolhas: ['Abrir'] }); await Cena.abreBau(TESOURO);
    await Cena.cala(); await Cena.fala('', 'É melhor sair desta masmorra...'); await Cena.fala('', 'Recebeste a carta da moura.'); await Cena.fala('', 'A carta prendia-a aqui. Se todas as cartas com dono são assim, há mais gente presa por esse país fora.');
  }
  async function perdeMoura() {
    await dizMoura('Enquanto tive a carta, ninguém me esqueceu. Mas também nunca pude sair daqui.');
    await dizMoura('Perdi... mas agora estou livre. E isso, para ti, é uma má notícia!', { segue: true }); await Cena.espera(600); await Cena.ri();
    coro(false); // sem ela, o coro cala-se de vez
    await Cena.espera(600); await tesouro();
    await Cena.cala();
  }
  async function encontraMoura() {
    await abreCena(1);
    const diz = dizMoura;
    if (novo('moura')) await diz('Sou uma moura encantada. Há séculos que um feitiço me prende debaixo desta terra, a guardar o tesouro que o meu povo deixou para trás.');
    if (novo('moura')) await antesDoDuelo(diz, 'Muitos vieram por ele e nenhum quebrou o encanto. Na noite de São João, talvez… mas hoje não é essa noite.', 'moura');
    if (await duela('moura', diz, [0, 3, 'moura'], perdeMoura, 'moura')) sinais.moura = true; fechaCena();
  }
  // Ao fundo de cada beco do esgoto há um baú (o da Moura, Cena.mostraBau), que se abre uma vez: estrelas = dá uma carta desse valor, das que ainda não se têm; senão, BAU_CASA escudos. O mais fundo dá a melhor. Vêem-se no chão, no canto do beco, fechados ou já abertos (aderecos.js); o da Moura não
  const BAUS = [{ x: 1, y: 25, sinal: 'bau1', estrelas: 1 }, { x: 8, y: 25, sinal: 'bau2' }, { x: 7, y: 27, sinal: 'bau3', estrelas: 2 }, { x: 8, y: 23, sinal: 'bau4', estrelas: 1 }];
  async function encontraBau({ sinal, estrelas }) {
    await abreCena(eu.dir);
    if (sinais[sinal]) await Cena.fala('', 'O baú está vazio.');
    else {
      document.body.classList.add('bau-perto'); Cena.mostraBau(); // o baú de perto, com o túnel desfocado por trás, como na casa abandonada
      await Cena.fala('', 'Há um baú ao fundo do túnel.', { escolhas: ['Abrir'] });
      sinais[sinal] = true;
      if (estrelas) { await Cena.bauCarta(estrelas); await Cena.fala('', 'Recebeste uma carta.'); }
      else await Cena.abreBau(BAU_CASA);
    }
    document.body.classList.remove('bau-perto'); await Cena.cala(); fechaCena();
  }
  // De manhã, dois Bandidos do Zé Povinho, com os dois primeiros duelos da segunda etapa (Festas e Tradições): o primeiro em V18, logo à saída, e, vencido esse, o segundo em V13, que deixa passar pelo portão do beco. Vencidos, vão-se de vez: não há outro duelo
  async function encontraBandido() {
    await abreCena(eu.dir);
    const diz = (t, o) => Cena.fala('Bandido', t, { busto: Evento.bustoBandido, ...o });
    if (novo('bandido')) await Promise.all([Cena.fala('', 'Uma figura aproxima-se...', { segue: true }), passos(0.45, 0.75, 1.1)]);
    if (novo('bandido')) await antesDoDuelo(diz, 'Ora, ouvi dizer que alguém conseguiu ficar com o famoso tesouro da moura. Que tal um pequeno acordo? As tuas cartas todas e o dinheiro também!', 'bandido');
    if (await duela('bandido', diz, [1, 0], despede(diz, 'Pelos vistos falhei a minha missão... O Zé Povinho manda-te os seus cumprimentos!', 'Então é esse Zé Povinho que quer o tesouro...', 'É o meu patrão, e não desiste enquanto não tiver o tesouro da moura.'), 'bandido')) sinais.bandido = true; fechaCena();
  }
  async function encontraBandido2() {
    await abreCena(3); // virado para o beco: o portão fica atrás dele
    const diz = (t, o) => Cena.fala('Bandido', t, { busto: Evento.bustoBandido2, ...o });
    if (novo('portao')) await antesDoDuelo(diz, 'Tu aí, anda cá!', 'bandido2');
    if (await duela('portao', diz, [1, 1], despede(diz, 'És mais forte do que eu pensava! O portão atrás de mim dá para a travessa. É lá que mora o patrão.', '', 'Manda-nos a nós atrás do tesouro porque não consegue sair de lá. Nem ele sabe porquê.'), 'bandido2')) sinais.portao = true; fechaCena();
  }
  // O terceiro está em T20, logo a seguir ao portão, com o terceiro duelo da mesma etapa. Vencido, vai-se de vez, como os outros dois; quem vende cartas é a taberneira
  const BANDIDO3 = { x: 8, y: 43 };
  async function encontraBandido3() {
    await abreCena(eu.dir);
    const diz = (t, o) => Cena.fala('Bandido', t, { busto: Evento.bustoBandido3, ...o });
    if (novo('bandido3')) { await Cena.fala('', 'Uma mão pousa sobre o teu ombro subitamente.', { segue: true }); await Cena.espera(700); }
    if (novo('bandido3')) await antesDoDuelo(diz, 'Encontrei o famoso craque das cartas. Conheço alguém que te quer ver, mas primeiro passas por mim!', 'bandido3');
    if (await duela('bandido3', diz, [1, 2], despede(diz, 'Afinal tens a fama e o proveito! Podes abrir esta porta já aqui à direita. Mas se fosse a ti arranjava cartas melhores na taberna antes de continuar.', '', 'A porta é a da casa do Zé Povinho. Ele vai jogar contigo pelo tesouro. Se lhe ganhares, levas a carta dele, que também tem dono.'), 'bandido3')) sinais.bandido3 = true; fechaCena();
  }
  // A taberneira vende cartas na taberna (V door 7), desde o começo e para sempre (Cena.loja, a Loja do jogo), joga partidas rápidas (Cena.partida: o "Praticar" do jogo, sem cartas a ganhar; as casas minadas só depois de o Zé Povinho as ensinar, os números iguais ainda não) e conversa. No fim de cada coisa volta a perguntar, até se sair. Só se joga já com cartas, que é o cão quem as traz
  async function encontraTaberneira() {
    const diz = (t, o) => Cena.fala('Taberneira', t, { busto: Evento.bustoTaberneira, ...o }), ha = ['Comprar', ...(sinais.cao ? ['Partida rápida'] : [])];
    for (let t = 'Olá! Aqui na taberna vendem-se cartas, e também se joga. O que vai ser?'; ;) {
      const r = await conversa(diz, t, ha, ['Sair'], 'taberneira', momento());
      if (r >= ha.length) return;
      await Cena.cala();
      if (r === 0) { await Cena.loja(); t = 'Queres ver mais alguma?'; continue; }
      const fim = await Cena.partida({ minas: sinais.povinho, iguais: false }); if (fim) guarda();
      t = { win: 'Ganhaste-me bem. Queres outra?', loss: 'Ganhei-te a lavar copos com a outra mão. Queres tentar outra vez?', draw: 'Empate. Assim ninguém paga a rodada. Jogamos outra?' }[fim] || 'Fica para outra vez. O que vai ser?';
    }
  }
  // O chefe da etapa, o Zé Povinho, está dentro da casa pobre (T door 2), por trás da porta que o terceiro Bandido mostra. É o quarto duelo da etapa, com a mão e a carta dele, e o primeiro com casas minadas:
  // antes, a página das Regras que as explica é obrigatória. A fala da derrota é a do jogo (campanha.ts), sem a última frase. Fica em casa: a quem lá volta pede a desforra, que se pode recusar
  async function encontraPovinho() {
    const diz = (t, o) => Cena.fala('Zé Povinho', t, { busto: Evento.bustoPovinho, ...o });
    if (novo('povinho')) {
      await Cena.fala('', 'Uma figura imponente olha-te nos olhos...');
      await diz('Desta vez apanhei-te.');
      await diz('Fui eu que mandei aqueles três bandidos buscar-te o tesouro da moura. Falharam todos. Agora trato eu disto.');
      await diz('Esta gente trabalha a vida toda e não tem nada. Esse tesouro dava para ajudar a travessa inteira.');
      await diz('Se eu ganhar, o tesouro fica cá, para todos. Se ganhares tu, levas a minha carta.');
      await antesDoDuelo(diz, 'E agora acabaram-se os jogos limpos. Cuidado onde pousas as cartas, que esta mesa tem casas minadas.', 'povinho');
      await Cena.afasta(); await Cena.regras(['minas'], true);
    }
    if (await duela('povinho', diz, [1, 3, undefined, true], async () => {
      const primeira = !sinais.povinho;
      await diz('Pronto, deitaste-me abaixo. Mas amanhã já estou de pé outra vez, como sempre.');
      if (primeira) await diz('Ganhaste bem. O tesouro fica contigo, e a minha carta também.');
      if (primeira) await diz('Espera... Sem ela, já sinto as pernas leves! Então era a carta que não me deixava sair da travessa. E eu sem saber!');
      if (primeira) await diz('Fico a dever-te essa. Vai ter comigo ao portão do fundo da travessa. Tenho a chave, e abro-te o caminho para o resto das cartas.');
      await Cena.sai(); if (primeira) await Cena.fala('', 'Mais uma carta para o baralho. Quantas faltarão?'); await Cena.cala();
    }, 'povinho', 'Eu nunca me vou abaixo. Quero a desforra!')) sinais.povinho = true;
  }
  // A Padeira está na padaria do largo (T door 7), e só lá vai quem quer. Joga com a força do Zé Povinho (o mesmo duelo, 1, 3) e uma mão das mesmas estrelas que as outras quatro dele (3, 3, 3 e 2), mais a sua carta, que é o prémio e só assim se ganha (GUARDADAS, em loja.ts). Sem casas minadas: pode-se lá ir antes de ele as explicar
  const MAO_DA_PADEIRA = ['padeira', 'batalha', 'cavalo', 'traje', 'bolorei'];
  async function encontraPadeira() {
    const diz = (t, o) => Cena.fala('Padeira', t, { busto: Evento.bustoPadeira, ...o });
    const primeira = !sinais.padeira, tinha = !!Cena.estado().colecao.padeira; // tinha: num jogo antigo já se podia ter comprado a carta dela
    if (novo('padeira')) {
      await Cena.fala('', 'Cheira a pão acabado de cozer. A tua barriga ronca.');
      await Cena.fala('', 'Não está ninguém a ver. Estendes a mão para o pão maior...');
      await diz('Tira já a mão do meu pão!', { sinal: '!' });
      await diz('Os últimos que cá entraram sem pedir eram sete, e esconderam-se dentro do forno. Tu, ao menos, tiveste a coragem de vir pela porta.');
      await antesDoDuelo(diz, 'Queres pão? Então joga por ele. Se ganhares, levas o maior. Se perderes, limpas-me o forno. Por dentro!', 'padeira');
    }
    if (await duela('padeira', diz, [1, 3, 'padeira', false, MAO_DA_PADEIRA], async () => {
      await diz('Ganhaste-me à minha própria mesa! Pronto, leva lá o pão, que o mereceste.');
      if (primeira && !tinha) await diz('E leva também a minha carta. Mas olha que essa não se come!');
      await Cena.sai(); if (primeira) await Cena.fala('', 'O pão ainda está quente. Não vai chegar inteiro à porta.'); await Cena.cala();
    }, 'padeira', 'Já com fome outra vez? O pão continua a não ser de graça. Queres desafiar-me de novo?')) sinais.padeira = true;
  }
  // Vencido, espera-se por ele no portão de oeste, em T1: abre-o, e dali vai-se para a floresta, que é outra página (floresta.html). Ao fim dela é ele quem traz o jogador de volta, de olhos tapados, para não ver o atalho
  const dizPovinho = (t, o) => Cena.fala('Zé Povinho', t, { busto: Evento.bustoPovinho, ...o });
  async function encontraOeste() {
    await abreCena(OESTE[2]);
    await Cena.fala('', 'O Zé Povinho vem pela rua fora, com uma chave na mão.', { segue: true }); await Cena.espera(900);
    await dizPovinho('Cá estás tu. Este portão dá para a floresta. Está fechado desde que as árvores começaram a rir sozinhas.');
    await conversa(dizPovinho, 'Na floresta há mais gente presa a uma carta, como eu estava. Vai andando, que eu depois vou lá buscar-te.', ['Continuar'], [], 'povinho', 'oeste');
    Sons.toca('trancada'); await Cena.sai(); await Cena.fala('', 'O portão está aberto.'); await Cena.cala();
    sinais.oeste = true; fechaCena(); // o Poeta já não passa aqui (utilizador, 29/12/2026)
  }
  const vaiFloresta = () => vaiFora(OESTE, 'floresta'), vaiPorto = () => vaiFora(PORTO, 'porto'); // cada um é outra página do mesmo jogo, e volta-se de lá pelo mesmo portão
  async function vaiFora(portao, onde) {
    cena = true; anim = null; larga(); Sons.toca('portao');
    if (P3) { comeca({ dur: 1e6, portao: portao + '' }); await Cena.espera(P3.TEMPO.escuro - 600); escurece(); await Cena.espera(700); } // abrem-se as portas e só depois escurece (0.6 s); dur: não acaba, que vem aí a outra página
    else { escurece(); await Cena.espera(1200); }
    if (!window.Guarda) return location.reload();
    Guarda.vai(onde + '.html', { eu, sinais, ouvidas, cena: Cena.estado(), floresta: salvo?.floresta, porto: salvo?.porto, castelo: salvo?.castelo, biblioteca: salvo?.biblioteca, cais: salvo?.cais, mapa, onde, [onde]: { ...salvo?.[onde], eu: null } }, onde); // eu: null = começa-se lá à entrada
  }
  const escurece = () => { const n = document.getElementById('negro'); n.style.transition = 'opacity .6s'; n.classList.remove('abre'); };
  async function chegaPovinho() { // de volta à travessa, pela mão dele. Só quando ele se vai é que para de chover e se faz meio-dia
    secou = Infinity;
    await dizPovinho('Pronto, já podes tirar o lenço. Estás outra vez na travessa.');
    await dizPovinho('Olha, o guarda das docas anda a perguntar por ti. É o portão ao fundo da viela, onde isto tudo começou.');
    await dizPovinho('É nas docas que estão os navegadores. As próximas cartas com dono são as deles.');
    await dizPovinho('E se alguém perguntar, eu não te mostrei atalho nenhum.'); await Cena.sai(); secou = agora;
  }
  // o livro do mapa (livro.js): na cidade muda-se de sítio sem sair da página
  if (window.Livro && window.Cena && window.Guarda) Livro.prepara({
    aqui: () => ['viela', 'esgoto', 'travessa'][SITIOS.indexOf(sitio(eu.y))], acabou: () => !!salvo?.cais?.adamastor, marca(m) { mapa = m; }, temCartas: () => sinais.cao, // antes do cão, o livro só tem o mapa (utilizador)
    aoChegar: (nome) => nome === 'viela' && (async () => { await Cena.fala('', 'É a tua primeira vez nas vielas desta cidade. Tens a sensação de que algo estranho se passa aqui...'); await Cena.cala(); }),
    estado: () => ({ eu, sinais, ouvidas, cena: Cena.estado(), floresta: salvo?.floresta, porto: salvo?.porto, castelo: salvo?.castelo, biblioteca: salvo?.biblioteca, cais: salvo?.cais, mapa }),
    livre: () => !cena && (!anim || !!anim.fim),
    ocupa(sim) { if (!sim) { if (porVir) { porVir = false; if (acontece()) return; } return fechaCena(); } cena = true; /* com alguém à espera não se guarda, como em qualquer cena: ao abrir o jogo já se estava do outro lado dele */ anim = null; larga(); ajuda.hidden = true; document.body.classList.add('cena'); },
    leva(nome) {
      const p = Livro.CHEGADA[nome]; if (!['viela', 'esgoto', 'travessa'].includes(nome)) return false;
      antes = null; Object.assign(eu, p); suja = true; if (sinais.moura && !sinais.manha && nome !== 'esgoto') { sinais.manha = true; saiu = agora; } return true; // sai-se do esgoto: amanhece, como pela porta
    },
  });
  // ---------- casas onde se entra ----------
  // Uma imagem parada, vista da porta (casa.cjs); não se anda lá dentro. V door 2 = família, V door 3 = abastada, sem baú; V door 7 (V16) = taberna, com a taberneira, que vende cartas (quem); T door 2 (ao lado do terceiro Bandido) = pobre, com o Zé Povinho (quem); T door 4 = casa das flores, sem baú; T door 5 = armazém, com baú; T door 7 = padaria, com a Padeira (quem); T door 8 = olaria, sem baú; V door 9 (V11, no beco) = abandonada, com um baú de BAU_CASA escudos: quem o acha vê o saldo antes da Moura, e as vitórias passam logo a dar escudos
  const BAU_CASA = 100, CASAS = { '2,1,0': { nome: 'familia', diz: 'Uma casa de família. O lume está aceso.' }, '4,1,0': { nome: 'abastada', diz: 'Uma casa de gente com posses.' }, '9,5,0': { nome: 'taberna', quem: encontraTaberneira, som: { taberna: 0.35 } }, '4,5,2': { nome: 'abandonada', bau: 'bauCasa', diz: 'Uma casa abandonada' }, '7,43,0': { nome: 'pobre', quem: encontraPovinho }, '5,44,1': { nome: 'flores', diz: 'Uma casa cheia de flores.', soManha: true }, '4,45,2': { nome: 'armazem', bau: 'bauArmazem', diz: 'Um armazém', soManha: true }, '2,41,0': { nome: 'padaria', quem: encontraPadeira, soManha: true }, '2,45,2': { nome: 'olaria', diz: 'Uma olaria. Há loiça a secar.', soManha: true } }; // som = o que se ouve lá dentro e a sua força (ambiente-taberna.js); uma casa nova entra também em ABREM, para se ver a porta abrir; bau = o sinal de já o ter aberto; soManha = só há a imagem de manhã, que à travessa só se chega depois de amanhecer
  const casaAberta = (q) => window.Cena && CASAS[q + ''];
  // cada sala de noite e de manhã (soManha: só de manhã); a que tem baú, também com ele aberto e vazio
  const quarto = document.createElement('div'), retratos = {}; quarto.id = 'casa';
  if (window.Cena) { for (const { nome, bau, soManha } of Object.values(CASAS)) for (const n of ['', '-manha', ...(bau ? ['-aberta', '-manha-aberta'] : [])]) if (!soManha || n.startsWith('-manha')) { const i = retratos[nome + n] = new Image(); i.alt = ''; i.src = `casa-${nome}${n}.jpg`; } document.body.append(quarto); } // as páginas de experiências não têm encontros nem o corredores.css
  const mostraSala = (casa) => quarto.replaceChildren(retratos[casa.nome + (sinais.manha || casa.soManha ? '-manha' : '') + (casa.bau && sinais[casa.bau] ? '-aberta' : '')]);
  // regra (utilizador): em qualquer casa, o que toca lá fora continua a ouvir-se, abafado e ao longe (Sons.abafa, em sons.js)
  let somDaCasa = null; // o da casa onde se está; cala-se durante um duelo (quadro)
  async function entraCasa(casa) {
    const q = [eu.x, eu.y, eu.dir] + '', T = tempoDe(q); await abreCena(eu.dir); Sons.toca('porta');
    if (T) { comeca({ dur: 1e6, portao: q }); await Cena.espera(T.anda); pisa(eu.y); await Cena.espera(T.escuro - T.anda); quarto.style.transition = 'none'; } // abre-se a porta e anda-se até ao escuro; a sala tapa então a rua de uma vez
    else pisa(eu.y);
    mostraSala(casa); Sons.abafa(true); Sons.sala(somDaCasa = casa.som || null); quarto.classList.add('dentro');
    if (T) { void quarto.offsetWidth; quarto.style.transition = ''; anim = null; suja = true; } else await Cena.espera(400);
    quarto.classList.add('aberta'); await Cena.espera(800); // primeiro preto, depois a sala
    if (casa.quem) await casa.quem();
    else if (!casa.bau) await Cena.fala('', casa.diz, { escolhas: ['Sair'] });
    else if (sinais[casa.bau]) await Cena.fala('', casa.diz + '. O baú está vazio.', { escolhas: ['Sair'] });
    else {
      await Cena.fala('', casa.diz + '...');
      quarto.classList.add('perto'); Cena.mostraBau(); // o baú de perto, com a sala desfocada por trás
      if ((await Cena.fala('', 'Há um baú debaixo da janela.', { escolhas: ['Abrir', 'Sair'] })) === 0) {
        sinais[casa.bau] = true; await Cena.abreBau(BAU_CASA);
        mostraSala(casa); await Cena.cala(); quarto.classList.remove('perto'); await Cena.espera(1500); // a sala outra vez nítida, já com o baú aberto e vazio
      }
    }
    await Cena.cala(); quarto.classList.remove('aberta', 'perto'); await Cena.espera(400);
    eu.dir = (eu.dir + 2) % 4; suja = true; Sons.abafa(false); Sons.sala(somDaCasa = null); pisa(eu.y); Sons.toca('porta'); // sai-se de costas para a porta
    quarto.classList.remove('dentro'); await Cena.espera(400); fechaCena();
  }
  // o que acontece sozinho ao chegar a uma casa: só o que tapa o caminho. Os baús e as desforras são com a lente (alvo)
  function acontece() {
    const em = (x, y) => eu.x === x && eu.y === y;
    if (!sinais.cao && em(CAO.x, CAO.y)) encontraCao();
    else if (em(GUARDA.x, GUARDA.y - 1) && !sinais.passa && (!sinais.guarda || sinais.chave)) encontraGuarda();
    else if (em(PESSOA.x, PESSOA.y) && sinais.guarda && !sinais.chave) encontraPessoa();
    else if (!window.Cena) return false;
    else if (!sinais.dorminhoco && em(DORMINHOCO.x, DORMINHOCO.y)) encontraDorminhoco();
    else if (!sinais.segundo && em(SEGUNDO.x, SEGUNDO.y)) encontraSegundo();
    else if (sinais.manha && !sinais.bandido && em(GUARDA.x, GUARDA.y - 1)) encontraBandido();
    else if (sinais.bandido && !sinais.portao && em(PESSOA.x, PESSOA.y)) encontraBandido2();
    else if (sinais.portao && !sinais.bandido3 && em(BANDIDO3.x, BANDIDO3.y)) encontraBandido3();
    else if (sinais.povinho && !sinais.oeste && em(OESTE[0], OESTE[1])) encontraOeste();
    else if (sinais.moura) return false; // vencida a Moura, ela e o morto-vivo desaparecem de vez: só ficam os guardas
    else if (!sinais.morto && em(MORTO.x, MORTO.y)) encontraMorto();
    else if (em(MOURA.x, MOURA.y)) encontraMoura();
    else return false;
    return true;
  }

  // ---------- bússola ----------
  // no canto onde esteve o mapa; é a mesma em todos os mapas (bussola.js)
  // NORTE: para quem joga, o norte é sempre o lado para onde se olha ao começar (o este de DIR e de mapa.html), em todos os sítios
  const NORTE = 1, poeBussola = window.Bussola?.(NORTE);
  // que horas são num sítio: 0 = noite, 1 = manhã; pelo meio, amanhece. No esgoto não há horas
  let saiu = null, eraHora = 0; // saiu: quando se saiu do esgoto com a Moura vencida; sem isso (dev.js, manha-luz.html) a manhã está logo feita
  const hora = (S) => { if (!sinais.manha || S === SITIOS[1]) return 0; const t = saiu === null ? 1 : Math.max(0, Math.min(1, (agora - saiu - AMANHECE.espera) / AMANHECE.dura)); return t * t * (3 - 2 * t); };
  // e quanto já é meio-dia: 0 = manhã de chuva, 1 = meio-dia. secou: quando começou a mudar; Infinity = o Zé Povinho ainda está a falar; null = já mudou há muito. trouxe: ele já foi buscar o jogador à floresta (floresta.js)
  let secou = salvo?.chegou === 'guiado' ? Infinity : null, eraDia = 0;
  const meioDia = (S) => { if (!sinais.cabra || salvo?.floresta?.trouxe === false || !hora(S)) return 0; const t = secou === null ? 1 : Math.max(0, Math.min(1, (agora - secou) / MEIO_DIA.dura)); return t * t * (3 - 2 * t); };
  function aEstaHora(S, m) { // o sítio com a luz dessa hora
    if (!m) return S;
    const M = luzDaManha(), d = meioDia(S), para = (a, b, q) => a.map((v, i) => mede(v, b[i], q)), entre = (a, b, c) => para(a, para(b, c, d), m);
    return { ...S, amb: entre(S.amb, M.amb, MEIO_DIA.amb), lua: entre(S.lua || [0, 0, 0], M.lua, MEIO_DIA.lua), astro: entre(LUAR, M.astro, MEIO_DIA.astro), forca: mede(S.forca, M.forca, m) };
  }
  const LUAR = [-0.55, 0.5, 0.65]; // de onde vem o luar
  // Os vultos (utilizador, 29/12/2026): ao longe, os guardas e os Bandidos são a figura do utilizador, a mesma da floresta, do porto e do castelo (vulto-longe.js, já com a força dela). Só vista: não tapam o caminho.
  // Desfazem-se ao chegar perto (foge: a partir de que distância dos olhos, e ao longo de quanto) e assim que começa a conversa, que já mostra quem é. ha = quando lá estão: as mesmas condições de 'acontece'. y: no esgoto, à flor da água
  const VULTOS = !window.Cena || !img.inimigo ? [] : [
    { x: GUARDA.x + 0.5, z: GUARDA.y + 0.5, ha: () => !sinais.passa },
    { x: PORTO[0] + 0.16, z: PORTO[1] + 0.5, foge: [0.45, 0.4], ha: () => !sinais.porto }, // encostado ao portão do porto
    { x: DORMINHOCO.x + 0.5, z: DORMINHOCO.y + 0.5, y: -0.045, ha: () => true }, { x: SEGUNDO.x + 0.5, z: SEGUNDO.y + 0.5, y: -0.045, ha: () => true }, // ficam depois de vencidos: há desforra
    { x: GUARDA.x + 0.5, z: GUARDA.y - 0.5, ha: () => sinais.manha && !sinais.bandido },
    { x: PESSOA.x + 0.5, z: PESSOA.y + 0.5, ha: () => sinais.bandido && !sinais.portao },
    { x: BANDIDO3.x - 0.5, z: BANDIDO3.y + 0.5, ha: () => sinais.portao && !sinais.bandido3 }, // um passo à frente da casa dele: é nela que se sai do portão, e lá dentro nunca se via
  ];
  const VULTO = { alto: 0.5, foge: [0.45, 0.5], luz: 0.65, some: 300 }; // alto: da figura; luz: a que têm de noite e no esgoto (de manhã, 1), senão mal se viam; some: ms que levam a sumir-se quando começa a conversa
  if (VULTOS.length) tex.vulto = textura(tela(256, 512, (c) => c.drawImage(img.inimigo, 128 - img.inimigo.width / 2, 512 - img.inimigo.height)));
  let antesVultos = 0;
  function pintaVultos(S, m, ox, oz) {
    const passou = Math.max(0, agora - antesVultos) / VULTO.some, H = VULTO.alto * 512 / 480; antesVultos = agora; // 480: altura da figura na imagem
    const vao = [];
    for (const p of VULTOS) {
      if (sitio(p.z) !== S || !p.ha()) { p.ve = 0; continue; }
      const X = p.x - ox, Z = p.z - oz, l = Math.hypot(X, Z) || 1, [de, em] = p.foge || VULTO.foge, quer = cena && Math.hypot(p.x - eu.x - 0.5, p.z - eu.y - 0.5) < 1.6 ? 0 : 1;
      p.ve = quer ? Math.min(1, (p.ve || 0) + passou) : Math.max(0, (p.ve || 0) - passou); if (p.ve !== quer) suja = true;
      const forca = p.ve * Math.max(0, Math.min(1, (l - de) / em)); if (forca > 0) vao.push({ p, l, forca, rx: (-Z / l) * H / 4, rz: (X / l) * H / 4 });
    }
    if (!vao.length) return;
    vao.sort((a, b) => b.l - a.l); // primeiro o mais longe
    usa(movel); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(vao.flatMap(({ p, rx, rz }) => [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]].flatMap(([s, t]) => [p.x + rx * s, (p.y || 0) + H * t, p.z + rz * s, (s + 1) / 2, 1 - t, 1, 1, 1]))), gl.DYNAMIC_DRAW);
    const v = luz ? mede(VULTO.luz, 1, m) : 1; gl.uniform1f(U.acesas, 0); gl.uniform1f(U.ar, S.ar); gl.uniform3f(U.amb, v, v, v); gl.bindTexture(gl.TEXTURE_2D, tex.vulto); gl.enable(gl.BLEND); gl.depthMask(false);
    vao.forEach(({ forca }, i) => { gl.uniform1f(U.desfaz, 1 - forca); gl.drawArrays(gl.TRIANGLES, i * 6, 6); });
    gl.uniform1f(U.desfaz, 0); gl.depthMask(true); gl.disable(gl.BLEND); usa(fixo);
  }
  function desenha() {
    const dpr = Math.min(nitidez, devicePixelRatio || 1), w = Math.max(1, Math.round(cv.clientWidth * dpr)), h = Math.max(1, Math.round(cv.clientHeight * dpr)), S = sitio(eu.y), k = SITIOS.indexOf(S);
    const m = hora(S), d = meioDia(S), C = aEstaHora(S, m), acesa = luz && m < 1; // C: a luz do sítio a esta hora; acesa: há lanternas e janelas com luz
    if (m !== eraHora || d !== eraDia) { eraHora = m; eraDia = d; suja = true; }
    if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; suja = true; }
    const ja = calou === null ? 0 : Math.max(0, Math.min(1, (agora - calou - 2000) / 2000)); if (ja !== sereno) { sereno = ja; suja = true; }
    if (!suja && calmo.matches) return; // as nuvens, a água e as chamas mexem sempre
    suja = false; if (window.Chuva) Chuva.chao(agora, m, S, k !== 1, calmo.matches, d);
    let a = (eu.dir * Math.PI) / 2, px = eu.x + 0.5, pz = eu.y + 0.5, rec = RECUO, alto = OLHO, claro = 1, aberta = 0;
    if (anim) {
      const t = Math.max(0, Math.min(1, (agora - anim.t0) / anim.dur));
      if (anim.gira) a += (anim.gira * t * Math.PI) / 2;
      if ('x' in anim) { px += (anim.x - eu.x) * t; pz += (anim.y - eu.y) * t; alto += Math.sin(t * Math.PI) * 0.008; }
      if (anim.bate) rec -= Math.sin(t * Math.PI) * (anim.bate > 0 ? 0.06 : 0.03); // de costas também se é empurrado para a frente: mais para trás, a vista entrava no que está na parede
      if (anim.portao) { const ms = agora - anim.t0, p = P3.passa(ms, tempoDe(anim.portao)); if (anim.trocou) claro = Math.max(0, Math.min(1, (ms - anim.meio) / (anim.dur - anim.meio))); else { claro = p.claro; aberta = p.aberta; rec -= 0.7 * p.anda; } }
      else if (anim.porta) { claro = Math.abs(1 - 2 * t); if (!anim.trocou) rec -= t * 0.7; }
    }
    poeBussola?.(a);
    const dx = Math.sin(a), dz = -Math.cos(a), asp = w / h, tv = Math.min(Math.max(0.56, 0.6 / asp), 1.35 / Math.min(asp, 2.4));
    gl.viewport(0, 0, w, h); const nivel = S.nivel ?? 1, amb = luz ? C.amb.map((v) => v * nivel) : [1, 1, 1], nevoa = S.nevoa.map((v, i) => v * amb[i]); gl.clearColor(...nevoa.map((v) => v * claro), 1); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform4f(U.rodar, dx, dz, -dz, dx); gl.uniform2f(U.lente, 1 / (tv * asp), 1 / tv); gl.uniform1f(U.claro, claro); gl.uniform3fv(U.nevoa, nevoa); gl.uniform3fv(U.amb, amb); gl.uniform1f(U.acesas, 0); gl.uniform2f(U.corre, 0, 0);
    // efeitos (tecla E): chão molhado, luz das janelas na calçada, cor e cantos escuros. O que se soma à imagem não leva cor outra vez
    const cores = (sim, borda = true) => { gl.uniform1f(U.tom, efeitos && sim ? (k === 1 ? 0.5 : 1) : 0); gl.uniform1f(U.borda, efeitos && borda ? S.borda ?? 0.22 : 0); }, molha = (v) => gl.uniform1f(U.molha, efeitos ? v : 0);
    gl.uniform2f(U.ecra, w, h); cores(true); molha(0);
    const lote = (n, t) => { if (!lotes[n]) return; gl.bindTexture(gl.TEXTURE_2D, tex[t]); gl.drawArrays(gl.TRIANGLES, ...lotes[n]); };
    if (k !== 1) { gl.disable(gl.DEPTH_TEST); gl.uniform1f(U.ar, 0); gl.uniform3f(U.olho, 0, 0, 0); gl.uniform2f(U.corre, calmo.matches ? 0 : (agora / 300000) % 1, 0); if (m) gl.uniform3fv(U.amb, amb.map((v, i) => (luz ? mede(S.amb[i], 1, m) : v))); lote('ceu', 'ceu');
      if (m) { gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, MANHA.ceu * m * (1 - d)); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); lote('ceu', 'ceuManha'); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.BLEND); gl.uniform3fv(U.amb, amb); }
       gl.uniform2f(U.corre, 0, 0); /* nuvens: meia volta ao céu em 5 minutos */ gl.enable(gl.DEPTH_TEST); }
    const ox = px - dx * rec, oz = pz - dz * rec;
    gl.uniform1f(U.ar, S.ar); gl.uniform3f(U.olho, ox, alto, oz); gl.uniform3fv(U.lua, C.lua || [0, 0, 0]); gl.uniform3fv(U.astro, C.astro || LUAR);
    const q = k === 1 ? sereno : 0, forcas = S.forcas.map((v) => mede(v, S.fria || 0, q)), alcances = S.lanternas.map((l) => (l[5] === 1 ? mede(S.alcance ?? 1, 1, q) : 1));
    const rubro = S.lanternas.map((l) => (l[5] === 1 ? mede(S.vermelho ?? 1, 1, q) : 1)), tintas = S.tintas.map((c) => c.map((v, j) => mede(v, S.frio[j], q))), vidros = tintas.map((c) => c.map((v) => v ** 1.5));
    tintas.forEach(([r, g, b], i) => { tintas[i] = [r, g / Math.max(1, rubro[i]), b / Math.max(1, rubro[i])]; }); // mais forte só no vermelho, para não ficar cor de laranja
    const chama = S.focos.map((f, i) => (acesa ? (1 - m) * nivel * rubro[i] * (1 + (calmo.matches ? 0 : 0.04 * Math.sin(agora / 130 + i * 2) + 0.03 * Math.sin(agora / 53 + i * 5))) : 0));
    const daRua = S.raios.length > 0, acesas = luz ? (daRua ? 2 : 1) : 0;
    // só vão as luzes que chegam ao que se vê: cada uma alcança 3.2 vezes o seu alcance; as outras só gastavam tempo
    const T = tv * asp, chega = ([x, , z, , , , , longe]) => { const f = (x - ox) * dx + (z - oz) * dz, l = Math.abs((z - oz) * dx - (x - ox) * dz); return f > -3.2 * longe && l < f * T + 3.2 * longe * Math.hypot(1, T); };
    const vao = [...S.raios.map((f, i) => [...f, 1, 0.74 * nivel, 0.81 * nivel, 0.85 * nivel, 1, i]), ...S.focos.map((f, i) => [...f, daRua ? 2 + forcas[i] * chama[i] : S.forca * chama[i], ...tintas[i], alcances[i], S.raios.length + i]).filter((f, i) => !daRua || forcas[i] > 0)].filter(chega); // uma lanterna apagada não gasta lugar
    if (vao.length > 12) { const falta = (f) => Math.hypot(f[0] - ox, f[2] - oz) - 3.2 * f[7]; vao.sort((a, b) => falta(a) - falta(b)); } // cabem 12: fica de fora a que está mais longe de chegar aqui
    const doze = [...Array(12).keys()]; gl.uniform4fv(U.luzes, doze.flatMap((i) => (vao[i] || [0, 0, 0, 0]).slice(0, 4))); gl.uniform4fv(U.tintas, doze.flatMap((i) => (vao[i] ? vao[i].slice(4, 8) : [0, 0, 0, 1]))); gl.uniform2fv(U.lugares, doze.flatMap((i) => (vao[i] ? [(vao[i][8] >> 2) * S.faixa, vao[i][8] % 4] : [0, 0]))); gl.uniform1f(U.faixa, S.faixa); /* o último número de cada luz diz onde está a sombra dela */ gl.uniform1f(U.acesas, acesas);
    gl.uniform2f(U.canto, 0, S.z); gl.uniform2f(U.lados, S.mapa[0].length, S.mapa.length); gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, S.planta); gl.activeTexture(gl.TEXTURE4); gl.bindTexture(gl.TEXTURE_2D, S.sombras); gl.activeTexture(gl.TEXTURE0);
    comRelevo('chao'); gl.uniform3fv(U.amb, amb.map((v) => v * (luz ? mede(1.25, 1, m) : 1))); molha(mede(1, MANHA.molha * (1 - d), m)); lote(k + '|calcada', 'calcada'); molha(0); gl.uniform3fv(U.amb, amb); comRelevo(); // 1.25: de noite a calçada continua clara
    for (const n of ['pedra', 'reboco', 'muralha', 'madeira', 'telhado']) { molha(k === 1 && n === 'pedra' ? 0.8 : 0); lote(k + '|' + n, n); } molha(0);
    gl.enable(gl.BLEND); gl.enable(gl.POLYGON_OFFSET_FILL); gl.depthMask(false); molha(k === 1 ? 0.8 : 0); for (const n in bolor.folhas) if (tex[n]) lote(k + '|' + n, n); molha(0); gl.depthMask(true); gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.BLEND); // bolor, com a luz da parede de baixo
    if (k === 1) { // água: primeiro as correntes inteiras, depois as que se desfazem nelas
      gl.uniform2f(U.corre, calmo.matches ? 0 : -((agora / 7500) % 1), 0); gl.uniform1f(U.rio, 1); gl.uniform1f(U.tempo, calmo.matches ? 0 : (agora / 1000) % (20 * Math.PI)); gl.uniform1f(U.corrida, calmo.matches ? 0 : (agora / 6000) * VELOZ); molha(1); // 20 pi: todas as ondas dão voltas inteiras
      lote('1|agua', 'rede'); gl.enable(gl.BLEND); gl.enable(gl.POLYGON_OFFSET_FILL); lote('1|agua2', 'rede'); gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.BLEND);
      molha(0); gl.uniform1f(U.rio, 0); gl.uniform2f(U.corre, 0, 0);
    }
    const vista = contornos && { olho: [ox, alto, oz], rodar: [dx, dz, -dz, dx], lente: [1 / (tv * asp), 1 / tv], nevoa, ar: S.ar, perto: 1.2, claro }; // para o contorno a tinta das peças (contorno.js)
    for (const p of portoes) if (p.k === k) { // os portões. A luz de uma porta a abrir é a que tinha fechada
      const abre = aberta > 0 && anim.portao === p.id ? aberta : 0; lote(p.corpo, 'portao3'); if (abre) lote(p.alem, 'portao3');
      const vistas = p.folhas.map((f) => (abre ? P3.vista(f, abre, [ox, alto, oz], dx, dz) : { olho: [ox, alto, oz], rodar: [dx, dz, -dz, dx] }));
      p.folhas.forEach((f, i) => { gl.uniform3fv(U.olho, vistas[i].olho); gl.uniform4fv(U.rodar, vistas[i].rodar); lote(f.lote, 'portao3'); }); gl.uniform3f(U.olho, ox, alto, oz); gl.uniform4f(U.rodar, dx, dz, -dz, dx);
      if (vista) { Tinta?.risca([p.risco], vista); p.folhas.forEach((f, i) => Tinta?.risca([f.risco], { ...vista, ...vistas[i] })); }
    }
    if (window.Aderecos && k !== 1) Aderecos.pinta(ox, alto, oz, relevo && !!podeRelevo, vista); // aderecos.js: barris, caixotes, plantas; a tabuleta da taberna tem relevo
    if (window.Praca && k === 2) Praca.pinta(vista); // a fonte e as árvores
    if (window.Aderecos && k === 1) { gl.uniform3fv(U.amb, amb.map((v) => v * (luz ? 2.5 : 1))); Aderecos.pintaBaus(BAUS.map((b) => sinais[b.sinal]), vista); gl.uniform3fv(U.amb, amb); } // os baús dos becos; 2.5: a frente deles fica de costas para as lanternas do fundo
    gl.enable(gl.POLYGON_OFFSET_FILL); gl.uniform1f(U.acesas, 0); gl.uniform3fv(U.amb, [0.8, 0.95, 1.05].map((v) => v * (luz ? nivel : 1))); lote(k + '|grade', 'grade'); gl.uniform1f(U.acesas, acesas); gl.uniform3fv(U.amb, amb); gl.enable(gl.BLEND);
    if (contornos) { gl.depthMask(false); gl.uniform1f(U.perto, PERTO); lote(k + '|tinta', 'tinta'); if (!S.semDobras) lote(k + '|dobras', 'tinta'); gl.uniform1f(U.perto, 0); gl.depthMask(true); }
    comRelevo('vaos'); for (const n of ['vaos', 'vaos_azul', 'vaos_verde', 'vaos_vermelha', 'vaos_cinza', 'vaos_escura']) lote(k + '|' + n, n); comRelevo('portao'); lote(k + '|portao', 'portao'); comRelevo(); gl.disable(gl.BLEND); gl.disable(gl.POLYGON_OFFSET_FILL);
    const p3 = aberta > 0 && portas3[anim.portao]; if (p3) { // uma porta a abrir: no sítio da madeira pintada abre-se o vão (a profundidade volta a zero) e desenha-se lá dentro
      gl.colorMask(false, false, false, false); gl.depthFunc(gl.ALWAYS); gl.depthRange(1, 1); lote(p3.boca, p3.tinta); gl.depthRange(0, 1); gl.depthFunc(gl.LEQUAL); gl.colorMask(true, true, true, true);
      gl.enable(gl.BLEND); gl.blendColor(0, 0, 0, Math.min(1, aberta * 2)); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); lote(p3.soleira, p3.tinta); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.BLEND); // o degrau passa aos poucos de madeira pintada a pedra
      lote(p3.escuro, p3.tinta); lote(anim.portao + '|chao', p3.chao);
      const v = P3.vista(p3, aberta, [ox, alto, oz], dx, dz); gl.uniform3fv(U.olho, v.olho); gl.uniform4fv(U.rodar, v.rodar); gl.uniform1f(U.claro, claro * (1 - 0.4 * aberta)); // lá dentro chega menos luz
      comRelevo('vaos'); if (relevo && podeRelevo) gl.uniform1f(U.fundo, 1e-4); lote(p3.folha, p3.tinta); comRelevo(); // quase sem fundo: só para ter a mesma sombra junto à pedra que a pintada
      gl.uniform3f(U.olho, ox, alto, oz); gl.uniform4f(U.rodar, dx, dz, -dz, dx); gl.uniform1f(U.claro, claro); if (vista) Tinta?.risca([p3.risco], { ...vista, ...v }, Math.min(1, aberta * 8));
    }
    if (acesa && lotes[k + '|vidros']) { // janelas acesas: o clarão soma-se à parede, os vidros têm luz própria
      gl.uniform1f(U.acesas, 0); gl.uniform3f(U.amb, 1 - m, 1 - m, 1 - m); gl.enable(gl.BLEND); gl.enable(gl.POLYGON_OFFSET_FILL); gl.depthMask(false);
      gl.uniform1f(U.ar, 0); if (efeitos) { cores(false, false); gl.blendFunc(gl.DST_COLOR, gl.ONE); lote(k + '|poca', 'halo'); } // multiplica: acende as pedras em vez de as tapar
      cores(false); gl.blendFunc(gl.ONE, gl.ONE); lote(k + '|brilho', 'halo'); cores(true); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      gl.uniform3f(U.amb, 1.1, 1.05, 1); gl.uniform1f(U.ar, S.ar); comRelevo('vaos'); if (m) { gl.blendColor(0, 0, 0, 1 - m); gl.blendFunc(gl.CONSTANT_ALPHA, gl.ONE_MINUS_CONSTANT_ALPHA); } lote(k + '|vidros', 'vidros'); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); comRelevo(); // ao amanhecer, os vidros apagam-se aos poucos
      gl.depthMask(true); gl.disable(gl.POLYGON_OFFSET_FILL); gl.disable(gl.BLEND);
    }
    // as lanternas têm luz própria; por fim o halo, a somar
    gl.uniform1f(U.acesas, 0); const vidro = !luz ? [0.5, 0.5, 0.55] : S.fria ? [1, 1, 1].map((v) => 1.45 * v * nivel) : [0.5, 0.5, 0.55].map((v) => mede(1.1, v, m)); vidros.forEach((c, i) => { gl.uniform3fv(U.amb, c.map((v, j) => (luz && S.lanternas[i][6] === 0 ? mede(amb[j], v * vidro[j], q) : v * vidro[j]))); /* força 0: vidro escuro até acender */ lote(k + '|lanterna' + i, 'lanterna'); });
    if (window.Praca && k === 2) { gl.uniform1f(U.acesas, acesas); gl.uniform3fv(U.amb, amb); Praca.depois(ox, oz, agora, calmo.matches); } // as copas e a água
    pintaVultos(S, m, ox, oz);
    if (acesa) {
      const v = [];
      // feixes por baixo das grades, também virados para quem olha; somem-se quando se está dentro deles
      S.raios.forEach(([x, y, z]) => {
        const X = x - ox, Z = z - oz, l = Math.hypot(X, Z) || 1, q = 0.42, rx = (-Z / l) * q, rz = (X / l) * q, f = Math.max(0, Math.min(1, (l - 0.35) / 0.6)) * Math.exp(-Math.max(0, l - 1.2) * S.ar) * nivel;
        for (const [s, t] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) v.push(x + rx * s, y * t, z + rz * s, (s + 1) / 2, 1 - t, f, f, f);
      });
      const feixes = v.length / 8;
      S.focos.forEach(([x, y, z], i) => {
        const X = x - ox, Z = z - oz, l = Math.hypot(X, Z), q = S.fria ? 0.2 * (forcas[i] / S.fria) ** 0.5 : 0.2, halo = tintas[i].map((c) => c ** 1.6), rx = (-Z / l) * q, rz = (X / l) * q, bx = x - (X / l) * 0.06, bz = z - (Z / l) * 0.06;
        for (const [s, t] of [[-1, -1], [1, -1], [1, 1], [-1, -1], [1, 1], [-1, 1]]) v.push(bx + rx * s, y + q * t, bz + rz * s, (s + 1) / 2, (1 - t) / 2, ...halo.map((c) => c * chama[i]));
      });
      usa(movel); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW); gl.uniform1f(U.ar, 0); gl.uniform3f(U.amb, 1, 1, 1); cores(false);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.depthMask(false); for (const [t, a, b] of [[tex.feixe, 0, feixes], [tex.halo, feixes, v.length / 8]]) if (b > a) { gl.bindTexture(gl.TEXTURE_2D, t); gl.drawArrays(gl.TRIANGLES, a, b - a); }
      gl.depthMask(true); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.disable(gl.BLEND); usa(fixo);
    }
    if (window.Chuva) Chuva.pinta(agora, m, k !== 1, calmo.matches, d);
    if (onde.data !== S.nome) onde.data = S.nome;
    const nome = ['Norte', 'Este', 'Sul', 'Oeste'][(eu.dir - NORTE + 4) % 4]; if (rumo.textContent !== nome) rumo.textContent = nome;
  }

  // ---------- a luz em quem fala ----------
  // As lanternas e as grades do sítio também caem na figura por cima da caixa de fala, seja ela qual for. Valores escolhidos em personagens-luz.html:
  // cor = quanto a luz a tinge (0 = nada); aro = quanto lhe acende a beira do lado de onde vem; minimo = o mais escura que pode ficar, para a cara se ler
  const FIGURA = { cor: 0.5, aro: 2, minimo: 0.6 }, PEITO = 0.42; // PEITO = altura a que a luz lhe chega
  // as contas do desenho (soma das luzes de cada ponto), feitas uma vez para quem fala, um nada à frente de quem joga. Devolve a luz da frente, a da beira e de que lado do ecrã esta vem
  function luzNaFigura() {
    if (!luz) return [1, 1, 1, 0, 0, 0, 0, 1];
    const S = aEstaHora(sitio(eu.y), hora(sitio(eu.y))), nivel = S.nivel ?? 1, [fx, fz] = DIR[eu.dir], x = eu.x + 0.5 + fx * 0.1, z = eu.y + 0.5 + fz * 0.1;
    const cor = [0, 0, 0], aro = [0, 0, 0]; let dx = 0, dy = 0, peso = 0;
    const junta = (tinta, forca, X, Y, Z, frente, beira) => {
      const r = Math.hypot(X, Y, Z) || 1, b = forca * beira;
      tinta.forEach((v, i) => { cor[i] += v * forca * frente; aro[i] += v * b; });
      dx += (b * (X * -fz + Z * fx)) / r; dy += (b * Y) / r; peso += b;
    };
    const chega = (X, Z) => { for (let i = 1; i < 24; i++) if (!livre(Math.floor(x + (X * i) / 24), Math.floor(z + (Z * i) / 24))) return false; return true; }; // sem paredes pelo meio
    S.focos.forEach(([a, h, c], i) => {
      const rubra = S.lanternas[i][5] === 1, X = a - x, Y = h - PEITO, Z = c - z, r = Math.hypot(X, Y, Z), q = r / (rubra ? mede(S.alcance ?? 1, 1, sereno) : 1);
      if (q > 3.2 || !chega(X, Z)) return;
      const rubro = rubra ? mede(S.vermelho ?? 1, 1, sereno) : 1, t = S.fria ? S.tintas[i].map((v, j) => mede(v, S.frio[j], sereno)) : [1, 0.66, 0.32], tinta = [t[0], t[1] / Math.max(1, rubro), t[2] / Math.max(1, rubro)];
      const forca = ((S.fria ? mede(S.forcas[i], S.fria, sereno) : S.forca) * rubro * nivel * (1 - (q * q) / 10.24) ** 2) / (0.35 + 1.6 * q * q), atras = (X * fx + Z * fz) / r; // atras: 1 = a luz está por trás da figura
      junta(tinta, forca, X, Y, Z, 0.7 - 0.3 * atras, 0.6 + 0.4 * atras);
    });
    S.raios.forEach(([a, h, c]) => { // grade do teto: um feixe a direito e o pouco que a pedra devolve
      const X = a - x, Y = h - PEITO, Z = c - z, r = Math.hypot(X, Y, Z); if (r > 3.2 || !chega(X, Z)) return;
      const s = Math.max(0, Math.min(1, (Math.hypot(X, Z) - 0.08) / (0.2 + 0.2 * Y))), feixe = 1 - s * s * (3 - 2 * s), perde = (1 - (r * r) / 10.24) ** 2;
      junta([0.74, 0.81, 0.85], nivel * (feixe * 1.7 + (0.13 * perde) / (0.3 + r * r)), X, Y, Z, 0.45, 1);
    });
    const satura = (v) => v / (1 + 0.75 * v), lua = S.lua || [0, 0, 0];
    return [...cor.map((v, i) => S.amb[i] * nivel + lua[i] * 0.5 + satura(v)), ...aro.map(satura), peso ? dx / peso : 0, peso ? dy / peso : 1];
  }
  // corpo = a pintura toda, tingida; aro = a mesma pintura mais acesa, só na beira do lado da luz
  document.body.insertAdjacentHTML('beforeend', '<svg width="0" height="0" style="position:absolute" aria-hidden="true"><filter id="luz-figura" x="0" y="0" width="1" height="1" color-interpolation-filters="sRGB"><feColorMatrix in="SourceGraphic" result="corpo"/><feGaussianBlur in="SourceAlpha" stdDeviation="6"/><feOffset result="sombra"/><feComposite in="SourceAlpha" in2="sombra" operator="out" result="beira"/><feColorMatrix in="SourceGraphic" result="aceso"/><feComposite in="aceso" in2="beira" operator="in" result="aro"/><feMerge><feMergeNode in="corpo"/><feMergeNode in="aro"/></feMerge></filter></svg>');
  const filtro = document.getElementById('luz-figura'), [fTinta, fAro] = filtro.querySelectorAll('feColorMatrix'), fLarga = filtro.querySelector('feGaussianBlur'), fLado = filtro.querySelector('feOffset');
  let naFigura = null, posta = '';
  function iluminaFigura() {
    const figuras = document.querySelectorAll('#fala .busto'); if (!figuras.length) { naFigura = null; return; }
    for (const f of figuras) if (!f.style.filter) f.style.filter = 'url(#luz-figura) ' + getComputedStyle(f).filter; // por cima do que cenas.css já lhe dá
    const alvo = luzNaFigura(), f = figuras[figuras.length - 1], n = (v) => v.toFixed(3);
    naFigura = naFigura ? naFigura.map((v, i) => (Math.abs(alvo[i] - v) < 0.002 ? alvo[i] : v + (alvo[i] - v) * 0.14)) : alvo; // se a luz mudar com a figura à vista, muda aos poucos
    const [r, g, b, R, G, B, dx, dy] = naFigura, sobe = Math.max(0, FIGURA.minimo - (0.3 * r + 0.59 * g + 0.11 * b)); // o mínimo junta luz branca
    const cor = [r, g, b].map((v) => 1 + (Math.min(1.25, v + sobe) - 1) * FIGURA.cor), aro = [R, G, B].map((v) => v * FIGURA.aro), larga = Math.max(2, f.clientHeight * 0.014);
    const matriz = (m, soma) => m.map((v, i) => [0, 1, 2].map((j) => (i === j ? n(v) : 0)).join(' ') + ' 0 ' + n(soma[i])).join(' ') + ' 0 0 0 1 0';
    // dx ao contrário na figura espelhada, que só é virada depois do filtro; dy sempre um nada para baixo, para o corte do peito não acender
    const novo = [matriz(cor, [0, 0, 0]), matriz(cor.map((v, i) => v + aro[i] * 0.9), aro.map((v) => v * 0.22)), n(larga), n(-dx * larga * 1.8 * (f.classList.contains('espelho') ? -1 : 1)), n(Math.max(1.5, 1.2 + dy) * larga)];
    if (novo.join() === posta) return;
    posta = novo.join(); fTinta.setAttribute('values', novo[0]); fAro.setAttribute('values', novo[1]); fLarga.setAttribute('stdDeviation', novo[2]); fLado.setAttribute('dx', novo[3]); fLado.setAttribute('dy', novo[4]);
  }

  // ---------- comandos ----------
  const dedos = document.getElementById('dedos');
  const troca = (f) => () => { f(); suja = true; segura = null; };
  const ACAO = { frente: () => anda(1), tras: () => anda(-1), esquerda: () => vira(-1), direita: () => vira(1), observa, luz: troca(() => { luz = !luz; }), efeitos: troca(() => { efeitos = !efeitos; }), relevo: troca(() => { relevo = !relevo; }), contornos: troca(() => { contornos = !contornos; }) };
  const ESPERA = new Set(['frente', 'tras', 'esquerda', 'direita', 'observa']); // as que só começam quando acaba o passo anterior
  const TEC = { ArrowUp: 'frente', w: 'frente', ArrowDown: 'tras', s: 'tras', ArrowLeft: 'esquerda', a: 'esquerda', ArrowRight: 'direita', d: 'direita', ' ': 'observa', c: 'contornos', p: 'relevo', l: 'luz', e: 'efeitos' };
  const nome = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
  // tudo o que está premido, dedos e teclas, por ordem. Com dois polegares: um segura a frente, o outro dá um toque para virar, e no fim continua-se a andar
  const premidas = new Map();
  const pinta = () => dedos.querySelectorAll('button').forEach((b) => b.classList.toggle('premida', [...premidas.values()].includes(b.dataset.a)));
  const faz = (a) => { Voz.acorda(); if (cena) return; segura = ACAO[a]; if (ESPERA.has(a) && anim && !anim.fim) { if (pedidas.length < 2) pedidas.push(segura); } else segura(); };
  const prime = (id, a) => { if (cena) return; premidas.set(id, a); pinta(); faz(a); };
  const larga = (id) => {
    if (id === undefined) { premidas.clear(); pedidas.length = 0; } else if (!premidas.delete(id)) return;
    pinta(); const a = [...premidas.values()].filter((q) => ESPERA.has(q) && q !== 'observa').pop(); segura = a ? ACAO[a] : null; if (segura && !anim) segura();
  };
  addEventListener('keydown', (e) => {
    const a = TEC[nome(e)]; if (!a || cena || e.ctrlKey || e.metaKey || e.altKey || (e.key === ' ' && e.target.closest?.('button'))) return;
    e.preventDefault(); if (!e.repeat) prime(nome(e), a);
  });
  addEventListener('keyup', (e) => larga(nome(e)));
  dedos.querySelectorAll('button').forEach((b) => {
    b.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); prime(e.pointerId, b.dataset.a); });
    b.addEventListener('mousedown', (e) => e.preventDefault()); // sem isto o rato deixava o botão escolhido e o espaço carregava nele
    b.addEventListener('click', (e) => { if (e.detail === 0) { faz(b.dataset.a); segura = null; } }); // teclado ou leitor de ecrã
  });
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => larga(e.pointerId));
  addEventListener('blur', () => larga());
  addEventListener('contextmenu', (e) => { if (e.target === cv || e.target.closest?.('#dedos')) e.preventDefault(); });

  // ---------- telemóvel deitado ----------
  // conta o aparelho e não a largura da página, como no Duelo Lusitano (RotateGate.tsx). Tablets e computadores jogam em qualquer posição
  const telemovel = () => !/Windows|CrOS/.test(navigator.userAgent) && (navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches) && (Math.min(screen.width, screen.height) < 744 || innerHeight > innerWidth * 1.65);
  const deitar = document.getElementById('deitar'), confere = () => { const alto = telemovel() && innerHeight > innerWidth; if (alto && deitar.hidden) larga(); deitar.hidden = !alto; };
  confere(); addEventListener('resize', confere);
  // ao primeiro toque: ecrã inteiro e deitado, onde o navegador deixa (Android; o iPhone não deixa)
  if (telemovel()) addEventListener('pointerup', () => {
    const el = document.documentElement; if (document.fullscreenElement || !el.requestFullscreen) return;
    el.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation.lock('landscape')).catch(() => {});
  }, { once: true });
  cv.addEventListener('webglcontextlost', (e) => e.preventDefault());
  cv.addEventListener('webglcontextrestored', () => location.reload());

  // ---------- nitidez ----------
  // quantos pontos se desenham por cada ponto do ecrã, no máximo. Computador e tablet: 2, sempre. Telemóvel: começa em 1.5 e só desce se o jogo for lento (cada ponto custa muito: lanternas, sombras e relevo)
  // conta-se o tempo entre quadros, 60 de cada vez; duas contas lentas seguidas descem um degrau. Se descer não adiantar (poupança de bateria, por exemplo), volta ao que estava e não se mexe mais
  const NITIDEZ = telemovel() ? [1.5, 1.25, 1] : [2], LENTO = 24; // LENTO: milésimos por quadro
  let nitidez = NITIDEZ[0], degrau = 0, lentas = 0, antesDe = 0, ultimo = 0, tempos = [];
  function afina(t) {
    const d = t - ultimo; ultimo = t; if (degrau >= NITIDEZ.length - 1 && !antesDe) return;
    if (d > 250) { tempos = []; return; } // a página esteve parada ou escondida
    if (tempos.push(d) < 60) return;
    const m = tempos.sort((a, b) => a - b)[30]; tempos = [];
    if (antesDe) { const adiantou = m < antesDe * 0.9; antesDe = 0; if (!adiantou) { nitidez = NITIDEZ[degrau - 1]; degrau = NITIDEZ.length; suja = true; return; } }
    lentas = m > LENTO ? lentas + 1 : 0;
    if (lentas > 1 && degrau < NITIDEZ.length - 1) { nitidez = NITIDEZ[++degrau]; antesDe = m; lentas = 0; suja = true; }
  }

  const quadro = (t) => { agora = t; requestAnimationFrame(quadro); window.Comandos?.mostraLente(!cena && (!anim || !!anim.fim || !!anim.bate) && !!alvo()); if (window.Cena && Cena.tapada()) { Sons.sala(); return Sons.ambiente(0, 0, null); } // no duelo a rua não se vê nem se ouve, nem a casa onde se está
    Sons.sala(somDaCasa);
    const S = sitio(eu.y); // 5: só ao amanhecer é que a praça chega devagar
    Sons.ambiente(S.musica, S.agua, hora(S) ? (meioDia(S) ? SOM_DO_DIA : SOM_DA_MANHA) : S.ambiente, saiu !== null && t - saiu < 5000 ? 5 : 0.6); if (!window.Livro?.aberto) afina(t); avanca(); desenha(); iluminaFigura(); };
  // ---------- começo ----------
  // o ecrã fica preto (#negro) até estar tudo lido, dos dois sítios e de quem lá está, e o primeiro quadro desenhado. Sem limite de tempo: nunca abre com coisas por ler
  const negro = document.getElementById('negro');
  const sons = Sons.prepara([...SITIOS, { ambiente: SOM_DA_MANHA }].flatMap((S) => Object.keys(S.ambiente || {})), SITIOS.some((S) => S.agua), Object.values(CASAS).flatMap((c) => Object.keys(c.som || {}))).catch(() => {});
  await Promise.all([sons, ...Object.values(retratos).map((i) => i.decode().catch(() => {})), window.Cena && Cena.prepara(cartas), window.Chuva && Chuva.prepara(), window.Aderecos && Aderecos.prepara(gl, PROG), window.Praca && Praca.prepara(gl, PROG)]);
  if (window.Aderecos) Aderecos.poeBaus(BAUS.map(({ x, y }) => ({ x, z: y, dir: (DIR.findIndex(([a, b]) => livre(x + a, y + b)) + 2) % 4 }))); // no fundo do beco: a parede em frente da única saída
  agora = performance.now(); desenha(); gl.finish();
  // nem abre sem som: o navegador só o deixa tocar depois de um toque ou de uma tecla, por isso, se ainda estiver preso, pede-se um e espera-se que o som corra mesmo
  if (negro && Sons.ac && Sons.ac.state !== 'running') await new Promise((pronto) => {
    const TOQUES = ['pointerup', 'touchend', 'click', 'keydown'], acorda = () => Voz.acorda();
    const ve = () => { if (Sons.ac.state !== 'running') return; Sons.ac.removeEventListener('statechange', ve); for (const t of TOQUES) removeEventListener(t, acorda, true); negro.textContent = ''; pronto(); };
    Sons.ac.addEventListener('statechange', ve); for (const t of TOQUES) addEventListener(t, acorda, true);
    negro.innerHTML = '<p>Toca para começar</p>'; ve();
  });
  requestAnimationFrame((t) => { cena = false; if (negro) negro.classList.add('abre'); quadro(t);
    if (salvo?.chegou === 'guiado') abreCena(eu.dir).then(chegaPovinho).then(() => Cena.cala()).then(fechaCena); else if (salvo?.chegou) { Sons.toca('portao'); guarda(); } else if (window.Guarda?.veio) guarda(); if (!cena) window.Livro?.chega(); }); // chegou = acabou-se de vir da floresta, pela mão do Zé Povinho ou pelo portão, ou do porto, pelo portão; veio = acabou-se de ver a chegada: fica guardado, para não se ver outra vez
  window.CORREDORES = { SITIOS, FIGURA, MANHA, luzNaFigura, eu,sinais, livre, portas, faz, larga, vai(x, y, dir) { Object.assign(eu, { x, y, dir }); anim = null; sinais.cao = true; suja = true; desenha(); }, erro: () => gl.getError(),
    get cena() { return cena; }, cartas, ouvidas, coro, abreCena, fechaCena, perdeMoura, tesouro, chegaPovinho }; // esta linha é só para dev.js
  dispatchEvent(new Event('corredores'));
})();
