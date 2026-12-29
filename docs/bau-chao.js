// O baú pousado no chão, em 3D: serve à floresta, ao castelo, à biblioteca e ao porto. As pinturas vêm de bau-chao-dados.js (bau-chao.py).
// Tem a forma e as medidas dos do esgoto (poeBaus, em aderecos.js). Aqui só se decide a forma; a luz é de quem chama.
window.BauChao = window.PecasBau && (() => {
  const L = 0.2, D = 0.152, H = 0.152, R = 0.066, ABRE = (50 * Math.PI) / 180, PARA = [[0, -1], [1, 0], [0, 1], [-1, 0]]; // largo, fundo, alto do corpo e da tampa; quanto a tampa abre
  const SITIO = { frente: [0, 0], lado: [1, 0], tampa: [0, 1], topo: [1, 1] }, mede = (a, b, t) => a + (b - a) * t;
  return {
    /** As quatro pinturas numa só imagem de 1024 por 1024. */
    async folha() {
      const k = document.createElement('canvas'); k.width = k.height = 1024; const c = k.getContext('2d');
      await Promise.all(Object.entries(SITIO).map(async ([n, [a, b]]) => { const i = new Image(); i.src = PecasBau[n]; await i.decode(); c.drawImage(i, a * 512, b * 512, 512, 512); }));
      return k;
    },
    /** O meio do baú no chão: para a sombra e para saber o que lhe fica à frente. */
    meio: ({ x, z, dir, lado = 0.01, tras = 0.025, vira = 1 }) => { const [fx, fz] = PARA[dir], [rx, rz] = PARA[(dir + 1) % 4], f = 0.5 - tras - D / 2, u = vira * (0.5 - lado - L / 2); return [x + 0.5 + fx * f + rx * u, z + 0.5 + fz * f + rz * u]; },
    /** x, z: a casa; dir: o lado do fundo (0 norte, 1 este, 2 sul, 3 oeste); lado, tras: a que distância fica do lado e do fundo da casa; vira: 1 = no canto direito, -1 = no esquerdo.
     *  A beira de cá tem de ficar mais longe do meio da casa do que o RECUO da página, para a vista não passar por dentro dele ao virar.
     *  face(nu, nv, P, uv, n, claro): uma superfície às fatias, tudo com s, t de 0 a 1; n: para onde está virada (null = por dentro, não apanha sol); claro: quanta luz lhe chega */
    monta({ x, z, dir, aberto, lado = 0.01, tras = 0.025, vira = 1 }, face) {
      const [fx, fz] = PARA[dir], [rx, rz] = PARA[(dir + 1) % 4], a = aberto ? ABRE : 0, sen = Math.sin(a), cos = Math.cos(a), u0 = 0.5 - lado - L, u1 = u0 + L, E = 0.01;
      const para = (u, y, q) => [rx * u * vira - fx * q, y, rz * u * vira - fz * q]; // u: para o lado; q: do fundo para quem chega
      const em = (u, y, q) => { const p = para(u, y, q - 0.5 + tras); return [x + 0.5 + p[0], y, z + 0.5 + p[2]]; };
      const roda = (h, q) => [q * sen + h * cos, q * cos - h * sen], tampa = (u, h, q) => { const [y, f] = roda(h, q); return em(u, H + y, f); }; // roda à volta da dobradiça
      const uv = (n, f = (s, t) => [s, 1 - t]) => (s, t) => { const [p, q] = f(s, t); return [(SITIO[n][0] + 0.006 + 0.988 * p) / 2, (SITIO[n][1] + 0.006 + 0.988 * q) / 2]; };
      const arco = (s, k) => [k * R * Math.sin(s * Math.PI), D / 2 + (D / 2) * Math.cos(s * Math.PI)]; // s de 0 (à frente) a 1 (dobradiça)
      const pe = (s, t) => mede(0.68, 1, Math.min(1, t * 2)), sempre = (k) => () => k;
      face(1, 3, (s, t) => em(mede(u0, u1, s), H * t, D), uv('frente'), sempre(para(0, 0, 1)), pe);
      for (const [u, l] of [[u0, -1], [u1, 1]]) {
        const n = sempre(para(l, 0, 0));
        face(1, 3, (s, t) => em(u, H * t, D * s), uv('lado'), n, (s, t) => 0.9 * pe(s, t));
        face(16, 1, (s, t) => { const [h, q] = arco(s, 1); return tampa(u, h * t, q); }, uv('topo', (s, t) => [1 - Math.abs(Math.cos(s * Math.PI)), 1 - t * Math.sin(s * Math.PI)]), n, sempre(0.9));
      }
      face(1, 16, (s, t) => tampa(mede(u0, u1, s), ...arco(t, 1)), uv('tampa'), (s, t) => para(0, ...roda(Math.sin(t * Math.PI), Math.cos(t * Math.PI))), sempre(1.05));
      face(1, 1, (s, t) => em(mede(u0, u1, s), H * t, 0), uv('frente'), sempre(para(0, 0, -1)), pe); // as costas: ao ar livre pode ver-se
      if (!aberto) return;
      const v0 = u0 + E, v1 = u1 - E, d1 = D - E, escuro = (s, t) => mede(0.05, 0.32, t);
      face(1, 8, (s, t) => tampa(mede(u0, u1, s), ...arco(t, 0.82)), uv('tampa'), null, sempre(0.3)); // por dentro da tampa
      for (const q of [E, d1]) face(1, 3, (s, t) => em(mede(v0, v1, s), H * t, q), uv('tampa'), null, escuro);
      for (const u of [v0, v1]) face(1, 3, (s, t) => em(u, H * t, mede(E, d1, s)), uv('tampa'), null, escuro);
      face(1, 1, (s, t) => em(mede(v0, v1, s), 0.01, mede(E, d1, t)), uv('tampa'), null, sempre(0.05));
      for (const [a0, a1, b0, b1] of [[u0, u1, 0, E], [u0, u1, d1, D], [u0, v0, 0, D], [v1, u1, 0, D]]) face(1, 1, (s, t) => em(mede(a0, a1, s), H, mede(b0, b1, t)), uv('tampa', (s) => [mede(0.1, 0.9, s), 0.03]), sempre([0, 1, 0]), sempre(0.8)); // a beira
    },
  };
})();
