document.getElementById('year').textContent = new Date().getFullYear();

// status.json schreibt status.py auf ultra jede Minute
async function laden() {
  let status = null;
  try {
    const res = await fetch('../status.json', { cache: 'no-store' });
    if (res.ok) status = await res.json();
  } catch { /* dann eben keine Daten */ }
  // Werte, die älter als 3 Minuten sind, nicht mehr anzeigen
  const frisch = status && Date.now() / 1000 - status.updated < 180;
  document.querySelectorAll('[data-dienst]').forEach(li => {
    const an = frisch ? status.dienste?.[li.dataset.dienst] : undefined;
    li.dataset.state = an === undefined ? '' : an ? 'up' : 'down';
    li.querySelector('em').textContent = an === undefined ? 'keine daten' : an ? 'online' : 'offline';
  });
  const an = frisch && status.online;
  document.querySelector('.online').dataset.state = an ? 'up' : frisch ? 'down' : '';
  document.getElementById('online').textContent = an ? status.players : '–';
  document.getElementById('online-text').textContent = an ? 'spieler online' : frisch ? 'offline' : 'keine daten';
}
laden();
setInterval(laden, 60000);
