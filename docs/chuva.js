// Chuva na rua (corredores.html; experimenta-se em chuva.html). Carrega-se ANTES de corredores.js, que a chama com Chuva.entra, prepara, chao e pinta.
// Junta as poças ao programa do chão quando ele é compilado, e depois de cada quadro desenha por cima as nuvens, os riscos de chuva e os salpicos.
// Só ao ar livre, nunca no esgoto. Sem trovões (pedido).
(() => {
  // de 0 a 1, escolhidos em chuva.html (28/12/2026): só chove de manhã, depois da Moura. De noite, chuva 0 = tudo como sempre foi. nuvens 0 = o céu de sempre, sem as nuvens novas; som = volume
  // pocas = quanto chão tapam; funda = a sua força: 0 é um filme de água, 1 é água funda, que tapa as pedras e espelha o céu e a cor das casas
  const HORAS = {
    noite: { chuva: 0, pocas: 0, funda: 0, nuvens: 0, vento: 1, som: 0.3 },
    manha: { chuva: 0.05, pocas: 0.2, funda: 0, nuvens: 0.65, vento: 1, som: 0.3 },
  };
  const LUZ_DA_MANHA = { luz: 0.46, tom: 0.4, sol: 0.06, calor: 0.1, ceu: 0, molha: 1 }; // com chuva, a manhã é cinzenta: vale em vez destes valores de MANHA (corredores.js)
  const NEVOA = 0.09; // quanto a chuva mais forte esconde o que está longe
  let liga = true, falha = '', contorno = ''; // contorno das poças: '' nenhum, 'preto' (tinta, como nas portas e nas paredes) ou 'branco' (brilho da água na margem)
  const GL = WebGLRenderingContext.prototype, lugares = new Map(), V = { olho: [0, 0.38, 0], rodar: [0, -1, 1, 0], lente: [1, 1], claro: 1, luzes: new Float32Array(48) };
  let gl = null, chao = null;

  // ---------- as poças, dentro do programa de corredores.js ----------
  const FUNCOES = `uniform float chuva, pocas, funda, contorno, gotas, tChuva; uniform vec3 ceuCima, ceuBaixo; uniform sampler2D casas; // casas: a cor da casa em cada quadrado do mapa
    float sorte(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    float covas(vec2 p) { return sin(p.x * 2.1 + 1.3 * sin(p.y * 1.7)) * sin(p.y * 2.3 + 1.1 * sin(p.x * 1.3)); } // onde o chão é mais fundo: o 'm' de corredores.js
    // anéis das gotas: um por quadrado de cada vez, em duas malhas; devolve a inclinação da água
    vec2 aneis(vec2 p, float t) {
      vec2 s = vec2(0.0);
      for (int k = 0; k < 2; k++) {
        float K = float(k); vec2 q = p * (7.0 + 4.0 * K) + K * 3.7, c = floor(q), l = fract(q); float h = sorte(c + K * 17.0), f = t * (0.9 + 0.5 * h) + h * 7.0, n = mod(floor(f), 97.0); f = fract(f);
        if (sorte(c + n * 0.7 + 5.0) > gotas) continue;
        vec2 e = l - (0.3 + 0.4 * vec2(sorte(c + n * 1.3), sorte(c.yx + n * 2.1))); float d = length(e), g = (d - f * 0.4) * 20.0; vec2 b = min(l, 1.0 - l);
        s += e / max(d, 0.01) * g * exp(-g * g) * (1.0 - f) * smoothstep(0.0, 0.1, min(b.x, b.y));
      }
      return s;
    }
    // o que a poça espelha: anda pela planta até à parede; acima do telhado vê-se o céu
    vec3 espelho(vec3 P, vec3 V, vec3 N) {
      #ifdef RELEVO
      vec3 R = reflect(-V, N); float l = max(length(R.xz), 1e-3), t = 0.02; vec2 r = R.xz / l;
      for (int i = 0; i < 28; i++) { float q = LE(planta, (P.xz + r * t - canto) / lados) * 0.5; if (q < 0.012) break; t += q * 0.9 + 0.008; }
      float h = max(R.y, 0.02) / l * t;
      vec3 ceu = mix(ceuBaixo, ceuCima, smoothstep(0.0, 0.8, R.y)), parede = vec3(0.8, 0.72, 0.62) * amb * (0.55 + 0.35 * clamp(h, 0.0, 1.0));
      if (funda > 0.0) { // água funda: a cor de cada casa, com o soco em baixo e o beiral em cima
        vec3 k = texture2D(casas, (P.xz + r * (t + 0.05) - canto) / lados).rgb * 1.25; k = mix(vec3(0.62, 0.58, 0.54), k, smoothstep(0.08, 0.1, h)); k = mix(k, vec3(0.2, 0.15, 0.14), smoothstep(1.24, 1.27, h));
        parede = mix(parede, k * amb * vec3(0.84, 0.77, 0.72), min(funda * 2.0, 1.0));
      }
      return mix(parede, ceu, smoothstep(1.3, 1.38, h));
      #else
      return ceuBaixo;
      #endif
    }
    `;
  const TROCAS = [
    ['uniform vec3 lua, astro;', FUNCOES + 'uniform vec3 lua, astro;'],
    ['Nm = normalize(mix(N, vec3(0.0, 1.0, 0.0), poca * 0.9));', `float traco = 0.0;
          if (chuva > 0.0) { // a chover: a água sobe das juntas e, nas covas, tapa as pedras
            float a = 0.62 - pocas, cova = smoothstep(a, a + 0.3, m), nivel = mix(0.3 * min(1.0, pocas * 3.0), 1.15, cova);
            poca = mix(poca, 1.0 - smoothstep(nivel - 0.12, nivel + 0.02, h), chuva); c.rgb *= mix(1.0, mix(0.74, 0.5, poca), chuva); // chuva: 0 = chão de sempre, 1 = chão de chuva; pelo meio só ao amanhecer
            if (contorno > 0.0) { // a margem é uma linha só, que ondula um nada com as pedras; por dentro é tudo água
              vec2 e = vec2(0.02, 0.0); float g = length(vec2(covas(P.xz + e) - m, covas(P.xz + e.yx) - m)) / 0.02;
              float d = (m - a - 0.15) / max(g, 0.4) + 0.012 * sin(P.x * 19.0 + 2.0 * sin(P.z * 13.0)) + 0.008 * sin(P.z * 31.0), px = length(fwidth(P.xz)), larg = 0.006 * min(1.0, length(longe) / 1.7) * (1.0 + 0.35 * sin(P.x * 9.0 + P.z * 7.0));
              poca = max(poca, smoothstep(-px, px, d) * chuva); traco = (1.0 - smoothstep(larg - px * 0.5, larg + px * 0.5, abs(d))) * min(1.0, 2.0 * larg / px) * chuva;
            }
            if (funda > 0.0) c.rgb = mix(c.rgb, vec3(0.03, 0.04, 0.045) + 0.16 * c.rgb, poca * funda * chuva); // água funda
            c.rgb = mix(c.rgb, contorno > 1.5 ? vec3(1.75, 1.8, 1.85) : vec3(0.09, 0.05, 0.04), traco);
          }
          Nm = normalize(mix(N, vec3(0.0, 1.0, 0.0), poca * mix(0.9, 1.0, chuva)));
          if (chuva > 0.0) { vec2 i = aneis(P.xz, tChuva) * 0.35 * poca * chuva * clamp(1.4 - length(longe) * 0.25, 0.0, 1.0); Nm = normalize(Nm + vec3(i.x, 0.0, i.y)); }`],
    ['if (acesas < 1.5) reflexo = nevoa * rasante * (0.08 + 0.5 * poca);', `if (acesas < 1.5) reflexo = nevoa * rasante * (0.08 + 0.5 * poca);
          if (chuva > 0.0) reflexo = mix(reflexo, mix(nevoa * rasante * 0.12, poca > 0.01 ? espelho(P, V, Nm) * mix(0.22 + 0.7 * rasante, 0.6 + 0.4 * rasante, funda) : vec3(0.0), poca), chuva) * (1.0 - traco);`],
  ];
  function comPocas(txt) {
    let novo = txt;
    for (const [a, b] of TROCAS) { if (txt.split(a).length !== 2) { falha = 'corredores.js mudou e as poças ficaram de fora; não encontro no programa do chão: ' + a; console.error('chuva.js: ' + falha); return txt; } novo = novo.replace(a, () => b); }
    return novo;
  }

  // ---------- escutar o que corredores.js manda desenhar: a câmara e as lanternas ----------
  const antes = (n, f) => { const o = GL[n]; GL[n] = function (...a) { return f.call(this, o, a); }; return o; };
  antes('shaderSource', function (o, [s, txt]) { return o.call(this, s, txt.includes('uniform sampler2D alt, planta') ? comPocas(txt) : txt); });
  const lugar = antes('getUniformLocation', function (o, [p, n]) { const l = o.call(this, p, n); if (n === 'planta') { gl = this; chao = p; } if (n in V) { if (!lugares.has(p)) lugares.set(p, {}); lugares.get(p)[n] = l; } return l; }); // por programa: o contorno a tinta (contorno.js) também tem olho, rodar e lente, e a câmara que conta é a do chão
  const guarda = (n, qual, f) => antes(n, function (o, a) { const L = lugares.get(chao); if (L) for (const q of qual) if (L[q] && a[0] === L[q]) f(q, a.slice(1)); return o.apply(this, a); });
  guarda('uniform3f', ['olho'], (q, a) => { if (a[1]) V.olho = a; }); // para o céu, o olho vai a zero
  guarda('uniform4f', ['rodar'], (q, a) => { V.rodar = a; });
  guarda('uniform2f', ['lente'], (q, a) => { V.lente = a; });
  guarda('uniform1f', ['claro'], (q, a) => { V.claro = a[0]; });
  guarda('uniform4fv', ['luzes'], (q, a) => { V.luzes = new Float32Array(a[0]); });

  // ---------- os dois programas de cá ----------
  let meuCeu = null, minhaChuva = null;
  const CEU = [`attribute vec4 a, b; uniform vec4 rodar; uniform vec2 lente; varying vec4 v; varying vec3 d;
    void main() { vec3 q = a.xyz; float z = q.x * rodar.x + q.z * rodar.y, x = q.x * rodar.z + q.z * rodar.w; v = b; d = q; gl_Position = vec4(x * lente.x, q.y * lente.y, z * 0.99999, z); }`,
  `precision highp float; uniform sampler2D img; uniform float nuvem, quanto, claro; uniform vec3 cima, baixo, tinta; varying vec4 v; varying vec3 d;
    void main() {
      if (nuvem > 0.5) { vec4 c = texture2D(img, v.xy); gl_FragColor = vec4(c.rgb * tinta * v.w * claro, c.a * v.z * quanto); return; }
      float h = clamp(d.y / 20.0, 0.0, 1.0), a = atan(d.x, d.z), n = sin(a * 3.0 + h * 9.0) * sin(a * 7.0 - h * 14.0 + 1.0);
      gl_FragColor = vec4(mix(baixo, cima, smoothstep(0.0, 0.8, h)) * (1.0 + 0.07 * n) * claro, quanto);
    }`];
  const CAI = [`attribute vec4 a, b; uniform vec4 rodar, luzes[12]; uniform vec3 olho, luz; uniform vec2 lente, vento; uniform float t, quanto;
    varying vec4 v; varying vec3 cor;
    float sorte(float n) { return fract(sin(n * 12.9898) * 43758.5453); }
    void main() {
      // caixa à frente de quem olha, que se repete: as gotas ficam no mesmo sítio da rua quando se anda
      const float B = 9.0, H = 2.6; vec2 meio = olho.xz + rodar.xy * 3.0; vec3 p; float al, salpico = b.z; // salpico: 0 = risco, 1 = pingos, 2 = anel
      float f = a.y + t * (2.7 + 0.9 * a.w) / H, n = floor(f); f = fract(f); if (salpico > 0.5) { n -= 1.0; f = min(f / 0.33, 1.0); } n = mod(n, 89.0); // o salpico é da gota que acabou de cair, no sítio onde ela caiu
      vec2 s = a.xz + vec2(sorte(n + a.w * 31.0), sorte(n * 1.7 + a.x * 17.0));
      vec2 e = fract(s - meio / B) - 0.5; float beira = 1.0 - smoothstep(0.36, 0.5, max(abs(e.x), abs(e.y))); p = vec3(0.0); p.xz = meio + e * B; // beira: a chuva acaba aos poucos, para não se ver a caixa a rodar com a vista
      if (salpico > 0.5) { // o anel fica deitado no chão; os pingos, de pé
        float m = (0.03 + 0.03 * a.w) * step(f, 0.999);
        if (salpico > 1.5) { p.xz += vec2(b.x, b.y * 2.0 - 1.0) * m; p.y = 0.006; v = vec4(b.x, b.y * 2.0 - 1.0, f + 2.0, 1.0); } else { p.xz += rodar.zw * b.x * m; p.y = 0.004 + b.y * m; v = vec4(b.x, b.y, f, 1.0); }
      }
      else {
        p.y = H * (1.0 - f); float comp = 0.09 + 0.09 * a.w; vec3 cai = vec3(vento.x, -1.0, vento.y); p.xz -= vento * p.y; p -= cai * comp * b.y;
        float z = max(dot(p.xz - olho.xz, rodar.xy), 0.0); p.xz += rodar.zw * b.x * max(0.0014, z * 0.0011); v = vec4(b.x, b.y, f, 0.0);
      }
      vec3 q = p - olho; float z = dot(q.xz, rodar.xy), x = dot(q.xz, rodar.zw), r = length(q);
      al = beira * smoothstep(0.2, 0.6, z) * (1.0 - 0.65 * smoothstep(2.0, 5.5, r)); cor = luz;
      for (int i = 0; i < 12; i++) if (luzes[i].w > 0.0) { vec3 d = luzes[i].xyz - p; cor += vec3(1.0, 0.68, 0.36) * luzes[i].w * 0.5 / (0.25 + 9.0 * dot(d, d)); } // perto das lanternas, a chuva acende
      v.w += al * 0.5; // parte inteira: salpico; o resto: quanto se vê
      gl_Position = b.w > quanto ? vec4(2.0, 2.0, 2.0, 1.0) : vec4(x * lente.x, q.y * lente.y, z * 1.0004 - 0.04, z);
    }`,
  `precision highp float; uniform float claro; varying vec4 v; varying vec3 cor;
    void main() {
      float salpico = step(0.75, v.w), al = (v.w - salpico) * 2.0, f = v.z, a;
      if (salpico > 0.5) { // um anel deitado no chão e três pingos que saltam
        if (f > 1.5) { f -= 2.0; a = (1.0 - smoothstep(0.0, 0.16, abs(length(v.xy) - 0.2 - 0.7 * f))) * 0.7; } else {
        a = 0.0;
        float s = 3.2 * f * (1.0 - f);
        a += 1.0 - smoothstep(0.06, 0.13, length(vec2(v.x - 0.55 * f, v.y - s * 0.8))); a += 1.0 - smoothstep(0.06, 0.13, length(vec2(v.x + 0.6 * f, v.y - s * 0.65))); a += 1.0 - smoothstep(0.05, 0.11, length(vec2(v.x - 0.08, v.y - s))); }
        a = min(a, 1.0) * (1.0 - f) * 0.65;
      } else a = (1.0 - abs(v.x)) * (1.0 - v.y) * 0.62;
      gl_FragColor = vec4(cor * claro, a * al);
    }`];
  function programa([vs, fs], nomes) {
    const p = gl.createProgram();
    [[gl.VERTEX_SHADER, vs], [gl.FRAGMENT_SHADER, fs]].forEach(([k, txt]) => { const s = gl.createShader(k); gl.shaderSource(s, txt); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error('chuva.js: ' + gl.getShaderInfoLog(s)); gl.attachShader(p, s); });
    gl.bindAttribLocation(p, 5, 'a'); gl.bindAttribLocation(p, 6, 'b'); gl.linkProgram(p); // 5 e 6: longe das que corredores.js usa
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error('chuva.js: ' + gl.getProgramInfoLog(p));
    const u = { p }; for (const n of nomes) u[n] = lugar.call(gl, p, n); return u;
  }
  const FAZ = { ceu: () => programa(CEU, ['rodar', 'lente', 'img', 'nuvem', 'quanto', 'claro', 'cima', 'baixo', 'tinta']), chuva: () => programa(CAI, ['rodar', 'lente', 'luzes', 'olho', 'luz', 'vento', 't', 'quanto', 'claro']) };

  // cores: noite e manhã, ambas de céu tapado
  const CORES = {
    noite: { cima: [0.055, 0.068, 0.11], baixo: [0.125, 0.14, 0.195], tinta: [0.17, 0.195, 0.28], luz: [0.36, 0.42, 0.56] },
    manha: { cima: [0.4, 0.44, 0.49], baixo: [0.66, 0.68, 0.69], tinta: [0.68, 0.71, 0.76], luz: [0.8, 0.84, 0.9] },
  };
  // nuvens: qual, lado (voltas), altura, largura, pressa, quanto se vê, claridade. As de trás primeiro, mais pequenas e mais lentas
  const NUVENS = [];
  for (let i = 0; i < 9; i++) NUVENS.push([[1, 3, 0, 1, 2, 3, 1, 0, 3][i], i / 9 + 0.03 * (i % 3), 3.6 + 1.5 * ((i * 5) % 3), 7 + 2 * ((i * 2) % 3), 1, 0.7, 0.86]);
  for (let i = 0; i < 8; i++) NUVENS.push([[3, 1, 3, 2, 3, 1, 3, 0][i], i / 8 + 0.04 * (i % 2), 8.5 + 2.4 * ((i * 3) % 4), 14 + 3 * (i % 3), 2.4, 0.95, 1]);

  let bCeu, bNuvens, bChuva, nGotas, texturas, pronta = false;
  async function prepara() {
    meuCeu = FAZ.ceu(); minhaChuva = FAZ.chuva();
    const enche = (dados) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(dados), gl.STATIC_DRAW); return b; };
    const velho = gl.getParameter(gl.ARRAY_BUFFER_BINDING), cantos = [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]], v = [], g = [];
    for (let i = 0; i < 32; i++) for (const [s, t] of cantos) { const a = ((i + s) / 16) * Math.PI; v.push(20 * Math.sin(a), -2 + 44 * t, -20 * Math.cos(a), 0, 0, 0, 0, 0); }
    bCeu = enche(v); bNuvens = gl.createBuffer();
    const GOTAS = 4300, G = Array.from({ length: GOTAS }, () => [Math.random(), Math.random(), Math.random(), Math.random()]); // as mesmas gotas nas três listas: cada uma tem o seu anel, e uma em cada duas também pingos
    for (const [n, salpico] of [[GOTAS, 0], [GOTAS, 2], [GOTAS / 2, 1]]) for (let i = 0; i < n; i++) { const q = G[i]; for (const [s, t] of cantos) g.push(...q, s * 2 - 1, t, salpico, i / GOTAS); }
    nGotas = g.length / 8; bChuva = enche(g); gl.bindBuffer(gl.ARRAY_BUFFER, velho);
    texturas = await Promise.all(['nuvem_1', 'nuvem_2', 'nuvem_3', 'nuvem_4'].map(async (n) => {
      const i = new Image(); i.src = PecasChuva[n]; await i.decode();
      const k = document.createElement('canvas'); k.width = 1024; k.height = 512; k.getContext('2d').drawImage(i, 4, 4, 1016, 504);
      const t = gl.createTexture(), antiga = gl.getParameter(gl.TEXTURE_BINDING_2D); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, k); gl.generateMipmap(gl.TEXTURE_2D);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      gl.bindTexture(gl.TEXTURE_2D, antiga); return { t, asp: i.width / i.height };
    }));
    gl.useProgram(chao); pronta = true;
  }

  // a chuva desta hora: m vai de 0 (noite) a 1 (manhã), e ao amanhecer uma passa à outra
  const entre = (a, b, m) => (typeof a === 'number' ? a + (b - a) * m : a.map((v, i) => v + (b[i] - v) * m));
  const mistura = (Q, m) => Object.fromEntries(Object.keys(Q.noite).map((k) => [k, entre(Q.noite[k], Q.manha[k], m)]));
  const seca = (Q, d) => (d ? { ...Q, ...Object.fromEntries(['chuva', 'pocas', 'funda', 'nuvens'].map((k) => [k, Q[k] * (1 - d)])) } : Q); // d: de 0 a 1, quanto já parou de chover (o meio-dia de corredores.js)
  const sitios = {}, ares = new Map(), cores = new Map();
  function corDasCasas(S) { // uma cor por quadrado; onde se anda, a cor de uma parede qualquer
    const w = S.mapa[0].length, d = new Uint8Array(S.mapa.flatMap((l) => [...l].flatMap((c) => [...((S.casas || {})[c]?.cor || [0.98, 0.9, 0.8]).map((v) => Math.min(255, v * 204)), 255])));
    const T = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, T); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, S.mapa.length, 0, gl.RGBA, gl.UNSIGNED_BYTE, d);
    for (const [n, v] of [[gl.TEXTURE_MIN_FILTER, gl.NEAREST], [gl.TEXTURE_MAG_FILTER, gl.NEAREST], [gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE], [gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE]]) gl.texParameteri(gl.TEXTURE_2D, n, v);
    return T;
  }
  const tempo = (agora, parado) => (parado ? 3.3 : (agora / 1000) % 1800);
  /** Antes de cada quadro: o que o chão e a névoa precisam de saber. S = o sítio, rua = se é ao ar livre. */
  function chaoDaHora(agora, m, S, rua, parado, d = 0) {
    if (!pronta) return;
    const chove = liga && rua, CHUVA = seca(mistura(HORAS, m), d), C = mistura(CORES, m), t = tempo(agora, parado);
    if (rua) { if (!ares.has(S)) ares.set(S, S.ar); S.ar = ares.get(S) + (chove ? NEVOA * CHUVA.chuva : 0); }
    for (const n of ['chuva', 'pocas', 'funda', 'contorno', 'gotas', 'tChuva', 'ceuCima', 'ceuBaixo', 'casas']) if (!(n in sitios)) sitios[n] = lugar.call(gl, chao, n);
    gl.activeTexture(gl.TEXTURE3); if (!cores.has(S)) cores.set(S, corDasCasas(S)); gl.bindTexture(gl.TEXTURE_2D, cores.get(S)); gl.activeTexture(gl.TEXTURE0); // 3: corredores.js usa 0, 1 e 2
    gl.useProgram(chao); gl.uniform1i(sitios.casas, 3); gl.uniform1f(sitios.chuva, chove ? entre(+(HORAS.noite.chuva > 0), +(HORAS.manha.chuva > 0), m) * (1 - d) : 0); gl.uniform1f(sitios.pocas, CHUVA.pocas); gl.uniform1f(sitios.funda, CHUVA.funda); gl.uniform1f(sitios.contorno, ['', 'preto', 'branco'].indexOf(contorno)); gl.uniform1f(sitios.gotas, CHUVA.chuva); gl.uniform1f(sitios.tChuva, t); gl.uniform3fv(sitios.ceuCima, C.cima); gl.uniform3fv(sitios.ceuBaixo, C.baixo);
  }
  const aponta = (b) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const [l, o] of [[5, 0], [6, 16]]) { gl.enableVertexAttribArray(l); gl.vertexAttribPointer(l, 4, gl.FLOAT, false, 32, o); } };
  /** Depois de cada quadro, por cima dele. */
  function pinta(agora, m, rua, parado, d = 0) {
    if (!pronta || !liga || !rua) return;
    const CHUVA = seca(mistura(HORAS, m), d), C = mistura(CORES, m), t = tempo(agora, parado), velho = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
    if (CHUVA.chuva || CHUVA.nuvens) {
      gl.enable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);
      let u = meuCeu; gl.useProgram(u.p); gl.uniform4f(u.rodar, ...V.rodar); gl.uniform2f(u.lente, ...V.lente); gl.uniform1i(u.img, 0); gl.uniform1f(u.claro, V.claro);
      gl.uniform3fv(u.cima, C.cima); gl.uniform3fv(u.baixo, C.baixo); gl.uniform3fv(u.tinta, C.tinta); gl.uniform1f(u.nuvem, 0); gl.uniform1f(u.quanto, Math.min(1, CHUVA.nuvens * 1.15)); // só onde não há casas: fica no fundo da profundidade
      aponta(bCeu); gl.drawArrays(gl.TRIANGLES, 0, 192);
      const v = [], corre = (t * (0.4 + CHUVA.vento)) / 900;
      for (const [q, lado, alto, larga, pressa, ve, clara] of NUVENS) {
        const a = (lado + corre * pressa) * 2 * Math.PI, m = larga / 40, h = larga / texturas[q].asp;
        for (const [s, y] of [[-1, 0], [1, 0], [1, 1], [-1, 0], [1, 1], [-1, 1]]) v.push(20 * Math.sin(a + s * m), alto + h * y, -20 * Math.cos(a + s * m), 0, (s + 1) / 2, 1 - y, ve, clara);
      }
      aponta(bNuvens); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW); gl.uniform1f(u.nuvem, 1); gl.uniform1f(u.quanto, CHUVA.nuvens);
      NUVENS.forEach(([q], i) => { gl.bindTexture(gl.TEXTURE_2D, texturas[q].t); gl.drawArrays(gl.TRIANGLES, i * 6, 6); });
      u = minhaChuva; gl.useProgram(u.p); gl.uniform4f(u.rodar, ...V.rodar); gl.uniform2f(u.lente, ...V.lente); gl.uniform4fv(u.luzes, V.luzes); gl.uniform3f(u.olho, ...V.olho); gl.uniform3fv(u.luz, C.luz);
      gl.uniform2f(u.vento, CHUVA.vento * 0.3, CHUVA.vento * 0.16); gl.uniform1f(u.t, t); gl.uniform1f(u.quanto, CHUVA.chuva || -1); gl.uniform1f(u.claro, V.claro);
      aponta(bChuva); gl.drawArrays(gl.TRIANGLES, 0, nGotas);
      gl.disableVertexAttribArray(5); gl.disableVertexAttribArray(6); gl.disable(gl.BLEND); gl.depthMask(true);
    }
    gl.useProgram(chao); gl.bindBuffer(gl.ARRAY_BUFFER, velho);
  }

  const volume = (h) => { const { som, chuva } = HORAS[h]; return chuva > 0 ? 2 * som * (0.35 + 0.65 * chuva) : 0; }; // chuva fraca ouve-se menos
  window.Chuva = {
    HORAS, volume, get falha() { return falha; }, get liga() { return liga; }, get contorno() { return contorno; }, set contorno(v) { contorno = v; },
    comPocas, CEU, CAI, // só para verificar os programas
    /** No começo de corredores.js: a luz da manhã e os sons de cada sítio ao ar livre (o do esgoto não muda). */
    entra(SITIOS, MANHA, SOM_DA_MANHA) {
      const seca = { ...MANHA }; for (const S of SITIOS) if (S.casas) S.ambiente.chuva = volume('noite');
      SOM_DA_MANHA.chuva = volume('manha'); Object.assign(MANHA, LUZ_DA_MANHA);
      this.poe = (sim) => { liga = sim; Object.assign(MANHA, seca, sim ? LUZ_DA_MANHA : {}); }; // para chuva.html: com e sem chuva
    },
    prepara, chao: chaoDaHora, pinta,
  };
})();
