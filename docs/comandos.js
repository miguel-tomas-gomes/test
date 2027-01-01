// Os comandos, os mesmos em todos os mapas: o desenho das setas e da lente, quando se vê a lente e o que se faz ao carregar (utilizador, 30/12/2026: tudo igual à Viela).
// O aspeto está em corredores.css e os lugares em comandos.css. Carrega-se logo a seguir a <div id="dedos" class="cruz">, que enche; sem essa classe (páginas de experiências) não mexe nos botões que lá estejam. Um botão com data-seta="frente" leva só o desenho dessa seta (adamastor.html).
// A Viela usa daqui só o desenho: o que faz ao carregar está em corredores.js, porque tem mais teclas. Se um dos dois mudar, mudar o outro.
(function () {
  const TINTAS = `<svg class="tintas" aria-hidden="true"><defs>
  <linearGradient id="latao" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#e2c983"/><stop offset=".4" stop-color="#b59449"/><stop offset="1" stop-color="#7d6230"/></linearGradient>
  <linearGradient id="jade" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#176149"/><stop offset=".5" stop-color="#0e4334"/><stop offset="1" stop-color="#05201a"/></linearGradient>
  <linearGradient id="creme" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#f2e4c2"/><stop offset="1" stop-color="#cfb07a"/></linearGradient>
  <radialGradient id="medalha" cx=".4" cy=".3" r=".8"><stop offset="0" stop-color="#17604a"/><stop offset="1" stop-color="#0a2b24"/></radialGradient>
  <linearGradient id="carga" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#000" stop-opacity=".45"/><stop offset=".6" stop-color="#000" stop-opacity="0"/></linearGradient>
</defs></svg>`;
  const BOTOES = `    <button data-a="frente" aria-label="Andar em frente"><svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M32 1 L63 18 V63 H1 V18 Z" transform="translate(0 6)" fill="#04100d"/><path class="foco" d="M32 1 L63 18 V63 H1 V18 Z" fill="none" stroke="#fde047" stroke-width="7"/>
      <g class="face"><path d="M32 1 L63 18 V63 H1 V18 Z" fill="url(#latao)" stroke="rgba(4,7,6,.92)" stroke-width="1.4"/><path d="M32 1 L63 18 V63 H1 V18 Z" transform="translate(32 32) scale(.9) translate(-32 -32)" fill="url(#jade)"/><path d="M32 1 L63 18 V63 H1 V18 Z" transform="translate(32 32) scale(.78) translate(-32 -32)" fill="none" stroke="#9a7d45" stroke-width="1"/><path class="carga" d="M32 1 L63 18 V63 H1 V18 Z" fill="url(#carga)"/>
      <path d="M32 19 L46 45 L32 38 L18 45 Z" fill="currentColor" stroke="rgba(4,16,13,.8)" stroke-width="1.2" stroke-linejoin="round" paint-order="stroke"/></g></svg></button>
    <button data-a="tras" aria-label="Andar para trás"><svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M1 1 H63 V46 L32 63 L1 46 Z" transform="translate(0 6)" fill="#04100d"/><path class="foco" d="M1 1 H63 V46 L32 63 L1 46 Z" fill="none" stroke="#fde047" stroke-width="7"/>
      <g class="face"><path d="M1 1 H63 V46 L32 63 L1 46 Z" fill="url(#latao)" stroke="rgba(4,7,6,.92)" stroke-width="1.4"/><path d="M1 1 H63 V46 L32 63 L1 46 Z" transform="translate(32 32) scale(.9) translate(-32 -32)" fill="url(#jade)"/><path d="M1 1 H63 V46 L32 63 L1 46 Z" transform="translate(32 32) scale(.78) translate(-32 -32)" fill="none" stroke="#9a7d45" stroke-width="1"/><path class="carga" d="M1 1 H63 V46 L32 63 L1 46 Z" fill="url(#carga)"/>
      <path d="M32 45 L18 19 L32 26 L46 19 Z" fill="currentColor" stroke="rgba(4,16,13,.8)" stroke-width="1.2" stroke-linejoin="round" paint-order="stroke"/></g></svg></button>
    <button data-a="esquerda" aria-label="Virar à esquerda"><svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M1 32 L18 1 H63 V63 H18 Z" transform="translate(0 6)" fill="#04100d"/><path class="foco" d="M1 32 L18 1 H63 V63 H18 Z" fill="none" stroke="#fde047" stroke-width="7"/>
      <g class="face"><path d="M1 32 L18 1 H63 V63 H18 Z" fill="url(#latao)" stroke="rgba(4,7,6,.92)" stroke-width="1.4"/><path d="M1 32 L18 1 H63 V63 H18 Z" transform="translate(32 32) scale(.9) translate(-32 -32)" fill="url(#jade)"/><path d="M1 32 L18 1 H63 V63 H18 Z" transform="translate(32 32) scale(.78) translate(-32 -32)" fill="none" stroke="#9a7d45" stroke-width="1"/><path class="carga" d="M1 32 L18 1 H63 V63 H18 Z" fill="url(#carga)"/>
      <path d="M19 32 L45 18 L38 32 L45 46 Z" fill="currentColor" stroke="rgba(4,16,13,.8)" stroke-width="1.2" stroke-linejoin="round" paint-order="stroke"/></g></svg></button>
  <button class="lente" data-a="observa" aria-label="Interagir"><svg viewBox="0 0 44 44" aria-hidden="true">
    <circle cx="22" cy="25.5" r="20" fill="#04100d"/><circle class="foco" cx="22" cy="22" r="23" fill="none" stroke="#fde047" stroke-width="2"/>
    <g class="face"><path d="M22 -2 L29 5 H15 Z M22 46 L29 39 H15 Z" fill="url(#latao)" stroke="rgba(4,7,6,.95)" stroke-linejoin="round"/><circle cx="22" cy="22" r="20" fill="url(#latao)" stroke="rgba(4,7,6,.95)" stroke-width="1.1"/><circle cx="22" cy="22" r="17.9" fill="url(#medalha)" stroke="rgba(4,7,6,.8)" stroke-width=".7"/><circle cx="22" cy="22" r="16.2" fill="none" stroke="#9a7d45" stroke-width=".7"/><circle class="carga" cx="22" cy="22" r="19" fill="url(#carga)"/>
    <g fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><circle cx="20.2" cy="20.2" r="6.8"/><path d="M25.3 25.3 L31 31"/></g></g></svg></button>
    <button data-a="direita" aria-label="Virar à direita"><svg viewBox="0 0 64 64" aria-hidden="true">
      <path d="M1 1 H46 L63 32 L46 63 H1 Z" transform="translate(0 6)" fill="#04100d"/><path class="foco" d="M1 1 H46 L63 32 L46 63 H1 Z" fill="none" stroke="#fde047" stroke-width="7"/>
      <g class="face"><path d="M1 1 H46 L63 32 L46 63 H1 Z" fill="url(#latao)" stroke="rgba(4,7,6,.92)" stroke-width="1.4"/><path d="M1 1 H46 L63 32 L46 63 H1 Z" transform="translate(32 32) scale(.9) translate(-32 -32)" fill="url(#jade)"/><path d="M1 1 H46 L63 32 L46 63 H1 Z" transform="translate(32 32) scale(.78) translate(-32 -32)" fill="none" stroke="#9a7d45" stroke-width="1"/><path class="carga" d="M1 1 H46 L63 32 L46 63 H1 Z" fill="url(#carga)"/>
      <path d="M45 32 L19 46 L26 32 L19 18 Z" fill="currentColor" stroke="rgba(4,16,13,.8)" stroke-width="1.2" stroke-linejoin="round" paint-order="stroke"/></g></svg></button>
`;
  const cruz = document.querySelector('#dedos.cruz'), soltas = document.querySelectorAll('[data-seta]');
  if (cruz || soltas.length) document.body.insertAdjacentHTML('afterbegin', TINTAS);
  if (cruz) cruz.innerHTML = BOTOES;
  if (soltas.length) { const molde = document.createElement('div'); molde.innerHTML = BOTOES; for (const b of soltas) b.innerHTML = molde.querySelector(`[data-a=${b.dataset.seta}]`).innerHTML; }

  const TEC = { ArrowUp: 'frente', w: 'frente', ArrowDown: 'tras', s: 'tras', ArrowLeft: 'esquerda', a: 'esquerda', ArrowRight: 'direita', d: 'direita', ' ': 'observa' };
  const nome = (e) => (e.key.length === 1 ? e.key.toLowerCase() : e.key);
  /** Liga as teclas e os botões a um mapa e devolve larga(), que solta tudo. acoes: o que faz cada um; pedidas: a lista, do mapa, do que espera pelo fim do passo; emCena(): ninguém manda em quem anda; passo(): o que se está a mexer (anim); segura(f): o que se repete enquanto se carrega. */
  window.Comandos = ({ cv, acoes, pedidas, emCena, passo, segura }) => {
    const dedos = document.getElementById('dedos'), botoes = dedos.querySelectorAll('button'), premidas = new Map(); // tudo o que está premido, dedos e teclas, por ordem: um polegar segura a frente, o outro dá um toque para virar, e continua-se a andar
    dedos.hidden = false; document.getElementById('ajuda').hidden = true; // sem instruções ao começar, como na Viela
    const pinta = () => botoes.forEach((b) => b.classList.toggle('premida', [...premidas.values()].includes(b.dataset.a)));
    const faz = (a) => { window.Voz?.acorda(); if (emCena()) return; const f = acoes[a], p = passo(); segura(f); if (p && !p.fim) { if (pedidas.length < 2) pedidas.push(f); } else f(); };
    const prime = (id, a) => { if (emCena()) return; premidas.set(id, a); pinta(); faz(a); };
    const larga = (id) => {
      if (id === undefined) { premidas.clear(); pedidas.length = 0; } else if (!premidas.delete(id)) return;
      pinta(); const a = [...premidas.values()].filter((q) => q !== 'observa').pop(), f = a ? acoes[a] : null; segura(f); if (f && !passo()) f();
    };
    addEventListener('keydown', (e) => {
      const a = TEC[nome(e)]; if (!a || !acoes[a] || emCena() || e.ctrlKey || e.metaKey || e.altKey || (e.key === ' ' && e.target.closest?.('button'))) return;
      e.preventDefault(); if (!e.repeat) prime(nome(e), a);
    });
    addEventListener('keyup', (e) => larga(nome(e)));
    botoes.forEach((b) => {
      b.addEventListener('pointerdown', (e) => { if (e.button) return; e.preventDefault(); prime(e.pointerId, b.dataset.a); });
      b.addEventListener('mousedown', (e) => e.preventDefault()); // sem isto o rato deixava o botão escolhido e o espaço carregava nele
      b.addEventListener('click', (e) => { if (e.detail === 0) { faz(b.dataset.a); segura(null); } }); // teclado ou leitor de ecrã
    });
    for (const n of ['pointerup', 'pointercancel']) addEventListener(n, (e) => larga(e.pointerId));
    addEventListener('blur', () => larga());
    addEventListener('contextmenu', (e) => { if (e.target === cv || e.target.closest?.('#dedos, [data-seta]')) e.preventDefault(); });
    return larga;
  };
  /** A lente está no meio do ecrã e só se vê quando há à frente alguma coisa que se possa fazer ou não: uma porta que abre, um baú fechado, alguém já vencido (utilizador, 31/12/2026). Cada mapa diz o que é (alvo) e chama isto a cada quadro; carregar nela faz logo essa coisa (observa). */
  Comandos.mostraLente = (sim) => document.querySelector('#dedos [data-a=observa]')?.classList.toggle('ve', sim);
})();
