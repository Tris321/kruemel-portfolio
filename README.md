# kruemel-portfolio

Portfolio für krümel.me. Statische Seite ohne Build-Schritt.

## Projekte anzeigen

Die Projects-Seite zeigt alle öffentlichen Repos von GitHub. Pro Repo gibt es drei Extras:

- **Baustatus:** Topic `geplant`, `in-arbeit` oder `fertig`
- **Foto:** `cover.jpg` im Hauptordner des Repos
- **Zusätzlicher Link:** Feld „Website“ des Repos, z. B. MakerWorld oder ein Video

Die Karte „homelab“ steht fest in `index.html`, weil sie zu keinem Repo gehört.

## Server

`server/` ist die eigene Seite zum Homelab. Spielerzahl und Status kommen aus `status.json`, das nur auf ultra liegt.

## Wiki

Das Homelab-Wiki liegt in `wiki/`. Alle Texte, Befehle und Zusammenhänge stehen in `wiki/daten.js`, mehr muss man zum Ergänzen nicht anfassen.

- **Neuer Befehl:** Block in `befehle` kopieren und anpassen. `‹name›` wird zum Eingabefeld.
- **Neuer Dienst:** Block in `dienste` kopieren. `braucht` bestimmt die Linien auf der Karte.
- **Live-Status:** `live: true` setzen und dieselbe `id` auf ultra in `~/.config/kruemel-wiki/ziele.json` mit Adresse und Port eintragen. `status.py` prüft sie jede Minute und veröffentlicht nur online oder offline.
- **Privates:** Adressen, Ports und interne Dienste gehören in `wiki-privat.json` außerhalb des Repos. Auf der Wiki-Seite „Private Angaben“ laden, dann liegt sie nur in diesem Browser.
- **Ohne Server:** Ist ultra aus, ist auch das Wiki weg. Repo als ZIP laden und `wiki/index.html` doppelklicken, das geht ohne Internet. Nur der Live-Status fehlt dann.

## Statistik und Jellyfin-Einladung

Beide Seiten liegen nicht in diesem Repo, sondern direkt auf ultra. Die Statistik benutzt von hier `portfolio.css`, `seiten.css` und `stats.js`. Die Einladung hat eine eigene Kopie der Stile.
