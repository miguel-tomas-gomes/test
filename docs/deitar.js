// Com o telemóvel ao alto, tapa-se o ecrã e pede-se para o rodar (utilizador, 30/12/2026). Carregam-no floresta.html, porto.html, castelo.html, biblioteca.html e adamastor.html, antes do seu código; a cidade tem o seu, igual, em corredores.js e corredores.css.
// Conta o aparelho e não a largura da página: tablets e computadores jogam em qualquer posição.
(function () {
  const telemovel = () => !/Windows|CrOS/.test(navigator.userAgent) && (navigator.maxTouchPoints > 0 || matchMedia('(pointer: coarse)').matches) && (Math.min(screen.width, screen.height) < 744 || innerHeight > innerWidth * 1.65);
  const estilo = document.createElement('style'); estilo.textContent = `
    #deitar { position: fixed; inset: 0; z-index: 10; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 24px; padding: 32px; text-align: center; background: radial-gradient(ellipse at center, #0f3d32, #04100d); color: #f1e4c6; font: 600 16px/1.3 'Cinzel', Georgia, serif; touch-action: none; user-select: none; -webkit-user-select: none; }
    #deitar[hidden] { display: none; }
    #deitar svg { width: 72px; color: #d4af37; animation: deitar 2.4s ease-in-out infinite; }
    #deitar b { font-size: 22px; letter-spacing: .1em; text-transform: uppercase; } #deitar p { margin: 8px 0 0; color: #e8d9b0; }
    @keyframes deitar { 0%, 20% { transform: rotate(0deg); } 45%, 75% { transform: rotate(-90deg); } 100% { transform: rotate(0deg); } }
    @media (prefers-reduced-motion: reduce) { #deitar svg { animation: none; transform: rotate(-90deg); } }`;
  const deitar = document.createElement('div'); deitar.id = 'deitar'; deitar.hidden = true;
  deitar.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11.5 18.5 h1"/></svg><div><b>Roda o telemóvel</b><p>O Duelo Lusitano joga-se na horizontal.</p></div>';
  document.head.append(estilo); document.body.append(deitar);
  const confere = () => { const alto = telemovel() && innerHeight > innerWidth; if (alto && deitar.hidden) dispatchEvent(new Event('blur')); deitar.hidden = !alto; }; // blur: larga as setas, como ao mudar de janela
  confere(); addEventListener('resize', confere);
  // ao primeiro toque: ecrã inteiro e deitado, onde o navegador deixa, como em corredores.js (ao mudar de página o navegador sai dele)
  if (telemovel()) addEventListener('pointerup', () => {
    const el = document.documentElement; if (document.fullscreenElement || !el.requestFullscreen) return;
    el.requestFullscreen({ navigationUI: 'hide' }).then(() => screen.orientation.lock('landscape')).catch(() => {});
  }, { once: true });
})();
