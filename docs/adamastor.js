// O cais com nevoeiro (adamastor.html), para onde leva a esfera da biblioteca: o cais comprido do porto, onde só se anda em frente. Lá está D. Sebastião; vencido ele, mais um passo e o Adamastor ergue-se do mar. Joga-se com ele (enfrenta) e, vencido, volta-se no branco ao porto, onde está a última cena (ultimaCena, em porto.js).
// Aberta sem vir da esfera, a página mostra só a cena do Adamastor, com um botão, e não guarda nada.
// Corre o porto.js verdadeiro, que só sabe disto por window.PALCO. Carrega-se antes dele e põe-se entre ele e o WebGL: inclina a câmara, vira a chuva para o lado do cabelo e, logo a seguir ao mar, desenha o gigante e as ondas.
// Se as linhas de TROCAS mudarem em porto.js, a página avisa.
(function () {
  const TEMPO = { hora: 19.25, clima: 1, nevoa: 1 }; // do utilizador: 19:15, chuva forte a 100%, névoa a 100%
  const SITIO = { x: 11, y: 12, dir: 2 }; // onde está quem joga: quase no fim do cais comprido, virado ao mar (MAPA, em porto.js)
  // o passeio, antes da cena: de = a casa onde se começa; duelo: a de onde se fala com ele; ao passo seguinte é SITIO. clima: sem chuva, só nuvens; passo: em ms; mar: a força do som do cais à noite
  const CAIS = { de: 7, duelo: 11, clima: 0.35, passo: 380, mar: 0.8 };
  // foge com o segundo número negativo: ao contrário dos outros vultos, só aparece ao chegar perto (a menos de 4,4 passos da vista, e inteiro a 2,8)
  const SEBASTIAO = { quem: 'sebastiao', premio: 'sebastiao', mao: ['sebastiao', 'manuel', 'joao2', 'maria', 'cavalo'], x: 11, y: 12, em: [11.5, 12.6], alto: 0.66, foge: [4.4, -1.6], semSombra: true };
  window.PALCO = { inimigos: [SEBASTIAO] };
  const MAR = 0.32; // a altura da água, a mesma de porto.js
  // o gigante (adamastor.py): meio do corpo e distância no mapa, altura da imagem em passos, largura por altura, onde fica o meio do corpo na imagem, e a que altura dela (0 = cimo, 1 = fundo) fica a água: na cintura
  const GIGANTE = { x: 11.5, z: 21.1, lado: 9.9, larga: 1.125, meio: 0.545, agua: 0.848, olhos: [0.4783, 0.1719, 0.5616, 0.1729] };
  const ONDAS = [[19.7, 1.5, 0.5], [17.9, 1.15, 0.7], [16.3, 0.85, 1]]; // z, altura, quão apertadas; da mais longe para a mais perto
  const INCLINA = 0.58, FECHA = 0.85; // INCLINA: quanto a câmara sobe para lhe ver a cara; FECHA: o mesmo, ao aproximar-se dela no fim
  const FORCA = { chega: 0.24, ergue: 0.4, fala: 0.22, fim: 0.08, coro: 0.9, coroFala: 0.5, coroCartas: 0.2 }; // a tempestade em cada altura da cena, e o coro ao erguer-se e enquanto ele fala
  const NEVOEIRO = 0.45, RAIOS = { forca: 0.55, de: 4.5, a: 9 }; // farrapos de névoa à frente dele; relâmpagos ao longe, atrás dele, de tantos em tantos segundos. Não acertam com os trovões da gravação
  const FALAS = {
    adamastor: ['Chegaste ao fim do mundo que conheces. Daqui para a frente o mar é meu, e quem o desafia não volta igual.', 'Ousaste vir até mim. Muitos o tentaram, e o mar guardou-os a todos. Sente agora a tormenta inteira.'], // as de Duelo Lusitano
    volta: ['Voltaste. O mar ainda cá está, e eu também.'], // a quem saiu do duelo e deu outra vez o passo em frente
    cartas: 'As cartas acendem-se na tua mão.', todas: 'Todas as cartas que foram conseguidas até agora...', juntos: 'Com elas, não enfrentas o Adamastor sozinho.',
    perdeu: ['Outros trouxeram navios. Tu trouxeste cinco cartas...', 'O mar não tem pena de quem é fraco...'], empate: 'O mar não aceita empates. Outra vez!',
    perde: ['Todos vieram para me vencer. Só tu vieste para que não me esquecessem.', 'Leva a minha carta. E lembra-lhes que o mar só parece grande a quem se atreve a olhar.', 'Agora vai, eu deixo-te passar!'], // a última é a de Duelo Lusitano
    luz: 'Da luz fica só uma carta. É a do Adamastor, e agora é tua.',
  };
  const MAO = ['adamastor', 'camoes', 'infante', 'terramoto', 'magalhaes'];

  // D. Sebastião. As falas são as de GUIAO-historia.md. primeira = o que diz no botão "Falar", cada fala uma só vez
  const ENCONTRO = {
    chega: 'Está uma figura no meio do nevoeiro.',
    falas: ['Prometeram que eu regressava numa manhã de nevoeiro. Pois, aqui estou.'],
    desafio: '...Mas estou preso pela minha própria carta! Vence-me, para que eu possa ficar livre!',
    perdeu: ['Também eu fui para a batalha cheio de certezas.', 'Tenta outra vez. Se há coisa que aprendi foi a esperar.'], empate: 'Empate. Mais uma espera, então.',
    perde: ['Obrigado. Agora já ninguém precisa de esperar por mim.', 'Leva a minha carta e dá mais um passo. Mas cuidado, não percas como eu perdi.'],
    primeira: ['Esperam por mim há tanto tempo que já não sei quem sou sem essa espera.', 'Nunca ninguém me perguntou se eu queria regressar.', 'Em Alcácer Quibir havia pó e sol. O nevoeiro veio depois, com as histórias.', 'O homem do chapéu disse-me que virias. Não me disse que vinhas tão depressa.'],
  };

  const $ = (id) => document.getElementById(id), calmo = matchMedia('(prefers-reduced-motion: reduce)');
  const macio = (q) => { q = Math.max(0, Math.min(1, q)); return q * q * (3 - 2 * q); };
  const aviso = (e) => { $('erro').textContent = 'The preview has a problem: ' + ((e && e.message) || e); $('erro').hidden = false; };
  addEventListener('error', (e) => aviso(e.error || e.message)); addEventListener('unhandledrejection', (e) => aviso(e.reason));

  // o que a cena mexe. sobe: 0 debaixo de água, 1 de pé; vulto: quanto se vê através da névoa; luz: 0 só a sombra, 1 as cores dele; recua: passos para trás
  const ZERO = { sobe: 0, vulto: 0, luz: 0, olhos: 0, ondas: 0, espuma: 0, inclina: 0, perto: 1, recua: 0.9, treme: 0 }, S = { ...ZERO };

  // os relâmpagos: dois clarões brandos seguidos, ora de um lado dele, ora do outro. Com movimento reduzido não há
  const raio = { forca: 0, x: 0, semente: 0, inicio: -9, vem: 0, lado: 1 };
  function relampeja(t) {
    if (calmo.matches || S.sobe < 0.35) { raio.forca = 0; raio.inicio = -9; raio.vem = t + 1; return; }
    if (t >= raio.vem) { raio.inicio = t; raio.lado = -raio.lado; raio.x = raio.lado * (5 + 2 * Math.random()); raio.semente = Math.random() * 60; raio.vem = t + RAIOS.de + (RAIOS.a - RAIOS.de) * Math.random(); }
    const d = t - raio.inicio, pulso = (q, cai) => (q > 0 ? Math.min(1, q / 0.07) * Math.exp(-q * cai) : 0); raio.forca = RAIOS.forca * Math.min(1, pulso(d, 7) + 0.7 * pulso(d - 0.35, 3.5));
  }

  // ---------- entre porto.js e o WebGL ----------
  const TROCAS = [
    ['gl_Position = vec4(x * lente.x, q.y * lente.y, z * 1.0004 - 0.04, z);', 'gl_Position = vec4(x * lente.x * foco.x + foco.y * z, q.y * lente.y * foco.x + foco.z * z, z * 1.0004 - 0.04, z);', 6], // foco: aproximar, desviar para o lado, desviar para cima. Seis programas
    ['const vec2 vento = vec2(0.1, 0.05);', 'const vec2 vento = vec2(-0.34, 0.05);', 1], // a chuva cai para o lado para onde vai o cabelo
    ['gl_Position = vec4(p.xy * lente, (z * fundura - 0.04) / z * p.z, p.z);', 'gl_Position = vec4(p.xy * lente * foco.x + foco.yz * p.z, (z * fundura - 0.04) / z * p.z, p.z);', 1], // o contorno a tinta (contorno.js) segue a mesma câmara; sem isto ficava solto das peças
  ], feitas = TROCAS.map(() => 0);
  // o contorno também recua com a câmara; as contas de quem está à vista fazem-se já com ela recuada
  const contorna = window.Contorno; let haTinta = false;
  if (contorna) window.Contorno = (gl) => { const t = contorna(gl); return { ...t, risca: (moldes, v, alfa) => t.risca(moldes, { ...v, olho: [v.olho[0], v.olho[1], v.olho[2] - S.recua] }, alfa) }; };
  const vista = { olho: [0, 0, 0], lente: [1, 1], nevoa: [0, 0, 0], foco: [1, 0, 0] };
  const cv = $('c'), abre = cv.getContext;
  cv.getContext = function (...a) { const gl = abre.apply(cv, a); if (gl) entremete(gl); return gl; };

  function entremete(gl) {
    const o = {}; for (const n of ['shaderSource', 'attachShader', 'getUniformLocation', 'useProgram', 'uniform2f', 'uniform3f', 'uniform3fv', 'drawArrays']) o[n] = gl[n].bind(gl);
    const fontes = new Map(), nomes = new Map(), focos = new Map(); let mar = null, tinta = null, atual = null, pinta = null;
    gl.shaderSource = (s, txt) => {
      fontes.set(s, txt);
      TROCAS.forEach(([de, para], i) => { if (txt.includes(de)) { txt = txt.replace(de, para); feitas[i]++; if (i !== 1) txt = 'uniform vec3 foco; ' + txt; } });
      o.shaderSource(s, txt);
    };
    gl.attachShader = (P, s) => { if ((fontes.get(s) || '').includes('attribute vec2 canto;')) { tinta = P; haTinta = true; } if ((fontes.get(s) || '').includes('uniform vec4 casas, redes;')) mar = P; o.attachShader(P, s); };
    gl.getUniformLocation = (P, n) => { const l = o.getUniformLocation(P, n); if (l) nomes.set(l, n); return l; };
    gl.useProgram = (P) => { o.useProgram(P); atual = P; if (!P) return; if (!focos.has(P)) focos.set(P, o.getUniformLocation(P, 'foco')); o.uniform3f(focos.get(P), ...vista.foco); };
    gl.uniform2f = (l, x, y) => { if (nomes.get(l) === 'lente') vista.lente = [x, y]; o.uniform2f(l, x, y); };
    gl.uniform3f = (l, x, y, z) => { if (nomes.get(l) === 'olho' && (x || y || z)) { z -= S.recua; vista.olho = [x, y, z]; } o.uniform3f(l, x, y, z); }; // o céu tem o olho em 0, 0, 0 e fica quieto
    gl.uniform3fv = (l, v) => { if (nomes.get(l) === 'nevoa') vista.nevoa = [...v]; if (nomes.get(l) === 'olho' && atual !== tinta) v = [v[0], v[1], v[2] - S.recua]; o.uniform3fv(l, v); }; // os botes trazem o olho assim; o do contorno já vem recuado
    gl.drawArrays = (...a) => { o.drawArrays(...a); if (atual === mar && S.ondas + S.sobe > 0) (pinta = pinta || prepara(gl, o))(); };
  }

  // ---------- o gigante e as ondas ----------
  const GRAO = `float sorte(vec2 p) { p = fract(p * vec2(0.1031, 0.1030)); p += dot(p, p.yx + 33.33); return fract((p.x + p.y) * p.x); }
    float grao(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(sorte(i), sorte(i + vec2(1.0, 0.0)), f.x), mix(sorte(i + vec2(0.0, 1.0)), sorte(i + 1.0), f.x), f.y); }`;
  // caixa: esquerda (no ecrã), cimo, largura, altura; olha-se para sul, por isso a esquerda do ecrã é o este do mapa. dobra: quanto o cimo se inclina
  const CIMA = `attribute vec2 q; uniform vec4 caixa; uniform vec3 olho, foco; uniform vec2 lente; uniform float fundo, dobra; varying vec2 uv; varying float alto;
    void main() { uv = q; float y = caixa.y - q.y * caixa.w; alto = y + ${MAR}; vec3 p = vec3(caixa.x - q.x * caixa.z - dobra * alto, y, fundo) - olho;
      float z = p.z, x = -p.x; gl_Position = vec4(x * lente.x * foco.x + foco.y * z, p.y * lente.y * foco.x + foco.z * z, z * 1.0004 - 0.04, z); }`;
  const CORPO = `precision highp float; varying vec2 uv; varying float alto; uniform sampler2D img; uniform vec3 nevoa; uniform vec4 brilho; uniform float tempo, vulto, luz, olhos, raio; ${GRAO}
    void main() {
      float solto = smoothstep(0.66, 0.84, uv.x) * (1.0 - smoothstep(0.44, 0.5, uv.y)); // as pontas do cabelo e da barba mexem com o vento
      vec4 c = texture2D(img, uv + solto * 0.007 * vec2(sin(tempo * 2.3 + uv.y * 24.0), sin(tempo * 3.1 + uv.x * 19.0)));
      vec3 cor = c.a > 0.01 ? c.rgb / c.a : vec3(0.0);
      cor = mix(nevoa * 0.3, mix(vec3(dot(cor, vec3(0.3, 0.55, 0.15))), cor, 0.7) * vec3(0.72, 0.82, 1.0) * (1.0 + 0.5 * raio), luz); // na sombra, só um vulto escuro; à luz, as cores dele, mais frias
      float farrapos = 0.6 * grao(vec2(uv.x * 5.0 - tempo * 0.16, uv.y * 7.0 + tempo * 0.04)) + 0.4 * grao(vec2(uv.x * 11.0 - tempo * 0.3, uv.y * 15.0));
      float a = c.a * clamp(vulto * mix(0.1, 1.0, smoothstep(0.0, 2.2, alto)) * (1.0 - farrapos * mix(0.6, 0.22, luz)), 0.0, 1.0); // junto à água a névoa é mais cerrada
      vec2 e = (uv - brilho.xy) * vec2(1.125, 1.0), d = (uv - brilho.zw) * vec2(1.125, 1.0); float r = min(dot(e, e), dot(d, d));
      vec3 clarao = vec3(0.72, 0.9, 1.0) * olhos * (exp(-r / 0.00007) + 0.3 * exp(-r / 0.0016));
      gl_FragColor = vec4(cor * a + clarao, a); }`;
  // ondas: uma crista escura com um fio de espuma, que se desfaz para baixo; espuma: a água que salta à volta do corpo
  const AGUA = `precision highp float; varying vec2 uv; varying float alto; uniform vec3 nevoa; uniform vec4 onda; uniform float tempo; ${GRAO}
    void main() {
      float X = uv.x * onda.x, a; vec3 k;
      if (onda.w > 0.5) { // espuma
        float h = alto / onda.y, n = 0.6 * grao(vec2(X * 1.6, alto * 1.8 - tempo * 2.6)) + 0.4 * grao(vec2(X * 5.0, alto * 5.0 - tempo * 4.5));
        a = smoothstep(0.3 + 0.55 * h, 0.75 + 0.5 * h, n) * (1.0 - smoothstep(0.7, 1.0, h)) * smoothstep(0.0, 0.12, uv.x) * (1.0 - smoothstep(0.88, 1.0, uv.x)) * 0.8; k = min(nevoa * 2.1, vec3(1.0));
      } else {
        float crista = onda.y * (0.45 + 0.22 * sin(X * 0.55 * onda.z - tempo * 0.9) + 0.13 * sin(X * 1.3 * onda.z - tempo * 1.5) + 0.2 * grao(vec2(X * 1.1 * onda.z - tempo * 0.8, onda.z * 7.0)));
        float f = crista - alto; if (f < 0.0) discard;
        float fio = 1.0 - smoothstep(0.03, 0.15, f + 0.09 * grao(vec2(X * 6.0 - tempo * 2.0, alto * 9.0)));
        k = mix(nevoa * vec3(0.5, 0.58, 0.62), min(nevoa * 1.9, vec3(1.0)), min(1.0, 0.8 * fio + 0.3 * smoothstep(0.58, 0.85, grao(vec2(X * 1.5 - tempo * 0.9, f * 4.5))))); a = smoothstep(0.0, 0.4, alto) * min(1.0, f * 40.0);
      }
      gl_FragColor = vec4(k * a, a); }`;

  // ar: atrás dele, o relâmpago (um clarão largo na névoa e um risco fino); à frente, farrapos de névoa que passam. As medidas são em passos, a contar do meio dele e da água
  const AR = `precision highp float; varying vec2 uv; varying float alto; uniform vec3 nevoa; uniform vec4 raio; uniform float tempo, modo; ${GRAO}
    void main() {
      float x = (uv.x - 0.5) * 26.0, beira = smoothstep(0.0, 1.4, alto) * // desfaz-se até à água: cortada a direito, via-se uma linha de lado a lado
         smoothstep(0.0, 0.2, uv.x) * (1.0 - smoothstep(0.8, 1.0, uv.x));
      if (modo < 0.5) {
        vec2 d = vec2(x - raio.y, (alto - 7.0) * 0.8);
        float clarao = exp(-dot(d, d) / 22.0) * (0.55 + 0.6 * grao(vec2(x * 0.5 + raio.z, alto * 0.5)));
        float risco = abs(x - raio.y - 2.2 * (grao(vec2(alto * 0.55, raio.z)) - 0.5) - 0.7 * (grao(vec2(alto * 2.3, raio.z + 9.0)) - 0.5));
        float fio = (exp(-risco * risco / 0.002) + 0.25 * exp(-risco * risco / 0.06)) * smoothstep(1.5, 5.0, alto);
        gl_FragColor = vec4(vec3(0.68, 0.8, 1.0) * raio.x * beira * (0.6 * clarao + 0.7 * fio), 0.0);
      } else {
        float n = 0.55 * grao(vec2(x * 0.45 - tempo * 0.28, alto * 0.7 + 3.0)) + 0.3 * grao(vec2(x * 1.1 - tempo * 0.5, alto * 1.5 - tempo * 0.06)) + 0.15 * grao(vec2(x * 2.6 - tempo * 0.8, alto * 3.2));
        float a = raio.w * beira * smoothstep(0.38, 0.78, n) * (1.0 - smoothstep(2.0, 8.5, alto));
        gl_FragColor = vec4(min(nevoa * 1.35 + vec3(0.1, 0.13, 0.18) * raio.x, vec3(1.0)) * a, a);
      } }`;

  let folha = null; // a imagem, já limpa
  async function leGigante() {
    const i = new Image(); i.src = Pecas.adamastor; await i.decode(); delete Pecas.adamastor;
    folha = document.createElement('canvas'); folha.width = 2048; folha.height = 1024; const c = folha.getContext('2d'); c.drawImage(i, 0, 0, 2048, 1024); // esticada só na folha, que tem de ter lados de potência de 2
    const d = c.getImageData(0, 0, 2048, 1024); for (let k = 3; k < d.data.length; k += 4) if (d.data[k] < 24) d.data[k] = 0; // restos quase transparentes à volta da figura
    c.putImageData(d, 0, 0);
  }

  function prepara(gl, o) {
    const faz = (fs, lista) => {
      const P = gl.createProgram(), U = {};
      [[gl.VERTEX_SHADER, CIMA], [gl.FRAGMENT_SHADER, fs]].forEach(([tipo, txt]) => { const s = gl.createShader(tipo); o.shaderSource(s, txt); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s)); o.attachShader(P, s); });
      gl.bindAttribLocation(P, 4, 'q'); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(P)); // 4: os lugares 0 a 3 são de porto.js
      for (const n of ['caixa', 'olho', 'foco', 'lente', 'fundo', 'dobra', 'nevoa', 'tempo', ...lista]) U[n] = o.getUniformLocation(P, n);
      return { P, U };
    };
    const corpo = faz(CORPO, ['img', 'brilho', 'vulto', 'luz', 'olhos', 'raio']), agua = faz(AGUA, ['onda']), ar = faz(AR, ['raio', 'modo']), quadro = gl.createBuffer(), tex = gl.createTexture();
    gl.bindBuffer(gl.ARRAY_BUFFER, quadro); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]), gl.STATIC_DRAW);
    gl.bindTexture(gl.TEXTURE_2D, tex); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, folha); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, false);
    gl.generateMipmap(gl.TEXTURE_2D); for (const [k, v] of [[gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, k, v);

    return () => { // logo a seguir ao mar: a profundidade da água esconde tudo o que está abaixo dela
      const t = calmo.matches ? 0 : (performance.now() / 1000) % 3600, G = GIGANTE, W = G.lado * G.larga;
      const usa = ({ P, U }, caixa, fundo, dobra) => {
        o.useProgram(P); gl.uniform4f(U.caixa, ...caixa); o.uniform3f(U.olho, ...vista.olho); o.uniform3f(U.foco, ...vista.foco); o.uniform2f(U.lente, ...vista.lente); gl.uniform1f(U.fundo, fundo); gl.uniform1f(U.dobra, dobra); o.uniform3fv(U.nevoa, vista.nevoa); gl.uniform1f(U.tempo, t);
      };
      gl.bindBuffer(gl.ARRAY_BUFFER, quadro); gl.enableVertexAttribArray(4); gl.vertexAttribPointer(4, 2, gl.FLOAT, false, 0, 0);
      gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(false);
      const sopra = (modo, cimo, fundo) => { usa(ar, [G.x + 13, cimo - MAR, 26, cimo + 0.2], fundo, 0); gl.uniform4f(ar.U.raio, raio.forca, raio.x, raio.semente, NEVOEIRO * S.sobe); gl.uniform1f(ar.U.modo, modo); o.drawArrays(gl.TRIANGLES, 0, 6); };
      if (raio.forca > 0.004) sopra(0, 22, G.z + 1.5);
      if (S.sobe > 0) {
        const pe = G.agua * G.lado, cimo = -MAR + pe - (1 - S.sobe) * (pe + 0.3) + 0.07 * Math.sin(t * 0.8) * S.sobe;
        usa(corpo, [G.x + W * G.meio, cimo, W, G.lado], G.z, 0.012 * Math.sin(t * 0.55)); gl.uniform4f(corpo.U.brilho, ...G.olhos);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex); gl.uniform1i(corpo.U.img, 0); gl.uniform1f(corpo.U.vulto, S.vulto); gl.uniform1f(corpo.U.luz, S.luz); gl.uniform1f(corpo.U.olhos, S.olhos); gl.uniform1f(corpo.U.raio, raio.forca);
        o.drawArrays(gl.TRIANGLES, 0, 6);
      }
      if (S.sobe > 0) sopra(1, 9, G.z - 0.6);
      if (S.espuma > 0.01) { const h = 1.9 * S.espuma, w = W * 1.12; usa(agua, [G.x + w / 2, -MAR + h, w, h + 0.2], G.z - 0.15, 0); gl.uniform4f(agua.U.onda, w, h, 1, 1); o.drawArrays(gl.TRIANGLES, 0, 6); }
      if (S.ondas > 0.01) for (const [z, alto, aperto] of ONDAS) { const h = alto * S.ondas * (0.88 + 0.12 * Math.sin(t * 0.75 + z * 2)); usa(agua, [G.x + 22, -MAR + h * 1.05, 44, h * 1.05 + 0.2], z, 0); gl.uniform4f(agua.U.onda, 44, h, aperto, 0); o.drawArrays(gl.TRIANGLES, 0, 6); }
      gl.disableVertexAttribArray(4); gl.disable(gl.BLEND); gl.depthMask(true);
    };
  }

  // ---------- sons ----------
  // a tempestade e o coro são gravações do utilizador (adamastor-sons.py); a tempestade traz os seus trovões
  const lidos = {}; let saida = null, tempestade = null, coro = null, quer = false; const tocam = [], som = () => { const c = window.Sons && Sons.ac; return c && c.state === 'running' ? c : null; };
  async function leSons() { const c = window.Sons && Sons.ac; if (c) await Promise.all(Object.entries(SonsAdamastor).map(async ([k, v]) => { lidos[k] = await c.decodeAudioData(Uint8Array.from(atob(v.mp3), (x) => x.charCodeAt(0)).buffer).catch(() => null); delete v.mp3; })); }
  function calaSons() { quer = false; tempestade = coro = null; if (!saida) return; const c = saida.context; saida.gain.setTargetAtTime(0, c.currentTime, 0.12); for (const f of tocam.splice(0)) f.stop(c.currentTime + 0.8); saida = null; }
  function mesa(c) { if (!saida) { saida = c.createGain(); saida.connect(c.destination); } return saida; }
  function poeSom(k, volta) { // começa em silêncio; muda-se a força com 'forca'
    const c = som(); if (!c || !lidos[k]) return null; const f = c.createBufferSource(), g = c.createGain(); f.buffer = lidos[k]; g.gain.value = 0;
    if (volta) { f.loop = true; f.loopStart = volta.de; f.loopEnd = volta.de + volta.dura; } f.connect(g); g.connect(mesa(c)); f.start(0, volta ? volta.de : 0); tocam.push(f); return g;
  }
  const forca = (g, v, s) => { if (g) g.gain.setTargetAtTime(v, g.context.currentTime, s); }; // s: quanto demora (constante de tempo, em segundos)
  const abana = () => { if (quer && !tempestade && som()) { tempestade = poeSom('tempestade', SonsAdamastor.tempestade); forca(tempestade, FORCA.chega, 0.8); } }; // só depois de o navegador deixar tocar
  let gemido = null;
  async function berra() { // o gemido do morto-vivo (gemido-dados.js), muito mais grave e devagar, em três vozes com eco
    const c = som(); if (!c) return; const s = mesa(c);
    gemido = gemido || await c.decodeAudioData(Uint8Array.from(atob(Evento.gemido), (x) => x.charCodeAt(0)).buffer).catch(() => null); if (!gemido || s !== saida) return;
    const e = c.createGain(), eco = c.createDelay(1), volta = c.createGain(); eco.delayTime.value = 0.31; volta.gain.value = 0.42; e.connect(s); e.connect(eco); eco.connect(volta); volta.connect(eco); volta.connect(s);
    for (const [tom, forca, atraso] of [[0.4, 1, 0], [0.53, 0.7, 0.04], [0.3, 0.8, 0.09]]) { const f = c.createBufferSource(), g = c.createGain(); f.buffer = gemido; f.playbackRate.value = tom; g.gain.value = forca; f.connect(g); g.connect(e); f.start(c.currentTime + atraso); }
  }

  // ---------- a cena ----------
  let porto = null, vez = 0, deNovo = false; const daEsfera = window.DA_ESFERA, PAROU = Symbol('parou'), pano = $('pano'), fim = $('fim'), comeca = $('comeca'), repete = $('repete');
  async function corre(doCais) { // doCais: vem-se do passeio, já no sítio e sem escurecer; é aqui que começa a chover. deNovo: já se saiu uma vez do duelo, e ele ergue-se mais depressa
    const eu = ++vez, vivo = () => { if (eu !== vez) throw PAROU; };
    const espera = async (s) => { await new Promise((f) => setTimeout(f, s * 1000)); vivo(); };
    const anima = (s, f) => new Promise((sim, nao) => { const t0 = performance.now(), q = (t) => { if (eu !== vez) return nao(PAROU); const k = Math.max(0, Math.min(1, (t - t0) / 1000 / s)); f(k); if (k < 1) requestAnimationFrame(q); else sim(); }; requestAnimationFrame(q); });
    const diz = async (quem, falas, mais) => { for (const t of falas) { await Cena.fala(quem, t, mais); vivo(); } };
    const escurece = async (sim, s) => { pano.style.transition = `opacity ${s}s`; pano.style.opacity = sim ? 1 : 0; await espera(s); };
    try {
      fim.hidden = true; repete.hidden = daEsfera; calaSons();
      if (doCais) { Object.assign(S, ZERO, { recua: 0 }); porto.vai(SITIO.x, SITIO.y, SITIO.dir); await espera(0.8); quer = true; poeMar(0); await espera(1); }
      else {
        await Promise.all([Cena.cala(), escurece(true, 0.35)]); vivo();
        Object.assign(S, ZERO); porto.vai(SITIO.x, SITIO.y, SITIO.dir); porto.muda(TEMPO); await espera(0.4); quer = true;
        await Promise.all([escurece(false, 2), anima(3, (k) => { S.recua = 0.9 * (1 - macio(k)); })]);
      }
      document.documentElement.classList.remove('branco'); // daqui para a frente os escuros são pretos

      forca(tempestade, FORCA.ergue, 2); // o mar incha
      await anima(deNovo ? 1.8 : 4, (k) => { S.ondas = 0.75 * macio(k); S.treme = 0.25 * macio(k); if (doCais) porto.muda({ clima: CAIS.clima + (TEMPO.clima - CAIS.clima) * macio(k) }); });
      coro = poeSom('coro'); forca(coro, FORCA.coro, 1.2);
      await anima(deNovo ? 4.5 : 10, (k) => { // ergue-se: primeiro só um vulto, depois dois olhos acesos na névoa
        const q = macio(k); S.sobe = q; S.vulto = 0.72 * macio(k * 2.2); S.olhos = 0.9 * macio((k - 0.42) / 0.3); S.inclina = INCLINA * macio((k - 0.1) / 0.85); S.recua = 0.35 * q;
        S.ondas = 0.75 + 0.35 * Math.sin(k * Math.PI); S.espuma = Math.sin(Math.PI * Math.min(1, k * 1.05)) * 0.9 + 0.3 * q; S.treme = 0.25 + 0.35 * Math.sin(k * Math.PI);
      });
      await espera(1.3);

      raio.vem = 0; berra(); // um relâmpago com o berro; a névoa abre-se à volta dele, e vê-se-lhe a cara
      await anima(3.4, (k) => { const pico = macio(k * 7) * (1 - macio((k - 0.45) / 0.55)); S.luz = macio(k * 4); S.vulto = 0.72 + 0.28 * macio(k * 4); S.olhos = 0.9 - 0.45 * macio(k * 2); S.treme = 0.1 + 1.3 * pico; S.ondas = 0.75 + 0.7 * pico; S.espuma = 0.3 + 0.5 * pico; S.perto = 1 + 0.07 * macio(k * 1.6); });
      await espera(0.8);
      forca(tempestade, FORCA.fala, 0.8); forca(coro, FORCA.coroFala, 0.8);
      await diz('Adamastor', deNovo ? FALAS.volta : FALAS.adamastor);
      if (daEsfera) return await enfrenta({ espera, anima, escurece }); // o resto é só da página aberta sozinha, que mostra a cena sem o duelo
      await Cena.cala(); vivo(); forca(coro, 0, 0.6); forca(tempestade, FORCA.fim, 0.7);
      await Promise.all([anima(1.8, (k) => { S.perto = 1.07 + 0.3 * macio(k); S.inclina = INCLINA + (FECHA - INCLINA) * macio(k); S.olhos = 0.45 + 0.6 * macio(k); }), escurece(true, 1.8)]);
      fim.hidden = false; repete.hidden = true; fim.querySelector('button').focus();
    } catch (e) { if (e !== PAROU) throw e; }
  }

  // ---------- o duelo com ele ----------
  // O último da última etapa, Grandes Desafios (5, 3): a mão dele, sem cartas com dono, casas minadas e números iguais. Quem sai dá um passo para trás, e ele volta para o mar; ao passo seguinte ergue-se outra vez, numa versão curta
  async function enfrenta({ espera, anima, escurece }) {
    const diz = (t, mais) => Cena.fala('Adamastor', t, mais); falando = true;
    if (!deNovo) {
      await Cena.fala('', FALAS.cartas); forca(coro, FORCA.coroCartas, 1); // o coro baixa
      await Cena.fala('', FALAS.todas);
      await Cena.fala('', FALAS.juntos);
    }
    for (let n = 0; ;) {
      forca(coro, 0, 0.5); forca(tempestade, 0, 0.5); // no duelo só se ouvem as cartas: é calado, como o de D. Sebastião (utilizador)
      const r = await Cena.duelo(5, 3, 'adamastor', true, MAO, true, true);
      if (r === 'win') { if (trazido) Guarda.poe(acabado()); break; } // ganho, fica logo guardado: quem fechar o jogo aqui continua no porto, na última cena
      forca(tempestade, FORCA.fala, 0.8); forca(coro, FORCA.coroFala, 0.8);
      if ((await diz(r === 'draw' ? FALAS.empate : FALAS.perdeu[n++ % FALAS.perdeu.length], { escolhas: ['Tentar novamente', 'Agora não'] })) === 1) return await afasta(anima);
    }
    forca(tempestade, FORCA.fala, 0.8); for (const t of FALAS.perde) await diz(t);
    await Cena.cala(); forca(tempestade, 0, 1.6); // a tempestade acaba, e ele desfaz-se em luz
    await Promise.all([anima(5, (k) => { const q = macio(k); S.olhos = 0.45 + 2.4 * q; S.vulto = 1 - 0.6 * macio((k - 0.5) / 0.5); S.sobe = 1 - 0.7 * macio((k - 0.2) / 0.8); S.ondas = 0.75 * (1 - q); S.espuma = 0.3 + 0.5 * Math.sin(Math.PI * k); S.treme = 0.1 * (1 - q); porto.muda({ clima: TEMPO.clima + (CAIS.clima - TEMPO.clima) * q }); }),
      (async () => { await espera(2.2); document.documentElement.classList.add('branco'); await escurece(true, 2.8); })()]);
    calaSons(); await Cena.fala('', FALAS.luz); await Cena.cala();
    try { sessionStorage.setItem('ruina_branco', '1'); } catch { /* o porto abre do preto */ } // diz a porto.html que comece neste branco
    if (trazido || location.hash.startsWith('#dev=')) Guarda.vai('porto.html', trazido && acabado(), 'ultima'); else location.replace('porto.html#dev=ultima'); // sem jogo guardado, a última cena também não guarda nada
  }
  // o jogo como fica depois dele: no porto, na mesma casa do cais, mas no presente
  const acabado = () => ({ ...trazido, onde: 'porto', cena: Cena.estado(), cais: { ...trazido.cais, venceu: true, adamastor: true }, porto: { ...trazido.porto, eu: { ...SITIO } } });
  async function afasta(anima) { // um passo para trás, e ele desce para dentro de água
    await Cena.cala(); calaSons(); if (window.Sons) Sons.toca('madeira', (pe = !pe)); const de = { ...S };
    await anima(1.8, (k) => { const q = macio(k); for (const n of ['sobe', 'vulto', 'luz', 'olhos', 'ondas', 'espuma', 'inclina', 'recua', 'treme']) S[n] = de[n] * (1 - q); S.perto = de.perto + (1 - de.perto) * q; porto.vai(SITIO.x, SITIO.y - macio(k * 3), SITIO.dir); porto.muda({ clima: TEMPO.clima + (CAIS.clima - TEMPO.clima) * q }); });
    Object.assign(S, ZERO, { recua: 0 }); casa = CAIS.duelo; deNovo = true; falando = false; noCais = true; deixa(true);
  }

  // ---------- o passeio ----------
  // aqui só há um lado para onde ir, em frente (utilizador, 29/12/2026): nem voltas nem passos para trás. Quem sai do duelo sem ganhar fica onde está, e em frente volta a falar com ele
  let casa = CAIS.de, passo = null, manda = false, premida = false, falando = false, vencido = false, trazido = null, pe = false, mar = -1; const ouvidas = {}, dica = $('dica'), frente = $('frente');
  const dedo = matchMedia('(pointer: coarse)').matches, poeMar = (v) => { if (v !== mar) { mar = v; if (window.Sons) Sons.sala({ pier: v }); } };
  const some = (fora) => { const s = SEBASTIAO.s; if (s && !!s.esbate?.fora !== fora) s.esbate = { t0: performance.now(), fora }; };
  const deixa = (sim) => { manda = sim; document.body.classList.toggle('sem-livro', !sim); /* o livro só se abre a passear */ if (!sim) premida = false; frente.hidden = !(sim && dedo); if (!sim) dica.hidden = true; };
  function emFrente() {
    if (casa === CAIS.duelo && !vencido) return void encontra();
    dica.hidden = true; passo = { t0: performance.now(), dura: calmo.matches ? 1 : CAIS.passo }; if (window.Sons) Sons.toca('madeira', (pe = !pe));
  }
  function passeia() { // a cada quadro
    let k = 0;
    if (passo) {
      k = Math.max(0, (performance.now() - passo.t0) / passo.dura);
      if (k >= 1) { k = 0; passo = null; casa++; if (casa === SITIO.y) { deixa(false); corre(true); return; } if (casa === CAIS.duelo && !vencido) encontra(); }
    }
    porto.vai(SITIO.x, casa + k, SITIO.dir);
    if (manda && premida && !passo) emFrente();
  }
  async function encontra() { // as regras são as de castelo.js, menos o passo para trás
    const o = ENCONTRO, diz = (t, mais) => { some(true); return Cena.fala('D. Sebastião', t, { busto: Evento.bustoSebastiao, ...mais }); };
    deixa(false); falando = true;
    const conversa = async (texto, antes, depois, falas) => { // devolve o número da resposta, sem contar com o "Falar"
      for (;;) {
        const n = ouvidas.falas || 0, ha = n < falas.length, r = await diz(texto, { escolhas: [...antes, ...(ha ? ['Falar'] : []), ...depois] });
        if (!ha || r < antes.length) return r;
        if (r > antes.length) return r - 1;
        ouvidas.falas = n + 1; texto = falas[n];
      }
    };
    let aceita = true;
    if (!ouvidas.saiu) {
      await Cena.fala('', o.chega, { segue: true }); await Cena.espera(900);
      for (const t of o.falas) await diz(t);
      await conversa(o.desafio, ['Continuar'], [], o.primeira);
    } else aceita = (await conversa('Queres desafiar-me de novo?', ['Iniciar duelo'], ['Agora não'], [])) === 0;
    for (let n = 0; aceita;) { // na última etapa, Grandes Desafios (5, a contar do 0), com casas minadas e números iguais
      const r = await Cena.duelo(5, 1, SEBASTIAO.premio, true, SEBASTIAO.mao, true, true); // o último true: sem música (utilizador, 29/12/2026); o do Adamastor também
      if (r === 'win') { vencido = true; if (trazido) Guarda.poe({ ...trazido, cena: Cena.estado(), cais: { venceu: true } }); break; } // ganho, fica logo guardado
      aceita = (await diz(r === 'draw' ? o.empate : o.perdeu[n++ % o.perdeu.length], { escolhas: ['Tentar novamente', 'Agora não'] })) === 0;
    }
    if (vencido) { for (const t of o.perde) await diz(t); await Cena.sai(); } else { ouvidas.saiu = true; some(false); } // vencido, desfaz-se de vez
    await Cena.cala(); falando = false; deixa(true);
  }
  async function comecaCais() {
    const s = Guarda.le(); if (s?.onde === 'porto' && s.cais?.adamastor) return void Guarda.vai('porto.html'); // já vencido: a página foi recarregada antes de mudar
    let cartas = s?.onde === 'biblioteca' && s.biblioteca?.venceu ? Cena.repoe(s.cena) : null;
    if (cartas) { trazido = s; vencido = !!s.cais?.venceu; } else { cartas = Cena.baralho(); Cena.devColecao(cartas, 21, 3600); } // sem jogo guardado, um baralho de experiência
    window.ADAMASTOR = { poe(p) { if (p.vencido) { vencido = true; casa = CAIS.duelo; } } }; dispatchEvent(new Event('adamastor')); // só para dev.js
    if (vencido) some(true);
    if (window.Sons) await Sons.prepara([], false, ['pier']).catch(() => {});
    await Cena.prepara(cartas);
    const acorda = () => { if (window.Voz) Voz.acorda(); }; acorda(); for (const t of ['pointerup', 'keydown']) addEventListener(t, acorda, true); // se o navegador prender os sons, soltam-se ao primeiro toque
    $('inicio').hidden = true; Object.assign(S, ZERO, { recua: 0 }); porto.muda({ ...TEMPO, clima: CAIS.clima }); noCais = true;
    pano.style.transition = 'opacity 2.6s'; pano.style.opacity = 0; await new Promise((f) => setTimeout(f, 1500));
    if (dedo) dica.textContent = 'Usa a seta para andar.'; dica.hidden = false; deixa(true); setTimeout(() => document.documentElement.classList.remove('branco'), 1200); // daqui para a frente os escuros são pretos
    poeLivro(); window.Livro?.chega();
  }
  // o livro do mapa (livro.js). Quem cá está ainda se guarda na biblioteca (guardar.js)
  const poeLivro = () => window.Livro && Livro.prepara({
    aqui: () => 'cais', acabou: () => !!trazido?.cais?.adamastor, marca(m) { trazido.mapa = m; }, estado: () => trazido && { ...trazido, cena: Cena.estado(), cais: vencido ? { ...trazido.cais, venceu: true } : trazido.cais }, livre: () => manda && !passo,
    ocupa(sim) { deixa(!sim); if (!sim) { dica.hidden = casa !== CAIS.de; if (trazido) Guarda.poe({ ...trazido, cena: Cena.estado(), cais: vencido ? { ...trazido.cais, venceu: true } : trazido.cais }); } },
  });
  let noCais = false; // a passear; acaba quando a cena começa

  const quadro = () => {
    requestAnimationFrame(quadro); if (Cena.tapada()) return poeMar(0); // no duelo o cais não se vê nem se ouve
    if (noCais) { poeMar(CAIS.mar); passeia(); if (casa === SITIO.y) noCais = false; }
    const t = performance.now() / 1000, m = calmo.matches ? 0 : 0.011 * S.treme;
    // num ecrã ao alto vê-se mais céu, e basta inclinar menos
    vista.foco = [S.perto, m * (Math.sin(t * 31) + 0.6 * Math.sin(t * 47 + 1)), -S.inclina * S.perto * Math.min(1, 0.56 * vista.lente[1]) + m * (Math.sin(t * 37 + 2) + 0.6 * Math.sin(t * 53))];
    relampeja(t); porto.muda({}); abana();
  };
  window.EXPERIMENTA = async (p) => { // porto.js chama-a quando está pronto
    try {
      TROCAS.forEach(([, , n], i) => { if (i === 2 && !haTinta) return; if (feitas[i] !== n) throw new Error(`${i === 2 ? 'contorno.js' : 'porto.js'} changed: replacement ${i + 1} was made ${feitas[i]} times, not ${n}.`); });
      await Promise.all([leGigante(), leSons()]); porto = p; porto.vai(SITIO.x, SITIO.y, SITIO.dir); porto.muda(TEMPO); requestAnimationFrame(quadro);
      if (daEsfera) return void (await comecaCais());
      vencido = true; some(true); // só a cena: ele já não está
      comeca.disabled = false; comeca.textContent = 'Play'; comeca.focus();
    } catch (e) { aviso(e); }
  };
  comeca.onclick = () => { if (window.Voz) Voz.acorda(); $('inicio').hidden = true; corre(); };
  repete.onclick = () => { repete.blur(); corre(); }; fim.querySelector('button').onclick = () => corre();
  // as teclas de andar não chegam a porto.js; das quatro, só a da frente faz alguma coisa. Nas conversas e no duelo são de quem os mostra
  addEventListener('keydown', (e) => {
    if (falando || e.ctrlKey || e.metaKey || e.altKey || !/^(Arrow(Up|Down|Left|Right)|[wasd])$/i.test(e.key)) return;
    e.preventDefault(); e.stopImmediatePropagation(); if (manda && !e.repeat && /^(ArrowUp|w)$/i.test(e.key)) { if (window.Voz) Voz.acorda(); premida = true; if (!passo) emFrente(); }
  }, true);
  addEventListener('keyup', (e) => { if (/^(ArrowUp|w)$/i.test(e.key)) premida = false; });
  addEventListener('pointerdown', (e) => { const x = e.clientX / innerWidth; if (!manda || (e.target !== frente && (e.target.closest('button, #dev') || x < 0.28 || x > 0.72))) return; if (window.Voz) Voz.acorda(); premida = true; if (!passo) emFrente(); }); // como nas outras páginas, anda-se no meio do ecrã; os lados, que lá viram, aqui não fazem nada
  frente.onclick = (e) => { if (e.detail === 0 && manda && !passo) emFrente(); }; // teclado ou leitor de ecrã
  for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => { premida = false; });

  // ao longe, com esta névoa, as caravelas não se veem, mas taparia-o a que lhe fica atrás
  const nada = document.createElement('canvas'); nada.width = nada.height = 8; Pecas.caravela = nada.toDataURL();
})();
