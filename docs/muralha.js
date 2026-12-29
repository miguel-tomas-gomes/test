// A muralha da cidade, vista de fora: serve à floresta (floresta.js) e ao porto (porto.js). A pedra e o portão vêm de muralha-pecas.js (pecas/muralha.py).
// Aqui só se decide a forma. Quem chama desenha cada face: face(p, q, y0, y1, n, tinta, u0, u1)
//   p, q: as duas pontas no chão, [x, z]; y0, y1: de que altura a que altura; n: para onde está virada, [x, z]; tinta: é um contorno; u0, u1: passos ao comprido, para a pedra seguir
// As faces saem de trás para a frente, para quem as olha de fora: a floresta não tem teste de profundidade.
window.Muralha = function (face) {
  const AMEIA = 0.24, FUNDA = 0.16, RISCO = 0.005; // altura e grossura das ameias; meia grossura dos contornos
  const longe = (p, q) => Math.hypot(q[0] - p[0], q[1] - p[1]);
  // uma parede direita de p a q, com ameias no cimo e contornos a tinta
  function parede(p, q, n, y0, y1, ameias = true) {
    const c = longe(p, q), a = [(q[0] - p[0]) / c, (q[1] - p[1]) / c], em = (s, fora = 0) => [p[0] + a[0] * s + n[0] * fora, p[1] + a[1] * s + n[1] * fora];
    const risco = (s0, s1, b, t) => face(em(s0, 0.004), em(s1, 0.004), b, t, n, true, 0, 0);
    const N = ameias ? Math.max(1, Math.round(c / 0.46)) : 0, passo = c / (N || 1), m = passo * 0.29, cimo = y1 + AMEIA;
    for (let i = 0; i < N; i++) { const s = (i + 0.5) * passo; for (const l of [-1, 1]) face(em(s + l * m, -FUNDA), em(s + l * m), y1, cimo, [a[0] * l, a[1] * l], false, 0, FUNDA); }
    face(p, q, y0, y1, n, false, 0, c);
    for (let i = 0; i < N; i++) {
      const s = (i + 0.5) * passo; face(em(s - m), em(s + m), y1, cimo, n, false, s - m, s + m);
      for (const l of [-1, 1]) risco(s + l * m - RISCO, s + l * m + RISCO, y1, cimo);
      risco(s - m, s + m, cimo - 2 * RISCO, cimo); risco(s + m, s + passo - m, y1 - 2 * RISCO, y1);
    }
    risco(0, c, y1 - 0.13, y1 - 0.13 + 2 * RISCO); risco(0, c, y0, y0 + 2 * RISCO);
    for (const s of [0, c - 2 * RISCO]) risco(s, s + 2 * RISCO, y0, y1);
  }
  return {
    // de: onde começa; ao: para onde segue; fora: para que lado olha; torres: [de, até, quanto sai, altura, quanto entra], medidas ao comprido da muralha
    muro({ de, ao, fora, longo, base = 0, alto, torres = [], pintor = false }) { // pintor: sem teste de profundidade
      const em = (s, o) => [de[0] + ao[0] * s + fora[0] * o, de[1] + ao[1] * s + fora[1] * o], tras = [-ao[0], -ao[1]];
      const torre = ([s0, s1, sai, h], dentro, y0, ameias) => { parede(em(s0, dentro), em(s0, sai), tras, y0, h, ameias); parede(em(s1, dentro), em(s1, sai), ao, y0, h, ameias); parede(em(s0, sai), em(s1, sai), fora, y0, h); };
      if (pintor) for (const t of torres) torre(t, -(t[4] ?? 0.5), alto); // primeiro o cimo, que passa para trás da muralha
      parede(em(0, 0), em(longo, 0), fora, base, alto);
      for (const t of torres) torre(t, pintor ? 0 : -(t[4] ?? 0.5), base, !pintor);
    },
  };
};
