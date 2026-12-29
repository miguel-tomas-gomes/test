// O largo da Travessa: a fonte com água (fonte.js) ao meio, duas árvores em canteiros de pedra e quatro bancos (banco.js) (no jogo e em praca.html).
// Carrega-se antes de corredores.js, que chama Praca.prepara e, em cada quadro, pinta (o que é maciço, logo a seguir aos adereços) e depois (copas e água, por fim): com o mesmo programa da rua, apanham as mesmas lanternas, manhã, chuva e névoa.
window.Praca = (() => {
  const FONTE = { x: 3.5, z: 43.5, largo: 0.98 }, ARVORES = [{ x: 1.5, z: 41.5, alto: 1.5 }, { x: 1.5, z: 45.5, alto: 1.42 }],  // o meio de cada uma
    BANCOS = [[1, 42, 1, 0], [1, 44, 1, 0], [3, 41, 0, 1], [3, 45, 0, -1]].map(([a, b, fx, fz]) => ({ casa: [a, b], x: a + 0.5 - fx * 0.48, z: b + 0.5 - fz * 0.48, largo: 0.66, frente: [fx, fz] })); // encostados à parede e virados para a fonte: um de cada lado do portão e um entre as portas de cada lado. [casa do mapa, para onde olha]. O resto está no meio das suas casas do mapa; por essas não se passa (OCUPADAS, em corredores.js)
  const VOLTA = 2 * Math.PI, mede = (a, b, t) => a + (b - a) * t, vaivem = (s) => (s < 0.25 ? 4 * s : s < 0.75 ? 2 - 4 * s : 4 * s - 4); // a pintura vai e volta à roda, sem emenda
  const CANTEIRO = { r: 0.3, dentro: 0.24, alto: 0.07, terra: 0.056 };
  // carvalho_raizes, em pontos da pintura (379 por 900): COPA = até que linha é uma imagem virada para quem olha; daí para baixo o tronco é maciço: [linha, beira esquerda, beira direita]
  const L = 379, A = 900, COPA = 500, EIXO = 180, PE = 850, FUSTE = [[455, 146, 214], [560, 145, 214], [650, 143, 216], [740, 139, 217], [790, 133, 219], [820, 125, 222], [PE, 109, 238]];
  let gl = null, prog = null, fixo, movel, cai, nCai = 0, risco = null, riscoBancos = [], pronta = false, Tinta = null; const lotes = {}, tex = {}, U = {};
  const usa = (b) => { gl.bindBuffer(gl.ARRAY_BUFFER, b); for (const [n, q, o] of [['p', 3, 0], ['t', 2, 12], ['c', 3, 20]]) gl.vertexAttribPointer(gl.getAttribLocation(prog, n), q, gl.FLOAT, false, 32, o); }; // o mesmo arranjo de corredores.js

  // um pano de nu x nv quadrados, para a lista v
  const junta = (v, nu, nv, P, T, C) => { const pts = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const s = i / nu, t = j / nv; pts.push([...P(s, t), ...T(s, t), ...C(s, t)]); } for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const k = j * (nu + 1) + i; for (const m of [k, k + 1, k + nu + 2, k, k + nu + 2, k + nu + 1]) for (const e of pts[m]) v.push(e); } };
  const cinza = (f) => (s, t) => { const l = f(s, t); return [l, l, l]; };
  /** Os triângulos de tudo, por lotes, oito números por vértice: sítio, imagem, cor. */
  function monta(g) {
    const folha = (uv) => (s, t) => { const [a, b] = uv(s, t); return [a / 512, b / 288]; };
    const macico = () => {
      Fonte.monta(FONTE, (nu, nv, P, uv, n, claro, tinta) => junta(g[tinta ? 'tinta' : 'pedra'], nu, nv, P, folha(uv), cinza(claro)));
      for (const { x, z, alto } of ARVORES) {
        const { r, dentro, alto: h, terra } = CANTEIRO, em = (raio, s, y) => [x + raio * Math.cos(s * VOLTA), y, z + raio * Math.sin(s * VOLTA)], N = 32, dente = (v) => Math.abs((((v % 2) + 2) % 2) - 1), pedra = (quente, voltas, v0, v1) => (s, t) => [(quente * 256 + 3 + 250 * dente(s * voltas)) / 512, (3 + 250 * dente(mede(v0, v1, t))) / 288];
        junta(g.pedra, N, 1, (s, t) => em(r, s, h * t), pedra(1, 24, 0, 0.9), cinza((s, t) => mede(0.72, 1, t)));
        junta(g.pedra, N, 1, (s, t) => em(mede(r + 0.0005, dentro, t), s, h + 0.0005), pedra(0, 24, 0, 0.8), cinza(() => 1.02));
        junta(g.pedra, N, 1, (s, t) => em(dentro - 0.0005, s, mede(h, terra - 0.01, t)), pedra(1, 20, 0, 0.3), cinza(() => 0.6));
        junta(g.pedra, N, 3, (s, t) => em(dentro * (1 - t), s, terra), (s, t) => { const q = 6 * (1 - t); return [(3 + 250 * dente(q * Math.cos(s * VOLTA) + 3)) / 512, (3 + 250 * dente(q * Math.sin(s * VOLTA) + 3)) / 288]; }, (s, t) => { const l = 0.8 + 0.2 * t; return [0.4 * l, 0.3 * l, 0.22 * l]; }); // a terra
        const k = alto / PE, y = (linha) => terra - 0.01 + (PE - linha) * k, n = FUSTE.length - 1;
        junta(g.tronco, 14, n, (s, t) => { const [l, a, b] = FUSTE[Math.round(t * n)], w = s * VOLTA; return [x + ((b - a) / 2) * k * Math.cos(w), y(l), z + ((b - a) / 2) * k * Math.sin(w)]; }, (s, t) => { const [l, a, b] = FUSTE[Math.round(t * n)]; return [((a + b) / 2 + 0.6 * ((b - a) / 2) * vaivem(s)) / L, l / A]; }, cinza((s, t) => 1 - 0.18 * t));
      }
    };
    risco = Tinta ? Tinta.apanha(g, 8, macico) : (macico(), null);
    riscoBancos = BANCOS.map((b) => {
      const banco = () => Banco.monta(b, (x, y, z, u, v, l) => g.banco.push(x, y, z, u, v, l, l, l)), [fx, fz] = b.frente;
      junta(g.sombra, 1, 1, (s, t) => { const f = mede(-0.02, 0.42, s), w = mede(-0.46, 0.46, t); return [b.x + fx * f + fz * w, 0.004, b.z + fz * f - fx * w]; }, (s, t) => [mede(0.2, 1, s), t], () => [1, 1, 1]);
      return Tinta ? Tinta.apanha(g, 8, banco) : (banco(), null);
    });
    for (const [x, z, r] of [[FONTE.x, FONTE.z, 0.74], ...ARVORES.map((a) => [a.x, a.z, 0.46])]) junta(g.sombra, 1, 1, (s, t) => [x + mede(-r, r, s), 0.004, z + mede(-r, r, t)], (s, t) => [s, t], () => [1, 1, 1]);
    Fonte.agua(FONTE, (nu, nv, P, uv, n, claro, qual) => qual === 'poca' && junta(g[qual], nu, nv, P, uv, cinza(() => 1.1))); // a água, mais clara do que a pedra, para se ver de noite
    return g;
  }
  /** Só os fios que caem: à parte, porque a grossura deles pode mudar (agua). */
  const fios = (grosso) => { const v = []; Fonte.agua({ ...FONTE, fios: grosso }, (nu, nv, P, uv, n, claro, qual) => qual === 'fio' && junta(v, nu, nv, P, uv, cinza(() => 1.35))); return v; };
  /** Os dois triângulos de cada copa, virados para quem olha e à frente do cimo do tronco, onde se desfaz; a de mais longe primeiro. */
  function copas(ox, oz) {
    const v = []; for (const { x, z, alto, l } of ARVORES.map((a) => ({ ...a, l: Math.hypot(a.x - ox, a.z - oz) || 1 })).sort((a, b) => b.l - a.l)) {
      const k = alto / PE, rx = -(z - oz) / l, rz = (x - ox) / l, f = 38 * k, X = x + (ox - x) / l * f, Z = z + (oz - z) / l * f, y = (linha) => CANTEIRO.terra - 0.01 + (PE - linha) * k;
      for (const [s, t] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { const w = (s * L - EIXO) * k, linha = COPA * (1 - t); v.push(X + rx * w, y(linha), Z + rz * w, s, linha / A, 1, 1, 1); }
    }
    return v;
  }
  const lote = (n, t) => { gl.bindTexture(gl.TEXTURE_2D, tex[t]); gl.drawArrays(gl.TRIANGLES, ...lotes[n]); };

  return {
    FONTE, ARVORES, BANCOS, monta, copas,
    async prepara(GL, PROG) {
      gl = GL; prog = PROG; Tinta = window.Contorno?.(gl) || null; for (const n of ['corre', 'molha']) U[n] = gl.getUniformLocation(prog, n);
      const antiga = gl.getParameter(gl.TEXTURE_BINDING_2D), velho = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
      const textura = (n, fonte, w, h, repete) => { // lados potência de 2, para as reduções ao longe
        const e = document.createElement('canvas'); e.width = w; e.height = h; e.getContext('2d').drawImage(fonte, 0, 0, w, h); gl.bindTexture(gl.TEXTURE_2D, (tex[n] = gl.createTexture())); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, e); gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); for (const l of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, l, repete ? gl.REPEAT : gl.CLAMP_TO_EDGE);
      };
      const le = async (u) => { const i = new Image(); i.src = u; await i.decode(); return i; }, [pedra, arvore, banco] = await Promise.all([le(PecasFonte), le(PecasPraca.arvore), le(PecasBanco.imagem)]), agua = Fonte.aguaPintada();
      textura('pedra', pedra, 512, 512); textura('arvore', arvore, 512, 1024); textura('banco', banco, 1024, 512);
      const k = document.createElement('canvas'); k.width = L; k.height = A; const o = k.getContext('2d'), g0 = o.createLinearGradient(0, 455, 0, COPA); o.drawImage(arvore, 0, 0, L, A); g0.addColorStop(0, 'rgba(0,0,0,0)'); g0.addColorStop(1, '#000'); o.globalCompositeOperation = 'destination-out'; o.fillStyle = g0; o.fillRect(0, 455, L, A - 455); textura('copa', k, 512, 1024);
      textura('poca', agua.poca, 256, 256, true); textura('fio', agua.fio, 256, 256, true);
      const s = document.createElement('canvas'); s.width = s.height = 256; const c = s.getContext('2d'), d = c.createRadialGradient(128, 128, 40, 128, 128, 128); d.addColorStop(0, 'rgba(0,0,0,0.62)'); d.addColorStop(0.62, 'rgba(0,0,0,0.42)'); d.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = d; c.fillRect(0, 0, 256, 256); textura('sombra', s, 256, 256);
      const g = monta({ sombra: [], pedra: [], tinta: [], tronco: [], banco: [], poca: [] }); let n = 0; for (const k in g) { lotes[k] = [n, g[k].length / 8]; n += g[k].length / 8; }
      const tudo = new Float32Array(n * 8); let i = 0; for (const k in g) { tudo.set(g[k], i); i += g[k].length; }
      fixo = gl.createBuffer(); movel = gl.createBuffer(); cai = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, fixo); gl.bufferData(gl.ARRAY_BUFFER, tudo, gl.STATIC_DRAW); gl.bindBuffer(gl.ARRAY_BUFFER, velho); gl.bindTexture(gl.TEXTURE_2D, antiga); pronta = true; this.agua({ largo: Fonte.FIOS.largo });
    },
    /** Muda a água que cai: largo e transparente, como em Fonte.FIOS. */
    agua({ largo, transparente }) {
      if (!pronta) return; const antiga = gl.getParameter(gl.TEXTURE_BINDING_2D), velho = gl.getParameter(gl.ARRAY_BUFFER_BINDING);
      if (largo !== undefined) { const v = new Float32Array(fios(largo)); nCai = v.length / 8; gl.bindBuffer(gl.ARRAY_BUFFER, cai); gl.bufferData(gl.ARRAY_BUFFER, v, gl.DYNAMIC_DRAW); }
      if (transparente !== undefined) { gl.bindTexture(gl.TEXTURE_2D, tex.fio); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, Fonte.aguaPintada(transparente).fio); gl.generateMipmap(gl.TEXTURE_2D); }
      gl.bindBuffer(gl.ARRAY_BUFFER, velho); gl.bindTexture(gl.TEXTURE_2D, antiga);
    },
    /** vista: a de Contorno.risca, ou falso sem contornos. */
    pinta(vista) {
      if (!pronta) return; const velho = gl.getParameter(gl.ARRAY_BUFFER_BINDING); usa(fixo);
      gl.enable(gl.BLEND); gl.depthMask(false); lote('sombra', 'sombra'); gl.depthMask(true); gl.disable(gl.BLEND);
      lote('pedra', 'pedra'); lote('tinta', 'pedra'); lote('tronco', 'arvore'); lote('banco', 'banco'); usa(velho); if (Tinta && vista) Tinta.risca([risco, ...riscoBancos], vista);
    },
    depois(ox, oz, agora, parada) {
      if (!pronta) return; const velho = gl.getParameter(gl.ARRAY_BUFFER_BINDING), v = copas(ox, oz); gl.enable(gl.BLEND);
      usa(movel); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(v), gl.DYNAMIC_DRAW); gl.bindTexture(gl.TEXTURE_2D, tex.copa); gl.drawArrays(gl.TRIANGLES, 0, v.length / 8);
      usa(fixo); gl.depthMask(false); gl.uniform1f(U.molha, 0.7);
      const anda = (ms) => gl.uniform2f(U.corre, 0, parada ? 0 : -((agora / ms) % 1));
      anda(5200); lote('poca', 'poca'); usa(cai); anda(750); gl.bindTexture(gl.TEXTURE_2D, tex.fio); gl.drawArrays(gl.TRIANGLES, 0, nCai);
      gl.uniform1f(U.molha, 0); gl.uniform2f(U.corre, 0, 0); gl.depthMask(true); gl.disable(gl.BLEND); usa(velho);
    },
  };
})();
