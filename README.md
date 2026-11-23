<div align="center">

<img src="icons/icon-128.png" alt="Lab-Alarm-Symbol: eine Glocke mit Punkt" width="96">

# Lab-Alarm für AWS Academy

**Start Lab drücken, weiterarbeiten: Firefox meldet sich, sobald dein Learner Lab bereit ist.**

[![CI](https://github.com/LeonJevtic/lab-alarm/actions/workflows/ci.yml/badge.svg)](https://github.com/LeonJevtic/lab-alarm/actions/workflows/ci.yml)
[![Version 1.0.0](https://img.shields.io/badge/Version-1.0.0-4d7c0f)](CHANGELOG.md)
[![Firefox 142+](https://img.shields.io/badge/Firefox-142%2B-ff7139)](#installieren)
[![Lizenz: MIT](https://img.shields.io/badge/Lizenz-MIT-blue)](LICENSE)
[![Datensammlung: keine](https://img.shields.io/badge/Datensammlung-keine-2ea44f)](PRIVACY.md)

[Installieren](#installieren) · [Benutzung](#benutzung) · [So funktioniert es](#so-funktioniert-es) · [Datenschutz](#datenschutz-und-berechtigungen) · [Mitmachen](CONTRIBUTING.md) · [English](README.en.md)

</div>

> [!NOTE]
> **Inoffiziell, nicht mit Amazon Web Services (oder Vocareum) verbunden.** Lab-Alarm ist ein
> privates Open-Source-Projekt und wird von Amazon Web Services, AWS Academy oder Vocareum weder
> geprüft noch unterstützt.

<p align="center"><img src="docs/images/1-start-lab.png" width="100%" alt="Start Lab ist gedrückt: Das Symbol in der Symbolleiste zeigt „…“, das Pop-up meldet „Lab startet …“. Die Lab-Seite ist eine vereinfachte Nachbildung."></p>

<table>
  <tr>
    <td width="50%"><img src="docs/images/2-benachrichtigung.png" alt="Desktop-Benachrichtigung „Dein Lab ist bereit“ mit der Dauer des Starts, das Symbol zeigt „✓“"></td>
    <td width="50%"><img src="docs/images/3-popup.png" alt="Pop-up mit „Lab bereit“, Ein/Aus-Schalter und Knopf für die Test-Benachrichtigung"></td>
  </tr>
  <tr>
    <td align="center"><sub>Grün im Lab, Meldung am Desktop</sub></td>
    <td align="center"><sub>Status und Test im Pop-up</sub></td>
  </tr>
</table>

## Worum es geht

Nach **Start Lab** braucht das AWS Academy Learner Lab oft ein paar Minuten, bis die AWS-Anzeige in
der Lab-Oberfläche (Vocareum) von Gelb auf Grün springt. Statt immer wieder in den Tab zu schauen,
lässt du ihn im Hintergrund liegen und arbeitest weiter. Lab-Alarm beobachtet die Anzeige und
schickt eine Desktop-Benachrichtigung, sobald das Lab bereit ist.

## Funktionen

- **Desktop-Benachrichtigung**, sobald die AWS-Anzeige grün ist, mit der Dauer des Starts, wenn sie
  bekannt ist („Der Start hat 2 min 41 s gedauert.“). Ein Klick darauf holt den Lab-Tab nach vorne.
- **Funktioniert im Hintergrund:** Der Lab-Tab muss offen sein, darf aber hinter anderen Tabs liegen.
- **Kein Fehlalarm** beim Öffnen oder Neuladen einer Seite, auf der das Lab schon läuft.
- **Neuladen während des Starts** ist kein Problem: Der Klick auf Start Lab bleibt erhalten, die
  Dauer stimmt trotzdem.
- **Eine Meldung pro Start**, auch wenn das Lab in mehreren Tabs offen ist.
- **Symbol in der Symbolleiste:** „…“, solange das Lab startet, „✓“, wenn es bereit ist.
- **Pop-up** mit aktuellem Status, Ein/Aus-Schalter und Test-Benachrichtigung, hell und dunkel.
- **Privat:** keine Datensammlung, keine Netzwerkanfragen, nur zwei Berechtigungen und Zugriff auf
  eine einzige Website.

## Installieren

### Von addons.mozilla.org

Lab-Alarm ist bei addons.mozilla.org eingereicht:
**<https://addons.mozilla.org/firefox/addon/lab-alarm/>**

> [!IMPORTANT]
> Die Seite ist erst erreichbar, wenn Mozilla die Erweiterung geprüft hat. Bis dahin geht es mit
> der temporären Installation weiter unten.

Voraussetzung ist Firefox 142 oder neuer für Windows, macOS oder Linux. Firefox für Android wird
nicht unterstützt.

### Temporär zum Ausprobieren

1. Dieses Repository klonen oder über **Code → Download ZIP** herunterladen und entpacken.
2. In Firefox `about:debugging#/runtime/this-firefox` öffnen.
3. **Temporäres Add-on laden…** klicken und die Datei `manifest.json` aus dem Repository wählen.

Firefox entfernt temporäre Add-ons beim Beenden wieder.

### Selbst signieren

Normale Firefox-Versionen installieren dauerhaft nur von Mozilla signierte Erweiterungen. Die ID
in `manifest.json` (`lab-alarm@jevtic.dev`) gehört zum Eintrag auf addons.mozilla.org. Wer selbst
signiert, trägt deshalb zuerst unter `browser_specific_settings.gecko.id` eine eigene ID ein, zum
Beispiel `lab-alarm@example.org`.

1. Paket bauen: `npm run build` legt `web-ext-artifacts/lab-alarm-<version>.zip` an.
2. Auf <https://addons.mozilla.org/developers/> anmelden, **Submit a New Add-on** wählen und als
   Vertrieb **On your own** angeben.
3. Die ZIP-Datei hochladen und die signierte `.xpi` in ein Firefox-Fenster ziehen.

## Benutzung

1. Das Learner Lab in der AWS Academy öffnen.
2. Im Pop-up einmal **Test-Benachrichtigung senden** drücken. So siehst du gleich, ob das
   Betriebssystem Benachrichtigungen von Firefox anzeigt.
3. **Start Lab** drücken und den Tab im Hintergrund lassen. Sobald die AWS-Anzeige grün wird, kommt
   die Meldung „Dein Lab ist bereit“.

<p align="center"><img src="docs/images/popup.png" width="560" alt="Das Pop-up hell mit „Lab bereit“ und dunkel mit „Lab startet …“"></p>

| Pop-up zeigt | Bedeutung |
| --- | --- |
| Lab startet … | Die AWS-Anzeige ist gelb. Die Meldung kommt, sobald sie grün wird. |
| Lab bereit | Die AWS-Anzeige ist grün. Ein Klick auf den Status wechselt zum Lab-Tab. |
| Lab gestoppt | Die AWS-Anzeige ist rot oder grau. Nach **Start Lab** meldet sich die Erweiterung. |
| Status unbekannt | Die Anzeige hat eine Farbe, die Lab-Alarm nicht kennt. |
| Kein Learner Lab offen | In keinem Tab ist eine Lab-Seite mit AWS-Anzeige offen. |

Mit dem Schalter oben rechts lassen sich die Benachrichtigungen ausschalten. Status und Symbol
laufen dann weiter, nur die Meldung bleibt aus.

## So funktioniert es

```mermaid
flowchart LR
  L["Lab-Seite auf vocareum.com<br>AWS-Anzeige und Start Lab"] -- "Änderungen, Klicks" --> C["content.js + common.js<br>erkennt den fertigen Start"]
  C -- "lab-state" --> B["background.js<br>Lab-Status je Tab"]
  B --> N["Desktop-Benachrichtigung<br>Dein Lab ist bereit"]
  B --> S["Symbol in der Symbolleiste<br>… oder ✓"]
  P["Pop-up"] -- "get-labs, test-notification" --> B
```

Ein Content Script liest auf Seiten unter `vocareum.com` die AWS-Anzeige des Labs
(`<i id="vmstatus" class="led led-green">`, Grün heißt bereit) und erkennt Klicks auf
**Start Lab**. Ein `MutationObserver` meldet jede Änderung, auch in Hintergrund-Tabs. Eine
Benachrichtigung kommt, wenn die Anzeige grün wird und vorher

- **Start Lab** geklickt wurde (auch wenn der Tab zwischendurch neu geladen wurde), oder
- die Anzeige mindestens 15 Sekunden lang nicht grün war.

Ein kurzes Flackern beim Laden der Seite löst deshalb nichts aus. Lab-Alarm klickt nie selbst etwas
und schickt keine Anfragen an Vocareum, AWS oder sonst wohin. Komponenten, Nachrichtenfluss und
Entscheidungen erklärt [docs/ARCHITEKTUR.md](docs/ARCHITEKTUR.md).

## Datenschutz und Berechtigungen

Lab-Alarm sammelt **keine Daten** und sendet nichts ins Internet. Das Manifest erklärt das auch
gegenüber Firefox (`data_collection_permissions: none`). Lokal gespeichert wird nur:

| Wo | Was | Wie lange |
| --- | --- | --- |
| `storage.local` | Ein/Aus-Schalter für Benachrichtigungen | bis zur Deinstallation |
| `storage.session` | Lab-Status je offenem Lab-Tab und Zeitpunkt der letzten Meldung | bis Firefox beendet wird |
| `sessionStorage` der Lab-Seite (`lab-alarm:start-click`) | Zeitpunkt des letzten Klicks auf **Start Lab** | bis die Anzeige grün ist, spätestens bis der Tab geschlossen wird |

| Berechtigung | Wofür |
| --- | --- |
| `notifications` | die Desktop-Benachrichtigung, wenn das Lab bereit ist, und die Test-Benachrichtigung |
| `storage` | Ein/Aus-Schalter und Lab-Status (siehe oben) |
| Websitezugriff auf `https://*.vocareum.com/*` (Content Script) | die AWS-Anzeige lesen und Klicks auf **Start Lab** erkennen |

Mehr braucht es nicht: keine `tabs`-Berechtigung, kein Zugriff auf andere Websites, kein Verlauf.
Alle Details stehen in [PRIVACY.md](PRIVACY.md).

## Fehlersuche

- **Die Test-Benachrichtigung kommt nicht:** Firefox im Betriebssystem Benachrichtigungen erlauben
  und *Nicht stören* bzw. den Fokusmodus ausschalten. Windows: *Einstellungen → System →
  Benachrichtigungen*, macOS: *Systemeinstellungen → Mitteilungen → Firefox*.
- **Das Pop-up zeigt „Kein Learner Lab offen“:** Den Lab-Tab neu laden. Nach dem Installieren oder
  Aktualisieren erkennt die Erweiterung bereits offene Tabs erst nach einem Neuladen sicher. In
  `about:addons` muss bei Lab-Alarm unter den Berechtigungen der Zugriff auf vocareum.com erlaubt sein.
- **Keine Meldung, obwohl das Lab grün wurde:** Ist der Schalter im Pop-up an? War das Lab schon
  grün, als die Seite geöffnet wurde, kommt absichtlich keine Meldung. Nach einer Meldung bleibt
  Lab-Alarm 60 Sekunden lang still, damit mehrere Lab-Tabs nur eine Meldung auslösen.
- **Das Symbol fehlt in der Symbolleiste:** Über das Puzzle-Symbol von Firefox anheften.

Ändert Vocareum die Seite und die Erkennung klappt nicht mehr, hilft ein
[Issue](https://github.com/LeonJevtic/lab-alarm/issues/new/choose) mit dem HTML der AWS-Anzeige
(Rechtsklick auf die Anzeige → *Untersuchen*). Bitte nur dieses eine Element kopieren, ohne
persönliche Daten.

## Entwicklung

Die Erweiterung selbst hat keine Abhängigkeiten und keinen Build-Schritt: Alle Dateien sind von
Hand geschriebenes JavaScript, HTML und CSS und werden so ausgeliefert.

**Voraussetzungen**

- [Node.js](https://nodejs.org/) 22 oder neuer für die Unit-Tests. Für Lint und Paket lädt `npx`
  das Mozilla-Werkzeug `web-ext` 10.8.0, sonst wird nichts installiert.
- Firefox 142 oder neuer und Python 3 mit [Selenium](https://pypi.org/project/selenium/) für die
  Firefox-Tests, am einfachsten in einer virtuellen Umgebung: `python -m venv .venv`, aktivieren,
  `pip install -r test/e2e/requirements.txt` (Selenium in fester Version). Die npm-Skripte rufen `python` auf.
- Nur für die Store-Screenshots: [Pillow](https://pypi.org/project/pillow/) und Chrome oder
  Chromium (Pfad notfalls über die Umgebungsvariable `CHROME`).

| Befehl | Was |
| --- | --- |
| `npm test` | Unit-Tests für Erkennung, Hintergrundlogik und Manifest (`node --test`) |
| `npm run test:e2e` | End-to-End-Tests in echtem Firefox mit nachgebauter Lab-Seite |
| `npm run test:popup` | Pop-up in allen Zuständen, hell und dunkel, mit Screenshots in `test/e2e/build/shots/` |
| `npm run lint` | `web-ext lint` mit dem addons-linter, den auch addons.mozilla.org verwendet |
| `npm run check` | Unit-Tests und Lint (Warnungen zählen als Fehler) |
| `npm run build` | ZIP-Paket in `web-ext-artifacts/`, nur die Erweiterung und `LICENSE` |
| `npm run screenshots` | die drei Store-Screenshots neu erzeugen, nach `docs/images/` |

Die [CI](.github/workflows/ci.yml) führt bei jedem Push auf `main` und jedem Pull Request die
Unit-Tests (Node 22 und 26), Lint mit Prüfung des Pakets und die Firefox-Tests headless unter Linux aus.

**Projektstruktur**

```text
lab-alarm/
├── manifest.json        Manifest V3: Berechtigungen, Content Script, Gecko-ID
├── common.js            gemeinsame Logik: Anzeige lesen, Start erkennen, Dauer formatieren
├── content.js           Content Script: beobachtet die AWS-Anzeige und Klicks auf Start Lab
├── background.js        Hintergrundseite: Lab-Status, Benachrichtigung, Symbol
├── popup/               Pop-up (HTML, CSS, JavaScript)
├── icons/               icon.svg (Erweiterung), icon-128.png (Benachrichtigung, Store)
├── test/
│   ├── unit.test.js     Unit-Tests mit node:test und nachgebauter Browser-API
│   └── e2e/             Firefox-Tests mit Selenium, nachgebaute Lab-Seite in mock/
├── docs/
│   ├── ARCHITEKTUR.md   Komponenten, Nachrichtenfluss, Entscheidungen, Tests
│   ├── amo-einreichung.md  Einträge für addons.mozilla.org
│   ├── images/          Screenshots für README und Store
│   └── screenshots/     Quelle und Render-Skript der Store-Screenshots
├── .github/             CI, Issue- und Pull-Request-Vorlagen, Dependabot
├── web-ext-config.mjs   legt fest, was ins Paket kommt
└── package.json         npm-Skripte, keine Abhängigkeiten
```

Beiträge sind willkommen, siehe [CONTRIBUTING.md](CONTRIBUTING.md). Änderungen stehen im
[CHANGELOG](CHANGELOG.md), Sicherheitsprobleme bitte nach [SECURITY.md](SECURITY.md) melden.

## Verwandt

[Video Turbo für AWS Academy](https://github.com/LeonJevtic/video-turbo) spielt die Kursvideos in
der AWS Academy automatisch schneller ab und zeigt die echte Restzeit. Beide Erweiterungen teilen
sich Farben und Aufbau des Pop-ups.

## Lizenz und Marken

[MIT](LICENSE), Copyright (c) 2026 LeonJevtic. Kontakt: [leon@jevtic.dev](mailto:leon@jevtic.dev).

AWS, AWS Academy und Vocareum sind Marken ihrer jeweiligen Inhaber. Die Namen dienen hier nur zur
Beschreibung, wofür die Erweiterung gedacht ist. Lab-Alarm ist inoffiziell, nicht mit Amazon Web
Services (oder Vocareum) verbunden und verwendet keine ihrer Logos.
