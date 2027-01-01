document.getElementById('year').textContent = new Date().getFullYear();
// Spielerei: beim Klicken fallen Krümel
addEventListener('click', e => {
  for (let i = 0; i < 6; i++) {
    const c = document.createElement('i');
    c.className = 'crumb';
    c.style.left = e.clientX + (Math.random() * 40 - 20) + 'px';
    c.style.top = e.clientY + (Math.random() * 16 - 8) + 'px';
    document.body.append(c);
    setTimeout(() => c.remove(), 900);
  }
});

// Mini-Terminal
const out = document.getElementById('out');
document.getElementById('term').addEventListener('submit', e => {
  e.preventDefault();
  const input = document.getElementById('cmd');
  const c = input.value.trim().toLowerCase().replace(/^(cd |\/)/, '');
  input.value = '';
  if (['home', 'about', 'projects', 'contact', 'impressum'].includes(c)) {
    out.textContent = 'öffne /' + c;
    location.hash = c;
  } else if (c === 'server' || c === 'wiki') location.href = c + '/';
  else if (c === 'help') out.textContent = 'befehle: home, about, projects, server, wiki, contact, impressum';
  else out.textContent = c ? 'befehl nicht gefunden: ' + c : '';
});

// Nur die gewählte Seite anzeigen
const pages = [...document.querySelectorAll('main > section')];
const links = document.querySelectorAll('nav a');
function show() {
  const id = location.hash.slice(1);
  // Der Server hat jetzt eine eigene Seite, alte Links sollen weiter gehen
  if (id === 'server') { location.replace('server/'); return; }
  const active = pages.find(p => p.id === id) || pages[0];
  pages.forEach(p => p.hidden = p !== active);
  links.forEach(a => a.hash === '#' + active.id
    ? a.setAttribute('aria-current', 'page')
    : a.removeAttribute('aria-current'));
  document.getElementById('out').textContent = '';
  scrollTo({ top: 0, behavior: 'instant' });
}
addEventListener('hashchange', show);
show();

// Projekte von GitHub laden (nur öffentliche Repos)
const GITHUB_USER = 'Tris321';

// Baustatus kommt aus den Topics des Repos
const STATUS = { geplant: 'geplant', 'in-arbeit': 'in arbeit', fertig: 'fertig' };

async function loadRepos() {
  const status = document.getElementById('repo-status');
  if (!GITHUB_USER) { status.textContent = 'GITHUB_USER in script.js fehlt'; return; }
  try {
    const res = await fetch(`https://api.github.com/users/${encodeURIComponent(GITHUB_USER)}/repos?sort=pushed&per_page=100`);
    if (!res.ok) throw new Error(res.status);
    const repos = (await res.json()).filter(r => !r.fork && !r.archived);
    const el = (tag, text) => Object.assign(document.createElement(tag), { textContent: text });
    document.getElementById('repos').append(...repos.map(r => {
      const card = el('article', '');
      const link = el('a', 'auf GitHub ansehen');
      link.href = r.html_url;
      const links = el('p', '');
      links.className = 'links';
      links.append(link);
      // Website-Feld des Repos, z. B. MakerWorld oder ein Video
      if (/^https?:\/\//.test(r.homepage || '')) {
        const more = el('a', new URL(r.homepage).hostname.replace(/^www\./, ''));
        more.href = r.homepage;
        links.append(more);
      }
      // Titelbild: cover.jpg im Hauptordner des Repos, ohne Datei kein Bild
      const cover = el('img', '');
      cover.className = 'cover';
      cover.alt = '';
      cover.onerror = () => cover.remove();
      cover.src = `https://raw.githubusercontent.com/${r.full_name}/${r.default_branch}/cover.jpg`;
      card.append(cover, el('h3', r.name));
      const topic = Object.keys(STATUS).find(t => r.topics?.includes(t));
      if (topic) {
        const badge = el('p', STATUS[topic]);
        badge.className = 'status';
        badge.dataset.status = topic;
        card.append(badge);
      }
      card.append(el('p', r.description || 'Keine Beschreibung.'), el('p', r.language || ''), links);
      return card;
    }));
    status.textContent = repos.length ? '' : 'noch keine öffentlichen repos';
  } catch {
    status.textContent = 'github ist gerade nicht erreichbar';
  }
}
loadRepos();
