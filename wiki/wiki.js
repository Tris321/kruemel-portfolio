// Homelab-Wiki. Zeigt nur an: Diese Seite kann auf den Servern nichts auslösen.
const $ = id => document.getElementById(id);
const el = (tag, props = {}, ...kinder) => {
  const e = Object.assign(document.createElement(tag), props);
  e.append(...kinder.filter(k => k != null));
  return e;
};

// Private Ergänzungen aus diesem Browser dazunehmen
const SPEICHER = 'kruemel-wiki-privat';
function privatPruefen(p) {
  const objekt = x => x && typeof x === 'object' && !Array.isArray(x);
  if (!objekt(p) || p.art !== 'kruemel-wiki-privat') throw new Error('Das ist keine private Wiki-Datei.');
  for (const k of ['werte', 'vorschlaege', 'dienste']) if (p[k] !== undefined && !objekt(p[k])) throw new Error(`"${k}" ist falsch aufgebaut.`);
  if (p.neu !== undefined && !(Array.isArray(p.neu) && p.neu.every(d => d.id && d.name && WIKI.orte.some(o => o.id === d.ort) && Array.isArray(d.braucht))))
    throw new Error('"neu" ist falsch aufgebaut.');
  return p;
}
let privat = null;
try { privat = privatPruefen(JSON.parse(localStorage.getItem(SPEICHER))); } catch { /* nichts geladen */ }
if (privat) {
  Object.assign(WIKI.werte, privat.werte);
  for (const d of WIKI.dienste) d.privat = privat.dienste?.[d.id];
  WIKI.dienste.push(...(privat.neu ?? []).map(d => ({ ...d, nurPrivat: true })));
}

const dienst = Object.fromEntries(WIKI.dienste.map(d => [d.id, d]));
const befehl = Object.fromEntries(WIKI.befehle.map(b => [b.id, b]));
const vorschlaege = {
  rechner: ['nexus', 'ultra', 'nas'],
  container: ['jellyfin', 'homeassistant', 'garage'],
  dienst: ['caddy', 'docker', 'tailscaled', 'ssh', 'cron'],
  instanz: ['SMP01', 'Lobby01', 'Minigames01', 'Proxy01'],
  ...privat?.vorschlaege,
};
for (const [name, liste] of Object.entries(vorschlaege))
  document.body.append(el('datalist', { id: 'v-' + name }, ...liste.map(value => el('option', { value }))));

// ---- Live-Status ----
let live = null; // { id: true/false } oder null, wenn keine frischen Daten da sind
const gebraucht = id => WIKI.dienste.filter(d => d.braucht.includes(id) && d.id !== id);
const zustand = d => !d.live || !live || !(d.id in live) ? 'unbekannt' : live[d.id] ? 'an' : 'aus';
const WORT = { an: 'online', aus: 'offline', unbekannt: 'keine Daten' };
const wort = d => d.live ? WORT[zustand(d)] : 'nicht gemessen';

// Tiefste ausgefallene Abhängigkeit, also die wahrscheinliche Ursache
function ursache(d, gesehen = new Set()) {
  for (const id of d.braucht) {
    const u = dienst[id];
    if (!u || gesehen.has(id)) continue;
    gesehen.add(id);
    const tiefer = ursache(u, gesehen);
    if (tiefer) return tiefer;
    if (zustand(u) === 'aus') return u;
  }
  return null;
}
async function statusLaden() {
  let daten = null;
  try {
    const res = await fetch('../status.json', { cache: 'no-store' });
    if (res.ok) daten = await res.json();
  } catch { /* lokal geöffnet oder Server weg */ }
  const frisch = daten && Date.now() / 1000 - daten.updated < 180;
  live = frisch && daten.dienste ? daten.dienste : null;
  const gemessen = WIKI.dienste.filter(d => zustand(d) !== 'unbekannt');
  const aus = gemessen.filter(d => zustand(d) === 'aus');
  const uhr = frisch ? new Date(daten.updated * 1000).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit' }) : '';
  $('lage').textContent = !live ? 'Gerade gibt es keinen Live-Status. Alles andere im Wiki funktioniert trotzdem.'
    : aus.length ? `${aus.length} von ${gemessen.length} offline: ${aus.map(d => d.name).join(', ')}. Stand ${uhr} Uhr.`
    : `Alle ${gemessen.length} gemessenen Dienste laufen. Stand ${uhr} Uhr.`;
  $('lage').dataset.zustand = !live ? 'unbekannt' : aus.length ? 'aus' : 'an';
  document.querySelectorAll('[data-dienst]').forEach(faerben);
}
function faerben(e) {
  const d = dienst[e.dataset.dienst];
  e.dataset.zustand = zustand(d);
  e.querySelector('.wort').textContent = wort(d);
  const tipp = e.querySelector('.ursache');
  if (!tipp) return;
  const u = zustand(d) === 'aus' ? ursache(d) : null;
  tipp.replaceChildren(...(u ? ['Liegt wahrscheinlich an ', el('a', { href: '#dienst/' + u.id }, u.name), '.'] : []));
}

// ---- Bausteine ----
function dienstZeile(d) {
  const z = el('a', { href: '#dienst/' + d.id, className: 'zeile' },
    el('i', { className: 'lampe' }), el('b', {}, d.name),
    el('span', { className: 'kurz' }, d.kurz), el('span', { className: 'wort' }));
  z.dataset.dienst = d.id;
  faerben(z);
  return z;
}
const ORT = { pc: 'am PC', nexus: 'auf nexus', ultra: 'auf ultra', beide: 'auf beiden' };
const ART = { liest: 'sieht nur nach', aendert: 'ändert etwas', vorsicht: 'Vorsicht' };

function befehlKarte(b, werte = {}) {
  const felder = {};
  const code = el('code');
  for (const teil of b.cmd.split(/(‹[^›]+›)/)) {
    const name = teil.match(/^‹(.+)›$/)?.[1];
    if (!name) { code.append(teil); continue; }
    const feld = el('input', { value: felder[name]?.[0].value ?? werte[name] ?? WIKI.werte[name] ?? name, spellcheck: false, autocapitalize: 'off', autocomplete: 'off' });
    feld.setAttribute('aria-label', name);
    if (vorschlaege[name]) feld.setAttribute('list', 'v-' + name);
    (felder[name] ??= []).push(feld);
    const breite = () => feld.style.width = Math.max(3, feld.value.length + 1) + 'ch';
    breite();
    // gleiches Feld an mehreren Stellen gemeinsam ändern
    feld.addEventListener('input', () => felder[name].forEach(f => { f.value = feld.value; f.style.width = Math.max(3, feld.value.length + 1) + 'ch'; }));
    code.append(feld);
  }
  const text = () => [...code.childNodes].map(n => n.nodeName === 'INPUT' ? n.value : n.textContent).join('');
  const knopf = el('button', { type: 'button', className: 'kopieren' }, 'kopieren');
  knopf.setAttribute('aria-label', 'Befehl kopieren: ' + b.titel);
  knopf.addEventListener('click', async () => {
    try { await navigator.clipboard.writeText(text()); knopf.textContent = 'kopiert'; }
    catch { knopf.textContent = 'ging nicht'; }
    setTimeout(() => knopf.textContent = 'kopieren', 1500);
  });
  const karte = el('div', { className: 'befehl' },
    el('h4', {}, b.titel),
    el('p', { className: 'marken' }, el('span', {}, ORT[b.ort]), el('span', { className: 'art' }, ART[b.art])),
    el('div', { className: 'konsole' }, el('pre', {}, code), b.id === 'abbrechen' ? null : knopf),
    el('p', {}, b.was), el('p', { className: 'wofuer' }, b.wofuer));
  karte.dataset.art = b.art;
  return karte;
}
function schritte(liste) {
  return el('ol', { className: 'schritte' }, ...liste.map(s => el('li', {},
    el('p', {}, s.t, s.d ? ' ' : null, s.d ? el('a', { href: '#dienst/' + s.d }, dienst[s.d].name + ' öffnen') : null),
    ...(s.b ?? []).map(id => befehlKarte(befehl[id], s.werte)))));
}
const hilfeBlock = h => {
  const d = el('details', { id: 'hilfe-' + h.id }, el('summary', {}, h.titel));
  // Inhalt erst beim Öffnen bauen
  d.addEventListener('toggle', () => { if (d.open && d.children.length === 1) d.append(schritte(h.schritte)); });
  return d;
};

// ---- Dienstseite ----
function dienstZeigen(id) {
  const d = dienst[id], ziel = $('dienst-inhalt');
  if (!d) { ziel.replaceChildren(el('h2', {}, 'nicht gefunden'), el('p', {}, el('a', { href: '#status' }, 'Zur Übersicht'))); return; }
  const kopf = el('div', { className: 'kopf' }, el('i', { className: 'lampe' }), el('span', { className: 'wort' }), el('span', { className: 'ursache' }));
  kopf.dataset.dienst = id;
  faerben(kopf);
  const gruppe = (titel, liste, leer) => el('div', {}, el('h3', {}, titel), ...(liste.length ? liste.map(dienstZeile) : [el('p', { className: 'leer' }, leer)]));
  const info = d.privat ?? (d.nurPrivat ? d.info : null);
  ziel.replaceChildren(...[
    el('h2', {}, d.name), kopf, el('p', {}, d.text ?? d.kurz),
    d.links ? el('p', { className: 'links' }, ...d.links.map(([t, href]) => el('a', { href }, t))) : null,
    info ? el('div', { className: 'geheim' }, el('h3', {}, 'nur für dich'), el('dl', {}, ...Object.entries(info).flatMap(([k, v]) =>
      [el('dt', {}, k), el('dd', {}, /^https?:\/\//.test(v) ? el('a', { href: v }, v) : String(v))]))) : null,
    el('div', { className: 'zwei' },
      gruppe('braucht', d.braucht.map(i => dienst[i]).filter(Boolean), 'Nichts davon, steht für sich.'),
      gruppe('fällt mit aus', gebraucht(id), 'Nichts.')),
    d.defekt?.length ? el('h3', {}, 'wenn es nicht geht') : null,
    d.defekt?.length ? schritte(d.defekt) : null,
  ].filter(Boolean));
}

// ---- Karte ----
let gewaehlt = null;
function kette(id, weiter, set = new Set()) {
  for (const n of weiter(id)) if (!set.has(n)) { set.add(n); kette(n, weiter, set); }
  return set;
}
function planBauen() {
  for (const o of WIKI.orte) {
    $('plan').append(el('div', { className: 'spalte' }, el('h3', {}, o.name), el('p', {}, o.text),
      ...WIKI.dienste.filter(d => d.ort === o.id).map(d => {
        const k = el('button', { type: 'button', className: 'knoten' + (d.geraet ? ' geraet' : '') },
          el('i', { className: 'lampe' }), d.name, el('span', { className: 'wort nur-vorlesen' }));
        k.dataset.dienst = d.id;
        k.setAttribute('aria-pressed', 'false');
        faerben(k);
        k.addEventListener('click', () => waehlen(gewaehlt === d.id ? null : d.id));
        return k;
      })));
  }
}
function waehlen(id) {
  gewaehlt = id;
  const rauf = id ? kette(id, i => dienst[i].braucht.filter(x => dienst[x])) : new Set();
  const runter = id ? kette(id, i => gebraucht(i).map(d => d.id)) : new Set();
  document.querySelectorAll('.knoten').forEach(k => {
    const i = k.dataset.dienst;
    k.setAttribute('aria-pressed', i === id);
    k.dataset.rolle = !id ? '' : i === id ? 'selbst' : rauf.has(i) ? 'braucht' : runter.has(i) ? 'folge' : 'egal';
  });
  const d = dienst[id], namen = s => [...s].map(i => dienst[i].name).join(', ');
  $('plan-info').replaceChildren(...(d ? [el('h3', {}, d.name), el('p', {}, d.text ?? d.kurz),
    el('p', {}, rauf.size ? 'Braucht: ' + namen(rauf) + '.' : 'Braucht nichts anderes.'),
    el('p', {}, runter.size ? 'Fällt mit aus: ' + namen(runter) + '.' : 'Sonst fällt nichts mit aus.'),
    el('p', {}, el('a', { href: '#dienst/' + id }, 'Seite öffnen'))] : []));
  kabelZeichnen();
}
function kabelZeichnen() {
  const svg = $('kabel'), rahmen = $('plan').getBoundingClientRect();
  svg.replaceChildren();
  // untereinander gestapelte Spalten (Handy): Linien würden nur stören
  if (!rahmen.width || rahmen.width < 760) return;
  const kasten = Object.fromEntries([...document.querySelectorAll('.knoten')].map(k => {
    const r = k.getBoundingClientRect();
    return [k.dataset.dienst, { l: r.left - rahmen.left, r: r.right - rahmen.left, y: r.top - rahmen.top + r.height / 2, rolle: k.dataset.rolle }];
  }));
  for (const d of WIKI.dienste) for (const b of d.braucht) {
    const a = kasten[b], z = kasten[d.id];
    if (!a || !z) continue;
    const gleich = Math.abs(a.l - z.l) < 5, vor = a.l < z.l;
    const x1 = gleich ? a.l : vor ? a.r : a.l, x2 = gleich ? z.l : vor ? z.l : z.r;
    const bogen = gleich ? -Math.min(14, 6 + Math.abs(a.y - z.y) / 30) : (x2 - x1) / 2;
    const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    p.setAttribute('d', gleich ? `M${x1} ${a.y}C${x1 + bogen} ${a.y} ${x2 + bogen} ${z.y} ${x2} ${z.y}` : `M${x1} ${a.y}C${x1 + bogen} ${a.y} ${x2 - bogen} ${z.y} ${x2} ${z.y}`);
    const kette1 = r => r === 'selbst' || r === 'braucht', kette2 = r => r === 'selbst' || r === 'folge';
    p.setAttribute('class', !gewaehlt ? '' : kette1(a.rolle) && kette1(z.rolle) ? 'braucht' : kette2(a.rolle) && kette2(z.rolle) ? 'folge' : 'egal');
    svg.append(p);
  }
}

// ---- Suche ----
const glatt = s => s.toLowerCase().replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss');
const index = [
  ...WIKI.hilfe.map(h => ({ titel: h.titel, rest: h.such + ' ' + h.schritte.map(s => s.t).join(' '), art: 'hilfe', bau: () => hilfeBlock(h) })),
  ...WIKI.dienste.map(d => ({ titel: d.name, rest: [d.kurz, d.text, d.such, ...Object.values(d.privat ?? d.info ?? {})].join(' '), art: 'dienste', bau: () => dienstZeile(d) })),
  ...WIKI.befehle.map(b => ({ titel: b.titel, rest: [b.cmd, b.was, b.wofuer, b.such, b.gruppe].join(' '), art: 'befehle', bau: () => befehlKarte(b) })),
  ...WIKI.glossar.map(([w, t]) => ({ titel: w, rest: t, art: 'glossar', bau: () => el('p', {}, el('b', {}, w + ': '), t) })),
].map(e => ({ ...e, t: glatt(e.titel), r: glatt(e.rest) }));
// Füllwörter aus ganzen Fragen weglassen
const FUELL = new Set('der die das den dem ein eine einen ich ist sind wie was wo warum kann man mein meine meinen nicht nichts kein keine geht gehen laeuft laufen funktioniert zu im in auf an und mir von bei mehr'.split(' '));
// "filme" soll auch "film" finden: einfache Endungen abschneiden
const stamm = w => w.length > 4 ? w.replace(/(en|er|es|e|n|t|s)$/, '') : w;
function suchen(text) {
  let worte = glatt(text).split(/[^a-z0-9.-]+/).filter(Boolean);
  const wichtig = worte.filter(w => !FUELL.has(w));
  worte = (wichtig.length ? wichtig : worte).map(stamm);
  // sehr kurze Eingaben nur am Wortanfang suchen
  const drin = (wo, w) => w.length > 2 ? wo.includes(w) : (' ' + wo).includes(' ' + w);
  const alle = index.map(e => {
    const punkte = worte.map(w => drin(e.t, w) ? 3 : drin(e.r, w) ? 1 : 0);
    return { e, n: punkte.filter(Boolean).length, p: punkte.reduce((a, b) => a + b, 0) };
  }).filter(x => x.n);
  // mehr als die Hälfte der Wörter muss passen, sonst nehmen, was da ist
  const gut = alle.filter(x => x.n > worte.length / 2);
  return (gut.length ? gut : alle).sort((a, b) => b.n - a.n || b.p - a.p).map(x => x.e);
}
function trefferZeigen() {
  const text = $('q').value.trim(), funde = text ? suchen(text) : [];
  $('treffer-zahl').textContent = funde.length ? `${funde.length} Treffer für „${text}“`
    : `Nichts zu „${text}“ gefunden. Probier ein einzelnes Wort oder sieh unter Hilfe nach.`;
  $('treffer-liste').replaceChildren(...['hilfe', 'dienste', 'befehle', 'glossar'].flatMap(art => {
    const teil = funde.filter(f => f.art === art).slice(0, 12);
    return teil.length ? [el('h3', {}, art), ...teil.map(f => f.bau())] : [];
  }));
}

// ---- Befehlsbibliothek ----
const filter = { gruppe: '', ort: '' };
function befehleZeigen() {
  const passt = WIKI.befehle.filter(b => (!filter.gruppe || b.gruppe === filter.gruppe)
    && (!filter.ort || b.ort === filter.ort || (b.ort === 'beide' && filter.ort !== 'pc')));
  const gruppen = [...new Set(passt.map(b => b.gruppe))];
  $('befehl-liste').replaceChildren(...(gruppen.length ? gruppen.flatMap(g => [el('h3', {}, g), ...passt.filter(b => b.gruppe === g).map(b => befehlKarte(b))])
    : [el('p', { className: 'leer' }, 'In dieser Auswahl gibt es keinen Befehl.')]));
}
function filterBauen() {
  const reihe = (name, titel, werte) => {
    const r = el('div', { className: 'modes' });
    r.setAttribute('role', 'group');
    r.setAttribute('aria-label', titel);
    for (const [wert, text] of werte) {
      const k = el('button', { type: 'button' }, text);
      k.setAttribute('aria-pressed', wert === '');
      k.addEventListener('click', () => {
        filter[name] = wert;
        [...r.children].forEach(x => x.setAttribute('aria-pressed', x === k));
        befehleZeigen();
      });
      r.append(k);
    }
    return r;
  };
  $('filter').append(
    reihe('ort', 'Wo ausführen', [['', 'überall'], ['pc', 'am PC'], ['nexus', 'nexus'], ['ultra', 'ultra']]),
    reihe('gruppe', 'Thema', [['', 'alle Themen'], ...[...new Set(WIKI.befehle.map(b => b.gruppe))].map(g => [g, g])]));
}

// ---- Seiten ----
const seiten = [...document.querySelectorAll('main > section')];
function zeigen() {
  const suche = $('q').value.trim();
  const [name, id] = location.hash.slice(1).split('/');
  const aktiv = suche ? $('treffer') : seiten.find(s => s.id === name && name !== 'treffer') ?? $('status');
  seiten.forEach(s => s.hidden = s !== aktiv);
  document.querySelectorAll('nav a').forEach(a => a.hash === '#' + aktiv.id ? a.setAttribute('aria-current', 'page') : a.removeAttribute('aria-current'));
  if (suche) trefferZeigen();
  else if (aktiv.id === 'dienst') dienstZeigen(id);
  else if (aktiv.id === 'karte') kabelZeichnen();
}
addEventListener('hashchange', () => { $('q').value = ''; zeigen(); scrollTo({ top: 0, behavior: 'instant' }); });
// Auch wenn der Link zur schon offenen Seite zeigt: Suche schließen
document.addEventListener('click', e => {
  if (e.target.closest?.('a[href^="#"]') && $('q').value) { $('q').value = ''; zeigen(); }
});
$('q').addEventListener('input', zeigen);
$('suche').addEventListener('submit', e => e.preventDefault());
addEventListener('keydown', e => {
  if (e.key === '/' && !e.ctrlKey && !e.metaKey && !/INPUT|TEXTAREA/.test(document.activeElement.tagName)) { e.preventDefault(); $('q').focus(); }
});
addEventListener('resize', kabelZeichnen);
document.fonts?.ready.then(kabelZeichnen);

// ---- Private Datei ----
$('privat-status').textContent = privat ? 'Private Angaben sind geladen.' : 'Gerade ist nichts Privates geladen.';
$('privat-weg').hidden = !privat;
$('privat-datei').addEventListener('change', async e => {
  try {
    const p = privatPruefen(JSON.parse(await e.target.files[0].text()));
    localStorage.setItem(SPEICHER, JSON.stringify(p));
    location.reload();
  } catch (fehler) {
    $('privat-status').textContent = 'Nicht geladen. ' + (fehler instanceof SyntaxError ? 'Die Datei ist kein gültiges JSON.' : fehler.message);
    e.target.value = '';
  }
});
$('privat-weg').addEventListener('click', () => { localStorage.removeItem(SPEICHER); location.reload(); });

// ---- Start ----
$('bretter').append(...WIKI.orte.map(o => el('div', { className: 'brett brett-' + o.id },
  el('div', { className: 'etikett' }, el('h3', {}, o.name), el('span', {}, o.text)),
  ...WIKI.dienste.filter(d => d.ort === o.id).map(dienstZeile))));
planBauen();
filterBauen();
befehleZeigen();
$('hilfe-liste').append(...WIKI.hilfe.map(hilfeBlock));
$('glossar-liste').append(...WIKI.glossar.flatMap(([w, t]) => [el('dt', {}, w), el('dd', {}, t)]));
zeigen();
statusLaden();
setInterval(statusLaden, 60000);
