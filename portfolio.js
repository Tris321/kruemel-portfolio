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
  if (['home', 'about', 'projects', 'server', 'contact', 'impressum'].includes(c)) {
    out.textContent = 'öffne /' + c;
    location.hash = c;
  } else if (c === 'wiki') location.href = 'wiki/';
  else if (c === 'help') out.textContent = 'befehle: home, about, projects, server, wiki, contact, impressum';
  else out.textContent = c ? 'befehl nicht gefunden: ' + c : '';
});

// Nur die gewählte Seite anzeigen
const pages = [...document.querySelectorAll('main > section')];
const links = document.querySelectorAll('nav a');
function show() {
  const id = location.hash.slice(1);
  const active = pages.find(p => p.id === id) || pages[0];
  pages.forEach(p => p.hidden = p !== active);
  links.forEach(a => a.hash === '#' + active.id
    ? a.setAttribute('aria-current', 'page')
    : a.removeAttribute('aria-current'));
  document.getElementById('out').textContent = '';
  // Karte erst laden, wenn die Server-Seite geöffnet wird
  const map = document.getElementById('map');
  if (active.id === 'server' && !map.src) map.src = map.dataset.src;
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
    document.getElementById('repos').replaceChildren(...repos.map(r => {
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

// Spielerzahl und Minigame-Siege (status.json / stats.json liegen nur auf dem Server)
async function loadJson(file) {
  try {
    const res = await fetch(file, { cache: 'no-store' });
    return res.ok ? await res.json() : null;
  } catch { return null; }
}
// Spielerzahl hochzählen
let countRun = 0;
function countUp(el, target) {
  const run = ++countRun;
  if (target === null) { el.textContent = '–'; return; }
  const from = Number(el.textContent) || 0;
  if (from === target || matchMedia('(prefers-reduced-motion: reduce)').matches) { el.textContent = target; return; }
  const start = performance.now();
  requestAnimationFrame(function step(now) {
    if (run !== countRun) return;
    const k = Math.min(1, Math.max(0, (now - start) / 900));
    el.textContent = Math.round(from + (target - from) * (1 - (1 - k) ** 3));
    if (k < 1) requestAnimationFrame(step);
  });
}
async function loadServer() {
  if (location.hash !== '#server') return;
  const [status, stats] = await Promise.all([loadJson('status.json'), loadJson('stats.json')]);
  // Werte, die älter als 3 Minuten sind, nicht mehr anzeigen
  const fresh = status && Date.now() / 1000 - status.updated < 180;
  const up = fresh && status.online;
  countUp(document.getElementById('online'), up ? status.players : null);
  document.getElementById('online-text').textContent =
    up ? 'spieler online' : fresh ? 'offline' : 'keine daten';
  document.querySelector('.online').dataset.state = up ? 'up' : fresh ? 'down' : '';
  document.querySelectorAll('[data-mode] .ranking').forEach(list => {
    const rows = stats?.[list.closest('[data-mode]').dataset.mode] ?? [];
    const top = [...rows].sort((a, b) => b.wins - a.wins).slice(0, 5);
    const li = text => Object.assign(document.createElement('li'), { textContent: text });
    list.replaceChildren(...(top.length ? top.map(p => li(`${p.name}: ${p.wins} Siege`)) : [li('noch keine stats')]));
  });
}
addEventListener('hashchange', loadServer);
loadServer();
setInterval(loadServer, 60000);

// Minigame umschalten
const modeButtons = document.querySelectorAll('[data-show]');
modeButtons.forEach(btn => btn.addEventListener('click', () => {
  modeButtons.forEach(b => b.setAttribute('aria-pressed', b === btn));
  document.querySelectorAll('[data-mode]').forEach(p => p.hidden = p.dataset.mode !== btn.dataset.show);
}));

// Effekte
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Lebendes Punktraster: Punkte weichen dem Zeiger aus
if (!calm) {
  const cv = Object.assign(document.createElement('canvas'), { id: 'dots' });
  cv.setAttribute('aria-hidden', 'true');
  document.body.prepend(cv);
  document.body.classList.add('live-dots');
  const cx = cv.getContext('2d');
  let mx = -999, my = -999, queued = false;
  function draw() {
    queued = false;
    cx.clearRect(0, 0, innerWidth, innerHeight);
    for (let x = 9; x < innerWidth; x += 18) for (let y = 9; y < innerHeight; y += 18) {
      const dx = x - mx, dy = y - my, d = Math.hypot(dx, dy) || 1, k = Math.max(0, 1 - d / 90);
      cx.fillStyle = k > .05 ? '#ff8a75' : '#262626';
      cx.beginPath();
      cx.arc(x + dx / d * k * 20, y + dy / d * k * 20, 1.2 + k * 1.8, 0, 7);
      cx.fill();
    }
  }
  const redraw = () => { if (!queued) { queued = true; requestAnimationFrame(draw); } };
  function resize() {
    const s = devicePixelRatio || 1;
    cv.width = innerWidth * s;
    cv.height = innerHeight * s;
    cx.setTransform(s, 0, 0, s, 0, 0);
    redraw();
  }
  addEventListener('resize', resize);
  addEventListener('pointermove', e => { mx = e.clientX; my = e.clientY; redraw(); });
  const away = () => { mx = my = -999; redraw(); };
  document.documentElement.addEventListener('pointerleave', away);
  addEventListener('pointerup', e => { if (e.pointerType === 'touch') away(); });
  addEventListener('pointercancel', away);
  resize();
}

// Entschlüsseln: Überschriften würfeln sich zum Wort
const timers = new WeakMap();
function decode(el) {
  if (calm) return;
  const word = el.dataset.word ??= el.textContent;
  el.setAttribute('aria-label', word);
  clearInterval(timers.get(el));
  let i = 0;
  timers.set(el, setInterval(() => {
    el.textContent = [...word].map((c, n) => n < i ? c : '#%&/<>01ABCDEF'[Math.random() * 14 | 0]).join('');
    if ((i += .5) > word.length) { clearInterval(timers.get(el)); el.textContent = word; }
  }, 35));
}
const titles = document.querySelectorAll('h2');
titles.forEach(h => h.addEventListener('pointerenter', () => decode(h)));
const decodeActive = () => { const h = document.querySelector('main > section:not([hidden]) h2'); if (h) decode(h); };
addEventListener('hashchange', decodeActive);
decodeActive();

// Kontaktformular im Impressum: öffnet das Mailprogramm
document.getElementById('nano').addEventListener('submit', e => {
  e.preventDefault();
  const f = new FormData(e.target);
  const body = `${f.get('msg')}\n\n${f.get('name')} <${f.get('email')}>`;
  location.href = `mailto:t.bauch@proton.me?subject=${encodeURIComponent(f.get('betreff'))}&body=${encodeURIComponent(body)}`;
});
