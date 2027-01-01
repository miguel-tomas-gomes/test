// O livro do mapa: um livro maciço com os oito sítios desenhados. Carregam-no as seis páginas do jogo, a seguir a livro-dados.js (as imagens, feitas por maquetas/mapa-livro/fazer.py: não se mexe nelas à mão). A maqueta com controlos à vista é maquetas/mapa-livro/livro-3d.html.
// Regras (utilizador): cada desenho está quase apagado até se entrar nesse sítio; da primeira vez o livro abre-se sozinho e o desenho aparece. Um sítio onde já se entrou, e onde não se está, tem por baixo o nome, com as letras das setas; carregar nele pergunta se se quer sair dali. Não há luz nem mais nada onde carregar.
// Viaja-se à vontade entre a Viela, o esgoto, a Travessa, a floresta e o porto. Do castelo, da biblioteca e do cais com nevoeiro não se sai pelo livro, nem se vai para lá, até se vencer o Adamastor (cais.adamastor); depois vai-se a todos.
// mapa, no jogo guardado = os nomes (SITIOS) dos sítios onde já se entrou. Fora das cenas o livro abre-se no botão ou com a tecla M, e fecha-se com M ou Esc.
// As cartas (cartas-livro.js) escrevem-se neste mesmo livro, e é na coleção que ele se abre (utilizador), menos ao chegar a um sítio novo ou sem carta nenhuma: aí abre-se no mapa. O mapa é a página antes da coleção. Passa-se de umas páginas às outras com as setas dos lados, e vira-se sempre uma folha (utilizador): o papel dobra-se aqui, e o que está escrito nele vai em cartas-livro.js, com as mesmas contas.
(function () {
  const SITIOS = ['esgoto', 'viela', 'travessa', 'floresta', 'porto', 'castelo', 'cais', 'biblioteca']; // pela ordem de DESENHOS, em fazer.py
  const NOMES = { esgoto: 'Masmorra', viela: 'Viela', travessa: 'Travessa', floresta: 'Floresta', porto: 'Docas', castelo: 'Castelo', cais: 'Cais com nevoeiro', biblioteca: 'Biblioteca' };
  const ARTIGOS = { viela: 'a', esgoto: 'a', travessa: 'a', floresta: 'a', porto: 'as', castelo: 'o', cais: 'o', biblioteca: 'a' };
  const HISTORIA = ['viela', 'esgoto', 'travessa', 'floresta', 'porto', 'castelo', 'biblioteca', 'cais'], PRESOS = ['castelo', 'biblioteca', 'cais'];
  const CAMINHOS = [[0, 1], [1, 2], [2, 3], [1, 4], [4, 5], [5, 7], [7, 6], [6, 4]];
  // onde se aparece na cidade. Para os sítios que são outra página, é a casa do portão por onde de lá se volta (OESTE e PORTO, em corredores.js)
  const CHEGADA = { viela: { x: 1, y: 1, dir: 1 }, esgoto: { x: 1, y: 21, dir: 1 }, travessa: { x: 8, y: 43, dir: 3 }, floresta: { x: 1, y: 43, dir: 3 }, porto: { x: 1, y: 1, dir: 3 }, castelo: { x: 1, y: 1, dir: 3 }, biblioteca: { x: 1, y: 1, dir: 3 }, cais: { x: 1, y: 1, dir: 3 } };
  const PONTO = { viela: 'voltaPorto', esgoto: 'fim', travessa: 'volta', floresta: 'floresta', porto: 'porto', castelo: 'castelo', biblioteca: 'biblioteca', cais: 'cais' }; // para onde vai quem anda a experimentar (dev.js)
  const APAGADO = 0.09, MONTES = 0.3, APARECE = 2.4; // quanto se vê do que falta visitar; dos montes e ondas; segundos a aparecer
  const espera = (ms) => new Promise((f) => setTimeout(f, ms)), macio = (t) => t * t * (3 - 2 * t), aExperimentar = () => location.hash.startsWith('#dev=');

  // ---------- o som ----------
  // Com o livro aberto, tudo o resto se ouve abafado e ao longe (utilizador): os ambientes, a música e as vozes. Cada som do jogo acaba por se ligar à saída do seu contexto; aqui essa ligação passa por uma mesa com dois caminhos, o limpo e o abafado. Este ficheiro lê-se antes de haver som nenhum. Os sons do livro vão direitos à saída.
  const liga = window.AudioNode?.prototype.connect, mesas = [], LONGE = 0.75, ALTO = 0.4; let abafado = false;
  function mesaDe(c) {
    let m = mesas.find((k) => k.c === c); if (m) return m.entra;
    const entra = new GainNode(c), limpo = new GainNode(c, { gain: abafado ? 0 : 1 }), corta = new BiquadFilterNode(c, { type: 'lowpass', frequency: 1300, Q: -3 }), longe = new GainNode(c, { gain: abafado ? LONGE : 0 });
    for (const [a, b] of [[entra, limpo], [limpo, c.destination], [entra, corta], [corta, longe], [longe, c.destination]]) liga.call(a, b);
    mesas.push(m = { c, entra, limpo, longe }); return m.entra;
  }
  if (liga) AudioNode.prototype.connect = function (para, ...resto) {
    if (para === this.context.destination && !(window.OfflineAudioContext && this.context instanceof OfflineAudioContext)) try { liga.call(this, mesaDe(this.context), ...resto); return para; } catch (e) { console.error(e); } // sem mesa, toca como dantes
    return liga.call(this, para, ...resto);
  };
  function abafaTudo(sim) { abafado = sim; for (const { c, limpo, longe } of mesas) { limpo.gain.setTargetAtTime(sim ? 0 : 1, c.currentTime, 0.12); longe.gain.setTargetAtTime(sim ? LONGE : 0, c.currentTime, 0.12); } }
  // os sons do livro (livro-sons-dados.js): 'abre', 'folha' e 'rapida'; vel = mais depressa e mais agudo
  const lidos = {}, leSom = (c, k) => (lidos[k] ??= new Promise((f) => c.decodeAudioData(Uint8Array.from(atob(LivroSons[k]), (x) => x.charCodeAt(0)).buffer, f, () => f(null))));
  async function som(k, vel = 1, forca = 1) {
    const c = window.Sons?.ac; if (!liga || !c || c.state !== 'running' || !window.LivroSons) return;
    const b = await leSom(c, k); if (!b) return; const f = c.createBufferSource(), g = c.createGain(); f.buffer = b; f.playbackRate.value = vel; g.gain.value = forca * ALTO; liga.call(f, g); liga.call(g, c.destination); f.start();
  }

  // ---------- o livro em 3D ----------
  // Monta-se de cada vez que se abre e deita-se fora ao fechar, para o telemóvel não ficar com as imagens. vistos = índices de SITIOS já visitados; novo = o que vai aparecer agora, ou -1; irs = [índice, botão] de cada sítio para onde se pode ir, e o nome do novo: segue o desenho
  async function monta(cv, { vistos, novo, aqui, irs, mede, som, icone, aoVer }) { // aqui = o índice do sítio onde se está; mede(px) = a altura de uma página no ecrã, com as cartas à vista; icone() = onde está o livro pequeno no ecrã (um DOMRect); aoVer() = chamado com o primeiro quadro pintado
    const gl = cv.getContext('webgl2', { alpha: true, antialias: true }); if (!gl) throw new Error('sem WebGL 2');
    const L = 0.62, A = 0.5, G = 0.045, B = 0.014, O = 0.022, Z0 = 0.002; // a altura da página é 1. Largura da página; meia altura; grossura das folhas de cada lado; da capa; quanto a capa sai para fora; altura da folha que vira
    const PASSOS = 28, R = 0.0055; // tiras da folha que vira, para se dobrar; grossura do contorno a tinta
    const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches, prog = gl.createProgram();
    for (const [tipo, txt] of [[gl.VERTEX_SHADER, `#version 300 es
      in vec3 p; in vec2 t; in vec3 n; uniform vec2 roda; uniform vec3 olho, dir, cima, tras; uniform vec4 lente; uniform vec3 foco; out vec2 uv; out vec3 N, V;
      vec3 gira(vec3 v) { return vec3(v.x * roda.x + v.z * roda.y, v.y, v.z * roda.x - v.x * roda.y); }
      void main() { vec3 z0 = vec3(0, 0, ${Z0}), w = gira(p - z0) + z0, q = w - olho; float z = -dot(q, tras); uv = t; N = gira(n); V = -q; gl_Position = vec4(dot(q, dir) * lente.x * foco.z + foco.x * z, dot(q, cima) * lente.y * foco.z + foco.y * z, z * lente.z - lente.w, z); }`],
    [gl.FRAGMENT_SHADER, `#version 300 es
      precision highp float; in vec2 uv; in vec3 N, V; uniform sampler2D img; uniform vec4 cor; uniform int modo, mapa; out vec4 sai;
      uniform sampler2D tinta, marcas; uniform float forte[17]; // forte: quanto se vê de cada desenho (0-7), caminho (8-15) e dos montes e ondas (16)
      void main() { float de = dot(N, V); if (modo == 1 && de > 0.0) discard; if (modo != 1 && de < 0.0) discard; // 1 = contorno: só se vê o lado de trás da casca
        vec3 c = mix(texture(img, uv).rgb, cor.rgb, cor.a);
        vec2 m = vec2((float(mapa) - 1.0 + (uv.x - (mapa == 1 ? 0.05 : 0.0)) / 0.95) * 0.5, (uv.y - 0.042) / 0.918), dx = dFdx(m), dy = dFdy(m); // o sítio no mapa inteiro, como em fazer.py
        if (mapa > 0 && all(greaterThan(m, vec2(0))) && all(lessThan(m, vec2(1)))) {
          float q = textureLod(marcas, m, 0.0).r * 17.0 + 0.5; c = mix(c, c * vec3(0.30, 0.01, 0.03), textureGrad(tinta, m, dx, dy).r * forte[int(q)]); }
        if (modo != 1) c *= 0.5 + 0.58 * max(dot(normalize(N), normalize(vec3(-0.3, 0.4, 0.85))), 0.0); sai = vec4(c, 1); }`]]) {
      const s = gl.createShader(tipo); gl.shaderSource(s, txt); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); gl.attachShader(prog, s);
    }
    ['p', 't', 'n'].forEach((n, i) => gl.bindAttribLocation(prog, i, n)); gl.linkProgram(prog); if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog)); gl.useProgram(prog);
    const U = {}; for (const n of ['roda', 'olho', 'dir', 'cima', 'tras', 'lente', 'foco', 'cor', 'modo', 'mapa', 'tinta', 'marcas', 'forte']) U[n] = gl.getUniformLocation(prog, n);

    // as imagens
    const fino = gl.getExtension('EXT_texture_filter_anisotropic'), T = {};
    const poe = (nome, img) => { T[nome] = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, T[nome]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, img); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const e of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, e, gl.CLAMP_TO_EDGE); if (fino) gl.texParameterf(gl.TEXTURE_2D, fino.TEXTURE_MAX_ANISOTROPY_EXT, 8); };
    await Promise.all([...Object.entries(PecasLivro).filter(([n]) => !n.startsWith('lista')), ['tinta', LivroMapa.tinta], ['marcas', LivroMapa.marcas]].map(async ([n, src]) => { const i = new Image(); i.src = src; await i.decode(); poe(n, i); }));
    ['tinta', 'marcas'].forEach((n, i) => { gl.activeTexture(gl.TEXTURE1 + i); gl.bindTexture(gl.TEXTURE_2D, T[n]); if (n === 'marcas') for (const e of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, e, gl.NEAREST); gl.uniform1i(U[n], 1 + i); }); gl.activeTexture(gl.TEXTURE0);
    const folhas = document.createElement('canvas'); folhas.width = 4; folhas.height = 64; const lapis = folhas.getContext('2d'); // as beiras das folhas: riscas de papel e tinta
    for (let y = 0; y < 64; y++) { lapis.fillStyle = y % 9 === 4 ? '#5a2f22' : ['#e9c49a', '#d9a97f', '#f0d3ab'][(y * 7) % 3]; lapis.fillRect(0, y, 4, 1); } poe('beira', folhas);

    // as formas
    const quad = (v, a, b, c, d, n, uv = [0, 0, 1, 1]) => { const [u0, v0, u1, v1] = uv, k = [[...a, u0, v0, ...n], [...b, u1, v0, ...n], [...c, u1, v1, ...n], [...d, u0, v1, ...n]]; for (const i of [0, 1, 2, 0, 2, 3]) v.push(...k[i]); }; // cantos: em cima à esquerda, em cima à direita, em baixo à direita, em baixo à esquerda da imagem
    // uma caixa de x0 a x1 (para o lado s), ±y, de z0 a z1; so = as faces que se querem: f fora, c cima, b baixo, t topo, u fundo
    const caixa = (v, s, x0, x1, y, z0, z1, so) => {
      const a = s * x0, b = s * x1;
      if (so.includes('f')) quad(v, [b, y, z1], [b, -y, z1], [b, -y, z0], [b, y, z0], [s, 0, 0]);
      if (so.includes('c')) quad(v, [a, y, z1], [b, y, z1], [b, y, z0], [a, y, z0], [0, 1, 0]);
      if (so.includes('b')) quad(v, [a, -y, z1], [b, -y, z1], [b, -y, z0], [a, -y, z0], [0, -1, 0]);
      if (so.includes('t')) quad(v, [a, y, z1], [b, y, z1], [b, -y, z1], [a, -y, z1], [0, 0, 1]);
      if (so.includes('u')) quad(v, [a, y, z0], [b, y, z0], [b, -y, z0], [a, -y, z0], [0, 0, -1]);
    };
    const VINHO = [0.36, 0.05, 0.08, 1], TINTA = [0.05, 0.02, 0.02, 1], NADA = [0, 0, 0, 0];
    const leva = (v, m = {}) => { m.b ||= gl.createBuffer(); if (!m.vao) { m.vao = gl.createVertexArray(); gl.bindVertexArray(m.vao); gl.bindBuffer(gl.ARRAY_BUFFER, m.b); [[3, 0], [2, 12], [3, 20]].forEach(([q, o], i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, q, gl.FLOAT, false, 32, o); }); }
      gl.bindBuffer(gl.ARRAY_BUFFER, m.b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW); m.n = v.length / 8; return m; };
    const metade = (s, pagina) => { // s: 1 = lado direito, -1 = lado esquerdo
      const p = { pagina: [], beira: [], pasta: [], capa: [], casca: [] };
      quad(p.pagina, [s > 0 ? 0 : -L, A, 0], [s > 0 ? L : 0, A, 0], [s > 0 ? L : 0, -A, 0], [s > 0 ? 0 : -L, -A, 0], [0, 0, 1]);
      caixa(p.beira, s, 0, L, A, -G, 0, 'fcb'); caixa(p.pasta, s, 0, L + O, A + O, -G - B, -G, 'fcbt'); caixa(p.capa, s, 0, L + O, A + O, -G - B, -G, 'u');
      caixa(p.casca, s, 0, L + R, A + R, -G, R, 'fcb'); caixa(p.casca, s, 0, L + O + R, A + O + R, -G - B - R, -G + R, 'fcbtu');
      return [['pagina', pagina, NADA], ['beira', 'beira', NADA], ['pasta', null, VINHO], ['capa', 'capa', NADA], ['casca', null, TINTA, 1]].map(([n, tex, cor, modo = 0]) => ({ tex, cor, modo, ...leva(p[n]) }));
    };
    const direita = metade(1, 'papelDir'), esquerda = metade(-1, 'papelEsq');
    const frente = { tex: 'papelDir', cor: NADA, modo: 0 }, verso = { tex: 'papelEsq', cor: NADA, modo: 0 }, orla = { tex: null, cor: TINTA, modo: 0 }, lombada = { tex: 'lombada', cor: NADA, modo: 0 }, tampa = { tex: null, cor: VINHO, modo: 0 };
    // a folha que se vira: 0 = pousada à direita, PI = pousada à esquerda; a meio dobra-se, com a ponta a ficar para trás (d: 1 = vai para a esquerda, -1 = volta). Devolve os pontos dela
    function dobraFolha(fi, d) {
      const f = [], v = [], o = [], pts = [[0, Z0]], ang = (s) => fi - d * 0.85 * Math.sin(fi) * s; let [x, z] = pts[0];
      for (let i = 0; i < PASSOS; i++) { const a = ang((i + 0.5) / PASSOS); x += (Math.cos(a) * L) / PASSOS; z += (Math.sin(a) * L) / PASSOS; pts.push([x, z]); }
      const nor = (i) => { const a = ang(i / PASSOS); return [-Math.sin(a), 0, Math.cos(a)]; };
      const tira = (b, i, y0, y1, uv, sinal) => { const [a, c] = [pts[i], pts[i + 1]], na = nor(i).map((e) => e * sinal), nc = nor(i + 1).map((e) => e * sinal), k = [[a[0], y0, a[1], uv[0], 0, ...na], [c[0], y0, c[1], uv[1], 0, ...nc], [c[0], y1, c[1], uv[1], 1, ...nc], [a[0], y1, a[1], uv[0], 1, ...na]]; for (const j of [0, 1, 2, 0, 2, 3]) b.push(...k[j]); };
      for (let i = 0; i < PASSOS; i++) { const s = [i / PASSOS, (i + 1) / PASSOS]; tira(f, i, A, -A, s, 1); tira(v, i, A, -A, s.map((e) => 1 - e), -1); for (const l of [1, -1]) { tira(o, i, A + R / 2, A, s, l); tira(o, i, -A, -A - R / 2, s, l); } }
      const a = ang(1), [ex, ez] = pts[PASSOS], px = ex + (Math.cos(a) * R) / 2, pz = ez + (Math.sin(a) * R) / 2; for (const l of [1, -1]) quad(o, [ex, A, ez], [px, A, pz], [px, -A, pz], [ex, -A, ez], [-Math.sin(a) * l, 0, Math.cos(a) * l]);
      leva(f, frente); leva(v, verso); leva(o, orla); return pts;
    }
    // a lombada vai de uma pasta à outra: arredondada com o livro fechado, desaparece com ele aberto
    function dobraLombada(ro) {
      const q = G + B + Z0, a = [0, -G - B], b = [-q * Math.sin(ro), -q * Math.cos(ro) + Z0], d = [b[0] - a[0], b[1] - a[1]], v = [], t = [], y = A + O, N = 14;
      const pt = (s) => { const h = 4 * s * (1 - s) * 0.2; return [a[0] + d[0] * s - d[1] * h, a[1] + d[1] * s + d[0] * h]; }, reta = (s) => [a[0] + d[0] * s, a[1] + d[1] * s];
      for (let i = 0; i < N; i++) { const s = i / N, e = (i + 1) / N, p = pt(s), r = pt(e), m = Math.hypot(r[0] - p[0], r[1] - p[1]) || 1, n = [-(r[1] - p[1]) / m, 0, (r[0] - p[0]) / m], g = reta(s), h = reta(e);
        quad(v, [p[0], y, p[1]], [r[0], y, r[1]], [r[0], -y, r[1]], [p[0], -y, p[1]], n, [s, 0, e, 1]); for (const l of [1, -1]) quad(t, [p[0], y * l, p[1]], [r[0], y * l, r[1]], [h[0], y * l, h[1]], [g[0], y * l, g[1]], [0, l, 0]); }
      leva(v, lombada); leva(t, tampa);
    }

    // os desenhos. Uma linha entre dois sítios só aparece quando os dois já lá estão
    const forte = new Float32Array(17).fill(APAGADO); forte[16] = MONTES;
    for (const i of vistos) if (i !== novo) forte[i] = 1; CAMINHOS.forEach((c, k) => { if (c.every((i) => forte[i] === 1)) forte[8 + k] = 1; });
    function sitios(dt) { // devolve se ainda há alguma coisa a mexer
      if (!noMapa()) return false; let mexe = false;
      for (let i = 0; i < 16; i++) { const quer = i < 8 ? vistos.has(i) : CAMINHOS[i - 8].every((k) => vistos.has(k) && forte[k] === 1); if (quer && forte[i] < 1) { forte[i] = calmo ? 1 : Math.min(1, forte[i] + (dt * (1 - APAGADO)) / APARECE); mexe = true; } }
      return mexe;
    }

    // a vista
    const TV = 0.27, vista = { vira: 0, inclina: 0, zoom: 1 }, passo1 = novo < 0 ? 0.85 : 1.2; let pag = 0, desvio = [0, 0], voo = null, pedido = 0, antes = 0, morto = false; // pag: 0 fechado, 1 aberto. passo1: segundos a abrir; quem o abre para viajar não espera tanto
    let emCartas = false, folha = null, aAbrir = null; // emCartas: as páginas são as das cartas, sem tinta do mapa. folha: a que se está a virar, { t, d, mapa: se o mapa é a página de antes dela, quadro, fim }. aAbrir: { quadro, fim }, para o livro que se abre já nas cartas
    const noMapa = () => pag === 1 && !emCartas && !folha && !rajada && !aFechar;
    // O livro sai do ícone do canto, com o ângulo e o tamanho que lá tem (LivroIcone, feito por maquetas/mapa-livro/livro-icone.py), e volta para ele ao fechar (utilizador). ar: 0 = no canto, 1 = no seu lugar
    const I = LivroIcone, VOA = 0.65, ATRASO = calmo ? 0 : 0.25, entre = (a, b, k) => a + (b - a) * k; let ar = calmo ? 1 : 0, atraso = ATRASO, aFechar = null, visto = false, quieto; const assente = new Promise((f) => { quieto = f; }); // assente: aberto, na página certa e já com tudo desenhado
    // atraso: a capa só se abre já a caminho. aFechar: { t, pag, ar, vista, desvio, fim }
    // Ao abrir, três folhas passam muito depressa e a última pousa na página que se quer (utilizador). A primeira sai ainda a capa se está a abrir
    let rajada = calmo ? null : { t: 0 }; const FOLHAS = 3, DE = (calmo ? 0 : 0.25) + 0.72 * passo1, CADA = 0.13, RAPIDA = 0.3, ULTIMA = 0.5, FIM = DE + CADA * (FOLHAS - 1) + ULTIMA;
    const angulos = () => Array.from({ length: FOLHAS }, (_, k) => macio(Math.max(0, Math.min(1, (rajada.t - DE - CADA * k) / (k === FOLHAS - 1 ? ULTIMA : RAPIDA)))) * Math.PI);
    const longe = (z = vista.zoom) => { const asp = cv.clientWidth / Math.max(1, cv.clientHeight), meia = L * (0.5 + 0.5 * macio(Math.min(1, pag))); return (Math.max((A + O) / TV, (meia + O) / (TV * asp)) * (1.1 + 0.4 * Math.abs(Math.sin((vista.inclina * Math.PI) / 180)) + 0.12 * Math.abs(Math.sin((vista.vira * Math.PI) / 180)) + 0.45 * Math.sin(Math.PI * (pag % 1))) + 0.08) * (1 + 0.24 * Math.sin(Math.PI * (folha?.t ?? (rajada && Math.max(0, Math.min(1, (rajada.t - DE) / (FIM - DE)))) ?? 0))) / z; }; // mais longe com o livro inclinado, a abrir ou a virar, para caber
    const eixos = (m) => { const [a, b, c] = [entre(I.vira, vista.vira, m), entre(I.inclina, vista.inclina, m), entre(I.rola, 0, m)].map((g) => (g * Math.PI) / 180), d = [Math.cos(a), 0, -Math.sin(a)], u = [-Math.sin(b) * Math.sin(a), Math.cos(b), -Math.sin(b) * Math.cos(a)];
      return { tras: [Math.sin(a) * Math.cos(b), Math.sin(b), Math.cos(a) * Math.cos(b)], dir: d.map((e, i) => e * Math.cos(c) + u[i] * Math.sin(c)), cima: u.map((e, i) => e * Math.cos(c) - d[i] * Math.sin(c)) }; };
    const foco = (m) => { if (m === 1) return [0, 0, 1]; const q = icone(), w = cv.clientWidth, h = cv.clientHeight; return [(((q.left + q.right) / w) - 1) * (1 - m), (1 - (q.top + q.bottom) / h) * (1 - m), ((Math.max(1, q.height) / h) * I.perto) ** (1 - m)]; };
    function desenha() {
      const e = Math.min(2, devicePixelRatio || 1), W = Math.round(cv.clientWidth * e), H = Math.round(cv.clientHeight * e); if (!W || !H) return; if (cv.width !== W || cv.height !== H) { cv.width = W; cv.height = H; }
      const abre = macio(Math.min(1, pag)), ro = (1 - abre) * Math.PI, m = macio(ar), r = entre(I.longe, longe(), m), asp = W / H, { tras, dir, cima } = eixos(m);
      const centro = [(L / 2) * (1 - abre), 0, 0], olho = centro.map((c, i) => c + dir[i] * desvio[0] + cima[i] * desvio[1] + tras[i] * r), n = 0.03, f = 12;
      dobraLombada(ro);
      gl.viewport(0, 0, W, H); gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT); gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LEQUAL);
      gl.uniform3fv(U.olho, olho); gl.uniform3fv(U.dir, dir); gl.uniform3fv(U.cima, cima); gl.uniform3fv(U.tras, tras); gl.uniform4f(U.lente, 1 / (TV * asp), 1 / TV, (f + n) / (f - n), (2 * f * n) / (f - n));
      gl.uniform3fv(U.foco, foco(m)); gl.uniform1fv(U.forte, forte.map((v) => (v > APAGADO && v < 1 ? APAGADO + (1 - APAGADO) * macio((v - APAGADO) / (1 - APAGADO)) : v)));
      const pinta = (ps, roda, tinta) => { gl.uniform2f(U.roda, Math.cos(roda), Math.sin(roda)); for (const p of ps) { gl.bindTexture(gl.TEXTURE_2D, T[p.tex || 'beira']); gl.uniform4fv(U.cor, p.cor); gl.uniform1i(U.modo, p.modo); gl.uniform1i(U.mapa, (tinta && { papelEsq: 1, papelDir: 2 }[p.tex]) || 0); gl.bindVertexArray(p.vao); gl.drawArrays(gl.TRIANGLES, 0, p.n); } };
      pinta(direita, 0, !folha && !emCartas); pinta(esquerda, ro, rajada ? emCartas : folha ? folha.mapa : !emCartas); pinta([lombada, tampa], 0);
      const viraFolha = (fi, d, tintaF, tintaV) => { const p = dobraFolha(fi, d); pinta([frente], 0, tintaF); pinta([verso, orla], 0, tintaV); return p; }, juntas = []; let pts = null; // juntas: os pontos de todas as folhas no ar; pts: os da que leva o que está escrito
      if (folha) juntas.push((pts = viraFolha((folha.d > 0 ? macio(folha.t) : 1 - macio(folha.t)) * Math.PI, folha.d, folha.mapa, false)));
      else if (rajada) { // a caminho das cartas, a capa abre-se no mapa, que é a página antes delas. As que estão pousadas umas em cima das outras não se pintam, senão tremiam
        const a = angulos(), fim = FOLHAS - 1, ordem = [...a.keys()].sort((m, n) => (a[m] > 1.57) - (a[n] > 1.57) || (a[m] > 1.57 ? m - n : n - m));
        for (const k of ordem) if (!(a[k] === 0 && k && a[k - 1] === 0) && !(a[k] === Math.PI && k < fim && a[k + 1] === Math.PI)) juntas.push(viraFolha(a[k], 1, emCartas && k === 0, !emCartas && k === fim));
        juntas.push((pts = dobraFolha(a[fim], 1)));
      } else if (aAbrir) juntas.push((pts = dobraFolha(Math.PI, 1)));
      paraAsCartas(r, centro[0] + desvio[0], pts, juntas);
      // cada botão por baixo do seu desenho, só com o mapa aberto e virado para nós
      const largo = cv.clientWidth, alto = cv.clientHeight, ha = noMapa() && tras[2] > 0.2;
      for (const [i, b] of irs) {
        if ((b.hidden = !ha || (i !== novo && forte[i] < 1))) continue; if (i === novo) b.style.opacity = macio((forte[i] - APAGADO) / (1 - APAGADO)); const [x0, , x1, y1] = LivroLugares.caixas[i], m = (x0 + x1) / 1136;
        const q = [(m < 1 ? m * 0.95 + 0.05 - 1 : (m - 1) * 0.95) * L, A - ((y1 / LivroLugares.alto) * 0.918 + 0.042), Z0].map((v, k) => v - olho[k]), em = (e) => q[0] * e[0] + q[1] * e[1] + q[2] * e[2], z = -em(tras);
        b.style.left = (em(dir) / (TV * asp * z) * 0.5 + 0.5) * largo + 'px'; b.style.top = (0.5 - (em(cima) / (TV * z)) * 0.5) * alto + 'px';
      }
    }
    // Diz a cartas-livro.js onde está o papel, na folha que se vira, para o que lá está escrito ir com ele. Tudo em alturas de página, com a lombada em x = 0; a = a altura de uma página em px, parada; px = agora; P = a perspetiva do CSS que dá a mesma câmara; cobre = até onde as folhas no ar tapam cada página
    function paraAsCartas(r, c, pts, juntas) {
      const q = folha || aAbrir; if (!q) return; const X = (x, z) => (x - c) / (1 - z / r) + c, H = cv.clientHeight, g = { r, c, dy: desvio[1], P: H / (2 * TV), px: H / (2 * TV * r), a: paraCartas().px, X };
      const xs = juntas.flat().map(([x, z]) => X(x, z)); g.pts = pts.filter((_, i) => i % 4 === 0); g.cobre = [folha ? Math.min(0, ...xs) : 0, Math.max(0, ...xs)];
      q.quadro(g);
    }
    // com o mapa aberto, a vista aproxima-se até o livro encher a largura do ecrã, centrada no sítio onde se está (utilizador)
    let pousou = false;
    const paraCartas = () => { const asp = cv.clientWidth / Math.max(1, cv.clientHeight), alto = (Math.max((A + O) / TV, (L + O) / (TV * asp)) * 1.1 + 0.08) * TV, z = Math.min((0.9 * alto) / A, (alto * asp * Math.max(0.6, 1 - 230 / cv.clientWidth)) / (L + O)); return { z, px: (cv.clientHeight * A * z) / alto }; }; // a página com nove décimos da altura do ecrã, ou menos, para as setas caberem ao lado; px = a altura dela
    function pousa() {
      const asp = cv.clientWidth / Math.max(1, cv.clientHeight), alto = (Math.max((A + O) / TV, (L + O) / (TV * asp)) * 1.1 + 0.08) * TV, z = Math.max(1, Math.min(8, (alto * asp) / (L + O))); // alto: meia altura que se vê sem zoom
      const [, y0, , y1] = LivroLugares.caixas[aqui], y = A - (((y0 + y1) / 2 / LivroLugares.alto) * 0.918 + 0.042), m = Math.max(0, A + O - alto / z); // m: até onde se sobe ou desce sem mostrar o que está para fora do livro
      voo = { t: 0, de: [vista.vira, vista.inclina, vista.zoom, ...desvio], para: [0, 0, z, 0, Math.max(-m, Math.min(m, y))] };
    }
    function passo(agora) {
      pedido = 0; if (morto) return; const dt = Math.min(0.05, (agora - (antes || agora)) / 1000); antes = agora;
      if (rajada) { const t0 = rajada.t; rajada.t += dt; for (let k = 0; k < FOLHAS; k++) if (t0 < DE + CADA * k && rajada.t >= DE + CADA * k) som('rapida', 1.25 - 0.1 * k, 0.9); }
      if (aFechar) { // fecha-se a capa e, já a caminho do canto, endireita-se ao contrário: acaba como o ícone
        const f = aFechar, corre = (de, dura) => Math.max(0, Math.min(1, (f.t - de) / dura)); f.t += dt; const k = macio(corre(0, 0.35));
        vista.vira = entre(f.vista.vira, 0, k); vista.inclina = entre(f.vista.inclina, 0, k); vista.zoom = entre(f.vista.zoom, 1, k); desvio = f.desvio.map((v) => entre(v, 0, k)); pag = f.pag * (1 - corre(0, 0.38)); ar = f.ar * (1 - corre(0.12, 0.45));
        desenha(); if (f.t >= 0.57) return f.fim(); return pede();
      }
      if (ar < 1) ar = Math.min(1, ar + dt / VOA);
      if (atraso > 0) atraso -= dt; else if (pag !== 1) pag = calmo ? 1 : Math.min(1, pag + dt / passo1);
      if (noMapa() && !pousou) { pousou = true; pousa(); }
      if (voo) { voo.t = calmo ? 1 : Math.min(1, voo.t + dt / 0.6); const k = macio(voo.t), m = (i) => voo.de[i] * (1 - k) + voo.para[i] * k; vista.vira = m(0); vista.inclina = m(1); vista.zoom = m(2); desvio = [m(3), m(4)]; if (voo.t === 1) voo = null; }
      if (folha && (!voo || (voo.t > 0.45 && !voo.de[0] && !voo.de[1]))) { if (!folha.soou) { folha.soou = true; som('folha'); } folha.t = calmo ? 1 : Math.min(1, folha.t + dt / 0.8); } // do mapa para as cartas, primeiro a vista afasta-se
      const mexe = sitios(dt); desenha(); if (!visto) { visto = true; aoVer(); }
      if (rajada && rajada.t >= FIM && pag === 1) { rajada = null; pede(); }
      if (aAbrir && pag === 1 && !rajada) { const { fim } = aAbrir; aAbrir = null; fim(); }
      if (folha?.t === 1 && !voo) { const { fim, d, mapa } = folha; folha = null; if (mapa && d < 0) { emCartas = false; pousou = true; pousa(); } pede(); fim(); } // de volta ao mapa, a vista aproxima-se outra vez
      if (pag !== 1 || ar < 1 || voo || folha || rajada || mexe) pede(); else if (!pedido) { antes = 0; quieto(); }
    }
    const pede = () => { if (!morto) pedido ||= requestAnimationFrame(passo); };
    const prende = () => { const m = 1 - 1 / vista.zoom; desvio = [Math.max(-L * m, Math.min(L * m, desvio[0])), Math.max(-A * m, Math.min(A * m, desvio[1]))]; };
    const noPonto = (e) => { const r = cv.getBoundingClientRect(); return [(((e.clientX - r.left) / r.width) * 2 - 1) * TV * (r.width / r.height), (1 - ((e.clientY - r.top) / r.height) * 2) * TV]; };
    const aproxima = (z, p) => { const d = longe(); vista.zoom = Math.max(1, Math.min(8, z)); const m = d - longe(); desvio = [desvio[0] + p[0] * m, desvio[1] + p[1] * m]; prende(); voo = null; pede(); }; // o que está debaixo do ponteiro fica no sítio
    cv.addEventListener('wheel', (e) => { e.preventDefault(); aproxima(vista.zoom * Math.exp(-e.deltaY * 0.0015), noPonto(e)); }, { passive: false });
    // arrastar roda o livro; com zoom, passeia-se pela página. Dois dedos aproximam
        const dedos = new Map();
    cv.onpointerdown = (e) => { dedos.set(e.pointerId, e); cv.setPointerCapture(e.pointerId); voo = null; };
    cv.onpointerup = cv.onpointercancel = (e) => dedos.delete(e.pointerId);
    cv.onpointermove = (e) => {
      const de = dedos.get(e.pointerId); if (!de) return; const outro = [...dedos.values()].find((d) => d.pointerId !== e.pointerId); dedos.set(e.pointerId, e);
      if (outro) { const h = (p) => Math.hypot(p.clientX - outro.clientX, p.clientY - outro.clientY) || 1; return aproxima((vista.zoom * h(e)) / h(de), noPonto({ clientX: (e.clientX + outro.clientX) / 2, clientY: (e.clientY + outro.clientY) / 2 })); }
      const dx = e.clientX - de.clientX, dy = e.clientY - de.clientY;
      if (vista.zoom > 1.02) { const k = (2 * TV * longe()) / cv.clientHeight; desvio = [desvio[0] - dx * k, desvio[1] + dy * k]; prende(); }
      else { vista.vira = ((((vista.vira - dx * 0.4 + 180) % 360) + 360) % 360) - 180; vista.inclina = Math.max(-85, Math.min(85, vista.inclina + dy * 0.4)); }
      pede();
    };
    const quadra = () => { vista.vira = vista.inclina = 0; vista.zoom = paraCartas().z; desvio = [0, 0]; voo = null; }; // o livro inteiro, como as cartas o querem
    const muda = () => { mede(paraCartas().px); if (emCartas && !aFechar) { quadra(); if (folha) folha.t = 1; } pede(); };
    addEventListener('resize', muda); mede(paraCartas().px); pede();
    return { assente, pronto: () => pag === 1 && !rajada && !folha, // aberto e parado
      comeca(o) { emCartas = true; aAbrir = o; mede(paraCartas().px); quadra(); pede(); }, // abre-se já nas cartas. o.quadro(g) a cada imagem, com g de paraAsCartas; o.fim() quando está aberto
      folheia(o) { if (aFechar) return; folha = { ...o, t: 0 }; mede(paraCartas().px); if (!emCartas) { emCartas = true; dedos.clear(); voo = { t: 0, de: [vista.vira, vista.inclina, vista.zoom, ...desvio], para: [0, 0, paraCartas().z, 0, 0] }; } pede(); }, // vira uma folha: o.d = 1 para a frente, -1 para trás; o.mapa = se o mapa é a página de antes
      fecha(fim) { if (calmo) return fim(); if (aFechar) return; aFechar = { t: 0, pag, ar, vista: { ...vista }, desvio, fim }; rajada = folha = aAbrir = voo = null; dedos.clear(); pede(); }, // volta para o canto; fim() quando lá chega
      deita() { morto = true; removeEventListener('resize', muda); gl.getExtension('WEBGL_lose_context')?.loseContext(); } };
  }

  // ---------- no jogo ----------
  // cada página diz: aqui() = em que sítio se está; estado() = o jogo como se guardaria agora, ou null se não se guarda; marca(m) = onde pôr os sítios já visitados, que estado() tem de trazer em mapa; acabou() = se já se venceu o Adamastor;
  // opcionais: temCartas() = false enquanto não se tem o primeiro pacote, e o livro só tem o mapa; aoChegar(nome) = uma função com o que se diz por cima do livro da primeira vez nesse sítio, ou nada;
  // livre() = se ninguém está a meio de uma cena ou de um passo; ocupa(sim) = começa e acaba uma cena, sem falas; leva(nome), só na cidade = muda-se de sítio sem sair da página, e diz se o fez
  let jogo = null, vistos = new Set(), livro = null, aVir = false, cartas = null;
  const caixa = document.createElement('div'), botao = document.createElement('button'); caixa.id = 'livro'; caixa.hidden = true; botao.id = 'livro-abre'; botao.setAttribute('aria-label', 'Abrir o livro');
  const estilo = document.createElement('style'); estilo.textContent = `
    #livro-abre { position: fixed; z-index: 5; right: calc(12px + var(--borda-right, env(safe-area-inset-right, 0px))); top: calc(62px + var(--borda-top, env(safe-area-inset-top, 0px))); width: 50px; height: 58px; padding: 0; border: 0; background: none; cursor: pointer; touch-action: manipulation; }
    #livro-abre img { display: block; width: auto; height: 58px; margin: auto; filter: drop-shadow(0 3px 4px rgba(0, 0, 0, .5)); }
    #livro-abre:hover img { transform: translateY(-2px); } :is(#livro-abre, #livro button):focus-visible { outline: 3px solid #fde047; outline-offset: 2px; }
    :is(.cena, .bau-perto, .esfera-gira, .sem-livro) #livro-abre { visibility: hidden; } .livro-aberto #cenas { visibility: hidden; }
    body.livro-aberto #livro-abre { z-index: 9; visibility: visible; pointer-events: none; } body.livro-no-ar #livro-abre { visibility: hidden !important; } /* fica à vista até o livro em 3D aparecer no lugar dele */
    #livro { position: fixed; inset: 0; z-index: 8; background: rgba(12, 7, 6, .78); outline: none; animation: livro-escurece .3s ease-out; } #livro .botoes { animation: livro-vem .3s ease-out; } @keyframes livro-escurece { from { background-color: transparent; } } @keyframes livro-vem { from { opacity: 0; } }
    #livro[hidden] { display: none; } #livro canvas { position: absolute; inset: 0; width: 100%; height: 100%; display: block; touch-action: none; cursor: grab; }
    #livro.sozinho :is(canvas, #cl) { pointer-events: none; } #livro.com-fala .botoes { display: none; } body.livro-fala #cenas { visibility: visible; z-index: 9; }
    #livro.a-fechar { background-color: transparent; transition: background-color .5s; } #livro.a-fechar * { pointer-events: none !important; } #livro.a-fechar :is(#cl, .vira, .botoes) { opacity: 0; transition: opacity .12s; }
    /* o X, as setas e o Regressar são os do Duelo Lusitano (CornerX.tsx, QuickMatch.tsx, BackLink.tsx): ouro com contorno a tinta, sem caixa */
    #livro .botoes { position: absolute; z-index: 3; right: calc(12px + var(--borda-right, env(safe-area-inset-right, 0px))); top: calc(10px + var(--borda-top, env(safe-area-inset-top, 0px))); display: flex; flex-direction: column; gap: 20px; }
    #livro .botoes button { position: relative; display: grid; place-items: center; width: clamp(28px, 4.6dvh, 38px); height: clamp(28px, 4.6dvh, 38px); padding: 0; border: 0; background: none; color: #e9d9a8; cursor: pointer; touch-action: manipulation; transition: transform .15s; filter: drop-shadow(1.5px 0 0 #04100d) drop-shadow(-1.5px 0 0 #04100d) drop-shadow(0 1.5px 0 #04100d) drop-shadow(0 -1.5px 0 #04100d) drop-shadow(2.5px 2.5px 0 #04100d); }
    #livro .botoes button::after { content: ''; position: absolute; inset: -9px; } #livro .botoes button:hover { transform: scale(1.1); } #livro .botoes svg { width: 78%; height: 78%; }
    #livro .vira { position: absolute; z-index: 3; top: 50%; translate: 0 -50%; box-sizing: border-box; display: grid; justify-items: center; align-content: center; gap: 4px; min-width: 64px; min-height: 84px; padding: 0; border: 0; background: none; color: #e2c983; font: 700 clamp(.62rem, 1.9dvh, .8rem)/1 'Cinzel', Georgia, serif; letter-spacing: .1em; text-transform: uppercase; white-space: nowrap; cursor: pointer; touch-action: manipulation; filter: drop-shadow(1.5px 0 0 #04100d) drop-shadow(-1.5px 0 0 #04100d) drop-shadow(0 1.5px 0 #04100d) drop-shadow(0 -1.5px 0 #04100d); }
    #livro .vira[hidden] { display: none; } #livro .vira svg { width: clamp(24px, 7.5dvh, 40px); height: clamp(24px, 7.5dvh, 40px); transition: transform .15s; } #livro .vira:hover svg { transform: scale(1.1); } #livro .vira:active { opacity: .7; }
    #livro .vira.antes { left: var(--borda-left, env(safe-area-inset-left, 0px)); } #livro .vira.depois { right: var(--borda-right, env(safe-area-inset-right, 0px)); } #livro.nas-cartas .vira.antes { left: auto; right: calc(50% + var(--a) * .642 + 4px); } #livro.nas-cartas .vira.depois { right: auto; left: calc(50% + var(--a) * .642 + 4px); } /* encostadas ao livro */
    #livro.nas-cartas canvas { pointer-events: none; }
    #livro svg { display: block; width: 100%; height: 100%; }
    #livro .ir { position: absolute; padding: 0; border: 0; background: none; translate: -50% -25%; color: #e2c983; font: 700 clamp(.72rem, 2.7dvh, 1rem)/1 'Cinzel', Georgia, serif; letter-spacing: .1em; text-transform: uppercase; white-space: nowrap; cursor: pointer; touch-action: manipulation; filter: drop-shadow(1.5px 0 0 #04100d) drop-shadow(-1.5px 0 0 #04100d) drop-shadow(0 1.5px 0 #04100d) drop-shadow(0 -1.5px 0 #04100d); } #livro .ir[hidden] { display: none; } /* como as setas */
    #livro .ir::after { content: ''; position: absolute; inset: -15px -12px; } #livro .ir:hover { color: #f0d98c; } #livro .ir:active { opacity: .7; } #livro .ir.nome { pointer-events: none; }
    /* a janela e os botões do Duelo Lusitano (SymFrame, em Dialogue.tsx; PlateButton, em Buttons.tsx; a pergunta de Options.tsx) */
    #livro .pergunta { position: absolute; inset: 0; z-index: 4; display: grid; place-items: center; padding: 1rem; background: rgba(0, 0, 0, .55); animation: livro-vem .2s ease-out; }
    #livro .janela { position: relative; box-sizing: border-box; width: min(92%, 27rem); padding: clamp(24px, 6.6dvh, 40px) clamp(30px, 6.2dvh, 46px) clamp(22px, 5.6dvh, 36px); text-align: center; background: linear-gradient(#0c372d, #061b17) padding-box, linear-gradient(#e2c983, #b59449 40%, #7d6230) border-box; border: 3.5px solid transparent; box-shadow: 0 0 0 1px rgba(4, 7, 6, .92), 0 8px 0 #04100d, 0 11px 8px rgba(0, 0, 0, .6); }
    #livro .janela::before { content: ''; position: absolute; inset: 5.5px; border: 1px solid #9a7d45; outline: .7px solid rgba(154, 125, 69, .45); outline-offset: -4px; pointer-events: none; }
    #livro .janela > svg { position: absolute; width: clamp(18px, 5dvh, 28px); height: clamp(18px, 5dvh, 28px); overflow: visible; } #livro .janela > svg:nth-of-type(1) { left: 3.5px; top: 3.5px; } #livro .janela > svg:nth-of-type(2) { right: 3.5px; top: 3.5px; scale: -1 1; } #livro .janela > svg:nth-of-type(3) { left: 3.5px; bottom: 3.5px; scale: 1 -1; } #livro .janela > svg:nth-of-type(4) { right: 3.5px; bottom: 3.5px; scale: -1 -1; }
    #livro .canto { position: absolute; z-index: 1; right: calc(-3.5px - clamp(6px, 1.2dvh, 12px)); top: calc(-3.5px - clamp(8px, 1.6dvh, 14px)); display: grid; place-items: center; width: clamp(28px, 4.6dvh, 38px); height: clamp(28px, 4.6dvh, 38px); padding: 0; border: 0; background: none; color: #e9d9a8; cursor: pointer; touch-action: manipulation; transition: transform .15s; filter: drop-shadow(1.5px 0 0 #04100d) drop-shadow(-1.5px 0 0 #04100d) drop-shadow(0 1.5px 0 #04100d) drop-shadow(0 -1.5px 0 #04100d) drop-shadow(2.5px 2.5px 0 #04100d); } #livro .canto::after { content: ''; position: absolute; inset: -8px; } #livro .canto:hover { transform: scale(1.1); } #livro .canto svg { width: 70%; height: 70%; } /* CornerX.tsx */
    #livro .janela p { margin: 0; color: #f1e4c6; font: 500 clamp(.88rem, 3.9dvh, 1.08rem)/1.35 'Inter', system-ui, sans-serif; text-shadow: none; text-wrap: balance; } #livro .escolhas { display: flex; justify-content: center; gap: clamp(10px, 2.4dvh, 18px); margin-top: clamp(14px, 4.4dvh, 26px); }
    #livro .placa { position: relative; width: clamp(116px, 34dvh, 158px); aspect-ratio: 124 / 36; padding: 0; border: 0; background: none; color: #dfb565; font: 700 clamp(.7rem, 3dvh, .9rem)/1 'Cinzel', Georgia, serif; letter-spacing: .1em; text-transform: uppercase; text-shadow: none; cursor: pointer; touch-action: manipulation; } #livro .placa.creme { color: #4e2a0c; }
    #livro .placa svg { position: absolute; inset: 0; overflow: visible; } #livro .placa span { position: relative; display: block; } #livro .placa :is(.face, span) { transition: transform .14s cubic-bezier(.2, .8, .2, 1); } #livro .placa:hover :is(.face, span) { transform: translateY(-2px); } #livro .placa:active :is(.face, span) { transform: translateY(3px); }
    #livro-preto { position: fixed; inset: 0; z-index: 8; background: #000; opacity: 0; visibility: hidden; transition: opacity .6s, visibility .6s; } #livro-preto.fecha { opacity: 1; visibility: visible; }`;
  const placa = (texto, creme) => `<button class="placa${creme ? ' creme' : ''}"><svg viewBox="0 0 124 36" aria-hidden="true"><defs><linearGradient id="livro-latao" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2c983"/><stop offset=".4" stop-color="#b59449"/><stop offset="1" stop-color="#7d6230"/></linearGradient><linearGradient id="livro-jade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#176149"/><stop offset=".5" stop-color="#0e4334"/><stop offset="1" stop-color="#05201a"/></linearGradient><linearGradient id="livro-creme" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2e4c2"/><stop offset="1" stop-color="#cfb07a"/></linearGradient></defs><path d="M11.5 4H112.5L124 22L112.5 40H11.5L0 22Z" fill="#04100d"/><g class="face"><path d="M11.5 0H112.5L124 18L112.5 36H11.5L0 18Z" fill="url(#livro-latao)"/><path d="M12.5 2H111.5L121.6 18L111.5 34H12.5L2.4 18Z" fill="url(#livro-${creme ? 'creme' : 'jade'})"/><path d="M14.5 4.6H109.5L118 18L109.5 31.4H14.5L6 18Z" fill="none" stroke="#9a7d45" stroke-opacity=".75" stroke-width=".8"/></g></svg><span>${texto}</span></button>`;
  const ROSETA = '<svg viewBox="0 0 24 24" fill="none" stroke="#e7c25e" stroke-linecap="round" aria-hidden="true"><path d="M2 9V2H9" stroke-width="1.5"/><path d="M2 14A12 12 0 0 0 14 2" stroke-width=".7"/><path d="M2 10A8 8 0 0 0 10 2" stroke-width=".6" opacity=".8"/><path d="M2 2Q9 3.5 10 10Q3.5 9 2 2Z" fill="#e7c25e" fill-opacity=".35" stroke-width=".6"/><path d="M14 2C17 2 19 3.5 18 5.5C17 7 15 6 15.5 4.5M2 14C2 17 3.5 19 5.5 18C7 17 6 15 4.5 15.5" stroke-width=".6"/><circle cx="10" cy="10" r="1.1" fill="#e7c25e" stroke="none"/><circle cx="3.6" cy="3.6" r="1.3" fill="#e7c25e" stroke="none"/></svg>';
  const preto = document.createElement('div'); preto.id = 'livro-preto';
  const risco = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;

  // sem 'mapa' (um jogo guardado antes de haver livro), tira-se do que já lá se fez
  function jaVistos(s) {
    if (Array.isArray(s?.mapa)) return s.mapa; if (!s?.sinais) return [];
    const { sinais: n } = s, tem = { viela: true, esgoto: n.dorminhoco, travessa: n.bandido3 || n.povinho || s.eu?.y >= 40, floresta: s.floresta, porto: s.porto, castelo: s.castelo, biblioteca: s.biblioteca, cais: s.cais };
    return HISTORIA.filter((k) => tem[k]);
  }
  const podeIr = (nome) => vistos.has(nome) && nome !== jogo.aqui() && (jogo.acabou() || !(PRESOS.includes(nome) || PRESOS.includes(jogo.aqui())));

  // as cartas que se têm, { carta: quantas }, ou null se ainda não há nenhuma. A experimentar sem cartas, mostram-se todas
  function minhasCartas() {
    if (!window.LivroCartas || jogo.temCartas?.() === false) return null; const c = window.Cena?.estado?.()?.colecao ?? {}; if (Object.values(c).some((n) => n > 0)) return c;
    return aExperimentar() || !jogo.estado() ? Object.fromEntries(LivroCartasDados.map((k) => [k.id, 1])) : null;
  }

  // novo = o sítio onde se acaba de chegar pela primeira vez; durante() = o que se diz por cima do livro aberto. Com um ou com outro o livro é que manda: não tem setas nem nomes, a não ser o do sítio novo, e fecha-se sozinho (utilizador)
  async function abre(novo, durante) {
    if (livro || aVir) return; aVir = true; const sozinho = !!(novo || durante); let falhou = false;
    if (aExperimentar() || !jogo.estado()) vistos = new Set(novo ? HISTORIA.slice(0, HISTORIA.indexOf(novo) + 1) : jogo.acabou() ? HISTORIA : HISTORIA.slice(0, Math.max(5, HISTORIA.indexOf(jogo.aqui()) + 1))); // a experimentar: os cinco primeiros, ou tudo até aqui
    jogo.ocupa(true); document.body.classList.add('livro-aberto'); abafaTudo(true); if (window.Sons?.ac && window.LivroSons) for (const k in LivroSons) leSom(Sons.ac, k);
    try {
      if (novo) await espera(700); // primeiro vê-se onde se chegou
      caixa.innerHTML = `<canvas aria-hidden="true"></canvas><button class="vira antes" hidden>${risco('M15 18L9 12L15 6')}<span></span></button><button class="vira depois" hidden>${risco('M9 18L15 12L9 6')}<span></span></button><div class="botoes"><button aria-label="Fechar o livro">${risco('M5 5L19 19M19 5L5 19')}</button></div>`;
      caixa.hidden = false; caixa.focus({ preventScroll: true });
      const fechar = caixa.querySelector('.botoes button'); fechar.onclick = () => fecha();
      caixa.classList.toggle('sozinho', sozinho); caixa.classList.toggle('com-fala', !!durante); const irs = (sozinho ? [] : HISTORIA.filter(podeIr)).map((n) => { const b = document.createElement('button'); b.className = 'ir'; b.hidden = true; b.textContent = NOMES[n]; b.setAttribute('aria-label', 'Ir para ' + ARTIGOS[n] + ' ' + NOMES[n]); b.onclick = () => pergunta(n); caixa.append(b); return [SITIOS.indexOf(n), b]; });
      if (novo) { const s = document.createElement('span'); s.className = 'ir nome'; s.hidden = true; s.textContent = NOMES[novo]; caixa.append(s); irs.push([SITIOS.indexOf(novo), s]); } // o nome do sítio novo, só para ler: aparece com o desenho (utilizador)
      const l = await monta(caixa.querySelector('canvas'), { vistos: new Set([...vistos].map((n) => SITIOS.indexOf(n))), novo: novo ? SITIOS.indexOf(novo) : -1, aqui: SITIOS.indexOf(jogo.aqui()), irs, mede: (px) => caixa.style.setProperty('--a', px + 'px'), som, icone: () => botao.firstChild.getBoundingClientRect(), aoVer: () => document.body.classList.add('livro-no-ar') });
      if (caixa.hidden) return void l.deita(); // fechou-se antes de estar pronto
      livro = l; som('abre');
      // as setas dos lados, cada uma [palavra, o que faz] ou nada
      let abriu = false, atual = [], tSetas = 0; const setas = caixa.querySelectorAll('.vira'), mostraSetas = () => { clearTimeout(tSetas); if (!abriu && l.pronto()) abriu = true; setas.forEach((b, i) => { const q = atual[i]; b.hidden = sozinho || !q || !abriu; if (q) { b.lastChild.textContent = q[0]; b.onclick = q[1]; } }); if (!abriu && !caixa.hidden) tSetas = setTimeout(mostraSetas, 50); }, poeSetas = (...quais) => { atual = quais; mostraSetas(); }; // as setas e a palavra só aparecem com o livro aberto de todo e parado (utilizador): antes, escondem-se
      const tenho = minhasCartas(), noMapa = () => { caixa.classList.remove('nas-cartas'); poeSetas(null, tenho && ['Cartas', () => { if (!l.pronto()) return; caixa.classList.add('nas-cartas'); cartas.doMapa(); }]); };
      if (tenho) cartas = LivroCartas.abre(caixa, { tenho, poeSetas, livro: l, noMapa });
      if (tenho && !novo) { caixa.classList.add('nas-cartas'); cartas.comeca(); } else noMapa();
    } catch (e) { console.error(e); falhou = true; if (novo && !aExperimentar()) { vistos.delete(novo); jogo.marca([...vistos]); } arruma(); if (!sozinho) solta(); } finally { aVir = false; } // sem livro, joga-se na mesma, e o sítio novo fica por mostrar até lá se voltar
    if (!sozinho) return; const l = livro; if (falhou) { if (durante) await diz(durante); return solta(); }
    await Promise.race([l.assente, espera(30000)]); if (livro !== l) return; // pode ter-se fechado antes, no X
    if (durante) await diz(durante); else await espera(1200);
    if (livro === l) await fecha();
  }
  async function diz(durante) { document.body.classList.add('livro-fala'); try { await durante(); } catch (e) { console.error(e); } document.body.classList.remove('livro-fala'); } // as falas passam para a frente do livro
  const solta = () => { document.body.classList.remove('livro-aberto', 'livro-no-ar'); abafaTudo(false); jogo.ocupa(false); };
  function arruma() { cartas?.deita(); cartas = null; caixa.classList.remove('nas-cartas', 'a-fechar', 'sozinho', 'com-fala'); livro?.deita(); livro = null; caixa.hidden = true; caixa.replaceChildren(); }
  function fecha() {
    if (caixa.hidden || preto.classList.contains('fecha') || caixa.classList.contains('a-fechar')) return; const fim = () => { arruma(); solta(); }; if (!livro) return fim();
    caixa.querySelector('.pergunta')?.remove(); caixa.classList.add('a-fechar'); abafaTudo(false); return new Promise((f) => livro.fecha(() => { fim(); f(); }));
  }

  // antes de sair: uma janela por cima do livro. Esc, M ou um toque fora dela é o mesmo que Cancelar
  const calaPergunta = () => { const p = caixa.querySelector('.pergunta'); p?.remove(); if (p) caixa.focus({ preventScroll: true }); return !!p; };
  function pergunta(nome) {
    if (!podeIr(nome) || caixa.querySelector('.pergunta') || preto.classList.contains('fecha')) return;
    const p = document.createElement('div'), texto = `Sair daqui e ir para ${ARTIGOS[nome]} ${NOMES[nome]}?`; p.className = 'pergunta'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true'); p.setAttribute('aria-label', texto);
    p.innerHTML = `<div class="janela">${ROSETA.repeat(4)}<p>${texto}</p><div class="escolhas">${placa('Cancelar')}${placa('Continuar', true)}</div><button class="canto" aria-label="Fechar">${risco('M5 5L19 19M19 5L5 19')}</button></div>`;
    const [nao, sim] = p.querySelectorAll('.placa'); p.querySelector('.canto').onclick = calaPergunta; sim.onclick = () => { calaPergunta(); vai(nome); }; nao.onclick = calaPergunta; p.onclick = (e) => { if (e.target === p) calaPergunta(); };
    caixa.append(p); nao.focus({ preventScroll: true });
  }

  // "Recomeçar", na última página do livro: pergunta, e a seguir apaga o jogo guardado e volta ao princípio (o som e a música ficam como estavam)
  function recomeca() {
    if (caixa.querySelector('.pergunta') || preto.classList.contains('fecha')) return;
    const p = document.createElement('div'), texto = 'Recomeçar o jogo do princípio? Perdes tudo o que ganhaste até agora.'; p.className = 'pergunta'; p.setAttribute('role', 'dialog'); p.setAttribute('aria-modal', 'true'); p.setAttribute('aria-label', texto);
    p.innerHTML = `<div class="janela">${ROSETA.repeat(4)}<p>${texto}</p><div class="escolhas">${placa('Cancelar')}${placa('Recomeçar', true)}</div><button class="canto" aria-label="Fechar">${risco('M5 5L19 19M19 5L5 19')}</button></div>`;
    const [nao, sim] = p.querySelectorAll('.placa'); p.querySelector('.canto').onclick = calaPergunta; nao.onclick = calaPergunta; p.onclick = (e) => { if (e.target === p) calaPergunta(); };
    sim.onclick = async () => { calaPergunta(); preto.style.background = '#000'; preto.classList.add('fecha'); await espera(650); arruma(); Guarda.apaga(); Guarda.vai(document.documentElement.dataset.cidade); };
    caixa.append(p); nao.focus({ preventScroll: true });
  }

  async function vai(nome) {
    if (!podeIr(nome) || preto.classList.contains('fecha')) return;
    preto.style.background = nome === 'cais' ? '#fff' : '#000'; preto.classList.add('fecha'); await espera(650); arruma(); // o cais começa em branco (adamastor.html)
    if (jogo.leva?.(nome)) { await espera(150); preto.classList.remove('fecha'); return solta(); }
    const cidade = document.documentElement.dataset.cidade, naCidade = ['viela', 'esgoto', 'travessa'].includes(nome), antes = jogo.estado(), s = antes && { ...antes, chegou: undefined, onde: naCidade ? undefined : nome === 'cais' ? 'biblioteca' : nome, eu: { ...CHEGADA[nome] } };
    if (s && !naCidade && nome !== 'cais') s[nome] = { ...s[nome], eu: null }; // eu: null = começa-se lá à entrada
    const semMarca = aExperimentar() || (s && location.protocol === 'file:'); // como em passaAoCais (biblioteca.js): a morada só pode levar uma coisa
    Guarda.vai(naCidade ? cidade : nome === 'cais' ? 'adamastor.html' + (semMarca ? '' : '#esfera') : nome + '.html', s, PONTO[nome] + '&visto'); // visto: a experimentar, quem viaja pelo livro já conhece o sítio (chega)
  }

  // A experimentar (dev.js) não há jogo guardado que diga onde já se esteve: conta como novo o sítio a que se chega por um portão, ou pelo salto para o começo dele; na cidade, o que se abre por uma porta e vem mais à frente na história do que os outros
  let maisLonge = -1;
  function novoAExperimentar(nome) {
    const i = HISTORIA.indexOf(nome), antes = maisLonge, q = new URLSearchParams(location.hash.slice(1)); maisLonge = Math.max(antes, i);
    return ['viela', 'esgoto', 'travessa'].includes(nome) ? antes >= 0 && i > antes : q.get('dev') === PONTO[nome] && !q.has('visto');
  }

  window.Livro = {
    CHEGADA, recomeca,
    get aberto() { return !!livro || aVir; },
    /** Uma vez por página, já com o jogo guardado lido. */
    prepara(o) {
      jogo = o; const s = o.estado(), emJogo = s && !aExperimentar();
      vistos = new Set(emJogo ? jaVistos(s) : []);
      if (emJogo) o.marca([...vistos]);
      const capa = new Image(); capa.alt = ''; capa.src = LivroIcone.src; botao.append(capa); document.head.append(estilo); document.body.append(botao, caixa, preto);
      caixa.tabIndex = -1; caixa.setAttribute('role', 'dialog'); caixa.setAttribute('aria-label', 'Livro do mapa');
      botao.onmousedown = (e) => e.preventDefault(); // sem isto o espaço voltava a carregar nele
      botao.onclick = () => { window.Voz?.acorda(); botao.blur(); this.abre(); };
      addEventListener('keydown', (e) => { if (e.ctrlKey || e.metaKey || e.altKey || e.repeat || caixa.classList.contains('a-fechar') || caixa.classList.contains('com-fala')) return; if (!caixa.hidden && (e.key === 'Escape' || e.key.toLowerCase() === 'm')) { e.preventDefault(); if (!calaPergunta()) fecha(); } else if (caixa.querySelector('.pergunta')) { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') caixa.querySelectorAll('.placa')[e.key === 'ArrowLeft' ? 0 : 1].focus(); } else if (!caixa.hidden && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) { const b = caixa.querySelector(e.key === 'ArrowLeft' ? '.vira.antes' : '.vira.depois'); if (b && !b.hidden) b.click(); } else if (caixa.hidden && e.key.toLowerCase() === 'm') this.abre(); });
    },
    async abre() { // à mão, fora das cenas; quem vai a meio de um passo acaba-o primeiro
      if (!jogo || this.aberto) return; dispatchEvent(new Event('blur')); // larga as setas, como ao mudar de janela
      for (let n = 0; n < 40 && !jogo.livre(); n++) { if (document.body.classList.contains('cena')) return; await espera(25); }
      if (jogo.livre() && !this.aberto) abre();
    },
    /** Ao chegar a um sítio: se for a primeira vez, abre-se no mapa, o desenho aparece e o livro fecha-se. Diz se abriu. */
    chega() {
      if (!jogo || this.aberto) return false; const nome = jogo.aqui();
      if (aExperimentar()) { if (!novoAExperimentar(nome)) return false; abre(nome, jogo.aoChegar?.(nome) || undefined); return true; }
      if (!jogo.estado() || vistos.has(nome)) return false;
      vistos.add(nome); jogo.marca([...vistos]); abre(nome, jogo.aoChegar?.(nome) || undefined); return true;
    },
    /** A meio de uma cena, abre-se na coleção, diz-se o que durante() disser e fecha-se sozinho. Acaba com a cena fechada (jogo.ocupa(false)). */
    mostraCartas: (durante) => abre(null, durante),
  };
})();
