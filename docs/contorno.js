// O contorno a tinta do que é maciço: caixotes, barris, baús, cepos, colunas, livros... Serve às ruas, ao porto, ao castelo, à biblioteca e à floresta. Os sacos têm o seu (formaSaco).
// De cada peça guardam-se as arestas, com as duas faces que lá se encontram. Em cada quadro, a placa gráfica risca só as que ficam na beira do que se vê (as duas faces para o mesmo lado) ou onde a peça acaba.
// Tem programa e memória seus e deixa tudo como estava: quem chama não precisa de repor nada.
window.Contorno = (gl) => {
  const GROSSO = 0.0031, TINTA = [0.03, 0.021, 0.02], VISTA = [9, 14]; // GROSSO: em passos, como o dos sacos; VISTA: entre que distâncias se desfaz (o que tem grossura própria, como as caravelas, só na névoa)
  const vaos = gl.getExtension('OES_vertex_array_object'), copias = gl.getExtension('ANGLE_instanced_arrays');
  const nada = { apanha: (g, passo, faz) => { faz(); return null; }, molda: () => null, risca() {} };
  if (!vaos || !copias) return nada;
  const P = gl.createProgram(), DADOS = ['canto', 'a', 'b', 'c', 'd'];
  for (const [tipo, texto] of [[gl.VERTEX_SHADER, `precision highp float; attribute vec2 canto; attribute vec3 a, b, c, d; uniform vec3 olho, centro; uniform mat3 giro; uniform vec4 rodar; uniform vec2 lente; uniform float ponto, ar, perto, ve, alfa, grosso, fundura; varying float nevoeiro, forca;
    vec3 daqui(vec3 p) { vec3 q = centro + giro * (p - centro) - olho; return vec3(q.x * rodar.z + q.z * rodar.w, q.y, q.x * rodar.x + q.z * rodar.y); } // z: para a frente
    void main() {
      vec3 A = daqui(a), B = daqui(b), m = cross(A, B); float e = dot(m, daqui(c)), f = dot(m, daqui(d)), l = length(m.xy);
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0); nevoeiro = 0.0; forca = 0.0; if (e * f < 0.0 || l < 1e-7 || max(A.z, B.z) < 0.05) return;
      vec3 A1 = A.z < 0.05 ? mix(A, B, (0.05 - A.z) / (B.z - A.z)) : A, B1 = B.z < 0.05 ? mix(B, A, (0.05 - B.z) / (A.z - B.z)) : B; // o que fica atrás de quem olha corta-se
      vec2 fora = m.xy / l * (e + f > 0.0 ? -1.0 : 1.0), longo = vec2(-fora.y, fora.x); if (dot(longo, B1.xy / B1.z - A1.xy / A1.z) < 0.0) longo = -longo;
      vec3 p = canto.x > 0.5 ? B1 : A1; float g = max(grosso, ponto * p.z); forca = alfa * grosso / g; // ao longe nunca menos de um ponto do ecrã, mas mais apagado
      nevoeiro = exp(-max(0.0, length(p) - perto) * ar) * ve;
      p.xy += g * (fora * canto.y + longo * (canto.x - 0.5)); float z = max(p.z - 0.006, 0.045); // um nada para cá, para se ver no chão e na parede a que a peça se encosta
      gl_Position = vec4(p.xy * lente, (z * fundura - 0.04) / z * p.z, p.z);
    }`], [gl.FRAGMENT_SHADER, `precision highp float; uniform vec3 nevoa; uniform float claro; varying float nevoeiro, forca; void main() { gl_FragColor = vec4(mix(nevoa, vec3(${TINTA}), nevoeiro) * claro, forca); }`]]) {
    const s = gl.createShader(tipo); gl.shaderSource(s, texto); gl.compileShader(s); gl.attachShader(P, s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) { console.error('contorno: ' + gl.getShaderInfoLog(s)); return nada; }
  }
  DADOS.forEach((n, i) => gl.bindAttribLocation(P, i, n)); gl.linkProgram(P); if (!gl.getProgramParameter(P, gl.LINK_STATUS)) { console.error('contorno: ' + gl.getProgramInfoLog(P)); return nada; }
  const U = Object.fromEntries(['olho', 'rodar', 'lente', 'ponto', 'ar', 'perto', 've', 'alfa', 'grosso', 'fundura', 'nevoa', 'claro', 'giro', 'centro'].map((n) => [n, gl.getUniformLocation(P, n)]));
  const antes = gl.getParameter(gl.ARRAY_BUFFER_BINDING), cantos = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, cantos); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1]), gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, antes);

  /** pos: x, y, z de cada vértice, três a três os triângulos. vizinhos: outras partes da mesma peça, desenhadas à parte, para não se riscar onde uma continua na outra. */
  function arestas(pos, vizinhos = []) {
    const nos = new Map(), ponto = [], todas = new Map(), meus = pos.length / 9;
    const no = (v, i) => { const k = [v[i], v[i + 1], v[i + 2]].map((n) => Math.round(n * 20000 + 0.3137)).join(); let n = nos.get(k); if (n === undefined) { nos.set(k, (n = ponto.length)); ponto.push([v[i], v[i + 1], v[i + 2]]); } return n; };
    const menos = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]], cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], vezes = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
    [pos, vizinhos].forEach((v, deFora) => { for (let i = 0; i < v.length; i += 9) {
      const t = [no(v, i), no(v, i + 3), no(v, i + 6)]; if (t[0] === t[1] || t[1] === t[2] || t[0] === t[2]) continue;
      const n = cruz(menos(ponto[t[1]], ponto[t[0]]), menos(ponto[t[2]], ponto[t[0]])); if (Math.hypot(...n) < 1e-10) continue; // sem largura
      for (const [a, b, c] of [[t[0], t[1], t[2]], [t[1], t[2], t[0]], [t[2], t[0], t[1]]]) { const k = Math.min(a, b) * 4194304 + Math.max(a, b); let e = todas.get(k); if (!e) todas.set(k, (e = { a, b, c: [], meu: false })); if (!e.c.includes(c)) e.c.push(c); if (!deFora) e.meu = true; }
    } });
    // onde uma face tem a beira inteira e a do lado a tem às fatias, as arestas não calham: procura-se a que passa pelo meio
    const soltas = [...todas.values()].filter((e) => e.c.length === 1), casas = new Map(), LADO = 0.05, casa = (p) => p.map((n) => Math.floor(n / LADO)).join();
    for (const e of soltas) { const A = ponto[e.a], B = ponto[e.b], n = Math.ceil(Math.hypot(...menos(B, A)) / (LADO / 3)), vistas = new Set(); for (let i = 0; i <= n; i++) for (const s of [-1e-4, 1e-4]) vistas.add(casa(A.map((k, j) => k + ((B[j] - k) * i) / Math.max(1, n) + s))); for (const k of vistas) { if (!casas.has(k)) casas.set(k, []); casas.get(k).push(e); } }
    const par = new Map(); for (const e of soltas) { const A = ponto[e.a], B = ponto[e.b], M = A.map((k, i) => (k + B[i]) / 2), d = menos(B, A), m = Math.hypot(...d);
      for (const o of casas.get(casa(M)) || []) { if (o === e || o.c[0] === e.c[0]) continue; const C = ponto[o.a], q = menos(ponto[o.b], C), l = Math.hypot(...q), r = menos(M, C), t = vezes(r, q) / (l * l); if (t < -0.001 || t > 1.001 || Math.hypot(...menos(r, q.map((k) => k * t))) > 1e-4 || Math.abs(vezes(d, q)) < 0.999 * m * l) continue; par.set(e, o.c[0]); break; } }
    const saem = []; for (const e of todas.values()) {
      if (!e.meu) continue; const [c, d = par.get(e) ?? c] = e.c, A = ponto[e.a], B = ponto[e.b], C = ponto[c], D = ponto[d];
      if (c !== d) { const x = menos(B, A), n = cruz(x, menos(C, A)), o = cruz(x, menos(D, A)), k = Math.hypot(...n) * Math.hypot(...o); if (vezes(n, o) < -0.99999 * k) continue; } // a meio de uma face lisa: nunca é beira
      saem.push(...A, ...B, ...C, ...D);
    }
    return saem;
  }
  function molda(pos, vizinhos, grosso = GROSSO, vivo = false) { // vivo: para o que muda de forma, como as velas; ver mexe
    const v = arestas(pos, vizinhos); if (!v.length) return null;
    const de = [9, 9, 9], ate = [-9, -9, -9].map((k) => k * 1e3); de.forEach((_, j) => { de[j] = 9e3; }); for (let i = 0; i < v.length; i++) { const j = i % 3; de[j] = Math.min(de[j], v[i]); ate[j] = Math.max(ate[j], v[i]); }
    const velho = gl.getParameter(gl.ARRAY_BUFFER_BINDING), vao = vaos.createVertexArrayOES(), dados = gl.createBuffer(); vaos.bindVertexArrayOES(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, cantos); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, dados); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), vivo ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW);
    for (let i = 1; i < 5; i++) { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i, 3, gl.FLOAT, false, 48, (i - 1) * 12); copias.vertexAttribDivisorANGLE(i, 1); }
    vaos.bindVertexArrayOES(null); gl.bindBuffer(gl.ARRAY_BUFFER, velho);
    return { ...(vivo && { v, dados }), vao, grosso, ate: grosso === GROSSO ? VISTA : [1e3, 2e3], n: v.length / 12, meio: de.map((k, j) => (k + ate[j]) / 2), raio: Math.hypot(...de.map((k, j) => ate[j] - k)) / 2 };
  }
  const FORA = /sombra|mancha|tinta|contorno|pecas/; // lotes lisos, que não são da peça
  return {
    arestas, molda,
    /** Muda de sítio um molde vivo: valores (Float32Array) tem a ordem e o tamanho de m.v, três números por ponto. */
    mexe(m, valores) { const velho = gl.getParameter(gl.ARRAY_BUFFER_BINDING); gl.bindBuffer(gl.ARRAY_BUFFER, m.dados); gl.bufferSubData(gl.ARRAY_BUFFER, 0, valores); gl.bindBuffer(gl.ARRAY_BUFFER, velho); },
    /** Corre faz(), que junta triângulos aos lotes de g (listas de números, ou { v: lista }, com 'passo' números por vértice, os três primeiros o sítio), e molda tudo o que lá entrou. grosso: outra grossura do risco, para o que é muito maior. */
    apanha(g, passo, faz, grosso) {
      const lista = (n) => (Array.isArray(g[n]) ? g[n] : g[n]?.v), eram = {}; for (const n in g) if (!FORA.test(n)) eram[n] = lista(n)?.length || 0;
      faz(); const pos = []; for (const n in g) if (!FORA.test(n)) { const v = lista(n); if (v) for (let i = eram[n] || 0; i < v.length; i += passo) pos.push(v[i], v[i + 1], v[i + 2]); }
      return molda(pos, [], grosso);
    },
    /** moldes: o que apanha e molda devolvem (null salta-se). vista: { olho, rodar, lente, nevoa, ar, perto, claro, ve }, como no programa de quem chama; fundura: o número que lá multiplica z em gl_Position, que tem de ser o mesmo, senão os riscos veem-se através das peças; alfa: quanto se vê. giro (matriz 3 por 3, às colunas) e centro: para uma peça que roda sobre si mesma. */
    risca(moldes, { olho, rodar, lente, nevoa, ar, perto = 1, claro = 1, ve = 1, fundura = 1.0004, giro = [1, 0, 0, 0, 1, 0, 0, 0, 1], centro = [0, 0, 0] }, alfa = 1) {
      const feitos = []; for (const m of moldes) {
        if (!m) continue; const x = m.meio[0] - olho[0], z = m.meio[2] - olho[2], longe = Math.hypot(x, z) - m.raio; if (longe > m.ate[1] || x * rodar[0] + z * rodar[1] < -m.raio) continue;
        feitos.push([m, alfa * Math.min(1, (m.ate[1] - longe) / (m.ate[1] - m.ate[0]))]);
      }
      if (!feitos.length) return;
      const prog = gl.getParameter(gl.CURRENT_PROGRAM), mistura = gl.isEnabled(gl.BLEND), funda = gl.getParameter(gl.DEPTH_WRITEMASK);
      gl.useProgram(P); gl.enable(gl.BLEND); gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA); gl.depthMask(true);
      gl.uniform3fv(U.olho, olho); gl.uniformMatrix3fv(U.giro, false, giro); gl.uniform3fv(U.centro, centro); gl.uniform4fv(U.rodar, rodar); gl.uniform2fv(U.lente, lente); gl.uniform3fv(U.nevoa, nevoa); gl.uniform1f(U.ar, ar); gl.uniform1f(U.perto, perto); gl.uniform1f(U.claro, claro); gl.uniform1f(U.ve, ve); gl.uniform1f(U.fundura, fundura); gl.uniform1f(U.ponto, 2 / (lente[1] * gl.drawingBufferHeight));
      for (const [m, a] of feitos) { gl.uniform1f(U.alfa, a); gl.uniform1f(U.grosso, m.grosso); vaos.bindVertexArrayOES(m.vao); copias.drawArraysInstancedANGLE(gl.TRIANGLES, 0, 6, m.n); }
      vaos.bindVertexArrayOES(null); gl.depthMask(funda); if (!mistura) gl.disable(gl.BLEND); gl.useProgram(prog);
    },
  };
};
