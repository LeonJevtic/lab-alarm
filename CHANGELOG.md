# Änderungen

Alle nennenswerten Änderungen an Lab-Alarm. Das Format folgt
[Keep a Changelog](https://keepachangelog.com/de/1.1.0/), die Versionen
[Semantic Versioning](https://semver.org/lang/de/).

## [Unveröffentlicht]

Die Erweiterung selbst ist unverändert: Ein neuer Build enthält dieselben Dateien mit demselben
Inhalt wie die eingereichte Version 1.0.0. Alle Punkte betreffen nur das Repository.

### Hinzugefügt

- Englische README (`README.en.md`).
- Neue Dokumente: [docs/ARCHITEKTUR.md](docs/ARCHITEKTUR.md) (Komponenten, Nachrichtenfluss,
  Entscheidungen, Tests), [PRIVACY.md](PRIVACY.md), [SECURITY.md](SECURITY.md) und
  [CONTRIBUTING.md](CONTRIBUTING.md).
- CI mit GitHub Actions: Unit-Tests unter Node 22 und 26, `web-ext lint` mit Warnungen als Fehler,
  Prüfung des Paketinhalts und die Firefox-Tests headless unter Linux. Alle Actions sind auf
  Commit-SHAs festgelegt, `web-ext` und Selenium auf feste Versionen; Dependabot hält Actions und
  Selenium aktuell.
- Issue-Vorlagen „Fehler“ und „Idee“, Vorlage für Pull Requests, Dependabot für GitHub Actions,
  `.editorconfig` und `.gitattributes`.
- `package.json` mit Metadaten (Repository, Homepage, Issues, `engines`) und den Skripten `check`
  und `screenshots`.
- Unit-Tests für das, was README und PRIVACY.md versprechen: gleiche Version in `manifest.json`,
  `package.json`, den README-Badges und PRIVACY.md, nur die Berechtigungen `notifications` und
  `storage`, nur `https://*.vocareum.com/*` als Website, keine Netzwerk-APIs, kein `eval` und kein
  `innerHTML` in den Laufzeitdateien (aus Manifest und Pop-up ermittelt), nur die in PRIVACY.md
  genannten Speicherschlüssel.

### Geändert

- README neu geschrieben: Screenshots, Installation über addons.mozilla.org, temporär oder selbst
  signiert, Benutzung, Funktionsweise, Datenschutz und Berechtigungen, Fehlersuche, Entwicklung.
- Die Store-Screenshots liegen jetzt in `docs/images/`. `docs/screenshots/render.py` schreibt
  standardmäßig dorthin und findet Chrome oder Chromium selbst (sonst über `CHROME`).
- Der Einreichungsbogen für addons.mozilla.org liegt jetzt unter
  [docs/amo-einreichung.md](docs/amo-einreichung.md), mit dem GitHub-Issue-Tracker als
  Support-Website.
- Lint und Paket mit `web-ext` 10 statt 8.
- Die Firefox-Tests prüfen alle Optionen von `notifications.create` und im Pop-up-Test die Titel
  jedes Zustands. Die Testkopie der Erweiterung lässt `web-ext-artifacts/`, `.venv/` und die
  übrigen Repository-Dateien aus.

## [1.0.0] - 2026-11-20

Erste Version, bei addons.mozilla.org eingereicht.

### Hinzugefügt

- **Desktop-Benachrichtigung** „Dein Lab ist bereit“, sobald die AWS-Anzeige des Learner Labs
  (`#vmstatus`) grün ist, mit der Dauer des Starts, wenn sie bekannt ist. Ein Klick darauf holt den
  Lab-Tab nach vorne.
- Funktioniert auch, wenn der Lab-Tab im Hintergrund liegt.
- **Kein Fehlalarm** beim Öffnen oder Neuladen einer Seite mit laufendem Lab: Ein Start zählt nur
  nach einem Klick auf „Start Lab“ (per Maus, Enter oder Leertaste) oder wenn die Anzeige
  mindestens 15 Sekunden lang nicht grün war.
- Ein Klick auf „Start Lab“ übersteht ein Neuladen des Lab-Tabs (höchstens 15 Minuten, im
  `sessionStorage` der Seite). Er zählt nur nach einem echten Neuladen, nicht beim erneuten Öffnen
  über einen Link, die Zurück-Taste oder einen duplizierten Tab.
- **Eine Meldung pro Start**, auch wenn das Lab in mehreren Tabs offen ist (höchstens eine Meldung
  in 60 Sekunden).
- Symbol in der Symbolleiste: „…“, solange das Lab startet, „✓“, wenn es bereit ist; der Tooltip
  nennt den Status.
- Pop-up mit Status, Ein/Aus-Schalter und Test-Benachrichtigung, hell und dunkel. Ein Klick auf den
  Status wechselt zum Lab-Tab.
- Keine Datensammlung (`data_collection_permissions: none`) und keine Netzwerkanfragen.
  Berechtigungen: `notifications`, `storage` und das Content Script auf `https://*.vocareum.com/*`.
- Unterstützt Firefox 142 und neuer.
- Unit-Tests (`node --test`) und End-to-End-Tests in Firefox (Selenium) mit nachgebauter Lab-Seite.

[Unveröffentlicht]: https://github.com/LeonJevtic/lab-alarm/commits/main/
[1.0.0]: https://addons.mozilla.org/firefox/addon/lab-alarm/versions/
