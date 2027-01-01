const metric = document.getElementById("metric");
const leaderboard = document.getElementById("leaderboard");
const players = document.getElementById("players");
const status = document.getElementById("status");
const valueHeading = document.getElementById("value-heading");
const freshness = document.getElementById("freshness");
const number = new Intl.NumberFormat("de-DE");
const distance = new Intl.NumberFormat("de-DE", { maximumFractionDigits: 2 });
let rows = [];

function formatValue(value, key) {
  if (key === "play_ticks" || key === "time_since_death") {
    const minutes = Math.floor(value / 1_200);
    return `${number.format(Math.floor(minutes / 60))} h ${minutes % 60} min`;
  }
  if (key.endsWith("_cm")) {
    const blocks = value / 100;
    return blocks < 1_000 ? `${distance.format(blocks)} Blöcke` : `${distance.format(blocks / 1_000)} km`;
  }
  if (key === "damage_dealt" || key === "damage_taken") return distance.format(value / 10);
  return number.format(value);
}

function render() {
  const key = metric.value;
  const sorted = rows.filter(player => Number.isFinite(player[key]))
    .sort((a, b) => b[key] - a[key] || a.name.localeCompare(b.name, "de"));
  valueHeading.textContent = metric.selectedOptions[0].textContent;
  const best = sorted.length ? sorted[0][key] : 0;
  players.replaceChildren(...sorted.map(player => {
    const row = document.createElement("tr");
    // gleicher Wert, gleicher Platz
    const rank = player[key] > 0 ? sorted.findIndex(other => other[key] === player[key]) + 1 : "–";
    for (const value of [rank, player.name, formatValue(player[key], key)]) {
      row.insertCell().textContent = value;
    }
    // Balken im Verhältnis zum ersten Platz
    const bar = document.createElement("span");
    bar.className = "balken";
    const fill = document.createElement("i");
    fill.style.width = `${best > 0 ? player[key] / best * 100 : 0}%`;
    bar.append(fill);
    row.cells[1].append(bar);
    return row;
  }));
}

metric.addEventListener("change", render);

async function loadStats() {
  try {
    const response = await fetch("./players.json", { cache: "no-store" });
    if (!response.ok) throw new Error("Statistikdaten fehlen.");
    const snapshot = await response.json();
    rows = snapshot.players;
    if (!rows.length) {
      status.textContent = "Es sind noch keine Spielerstatistiken vorhanden.";
      return;
    }
    const datetime = new Intl.DateTimeFormat("de-DE", {
      dateStyle: "medium", timeStyle: "short", timeZone: "Europe/Berlin"
    });
    freshness.textContent = `Stand ${datetime.format(new Date(snapshot.updatedAt))}`;
    for (const option of metric.options) {
      option.disabled = !rows.some(player => Number.isFinite(player[option.value]));
    }
    render();
    metric.disabled = false;
    status.hidden = true;
    leaderboard.hidden = false;
  } catch {
    status.textContent = "Die Statistiken sind gerade nicht verfügbar.";
  }
}

loadStats();
