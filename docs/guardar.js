// O jogo guardado, neste aparelho e neste navegador. Só o carregam corredores.html, floresta.html, porto.html, castelo.html, biblioteca.html e adamastor.html, que são o mesmo jogo em seis páginas: as de experiências nunca lhe mexem.
// Quem decide quando se guarda e o quê são corredores.js, floresta.js, porto.js, castelo.js e biblioteca.js (guarda); e adamastor.js, que só junta cais e deixa onde = 'biblioteca': quem lá sai volta a entrar pela esfera. cais: venceu = D. Sebastião vencido; adamastor = o Adamastor também, e aí onde passa a 'porto'; visto = já se viu a última cena (porto.js). onde = 'floresta', 'porto', 'castelo' ou 'biblioteca' quando se está lá; sem ele, está-se na cidade. Num salto do dev.js (#dev=... na morada) não se lê nem se escreve nada.
(function () {
  const CHAVE = 'ruina_v1', aExperimentar = () => location.hash.startsWith('#dev=');
  // O porto está aberto: chega-se lá pelo portão da Viela, depois de vencida a Cabra-cega. Só diz a construir-app.mjs se leva o porto (com false, o portão não teria para onde dar)
  const PORTO_ABERTO = true;
  // O castelo também: vai-se para lá na caravela do Vasco, depois de o vencer (zarpa, em porto.js). Com ele vão a biblioteca, para onde dá a porta grande, e a cena do Adamastor, para onde leva a esfera dela
  const CASTELO_ABERTO = true;
  // Ao abrir as páginas com duplo clique, há navegadores que dão a cada uma a sua própria gaveta: aí o jogo vai também na morada, de uma para a outra, e sai logo dela
  if (location.protocol === 'file:' && location.hash.startsWith('#jogo=')) {
    try { localStorage.setItem(CHAVE, decodeURIComponent(location.hash.slice(6))); } catch { /* não deixa guardar */ }
    try { history.replaceState(null, '', location.pathname + location.search); } catch { /* fica na morada */ }
  }
  // Online, a morada fica sempre a da pasta do jogo: depois de a página arrancar (já leu o que precisava da morada), tira-se-lhe o nome do ficheiro. Recarregar volta à cidade, que leva logo à cena guardada. Em ficheiro (file:) e a experimentar (#dev=) fica como está.
  if (/^https?:$/.test(location.protocol) && !aExperimentar()) addEventListener('load', () => setTimeout(() => { try { history.replaceState(null, '', location.pathname.replace(/[^/]*$/, '') + location.search + location.hash); } catch { /* fica na morada */ } }, 1500));
  window.Guarda = {
    aChegar: false, veio: false, // a caminho da chegada; acabado de vir dela, num jogo novo
    /** Num jogo novo vê-se primeiro a chegada de noite ('pagina', chegada.html), que no fim volta à cidade com #chegada na morada. Chamada em corredores.html antes de se ler o resto, para não se ler a cidade duas vezes. */
    chega(pagina) {
      const veio = location.hash === '#chegada'; if (veio) try { history.replaceState(null, '', location.pathname + location.search); } catch { /* fica na morada */ }
      if (aExperimentar() || this.le()) return;
      if (veio) this.veio = true; else { this.aChegar = true; location.replace(pagina); }
    },
    /** O que está guardado, ou null se não houver nada que se aproveite. */
    le() {
      if (aExperimentar()) return null;
      try { const s = JSON.parse(localStorage.getItem(CHAVE)); return s?.v === 1 && s.eu && s.sinais && s.cena ? s : null; } catch { return null; }
    },
    poe(s) {
      if (aExperimentar()) return;
      try { localStorage.setItem(CHAVE, JSON.stringify({ v: 1, ...s })); } catch { /* o navegador não deixa guardar: joga-se na mesma */ }
    },
    /** Passa à outra página com o jogo como fica em `s`; sem `s`, não se guarda nada. `ponto` = para onde vai quem anda a experimentar (dev.js). Não deixa a página de onde se sai no "voltar atrás", senão ela voltava com o jogo antigo. */
    vai(pagina, s, ponto) {
      if (aExperimentar()) return location.replace(pagina + '#dev=' + ponto);
      if (s) this.poe(s);
      location.replace(pagina + (s && location.protocol === 'file:' ? '#jogo=' + encodeURIComponent(JSON.stringify({ v: 1, ...s })) : ''));
    },
    apaga() { try { localStorage.removeItem(CHAVE); } catch { /* não havia onde guardar */ } },
  };
})();
