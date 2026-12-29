// A chegada de noite, o começo de um jogo novo (chegada.html; quem lá manda é Guarda.chega, em guardar.js): de dentro de um bote que desliza até perto da cidade; depois, já em terra, o portão do porto a abrir. Antes de entrar olha-se para o mar, onde está a sombra do Adamastor, e entra-se à pressa.
// Corre o porto.js verdadeiro sem lhe mexer. Carrega-se depois de portao-3d.js e contorno.js e antes dele; põe-se entre ele e o WebGL, para baixar e apertar a vista, pôr os barcos desta cena e abrir as portas.
// Se porto.js mudar no que isto precisa, ou se alguma coisa falhar, passa-se logo à cidade, e o erro fica na consola.
(function () {
  const TEMPO = { hora: 0, clima: 0, nevoa: 0.2 }; // do utilizador: meia-noite, céu limpo; a névoa é pouca, para se ver a terra ao longe
  // o bote: por onde vai a vista, [x, z] no MAPA de porto.js (este e sul a crescer), numa curva de A a C puxada por B. Só um bocadinho, e apertada, para guardar a surpresa do porto (utilizador)
  const CAMINHO = { a: [8, -7], b: [9.62, -6.28], c: [10.89, -5.05] };
  const VISTA = { alto: 0.14, perto: 1.5, atras: 0.42 }; // alto: os olhos acima das tábuas do cais (a pé são 0.42); perto: quanto se aperta a vista; atras: a que distância do meio do bote se vai
  const PORTAO = { x: 13.5, ate: 13.95, z: 1.5, perto: 1.15 }; // onde está a vista em frente do portão, até onde se chega, e quanto se aperta
  const DURA = { escuro: 0.8, mostra: 1.6, bote: 6.5, troca: 0.8, terra: 0.45, chega: 0.8, abre: 1.7 }; // segundos: só o som; a imagem a aparecer; o bote (com 'mostra' e 'troca' dentro); escurecer no fim do bote; tudo preto, a desembarcar; aparecer o portão, ainda fechado; as portas a abrir
  const SUSTO = { perto: 1.15, pausa: 0.25, vira: 2.4, antes: 0.2, bate: 0.9, acende: 0.1, aceso: 0.3, apaga: 0.25, volta: 0.6, corre: 0.7, ate: 15.6, forca: 0.2, abafa: 1400 }; // perto: quanto se aperta a vista; vira: a espreitar, devagar (utilizador); antes: a olhar, ainda sem som; bate: do começo do som até se ouvir bem por cima do mar (medido, já abafado), quando os olhos se acendem; acende, aceso e apaga: os olhos, só durante o susto (utilizador); corre e ate: a entrada à pressa, e até que x; forca e abafa: do som, baixo e sem agudos (acima de tantos Hz)
  // a sombra: já toda de pé, como no fim da subida em adamastor.js, mas muito mais transparente (utilizador). x e z: onde ele se ergue na luta, o GIGANTE de adamastor.js (utilizador): se lá mudar, mudar aqui; vulto: quanto se vê (lá é 0.72); olhos: lá são 0.9; bruma: a névoa clara atrás dela, sem a qual não se via de noite. lado: a altura da imagem, em passos; lá é 9.9, aqui é mais alto (utilizador), quase até ao cimo do ecrã: acima de 13.5 corta-se-lhe a cabeça. O resto são as medidas de lá
  const SOMBRA = { x: 11.5, z: 21.1, vulto: 0.3, olhos: 0.2, bruma: 0.5, lado: 13, larga: 1.125, meio: 0.545, agua: 0.848, brilho: [0.4783, 0.1719, 0.5616, 0.1729] };
  const PARA = Math.atan2(SOMBRA.z - PORTAO.z, SOMBRA.x - PORTAO.ate); // para onde se olha, em radianos, de este para sul: para ele
  const BALANCO = { sobe: 0.012, roda: 0.35 }; // o bote no mar: passos e graus
  const SOM = { mar: 1, portao: 0.5 }; // a força do cais à noite, no bote e em frente do portão
  // os barcos que só estão aqui: a forma (o número em NO_MAR, de porto.js: 0 = bote, 1 = barco), x, z e para onde aponta a proa (0 = este, a crescer para sul)
  const BARCOS = [[1, 14.5, -4, 1.5], [0, 14.7, -1.7, 1.35], [1, 25, -8, 0.3]];
  // a linha de água de cada forma, para a espuma, em pontos da pintura (CASCOS, em porto.js): comprimento, altura, onde começa e acaba o casco e meia largura; h: a altura em NO_MAR
  const CASCO = [{ comprido: 806, alto: 220, re: 93, vante: 657, meia: 75, h: 0.36 }, { comprido: 899, alto: 460, re: 157, vante: 770, meia: 95, h: 0.95 }];
  const MAR = 0.32, OLHO = 0.42, RECUO = 0.42; // os mesmos de porto.js

  const $ = (id) => document.getElementById(id), calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const macio = (q) => { q = Math.max(0, Math.min(1, q)); return q * q * (3 - 2 * q); };
  const segue = () => location.replace(document.documentElement.dataset.cidade + '#chegada'), aviso = (e) => { console.error('chegada:', e); segue(); }; // segue: para a cidade (na aplicação é outra página: construir-app.mjs)
  addEventListener('error', (e) => aviso(e.error || e.message)); addEventListener('unhandledrejection', (e) => aviso(e.reason));

  const S = { bote: true, anda: 0, abre: 0, chega: 0, sobe: 0, vira: 0, sombra: 0, olhos: 0, entra: 0 }; // vira: do portão (0) para o mar (1); sombra: se ele lá está; olhos: quanto brilham; entra: a correr pelo portão dentro; bote: dentro dele (ou em frente do portão); anda: que parte do caminho; abre: as portas, de 0 a 1; chega: quanto a vista se chegou ao portão; sobe: o mar, agora
  const vista = { olho: [0, OLHO, 0], rodar: [1, 0, 0, 1], lente: [1, 1], nevoa: [0, 0, 0] }; // a câmara do quadro que se está a desenhar, como porto.js a manda
  const desce = () => (S.bote ? VISTA.alto + S.sobe - OLHO : 0);

  // ---------- as portas e os barcos, apanhados enquanto porto.js os monta ----------
  const lotes = {}, tracos = {}, deFolha = new WeakMap(), deMolde = new Map(); let arco = null; // lotes: onde começa cada um e quantos vértices tem; tracos: os contornos de cada barco; arco: o portão
  const P3 = window.Portao3D, Contorno = window.Contorno;
  if (P3) window.Portao3D = { ...P3,
    forma(o) { const f = P3.forma(o); arco = { ...f, inteiro: f.corpo.concat(f.alem) }; return { ...f, corpo: arco.inteiro }; }, // o escuro para lá das portas vai com o arco
    sitios(v) { const s = P3.sitios(arco && v === arco.inteiro ? arco.corpo : v), i = arco ? arco.folhas.findIndex((p) => p.v === v) : -1; if (i >= 0) deFolha.set(s, i); return s; },
  };
  let Tinta = null; window.Contorno = (gl) => {
    Tinta = Contorno(gl); return { ...Tinta,
      molda(pos, ...mais) { const m = Tinta.molda(pos, ...mais); if (m && deFolha.has(pos)) deMolde.set(m, deFolha.get(pos)); return m; },
      apanha(g, passo, faz, grosso) {
        const eram = {}; for (const n in g) eram[n] = g[n].q.length;
        const m = Tinta.apanha(g, passo, faz, grosso); let de = 0;
        for (const n in g) { const q = g[n].q.length; lotes[n] = [de, q]; de += q; if (m && /^barquinho/.test(n) && q > (eram[n] || 0)) (tracos[n] = tracos[n] || []).push(m); } // o último barco é a última coisa a contornar: aí as contas já são as certas
        return m;
      },
      risca(moldes, o, alfa) {
        Tinta.risca(moldes.filter((m) => !deMolde.has(m)), o, alfa); if (!moldes.some((m) => deMolde.has(m))) return;
        for (const [m, i] of deMolde) Tinta.risca([m], { ...o, ...daPorta(i) }, alfa);
        for (const b of barcos()) Tinta.risca(tracos[b.lote] || [], { ...o, ...doBarco(b) }, alfa);
      },
    };
  };
  const daPorta = (i) => P3.vista(arco.folhas[i], S.abre, vista.olho, vista.rodar[0], vista.rodar[1]);

  // ---------- os barcos desta cena ----------
  // Foram montados noutro sítio: para os pôr aqui, move-se e roda-se a vista ao contrário, como em 'navega', de porto.js
  let NO_MAR = null; // onde porto.js montou cada forma; ver leSitios
  function barcos() {
    const t = calmo.matches ? 0 : (performance.now() / 1000) % 3600, [hx, hz] = vista.rodar, lista = BARCOS.map(([forma, x, z, rumo], i) => ({ forma, x, z, rumo, sobe: 0.013 * Math.sin(t * 0.9 + i * 2.1), i }));
    if (S.bote) lista.push({ forma: 0, x: vista.olho[0] + hx * VISTA.atras, z: vista.olho[2] + hz * VISTA.atras, rumo: Math.atan2(hz, hx), sobe: S.sobe, i: 3, meu: true }); // o de quem vê vai sempre com a vista
    return lista.map((b) => ({ ...b, lote: 'barquinho' + b.forma }));
  }
  function doBarco({ forma, x, z, rumo, sobe }) {
    const s = NO_MAR[forma], g = rumo - s.rumo, c = Math.cos(g), q = Math.sin(g), X = vista.olho[0] - x, Z = vista.olho[2] - z, [dx, dz] = vista.rodar, a = dx * c + dz * q, b = dz * c - dx * q;
    return { olho: [s.x + X * c + Z * q, vista.olho[1] - sobe, s.z + Z * c - X * q], rodar: [a, b, -b, a] };
  }
  /** A espuma à volta do casco, como em porto.js: do lado de quem olha; no bote de quem vê, dos dois. */
  function espuma(b, v) {
    const C = CASCO[b.forma], k = C.h / C.alto, c = Math.cos(b.rumo), q = Math.sin(b.rumo), tom = (0.17 + b.i * 0.29) % 1, vx = vista.olho[0] - b.x, vz = vista.olho[2] - b.z, m = Math.hypot(vx, vz) || 1, f = -(vx * vista.rodar[0] + vz * vista.rodar[1]);
    if (!b.meu && f < 0.5) return;
    const linha = []; for (let i = 0; i <= 16; i++) { const u = i / 8 - 1; linha.push([k * (C.re + ((C.vante - C.re) * i) / 16 - C.comprido / 2), k * C.meia * (1 - Math.abs(u) ** 2.3), u]); }
    const ponta = (p, o) => [p[0] * 1.125 - o[0] * 0.125, 0, p[2] * 1.25], P = [ponta(linha[0], linha[16]), ...linha, ponta(linha[16], linha[0])];
    for (const lado of b.meu ? [1, -1] : [-q * vx + c * vz > 0 ? 1 : -1]) {
      const D = b.meu ? 0.2 : Math.min(0.45 * f, (0.16 * k * C.comprido * f) / (vista.olho[1] + desce() + MAR)), [fx, fz] = b.meu ? [-q * lado, c * lado] : [vx / m, vz / m]; // para onde a espuma alarga
      const em = ([s, w, u], n) => v.push(b.x + s * c - lado * w * q + fx * (n - 0.05) * D, -MAR + 0.003, b.z + s * q + lado * w * c + fz * (n - 0.05) * D, u, n, tom, tom, tom, 1, 0.6, 1);
      for (let i = 1; i < P.length; i++) { const p = P[i - 1], o = P[i]; em(p, 0); em(o, 0); em(o, 1.1); em(p, 0); em(o, 1.1); em(p, 1.1); }
    }
  }

  // ---------- a sombra no mar ----------
  // o CORPO de adamastor.js, só vulto e sem as cores dele, virado para o sítio de onde se olha; atrás, um clarão de névoa
  const CIMA = `attribute vec2 q; uniform vec3 olho; uniform vec4 rodar, sitio; uniform vec2 lente; uniform float cimo; varying vec2 uv; varying float alto; // sitio: x e z do meio dele, e para onde fica a direita dele
    void main() { uv = (q - 0.5) * 1.6 + 0.5; float l = (uv.x - ${SOMBRA.meio}) * ${(SOMBRA.lado * SOMBRA.larga).toFixed(4)}, y = cimo - uv.y * ${SOMBRA.lado.toFixed(4)}; alto = y + ${MAR}; vec3 p = vec3(sitio.x + l * sitio.z, y, sitio.y + l * sitio.w) - olho;
      float z = p.x * rodar.x + p.z * rodar.y, x = p.x * rodar.z + p.z * rodar.w; gl_Position = vec4(x * lente.x, p.y * lente.y, z * 1.0004 - 0.04, z); }`;
  const VULTO = `precision highp float; varying vec2 uv; varying float alto; uniform sampler2D img; uniform vec3 nevoa, forca; uniform vec4 brilho; uniform float tempo, modo; // forca: vulto, olhos, bruma
    float sorte(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
    float grao(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(sorte(i), sorte(i + vec2(1.0, 0.0)), f.x), mix(sorte(i + vec2(0.0, 1.0)), sorte(i + 1.0), f.x), f.y); }
    void main() {
      float farrapos = 0.6 * grao(vec2(uv.x * 5.0 - tempo * 0.16 + 9.0, uv.y * 7.0 + tempo * 0.04 + 9.0)) + 0.4 * grao(vec2(uv.x * 11.0 - tempo * 0.3 + 9.0, uv.y * 15.0 + 9.0));
      if (modo < 0.5) {
        float r = length((uv - vec2(0.53, 0.5)) * vec2(1.125, 1.0)), a = forca.z * (1.0 - smoothstep(0.12, 0.78, r)) * smoothstep(0.0, 1.6, alto) * (0.7 + 0.5 * farrapos);
        gl_FragColor = vec4(min(nevoa * 2.4 + vec3(0.04, 0.05, 0.07), vec3(1.0)) * a, a); return;
      }
      vec2 dentro = step(vec2(0.0), uv) * step(uv, vec2(1.0)); float solto = smoothstep(0.66, 0.84, uv.x) * (1.0 - smoothstep(0.44, 0.5, uv.y)); // as pontas do cabelo e da barba mexem com o vento
      float a = dentro.x * dentro.y * texture2D(img, uv + solto * 0.007 * vec2(sin(tempo * 2.3 + uv.y * 24.0), sin(tempo * 3.1 + uv.x * 19.0))).a * forca.x * mix(0.1, 1.0, smoothstep(0.0, 2.2, alto)) * (1.0 - 0.6 * farrapos);
      vec2 e = (uv - brilho.xy) * vec2(1.125, 1.0), d = (uv - brilho.zw) * vec2(1.125, 1.0); float r = min(dot(e, e), dot(d, d));
      gl_FragColor = vec4(nevoa * 0.3 * a + vec3(0.72, 0.9, 1.0) * forca.y * (exp(-r / 0.00007) + 0.3 * exp(-r / 0.0016)), a); }`;
  let folha = null; // a imagem dele, já limpa, como em adamastor.js
  async function leGigante() {
    const i = new Image(); i.src = Pecas.adamastor; await i.decode(); delete Pecas.adamastor;
    folha = document.createElement('canvas'); folha.width = 2048; folha.height = 1024; const c = folha.getContext('2d'); c.drawImage(i, 0, 0, 2048, 1024);
    const d = c.getImageData(0, 0, 2048, 1024); for (let k = 3; k < d.data.length; k += 4) if (d.data[k] < 24) d.data[k] = 0; c.putImageData(d, 0, 0);
  }
  function preparaSombra(gl, o) {
    const P = gl.createProgram(), U = {};
    [[gl.VERTEX_SHADER, CIMA], [gl.FRAGMENT_SHADER, VULTO]].forEach(([tipo, txt]) => { const s = gl.createShader(tipo); o.shaderSource(s, txt); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); o.attachShader(P, s); });
    gl.bindAttribLocation(P, 4, 'q'); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(P)); // 4: os lugares 0 a 3 são de porto.js
    for (const n of ['olho', 'rodar', 'sitio', 'lente', 'cimo', 'img', 'nevoa', 'forca', 'brilho', 'tempo', 'modo']) U[n] = o.getUniformLocation(P, n);
    const quadro = gl.createBuffer(), tex = gl.createTexture(), G = SOMBRA, sitio = [G.x, G.z, -Math.sin(PARA), Math.cos(PARA)];
    o.bindBuffer(gl.ARRAY_BUFFER, quadro); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]), gl.STATIC_DRAW);
    o.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); o.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, folha); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);
    return () => { // logo a seguir ao mar: a profundidade da água esconde o que está abaixo dela. Quem chama põe tudo como estava
      const t = calmo.matches ? 0 : (performance.now() / 1000) % 3600;
      o.useProgram(P); o.uniform3f(U.olho, ...vista.olho); o.uniform4f(U.rodar, ...vista.rodar); o.uniform4f(U.sitio, ...sitio); o.uniform2f(U.lente, ...vista.lente); o.uniform3fv(U.nevoa, vista.nevoa); o.uniform4f(U.brilho, ...G.brilho);
      gl.uniform1f(U.cimo, G.agua * G.lado - MAR + 0.07 * Math.sin(t * 0.8)); gl.uniform1f(U.tempo, t); o.uniform3f(U.forca, G.vulto * S.sombra, G.olhos * S.olhos, G.bruma * S.sombra); gl.uniform1i(U.img, 0);
      o.bindTexture(gl.TEXTURE_2D, tex); o.bindBuffer(gl.ARRAY_BUFFER, quadro); gl.enableVertexAttribArray(4); o.vertexAttribPointer(4, 2, gl.FLOAT, false, 0, 0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      for (const modo of [0, 1]) { gl.uniform1f(U.modo, modo); o.drawArrays(gl.TRIANGLES, 0, 6); }
      gl.disableVertexAttribArray(4); gl.disable(gl.BLEND); gl.depthMask(true);
    };
  }

  // ---------- entre porto.js e o WebGL ----------
  const PROGRAMAS = { peca: 'if (c.a < 0.02) discard;', mar: 'uniform vec4 casas, redes;', espuma: 'if (a < 0.01) discard;' }, prog = {}; // por que linha se conhece cada um
  const folhas = []; // as duas folhas de 2048 de porto.js: a do cais e a do mar
  const cv = $('c'), abre = cv.getContext;
  cv.getContext = function (...a) { const gl = abre.apply(cv, a); if (gl) entremete(gl); return gl; };

  function entremete(gl) {
    const o = {}; for (const n of ['shaderSource', 'attachShader', 'getUniformLocation', 'useProgram', 'uniform2f', 'uniform3f', 'uniform3fv', 'uniform4f', 'drawArrays', 'viewport', 'bindTexture', 'texImage2D', 'bindBuffer', 'vertexAttribPointer']) o[n] = gl[n].bind(gl);
    const fontes = new Map(), nomes = new Map(), U = new Map(), campos = {}; let atual = null, textura = null, buffer = null, minha = null, pinta = null;
    gl.shaderSource = (s, txt) => { fontes.set(s, txt); o.shaderSource(s, txt); };
    gl.attachShader = (P, s) => { for (const n in PROGRAMAS) if ((fontes.get(s) || '').includes(PROGRAMAS[n])) prog[n] = P; o.attachShader(P, s); };
    gl.getUniformLocation = (P, n) => { const l = o.getUniformLocation(P, n); if (l) { nomes.set(l, n); if (!U.has(P)) U.set(P, {}); U.get(P)[n] = l; } return l; };
    gl.useProgram = (P) => { atual = P; o.useProgram(P); };
    gl.bindTexture = (a, t) => { textura = t; o.bindTexture(a, t); };
    gl.texImage2D = (...a) => { const f = a[a.length - 1]; if (f && f.width === 2048 && f.height === 2048) folhas.push(textura); o.texImage2D(...a); };
    gl.bindBuffer = (a, b) => { if (a === gl.ARRAY_BUFFER) buffer = b; o.bindBuffer(a, b); };
    gl.vertexAttribPointer = (l, ...a) => { campos[l] = [buffer, a]; o.vertexAttribPointer(l, ...a); };
    gl.viewport = (x, y, w, h) => { const z = S.bote ? VISTA.perto : PORTAO.perto + (SUSTO.perto - PORTAO.perto) * S.vira; o.viewport(Math.round((w * (1 - z)) / 2), Math.round(h * (1 - z) * (0.5 + 0.5 * S.vira)), Math.round(w * z), Math.round(h * z)); }; // apertar a vista: desenha-se maior do que o ecrã; a olhar para o mar mostra-se a parte de cima, para lhe caber a cabeça
    gl.uniform2f = (l, x, y) => { if (nomes.get(l) === 'lente') vista.lente = [x, y]; o.uniform2f(l, x, y); };
    gl.uniform3f = (l, x, y, z) => { if (nomes.get(l) === 'olho' && (x || y || z)) { vista.olho = [x, y, z]; y += desce(); } o.uniform3f(l, x, y, z); }; // o céu tem o olho em 0, 0, 0 e fica quieto
    gl.uniform3fv = (l, v) => { if (nomes.get(l) === 'nevoa') vista.nevoa = [...v]; o.uniform3fv(l, nomes.get(l) === 'olho' ? [v[0], v[1] + desce(), v[2]] : v); }; // os barcos e os contornos
    gl.uniform4f = (l, ...v) => { if (nomes.get(l) === 'rodar') vista.rodar = v; o.uniform4f(l, ...v); };
    const olha = ({ olho, rodar }) => { const u = U.get(prog.peca); gl.uniform3fv(u.olho, olho); gl.uniform4fv(u.rodar, rodar); };
    gl.drawArrays = (modo, de, n) => {
      if (atual === prog.peca && lotes.portao && de === lotes.portao[0] && n === lotes.portao[1]) { // o portão: o arco e, cada uma à sua conta, as duas portas
        let k = arco.inteiro.length / 9; o.drawArrays(modo, de, k);
        arco.folhas.forEach(({ v }, i) => { olha(daPorta(i)); o.drawArrays(modo, de + k, v.length / 9); k += v.length / 9; }); return void olha(vista);
      }
      if (atual !== prog.mar) return void o.drawArrays(modo, de, n);
      const velha = textura, lista = barcos(); // antes da água, os barcos; depois dela, a espuma
      gl.useProgram(prog.peca); gl.bindTexture(gl.TEXTURE_2D, folhas[1]); for (const b of lista) { olha(doBarco(b)); o.drawArrays(modo, ...lotes[b.lote]); }
      olha(vista); gl.bindTexture(gl.TEXTURE_2D, velha); gl.useProgram(prog.mar); o.drawArrays(modo, de, n);
      if (S.sombra > 0) { const b = buffer; (pinta = pinta || preparaSombra(gl, o))(); o.bindBuffer(gl.ARRAY_BUFFER, b); o.bindTexture(gl.TEXTURE_2D, velha); o.useProgram(prog.mar); }
      const v = []; for (const b of lista) espuma(b, v); if (!v.length) return;
      const antes = buffer, fixos = [0, 1, 2, 3].map((l) => campos[l]); minha = minha || gl.createBuffer();
      gl.useProgram(prog.espuma); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false); gl.enable(gl.POLYGON_OFFSET_FILL);
      gl.bindBuffer(gl.ARRAY_BUFFER, minha); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW); [[3, 0], [2, 3], [4, 5], [2, 9]].forEach(([q, a], l) => o.vertexAttribPointer(l, q, gl.FLOAT, false, 44, a * 4));
      o.drawArrays(gl.TRIANGLES, 0, v.length / 11);
      fixos.forEach(([b, a], l) => { o.bindBuffer(gl.ARRAY_BUFFER, b); o.vertexAttribPointer(l, ...a); }); gl.bindBuffer(gl.ARRAY_BUFFER, antes); // tudo como estava
      gl.disable(gl.POLYGON_OFFSET_FILL); gl.depthMask(true); gl.disable(gl.BLEND); gl.useProgram(prog.mar);
    };
  }

  // ---------- som ----------
  // a gravação do utilizador de um cais à noite (ambiente-pier.js), em volta contínua; o portão é o de sons.js
  const poeMar = (v) => window.Sons?.sala({ pier: v });
  // o susto é outra gravação do utilizador (susto.py)
  let susto = null, toca = null;
  async function leSusto() { const c = window.Sons && Sons.ac; if (c && !susto) susto = await c.decodeAudioData(Uint8Array.from(atob(window.Susto), (x) => x.charCodeAt(0)).buffer).catch(() => null); }
  function assusta() { const c = window.Sons && Sons.ac; if (!c || c.state !== 'running' || !susto) return; const f = c.createBufferSource(), g = c.createGain(), b = c.createBiquadFilter(); f.buffer = susto; g.gain.value = SUSTO.forca; b.type = 'lowpass'; b.frequency.value = SUSTO.abafa; f.connect(b); b.connect(g); g.connect(c.destination); f.start(); toca = { f, g, c }; }
  function calaSusto() { if (!toca) return; const { f, g, c } = toca; toca = null; g.gain.setTargetAtTime(0, c.currentTime, 0.08); f.stop(c.currentTime + 0.6); }

  // ---------- a cena ----------
  let porto = null, vez = 0, aCorrer = false, desde = 0; const PAROU = Symbol('parou'), pano = $('pano'), tela = $('c'); // desde: quando começou
  const escurece = (sim, s) => { pano.style.transition = s ? `opacity ${s}s` : 'none'; pano.style.opacity = sim ? 1 : 0; };
  /** O fim da cena; saltou: a meio, e então cala-se o susto, que senão acaba por si. */
  function acaba(saltou) { vez++; aCorrer = false; escurece(true, 0); poeMar(0); if (saltou) calaSusto(); setTimeout(segue, saltou ? 300 : 0); } // o tempo de os sons se calarem
  async function corre() {
    const eu = ++vez; aCorrer = true; desde = performance.now();
    const espera = (s) => new Promise((sim, nao) => setTimeout(() => (eu === vez ? sim() : nao(PAROU)), s * 1000));
    const anima = (s, f) => new Promise((sim, nao) => { const t0 = performance.now(), q = (t) => { if (eu !== vez) return nao(PAROU); const k = Math.max(0, Math.min(1, (t - t0) / 1000 / s)); f(k); if (k < 1) requestAnimationFrame(q); else sim(); }; requestAnimationFrame(q); });
    try {
      S.anda = calmo.matches ? 0.6 : 0;
      poeMar(SOM.mar); await espera(DURA.escuro);
      escurece(false, DURA.mostra); await Promise.all([anima(DURA.bote, (k) => { if (!calmo.matches) S.anda = k * (1.25 - 0.25 * k); }), espera(DURA.bote - DURA.troca).then(() => escurece(true, DURA.troca))]); // escurece ainda a andar
      Object.assign(S, { bote: false, abre: 0, chega: 0 }); poeMar(SOM.portao); await espera(DURA.terra); escurece(false, DURA.chega); await espera(DURA.chega); // já em terra, em frente do portão
      window.Sons?.toca('portao');
      await anima(DURA.abre, (k) => { S.abre = macio(k); if (!calmo.matches) S.chega = macio(k); }); await espera(SUSTO.pausa);
      S.sombra = 1; if (calmo.matches) S.vira = 1; else await anima(SUSTO.vira, (k) => { S.vira = macio(k); }); // antes de entrar, espreita-se o mar, e ele já lá está. Com movimento reduzido a vista não roda: muda de uma vez
      await espera(SUSTO.antes); assusta(); await espera(SUSTO.bate);
      await anima(SUSTO.acende, (k) => { S.olhos = macio(k); }); await espera(SUSTO.aceso); await anima(SUSTO.apaga, (k) => { S.olhos = 1 - macio(k); });
      if (calmo.matches) S.vira = 0; else await anima(SUSTO.volta, (k) => { S.vira = 1 - macio(k); });
      S.sombra = 0; escurece(true, SUSTO.corre); poeMar(0); await anima(SUSTO.corre, (k) => { if (!calmo.matches) S.entra = k * (0.4 + 0.6 * k); }); // e entra-se à pressa
      await espera(0.6); acaba();
    } catch (e) { if (e !== PAROU) throw e; }
  }

  function poeVista() {
    const t = performance.now() / 1000; let x, z, a = 0; // a: para onde se olha, em radianos, de este para sul
    if (S.bote) {
      const { a: A, b: B, c: C } = CAMINHO, k = S.anda, em = (i) => (1 - k) ** 2 * A[i] + 2 * k * (1 - k) * B[i] + k * k * C[i], vai = (i) => (1 - k) * (B[i] - A[i]) + k * (C[i] - B[i]); x = em(0); z = em(1); a = Math.atan2(vai(1), vai(0));
      S.sobe = calmo.matches ? 0 : BALANCO.sobe * (Math.sin(t * 1.15) + 0.4 * Math.sin(t * 1.9 + 1));
    } else { x = PORTAO.x + (PORTAO.ate - PORTAO.x) * S.chega; x += (SUSTO.ate - x) * S.entra; z = PORTAO.z; a = PARA * S.vira; }
    tela.style.transform = S.bote && !calmo.matches ? `rotate(${(BALANCO.roda * Math.sin(t * 0.85 + 0.6)).toFixed(3)}deg) scale(1.02)` : '';
    porto.vai(x - 0.5 + Math.cos(a) * RECUO, z - 0.5 + Math.sin(a) * RECUO, 1 + a / (Math.PI / 2)); // porto.js põe a vista RECUO atrás do meio da casa
  }
  const quadro = () => { poeVista(); requestAnimationFrame(quadro); };

  window.EXPERIMENTA = async (p) => { // porto.js chama-a quando está pronto
    try {
      const falta = [[P3 && arco && lotes.portao && lotes.portao[1] === (arco.inteiro.length + arco.folhas.reduce((s, f) => s + f.v.length, 0)) / 9, 'the gate'], [lotes.barquinho0 && lotes.barquinho1, 'the small boats'], [prog.peca && prog.mar && prog.espuma, 'the drawing programs'], [folhas.length === 2, 'the picture sheets'], [Pecas.adamastor && window.Susto, 'the shadow and its sound']].find(([ha]) => !ha);
      if (falta) throw new Error(`porto.js changed: could not find ${falta[1]}.`);
      await window.Sons?.prepara([], false, ['pier']).catch(() => {}); await Promise.all([leGigante(), leSusto()]); porto = p; porto.muda(TEMPO); poeVista(); requestAnimationFrame(quadro);
      if (window.Sons?.ac && Sons.ac.state !== 'running') await new Promise((pronto) => { // o navegador só deixa tocar depois de um toque, como em corredores.js
        const TOQUES = ['pointerup', 'touchend', 'click', 'keydown'], acorda = () => Voz.acorda();
        const ve = () => { if (Sons.ac.state !== 'running') return; Sons.ac.removeEventListener('statechange', ve); for (const t of TOQUES) removeEventListener(t, acorda, true); $('inicio').hidden = true; pronto(); };
        Sons.ac.addEventListener('statechange', ve); for (const t of TOQUES) addEventListener(t, acorda, true); $('inicio').hidden = false; ve();
      });
      corre();
    } catch (e) { aviso(e); }
  };
  NO_MAR = [{ x: 12, z: 3, rumo: -0.35 }, { x: 14.3, z: 7.2, rumo: -0.7 }]; // os dois primeiros de NO_MAR, em porto.js: se lá mudarem de sítio, mudar aqui
  const salta = () => { if (aCorrer && performance.now() - desde > 600) acaba(true); }; // um toque salta a cena, mas não o mesmo que a começou
  addEventListener('click', salta);
  addEventListener('keydown', (e) => {
    if (/^(Arrow(Up|Down|Left|Right)|[wasd])$/i.test(e.key)) { e.preventDefault(); e.stopImmediatePropagation(); } // aqui não se anda
    else if (aCorrer && !e.repeat && /^(Escape|Enter| )$/.test(e.key)) { e.preventDefault(); salta(); }
  }, true);

  // as caravelas e quem está nos cais ficam para quando se lá chega
  const nada = document.createElement('canvas'); nada.width = nada.height = 8; Pecas.caravela = Pecas.inimigo = nada.toDataURL();
})();
