// The same film in another language, from the same moment
const film = document.querySelector('.film video'), buttons = [...document.querySelectorAll('[data-film]')];
for (const b of buttons) b.onclick = () => {
  if (b.getAttribute('aria-pressed') === 'true') return;
  const at = film.currentTime, playing = !film.paused;
  buttons.forEach(x => x.setAttribute('aria-pressed', String(x === b)));
  film.src = b.dataset.film;
  film.addEventListener('loadedmetadata', () => { film.currentTime = at; if (playing) film.play().catch(() => {}); }, { once: true });
  film.load();
};
