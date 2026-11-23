# Mitmachen

Danke, dass du Lab-Alarm besser machen willst! Am meisten helfen Meldungen, wenn die Erkennung
nicht (mehr) passt, denn die Lab-Seite kann sich jederzeit ändern.

[English version below](#english)

## Fehler melden oder etwas vorschlagen

- **Fehler** (keine oder eine falsche Benachrichtigung, falscher Status): Issue mit der Vorlage
  „Fehler“ anlegen. Am hilfreichsten sind die Schritte zum Nachstellen und, wenn die Erkennung
  nicht mehr klappt, das HTML der AWS-Anzeige (`<i id="vmstatus" …>`).
- **Idee oder Wunsch:** Issue mit der Vorlage „Idee“.
- **Sicherheitsproblem:** bitte nicht öffentlich, siehe [SECURITY.md](SECURITY.md).

Bitte nie persönliche Daten in Issues, Commits oder Screenshots: keine Learner-ID, keine Kurs- oder
Schulnamen, keine Zugangsdaten und keine gespeicherten Seiten aus der AWS Academy. Ein einzelnes
HTML-Element der AWS-Anzeige reicht fast immer.

## Entwickeln

Voraussetzungen: Node.js 22 oder neuer, Firefox 142 oder neuer und für die Firefox-Tests Python 3
mit Selenium (`python -m venv .venv`, aktivieren, `pip install -r test/e2e/requirements.txt`).

```bash
npm test              # Unit-Tests
npm run check         # Unit-Tests und web-ext lint (Warnungen zählen als Fehler)
npm run test:e2e      # End-to-End-Tests in Firefox mit nachgebauter Lab-Seite
npm run test:popup    # Pop-up in allen Zuständen, hell und dunkel
npm run build         # Paket in web-ext-artifacts/
```

Zum Ausprobieren die Erweiterung über `about:debugging#/runtime/this-firefox` →
**Temporäres Add-on laden…** → `manifest.json` laden. Nach einer Änderung dort auf **Neu laden**
klicken und den Lab-Tab neu laden. Ohne Learner Lab lässt sich die Erkennung auf der öffentlichen
Seite <https://www.vocareum.com/> mit dem Konsolen-Snippet aus Abschnitt 4 von
[docs/amo-einreichung.md](docs/amo-einreichung.md) ausprobieren. Automatisiert machen das die
End-to-End-Tests mit der nachgebauten Seite `test/e2e/mock/main.html`.

Wie die Teile zusammenspielen, steht in [docs/ARCHITEKTUR.md](docs/ARCHITEKTUR.md).

## Grundsätze

- **Keine Abhängigkeiten und kein Build-Schritt** für die Erweiterung. Was ausgeliefert wird, ist
  der Quelltext, so wie er im Repository steht.
- **Keine Netzwerkanfragen, keine Datensammlung.** Neue Berechtigungen nur mit sehr gutem Grund; dann
  README, [PRIVACY.md](PRIVACY.md) und die Manifest-Tests in `test/unit.test.js` mit anpassen.
- **Logik in `common.js`** (möglichst ohne DOM und Browser-API) und dort mit Unit-Tests abdecken.
  `content.js`, `background.js` und `popup/popup.js` bleiben dünner Kleber.
- **Jede Änderung an der Erkennung** mit einem Unit-Test und, wenn sie das Verhalten im Browser
  betrifft, mit einem Szenario in `test/e2e/run_e2e.py`.
- **Sicherheit:** Texte nur über `textContent`, kein `innerHTML`, kein `eval`, kein fremder Code.
  Nachrichten von Content Scripts gelten als nicht vertrauenswürdig und werden geprüft.
- **Marken:** Lab-Alarm bleibt erkennbar inoffiziell. Keine Logos oder Farben von AWS oder Vocareum,
  „für AWS Academy“ nur als beschreibender Text.
- Code und Kommentare auf Englisch, Oberfläche und Dokumentation auf Deutsch (README zusätzlich auf
  Englisch).

## Pull Requests

1. Branch von `main` anlegen, kleine, abgeschlossene Änderungen.
2. `npm run check` muss grün sein, bei Änderungen an Erkennung, Hintergrund oder Pop-up auch
   `npm run test:e2e` und `npm run test:popup`. Die CI prüft das ebenfalls.
3. Commit-Nachrichten nach [Conventional Commits](https://www.conventionalcommits.org/de/)
   (`feat:`, `fix:`, `docs:` …).
4. Bei Änderungen am Pop-up Screenshots (hell und dunkel) in den Pull Request.
5. Nennenswerte Änderungen in [CHANGELOG.md](CHANGELOG.md) unter „Unveröffentlicht“ eintragen.

## Neue Version

1. Version in `manifest.json` und `package.json` erhöhen. addons.mozilla.org nimmt jede
   Versionsnummer nur einmal an.
2. Dieselbe Version in die Versions-Badges von `README.md` und `README.en.md` und in die Zeilen
   „Gilt für Lab-Alarm …“ und „Applies to Lab-Alarm …“ in `PRIVACY.md` eintragen. Ein Unit-Test
   prüft, dass alle diese Stellen zur Version im Manifest passen.
3. Im CHANGELOG „Unveröffentlicht“ in die neue Version mit Datum umbenennen.
4. `npm run check` und `npm run build`, dann die ZIP aus `web-ext-artifacts/` bei addons.mozilla.org
   hochladen. Die Einträge für das Formular stehen in [docs/amo-einreichung.md](docs/amo-einreichung.md).

Mit einem Beitrag stimmst du zu, dass er unter der [MIT-Lizenz](LICENSE) steht.

---

## English

Thanks for helping! Bug reports and ideas are welcome as issues (the templates are in German, but
English is fine). Please never include personal data such as your learner ID, course or school
names, credentials or saved pages from AWS Academy; the HTML of the single AWS light element
(`<i id="vmstatus" …>`) is almost always enough. Security issues go by e-mail, see
[SECURITY.md](SECURITY.md).

For code changes: Node.js 22+, Firefox 142+ and Python 3 with Selenium. Run `npm run check` (unit
tests and `web-ext lint`) and, for changes to detection, background or popup, `npm run test:e2e`
and `npm run test:popup`. The extension has no dependencies and no build step, makes no network
requests and asks for as few permissions as possible; please keep it that way. Use
[Conventional Commits](https://www.conventionalcommits.org/) and add notable changes to the
changelog. By contributing you agree that your contribution is licensed under the [MIT License](LICENSE).
