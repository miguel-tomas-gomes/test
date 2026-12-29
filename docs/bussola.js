// A bússola, a mesma em todos os mapas (o aspeto está em bussola.css): as quatro letras paradas, com o norte em cima, e a seta de quem anda ao meio, virada para onde se olha. A letra para onde se olha fica clara.
// Bussola(norte) dá a função que a acerta, com o ângulo da vista. norte: o rumo do mapa (0 a 3) que é o norte para quem joga; é sempre o lado para onde se olha ao começar, em todos os sítios.
// Onde não há <div id="bussola"> (páginas de experiências, cais com nevoeiro, chegada) não faz nada.
window.Bussola = (norte) => {
  const svg = document.querySelector('#bussola svg'); if (!svg) return () => {};
  svg.innerHTML = '<text x="10" y="4.8">N</text><text x="17" y="12">E</text><text x="10" y="19.2">S</text><text x="3" y="12">O</text><path d="M0 -3.2L2.6 2.7L0 1.4L-2.6 2.7Z"/>';
  const letras = svg.querySelectorAll('text'), seta = svg.querySelector('path'); // letras a contar do norte, para a direita
  return (a) => {
    a -= (norte * Math.PI) / 2;
    const t = `translate(10 10) rotate(${((a * 180) / Math.PI).toFixed(1)})`;
    if (seta.getAttribute('transform') === t) return;
    seta.setAttribute('transform', t); const d = (Math.round((a * 2) / Math.PI) + 4) % 4; letras.forEach((l, i) => l.classList.toggle('perto', i === d));
  };
};
