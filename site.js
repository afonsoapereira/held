/* Shared navigation and approved media. Works from disk and on static hosting. */
(() => {
  const page = location.pathname.split('/').pop() || 'index.html';
  document.querySelectorAll('.site-nav a').forEach(link => {
    if (link.getAttribute('href').replace(/^\.\//, '') === page) link.setAttribute('aria-current', 'page');
  });
  document.querySelectorAll('.site-header .header-inner').forEach(header => {
    const nav = header.querySelector('.site-nav');
    if (!nav) return;
    nav.id ||= 'main-navigation';
    let button = header.querySelector('.menu-toggle');
    if (!button) {
      button = document.createElement('button'); button.type = 'button'; button.className = 'menu-toggle';
      button.setAttribute('aria-label', 'Abrir navegação'); button.setAttribute('aria-controls', nav.id);
      button.setAttribute('aria-expanded', 'false');
      button.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 7h18M3 12h18M3 17h18"/></svg>';
      header.append(button);
    }
    header.classList.add('has-menu-button');
    const close = () => { nav.classList.remove('is-open'); button.setAttribute('aria-expanded','false'); button.setAttribute('aria-label','Abrir navegação'); };
    button.addEventListener('click', () => { const open = button.getAttribute('aria-expanded') !== 'true'; button.setAttribute('aria-expanded',String(open)); button.setAttribute('aria-label',open?'Fechar navegação':'Abrir navegação'); nav.classList.toggle('is-open',open); });
    header.addEventListener('keydown', e => { if (e.key === 'Escape' && nav.classList.contains('is-open')) { close(); button.focus(); } });
    document.addEventListener('click', e => { if (!header.contains(e.target)) close(); });
    nav.querySelectorAll('a').forEach(a => a.addEventListener('click',close));
  });
  document.querySelectorAll('[data-year]').forEach(el => { el.textContent = new Date().getFullYear(); });
  const config = window.HELD_CONFIG || {};
  const safeURL = value => { if (!value || typeof value !== 'string') return ''; try { const u = new URL(value,location.href); return ['https:','http:','file:'].includes(u.protocol) ? u.href : ''; } catch { return ''; } };
  const video = document.getElementById('held-film');
  const film = config.film || {};
  // Require captions and a transcript before making the approved film available.
  if (video && safeURL(film.source) && safeURL(film.captions) && film.transcript?.trim()) {
    video.src = safeURL(film.source); video.muted = true; video.defaultMuted = true; video.autoplay = false;
    if (safeURL(film.poster)) video.poster = safeURL(film.poster);
    let track = document.getElementById('held-film-captions');
    if (!track) {
      track = document.createElement('track'); track.id = 'held-film-captions'; track.kind = 'captions';
      track.srclang = 'pt-PT'; track.label = 'Português'; track.default = true; video.append(track);
    }
    track.src = safeURL(film.captions);
    const transcript = document.getElementById('held-film-transcript'); if (transcript) transcript.textContent = film.transcript;
    video.hidden = false; video.closest('section').classList.add('configured-film');
    document.querySelectorAll('[data-film-link]').forEach(a => { a.hidden = false; });
  }
  document.querySelectorAll('[data-app-link]').forEach(a => { const dest=safeURL(config.appUrl); if(dest) { a.href=dest; a.hidden=false; } });
})();
