// As cartas no livro do mapa: a coleção, quinze cartas em cada página, pela ordem em que se ganharam (utilizador) e depois as que faltam, por estrelas e nome; sem números, como em ColecaoScreen (MenuScreens.tsx); um toque numa abre a página dela (desenho a tinta e nome à esquerda, história à direita), de onde "Regressar" volta à coleção. Quem o chama é livro.js, que tem também o X e as setas dos lados; o papel, a capa e a luz são os do livro em 3D, por baixo: aqui só está o que se escreve e desenha nele.
// Textos: cartas-livro-dados.js (feito por maquetas/mapa-livro/cartas-jogo.mjs). Desenhos: cartas-livro/ (feitos por maquetas/mapa-livro/livro-cartas-arte.py). A carta em 3D usa as pinturas do duelo. Uma carta por ganhar está quase apagada, sem nome nem história.
(function () {
  const PINTURAS = 'duelo-lusitano/public/cards/', DESENHOS = 'cartas-livro/', POR_PAGINA = 15, ARO = ['', '#9a6a3e', '#c08a55', '#c9ced6', '#eab308', '#f5c518'];
  const LETRA = "'Palatino Linotype', 'Book Antiqua', Palatino, Georgia, serif", calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cria = (tag, texto, pai, classe) => { const e = document.createElement(tag); if (texto) e.textContent = texto; if (classe) e.className = classe; pai?.append(e); return e; };
  const imagem = (src, pai) => { const i = cria('img', '', pai); i.alt = ''; i.draggable = false; i.src = src; return i; };
  let ultima = null; // a última carta vista, enquanto não se muda de página do jogo

  // --a, posto por livro.js: altura de uma página do livro no ecrã, em px; a largura é 0,62 dela
  const estilo = document.createElement('style'); estilo.textContent = `
    #cl { position: absolute; inset: 0; z-index: 1; container-type: size; overflow: hidden; touch-action: none; user-select: none; -webkit-user-select: none; text-shadow: none; text-align: left; } #cl[hidden] { display: none; } #cl.cl-ocupado { pointer-events: none; }
    #cl button { cursor: pointer; } #cl button:focus-visible { outline: 3px solid #fde047; outline-offset: 2px; }
    #cl-livro { position: absolute; left: 50%; top: 50%; width: calc(var(--a) * 1.24); height: var(--a); margin: calc(var(--a) / -2) 0 0 calc(var(--a) * -.62); }
    .cl-pagina { position: absolute; top: 0; width: calc(var(--a) * .62); height: var(--a); box-sizing: border-box; padding: 7.6cqh 3.9cqh 7.4cqh; color: #43100f; }
    .cl-esq { left: 0; } .cl-dir { right: 0; }
    /* a folha que se vira, às tiras, para se dobrar com o papel (livro.js); cada tira tem um bocado da página da frente e um da de trás */
    #cl-folha { position: absolute; inset: 0; overflow: hidden; } #cl-folha > div { position: absolute; left: 50%; top: 50%; width: 0; height: 0; transform-origin: 0 0; transform-style: preserve-3d; }
    .cl-tira { position: absolute; left: 0; top: calc(var(--a) / -2); height: var(--a); transform-origin: 0 50%; transform-style: preserve-3d; } .cl-tira > div { position: absolute; left: 0; top: 0; height: 100%; overflow: hidden; -webkit-backface-visibility: hidden; backface-visibility: hidden; }
    .cl-corpo { height: 100%; display: flex; flex-direction: column; box-sizing: border-box; }
    .cl-esq .cl-corpo { align-items: center; justify-content: center; text-align: center; } .cl-dir .cl-corpo { overflow-y: auto; scrollbar-width: none; touch-action: pan-y; font: clamp(13.5px, 4.1cqh, 19px)/1.36 ${LETRA}; }
    .cl-par { position: relative; width: min(100%, 48cqh); } .cl-retrato { display: block; width: 100%; height: auto; aspect-ratio: 1; pointer-events: none; } .cl-retrato.cl-falta { opacity: .12; }
    #cl h2 { margin: 1cqh 0 0; font: 800 clamp(16px, 4.9cqh, 24px)/1.1 Cinzel, serif; color: #6d1212; text-wrap: balance; }
    .cl-estrelas { font: clamp(12px, 3.5cqh, 16px)/1.35 serif; letter-spacing: .12em; color: #7d1a17; } .cl-estrelas i { font-style: normal; opacity: .22; } .cl-quando { font: italic clamp(12.5px, 3.6cqh, 17px)/1.25 ${LETRA}; }
    #cl p { margin: 0; } .cl-dir .cl-corpo > :first-child { margin-top: auto !important; } .cl-dir .cl-corpo > :last-child { margin-bottom: auto !important; }
    .cl-bio::first-letter { font: 700 3.05em/.8 Cinzel, serif; float: left; padding: .07em .09em 0 0; color: #8a1c18; }
    #cl .cl-arabesco { flex: none; display: block; width: 62%; height: auto; margin: 2.6cqh auto 1.8cqh; color: #8a1c18; } .cl-sabias { text-align: center; font-style: italic; } .cl-sabias b { display: block; font: 700 .86em/1.5 Cinzel, serif; color: #8a1c18; }
    /* a carta: as medidas e as cores são as da carta do duelo (Card.tsx, RankNameplate.tsx) e a forma a das cartas do pacote (.carta3d, em cenas.css) */
    .cl-carta { aspect-ratio: 9 / 10; container-type: inline-size; perspective: 330px; padding: 0; border: 0; background: none; }
    .cl-par .cl-carta { position: absolute; z-index: 2; right: 0; top: -9%; width: 35%; touch-action: none; } /* por cima do canto do desenho */
    .cl-sombra { position: absolute; inset: 6% 2% -4%; background: rgba(60, 14, 8, .55); filter: blur(5px); }
    .cl-volume { --grosso: 4cqw; position: absolute; inset: 0; transform-style: preserve-3d; }
    .cl-lado { position: absolute; inset: 0; overflow: hidden; -webkit-backface-visibility: hidden; backface-visibility: hidden; transform: translateZ(calc(var(--grosso, 0px) / 2)); box-shadow: 0 0 0 1px rgba(4, 7, 6, .92); background: radial-gradient(ellipse at center, transparent 45%, rgba(0, 0, 0, .5) 100%), linear-gradient(180deg, #0b2149, #17428c); }
    .cl-lado.cl-tras { transform: rotateY(180deg) translateZ(calc(var(--grosso) / 2)); } .cl-lado.cl-verso { background: #1c1610; }
    .cl-lado > i { position: absolute; inset: 0; opacity: .3; background: linear-gradient(112deg, transparent 38%, #fff1d6 50%, transparent 62%) var(--onde, 50%) 0 / 260% 100% no-repeat; }
    .cl-volume > b { position: absolute; background: #d9c6a0; box-shadow: inset 0 0 0 .4cqw #8d7750; } .cl-volume > :is(.e, .d) { top: 0; width: var(--grosso); height: 100%; } .cl-volume > :is(.c, .f) { left: 0; width: 100%; height: var(--grosso); }
    .cl-volume > .e { left: calc(var(--grosso) / -2); transform: rotateY(-90deg); } .cl-volume > .d { right: calc(var(--grosso) / -2); transform: rotateY(90deg); } .cl-volume > .c { top: calc(var(--grosso) / -2); transform: rotateX(90deg); background: #eadab6; } .cl-volume > .f { bottom: calc(var(--grosso) / -2); transform: rotateX(-90deg); background: #b39d74; }
    .cl-janela { position: absolute; inset: 2.5cqw 2.5cqw 4cqw; }
    .cl-janela img { display: block; width: 100%; height: 100%; object-fit: cover; object-position: top; -webkit-mask: linear-gradient(#000 78%, transparent 96%), linear-gradient(90deg, transparent, #000 7% 93%, transparent); -webkit-mask-composite: source-in; mask: linear-gradient(#000 78%, transparent 96%), linear-gradient(90deg, transparent, #000 7% 93%, transparent); mask-composite: intersect; }
    .cl-placa { position: absolute; left: 2px; right: 2px; bottom: 2px; height: calc(20.3cqw - 2px); box-sizing: border-box; display: grid; place-items: center; background: linear-gradient(#e9dabd, #cdb68c); border-top: .7cqw solid #140c04; color: #2b1d0e; font: 800 10cqw/1 Cinzel, serif; white-space: pre; }
    .cl-aro { position: absolute; inset: 0; box-sizing: border-box; border: 2px solid; box-shadow: inset 0 0 0 1px rgba(20, 12, 4, .92); }
    .cl-cruz { position: absolute; left: 1.5cqw; top: 1.5cqw; width: 40.6cqw; height: 40.6cqw; } .cl-cruz::before { content: ''; position: absolute; left: 8.3cqw; top: 8.3cqw; width: 24cqw; height: 24cqw; rotate: 45deg; border-radius: 6cqw; background: rgba(7, 10, 18, .5); box-shadow: 0 0 2.5cqw 1cqw rgba(7, 10, 18, .5); }
    #cl .cl-cruz svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; } .cl-cruz text { font: bold 14.8px 'Times New Roman', Tinos, 'Liberation Serif', Times, 'Noto Serif', serif; text-anchor: middle; fill: #fff; stroke: #05070d; stroke-width: 2; stroke-linejoin: round; paint-order: stroke; }
    .cl-verso span { position: absolute; inset: 1.8cqw; overflow: hidden; border: 1px solid #9a7d45; background: #0f172a; } .cl-verso img { position: absolute; left: 50%; top: 50%; width: auto; height: 109%; max-width: none; translate: -50% -50%; }
    #cl .cl-corpo.cl-poema { text-align: center; font: italic clamp(11px, 3.1cqh, 17px)/1.6 ${LETRA}; } .cl-poema p { white-space: pre-line; } #cl .cl-poema p + p { margin-top: 1.2em; } #cl .cl-poema .cl-arabesco { width: 46%; } #cl .cl-poema .cl-recomeca { display: block; margin: 1.8em auto 0; padding: .3em .6em; border: 0; background: none; color: #4a3a22; opacity: .4; font: italic .72em/1 ${LETRA}; text-decoration: underline; cursor: pointer; } #cl .cl-poema .cl-recomeca:is(:hover, :focus-visible) { opacity: .85; } #cl .cl-poema p:last-of-type { margin-top: 0; font: 700 .82em/1.6 Cinzel, serif; color: #8a1c18; } .cl-poema i { display: block; font: italic 1.1em/1.4 ${LETRA}; }
    /* todas as cartas */
    #cl .cl-corpo.cl-grelha { display: grid; grid-template: repeat(5, minmax(0, 1fr)) / repeat(3, 1fr); gap: 1.7cqh 0; justify-items: center; overflow: visible; touch-action: none; } #cl .cl-grelha > * { margin: 0 !important; }
    .cl-grelha .cl-carta { position: relative; height: 100%; perspective: none; } .cl-grelha .cl-lado { transform: none; -webkit-backface-visibility: visible; backface-visibility: visible; } .cl-grelha .cl-carta:active { scale: .95; } .cl-grelha .cl-carta.cl-falta { opacity: .38; }
    .cl-grelha .cl-carta[aria-current]::after { content: ''; position: absolute; inset: -3px; border: 2px solid #e2c983; border-radius: 6px; box-shadow: 0 0 0 1px #04100d, inset 0 0 0 1px #04100d; }
    .cl-vezes { position: absolute; z-index: 2; right: -3px; top: -5px; padding: 0 4px; border: 1px solid #e2c983; border-radius: 99px; background: #04100d; color: #e2c983; font: 700 clamp(9px, 2.3cqh, 11px)/1.4 system-ui, sans-serif; }
    /* o Regressar do Duelo Lusitano (BackLink.tsx), com o contorno a tinta do X */
    #cl .cl-regressar { position: absolute; z-index: 3; left: calc(10px + var(--borda-left, env(safe-area-inset-left, 0px))); top: calc(14px + var(--borda-top, env(safe-area-inset-top, 0px))); display: flex; align-items: center; gap: 2px; padding: 0; border: 0; background: none; color: #e2c983; font: 700 clamp(.62rem, 1.9dvh, .8rem)/1 'Cinzel', Georgia, serif; letter-spacing: .12em; text-transform: uppercase; touch-action: manipulation; filter: drop-shadow(1.5px 0 0 #04100d) drop-shadow(-1.5px 0 0 #04100d) drop-shadow(0 1.5px 0 #04100d) drop-shadow(0 -1.5px 0 #04100d); }
    #cl .cl-regressar[hidden] { display: none; } #cl .cl-regressar svg { width: 1.25em; height: 1.25em; } .cl-regressar::before { content: ''; position: absolute; inset: -14px -10px; } .cl-regressar::after { content: ''; position: absolute; left: 0; right: 0; bottom: -7px; height: 1px; background: linear-gradient(90deg, rgba(226, 201, 131, .7), transparent); }
`;

  const ARABESCO = '<svg class="cl-arabesco" viewBox="0 0 120 14" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" aria-hidden="true"><path d="M2 8C18 3 30 11 44 7.5C49 6 50 2.5 47 2.2C44 2 44 6 48 7.4M118 6.5C102 11 90 3 76 6.8C71 8 70 11.5 73 11.8C76 12 76 8 72 6.8"/><path d="M60 2.4L64.4 7L60 11.8L55.6 7Z" fill="currentColor"/></svg>';
  // as duas faces de uma carta
  function verso(el) { el.classList.add('cl-verso'); imagem(PINTURAS + 'Verso.webp', cria('span', '', el)); }
  function frente(c, el, semNumeros) {
    const f = !semNumeros && c.ajuste, im = imagem(PINTURAS + c.pintura, cria('div', '', el, 'cl-janela'));
    if (f) { const m = (f.fadeBottom ? 'linear-gradient(#000 80%,transparent 95%)' : 'linear-gradient(#000,#000)') + ',' + (f.fadeSides ? 'linear-gradient(90deg,transparent,#000 7% 93%,transparent)' : 'linear-gradient(#000,#000)'); Object.assign(im.style, { position: 'absolute', left: '-4.8cqw', top: 0, width: '104.6cqw', height: '104.6cqw', maxWidth: 'none', transform: `translate(${f.x}cqw,${f.y}cqw) scale(${c.vira ? -f.s : f.s},${f.s}) rotate(${f.turn ?? 0}deg)`, webkitMaskImage: m, maskImage: m }); }
    else if (c.vira) im.style.transform = 'scaleX(-1)';
    const p = cria('div', c.nome, el, 'cl-placa'); cria('div', '', el, 'cl-aro').style.borderColor = ARO[c.estrelas];
    if (!semNumeros) cria('div', '', el, 'cl-cruz').innerHTML = '<svg viewBox="0 0 40.6 40.6" aria-hidden="true">' + [[20.3, 10.5], [29.7, 20.3], [20.3, 30.1], [10.9, 20.3]].map(([x, y], k) => `<text x="${x}" y="${y + 4.9}">${c.numeros[k]}</text>`).join('') + '</svg>';
    document.fonts.load('800 100px Cinzel').then(() => { const l = document.createElement('canvas').getContext('2d'); l.font = '800 100px Cinzel'; p.style.fontSize = Math.min(10, 8800 / l.measureText(c.nome).width) + 'cqw'; }, () => {}); // o nome tão grande quanto couber
  }

  /** As cartas por cima do livro. tenho = { carta: quantas }; poeSetas(antes, depois) = as setas dos lados, cada uma [palavra, o que faz] ou nada; livro = o de livro.js, que vira as folhas; noMapa() = chamado quando se voltou ao mapa, que é a página antes da coleção. Devolve comeca(), o livro abre-se já na coleção; doMapa(), vira-se do mapa para ela; e deita(). */
  function abre(caixa, { tenho, poeSetas, livro, noMapa }) {
    const ordem = Object.keys(tenho).filter((id) => tenho[id] > 0), lugar = (c) => { const n = ordem.indexOf(c.id); return n < 0 ? ordem.length : n; }; // uma carta nova entra sempre no fim da coleção guardada (cenas.tsx)
    const CARTAS = [...LivroCartasDados].sort((a, b) => lugar(a) - lugar(b)), PAGINAS = Math.ceil((Math.ceil(CARTAS.length / POR_PAGINA) + 1) / 2), tem = (i) => tenho[CARTAS[i].id] > 0; if (!estilo.isConnected) document.head.append(estilo);
    const raiz = cria('div'); raiz.id = 'cl';
    raiz.hidden = true; raiz.innerHTML = '<div id="cl-livro"></div><button class="cl-regressar" hidden><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M15 18L9 12L15 6"/></svg>Regressar</button>';
    const miolo = raiz.firstChild, regressar = raiz.querySelector('.cl-regressar'); let qual = CARTAS.findIndex((c) => c.id === ultima), par = null, ocupado = false, pagina = null, morto = false; // qual: a última carta vista, ou -1; par: as duas páginas à vista, ou null no mapa; ocupado: a virar uma folha; pagina: null = uma carta; senão, que duas páginas de todas as cartas estão abertas

    // a carta maciça: o dedo fá-la rodar, um toque vira-a; largada, assenta na face mais próxima e balança devagar
    let carta = null, volta = 0, queVolta = 0, dedo = null, relogio = 0, pedido = 0; const pose = { x: 6, y: -20 };
    function poe() { carta.querySelector('.cl-volume').style.transform = `rotateX(${pose.x.toFixed(2)}deg) rotateY(${(pose.y + volta).toFixed(2)}deg)`; carta.style.setProperty('--onde', (50 + (pose.y + volta) * 3).toFixed(1) + '%'); }
    function mexe(agora) {
      pedido = 0; if (morto || !carta) return; if (ocupado) { relogio = agora; return pede(); } const dt = Math.min(0.05, Math.max(0, (agora - relogio) / 1000)), s = agora / 1000, k = calmo ? 1 : 1 - Math.exp(-dt * 6); relogio = agora;
      if (!dedo || dedo.andou <= 8) { const [x, y] = calmo ? [6, -20] : [6 + 4 * Math.sin(s * 0.8), -8 + 18 * Math.sin(s * 0.65)]; pose.x += (x - pose.x) * k; pose.y += (y - pose.y) * k; volta += (queVolta - volta) * k; }
      poe(); if (!calmo) pede();
    }
    const pede = () => { pedido ||= requestAnimationFrame(mexe); };
    function fazCarta(c, sim) {
      const b = cria('button', '', null, 'cl-carta'); b.setAttribute('aria-label', sim ? 'Virar a carta' : 'Carta por descobrir');
      b.innerHTML = '<div class="cl-sombra"></div><div class="cl-volume"><div class="cl-lado"></div><div class="cl-lado cl-tras"></div><b class="e"></b><b class="d"></b><b class="c"></b><b class="f"></b></div>';
      const [fr, tr] = b.querySelectorAll('.cl-lado'); if (sim) frente(c, fr); else verso(fr); verso(tr); for (const l of [fr, tr]) cria('i', '', l);
      volta = queVolta = 0; dedo = null; const viraCarta = () => { queVolta += 180; pede(); };
      b.onpointerdown = (e) => { e.stopPropagation(); if (dedo) return; b.setPointerCapture(e.pointerId); dedo = { id: e.pointerId, x: e.clientX, y: e.clientY, andou: 0 }; };
      b.onpointermove = (e) => { if (dedo?.id !== e.pointerId) return; const dx = e.clientX - dedo.x, dy = e.clientY - dedo.y; dedo.andou += Math.hypot(dx, dy); dedo.x = e.clientX; dedo.y = e.clientY; if (dedo.andou > 8) { volta += dx * 1.5; pose.x = Math.max(-50, Math.min(50, pose.x - dy * 0.8)); poe(); } };
      const larga = (e, toque) => { if (dedo?.id !== e.pointerId) return; const andou = dedo.andou > 8; dedo = null; if (andou) { queVolta = Math.round((volta + pose.y) / 180) * 180; pede(); } else if (toque) viraCarta(); };
      b.onpointerup = (e) => larga(e, true); b.onpointercancel = (e) => larga(e, false); b.onclick = (e) => { if (e.detail === 0) viraCarta(); }; // detail 0 = pelo teclado
      return b;
    }

    const setas = () => { const n = pagina ?? qual, fim = (pagina === null ? CARTAS.length : PAGINAS) - 1; regressar.hidden = pagina !== null;
      poeSetas(n > 0 ? ['Anterior', () => anda(-1)] : pagina === 0 && ['Mapa', aoMapa], n < fim && ['Próxima', () => anda(1)]); };
    // o que está escrito em cada par de páginas
    const umaCarta = (i) => (esq, dir) => {
      qual = i; pagina = null; const c = CARTAS[i], sim = tem(i); ultima = c.id;
      const quadro = cria('div', '', esq, 'cl-par'); imagem(`${DESENHOS}${c.id}.webp`, quadro).className = sim ? 'cl-retrato' : 'cl-retrato cl-falta'; carta = fazCarta(c, sim); quadro.append(carta); poe(); pede();
      cria('h2', sim ? c.nome : '? ? ?', esq); const e = cria('div', '★'.repeat(c.estrelas), esq, 'cl-estrelas'); if (c.estrelas < 5) cria('i', '★'.repeat(5 - c.estrelas), e);
      if (sim) { cria('div', [c.onde, c.epoca].filter(Boolean).join(', '), esq, 'cl-quando'); cria('p', c.bio, dir, 'cl-bio'); dir.insertAdjacentHTML('beforeend', ARABESCO); const s = cria('p', '', dir, 'cl-sabias'); cria('b', 'Sabias que…?', s); s.append(c.sabias); }
      else cria('p', 'Esta carta ainda está por descobrir.', dir, 'cl-sabias');
    };
    const todas = (p) => (esq, dir) => {
      pagina = p; carta = null;
      [esq, dir].forEach((lado, k) => { if (k && p === PAGINAS - 1) return nevoeiro(lado); lado.classList.add('cl-grelha'); const de = (p * 2 + k) * POR_PAGINA;
        CARTAS.slice(de, de + POR_PAGINA).forEach((c, n) => { const i = de + n, b = cria('button', '', lado, 'cl-carta'), l = cria('div', '', b, 'cl-lado'); b.setAttribute('aria-label', tem(i) ? c.nome : 'Carta por descobrir'); if (i === qual) b.setAttribute('aria-current', 'true'); if (tem(i)) frente(c, l, true); else { verso(l); b.classList.add('cl-falta'); } if (tenho[c.id] > 1) cria('span', '×' + tenho[c.id], b, 'cl-vezes'); b.onclick = () => { if (!arrastou) vira(1, umaCarta(i)); }; }); });
    };
    // a última página do livro, sempre sem cartas: o fim de "Nevoeiro", o último poema da Mensagem (utilizador)
    function nevoeiro(lado) { lado.classList.add('cl-poema'); cria('p', 'Tudo é incerto e derradeiro.\nTudo é disperso, nada é inteiro.\nÓ Portugal, hoje és nevoeiro…', lado); cria('p', 'É a Hora!', lado); lado.insertAdjacentHTML('beforeend', ARABESCO); const a = cria('p', 'Fernando Pessoa', lado); cria('i', 'Mensagem', a); const r = cria('button', 'Recomeçar', lado, 'cl-recomeca'); r.onpointerdown = (e) => e.stopPropagation(); r.onclick = (e) => { e.stopPropagation(); window.Livro?.recomeca?.(); }; }
    const escreve = (faz) => { const ps = ['cl-esq', 'cl-dir'].map((l) => { const p = cria('div', '', miolo, 'cl-pagina ' + l); p.style.visibility = 'hidden'; cria('div', '', p, 'cl-corpo'); return p; }); faz(ps[0].firstChild, ps[1].firstChild); return ps; };

    // A folha: frente = a página da direita que sai, tras = a da esquerda que chega (ou null, o mapa, que está pintado no papel), em n tiras
    let folha = null, tiras = [];
    function fazFolha(frente, tras, n) {
      folha = cria('div', '', raiz); folha.id = 'cl-folha'; folha.setAttribute('aria-hidden', 'true'); const eixo = cria('div', '', folha), w = 0.62 / n; tiras = [];
      for (let k = 0; k < n; k++) {
        const t = cria('div', '', eixo, 'cl-tira'); t.style.width = `calc(var(--a) * ${w})`; tiras.push(t);
        for (const [p, de] of [[frente, k * w], [tras, 0.62 - (k + 1) * w]]) {
          if (!p) continue; const f = cria('div', '', t), copia = p.cloneNode(true); f.style.width = `calc(var(--a) * ${w} + .7px)`; // .7px: sem isso via-se uma linha entre as tiras
          if (p === tras) { f.style.transformOrigin = `calc(var(--a) * ${w / 2}) 50%`; f.style.transform = 'rotateY(180deg)'; }
          Object.assign(copia.style, { visibility: '', left: `calc(var(--a) * ${-de})`, right: 'auto', clipPath: '' });
          if (n > 1 && p.firstChild.classList.contains('cl-grelha')) { const r = p.getBoundingClientRect(); [...p.firstChild.children].forEach((c, i) => { const q = c.getBoundingClientRect(), x0 = ((q.left - r.left) / r.width) * 0.62, x1 = ((q.right - r.left) / r.width) * 0.62; if (x1 < de - 0.02 || x0 > de + w + 0.02) { const v = copia.firstChild.children[i]; v.replaceChildren(); v.removeAttribute('aria-current'); } }); } // as cartas que não calham nesta tira ficam vazias
          f.append(copia); copia.firstChild.scrollTop = p.firstChild.scrollTop;
        }
      }
    }
    // põe tudo onde o papel está (g: ver paraAsCartas, em livro.js): esq e dir = as páginas pousadas, que a folha tapa ou destapa
    function acompanha(g, esq, dir) {
      const s = g.px / g.a, onde = `translate(${-g.c * g.px}px, ${g.dy * g.px}px)`; miolo.style.transform = `${onde} scale(${s})`;
      if (esq) esq.style.clipPath = `inset(-9% ${-g.cobre[0] * g.a}px -9% -9%)`; if (dir) dir.style.clipPath = `inset(-9% -9% -9% ${g.cobre[1] * g.a}px)`;
      folha.style.perspective = g.P + 'px'; folha.firstChild.style.transform = `${onde} scale3d(${s}, ${s}, ${s})`;
      const ps = tiras.map((_, k) => { const [x0, z0] = g.pts[k], [x1, z1] = g.pts[k + 1], a = Math.atan2(z1 - z0, x1 - x0); return { x0, z0, a, frente: Math.cos(a) > 0, lados: [g.X(x0, z0), g.X(x1, z1)].sort((m, n) => m - n) }; });
      ps.forEach((p, k) => { const meio = (p.lados[0] + p.lados[1]) / 2; tiras[k].style.transform = `translate3d(${p.x0 * g.a}px, 0, ${p.z0 * g.a}px) rotateY(${-p.a}rad)`;
        tiras[k].style.visibility = ps.some((q, m) => m > k && q.frente !== p.frente && q.lados[0] < meio && q.lados[1] > meio) ? 'hidden' : ''; }); // tapada pela ponta da folha, que se dobra por cima dela
    }
    const visivel = (p) => { if (p) p.style.visibility = ''; };
    function pousa(novas) { folha.remove(); folha = null; tiras = []; if (par !== novas) par?.forEach((p) => p.remove()); par = novas; par?.forEach((p) => { p.style.visibility = p.style.clipPath = ''; }); miolo.style.transform = ''; ocupado = false; raiz.classList.remove('cl-ocupado'); }
    // vira uma folha para outro par de páginas: d = 1 para a frente, -1 para trás; faz = o que lá está escrito, ou null para o mapa
    async function vira(d, faz) {
      if (ocupado || morto) return; ocupado = true; raiz.hidden = false; raiz.classList.add('cl-ocupado'); const velhas = par, novas = faz ? escreve(faz) : null;
      if (faz) setas(); else { carta = null; regressar.hidden = true; poeSetas(); }
      if (novas) await Promise.race([Promise.allSettled(novas.flatMap((p) => [...p.querySelectorAll('img')]).map((i) => i.decode())), new Promise((f) => setTimeout(f, 350))]); if (morto) return; // os desenhos prontos antes de a folha se mexer
      const [antes, depois] = d > 0 ? [velhas, novas] : [novas, velhas]; fazFolha(antes?.[1], depois?.[0], 7); for (const p of [antes?.[1], depois?.[0]]) if (p) p.style.visibility = 'hidden'; visivel(antes?.[0]); visivel(depois?.[1]);
      livro.folheia({ d, mapa: !antes, quadro: (g) => acompanha(g, antes?.[0], depois?.[1]), fim() {
        pousa(novas); if (!novas) { raiz.hidden = true; noMapa(); } else if (pagina === null) for (const i of [qual - 1, qual + 1]) if (CARTAS[i]) new Image().src = `${DESENHOS}${CARTAS[i].id}.webp`; // os vizinhos, para a folha seguinte
      } });
    }
    const aoMapa = () => vira(-1, null);
    const anda = (d) => { const n = (pagina ?? qual) + d; if (n < 0 || n >= (pagina === null ? CARTAS.length : PAGINAS)) return; vira(d, pagina === null ? umaCarta(n) : todas(n)); };
    regressar.onclick = () => vira(-1, todas(Math.floor(qual / (POR_PAGINA * 2))));
    // arrastar para o lado, fora da carta, passa à seguinte ou à anterior
    let x0 = null, arrastou = false; miolo.onpointerdown = (e) => { x0 = e.clientX; arrastou = false; }; raiz.onpointercancel = () => { x0 = null; };
    raiz.onpointerup = (e) => { if (x0 !== null && Math.abs(e.clientX - x0) > 40) { arrastou = true; if (e.clientX > x0 && pagina === 0) { x0 = null; return aoMapa(); } anda(e.clientX < x0 ? 1 : -1); } x0 = null; };
    caixa.append(raiz);
    return {
      comeca() { // a coleção vem escrita na última das folhas que passam ao abrir, e na página por baixo dela
        ocupado = true; raiz.hidden = false; raiz.classList.add('cl-ocupado'); par = escreve(todas(Math.floor(Math.max(0, qual) / (POR_PAGINA * 2)))); setas(); fazFolha(null, par[0], 7); visivel(par[1]);
        livro.comeca({ quadro: (g) => acompanha(g, null, par[1]), fim: () => pousa(par) });
      },
      doMapa: () => vira(1, todas(0)),
      deita() { morto = true; cancelAnimationFrame(pedido); raiz.remove(); },
    };
  }

  window.LivroCartas = { abre };
})();
