# Architektur

Lab-Alarm ist eine Firefox-Erweiterung mit Manifest V3 und ohne Abhängigkeiten. Ein Content Script
beobachtet die AWS-Anzeige im Learner Lab, eine Hintergrundseite zeigt die Benachrichtigung und das
Symbol, ein Pop-up zeigt den Status. Alle Dateien sind von Hand geschriebener Quelltext und werden
genau so ausgeliefert.

## Komponenten

| Datei | Läuft in | Aufgabe |
| --- | --- | --- |
| `manifest.json` | – | Berechtigungen (`notifications`, `storage`), Content Script für `https://*.vocareum.com/*` in allen Frames, Hintergrundseite, Pop-up, Gecko-ID, Mindestversion Firefox 142, `data_collection_permissions: none` |
| `common.js` | Content Script, Hintergrundseite, Pop-up | das Objekt `AWSLAB`: Zustände und ihre Texte, `classify()` (Anzeige lesen), `createDetector()` (Start erkennen), `formatDuration()`, Einstellungen laden; in Node.js als Modul für die Unit-Tests |
| `content.js` | jedem Frame von Seiten unter `vocareum.com` | liest `#vmstatus`, beobachtet Änderungen mit einem `MutationObserver`, erkennt Klicks auf „Start Lab“, merkt sich den Klick über ein Neuladen hinweg, meldet Zustandswechsel an die Hintergrundseite |
| `background.js` | Hintergrundseite (Event Page, kann jederzeit entladen werden) | Lab-Status je Tab in `storage.session`, Symbol und Tooltip, Benachrichtigung mit Sperrzeit, Klick auf die Benachrichtigung, Antworten für das Pop-up |
| `popup/` | Pop-up der Symbolleiste | Status des wichtigsten Lab-Tabs, Ein/Aus-Schalter, Test-Benachrichtigung, Klick auf den Status wechselt zum Lab-Tab |
| `icons/` | – | `icon.svg` für Erweiterung und Symbolleiste, `icon-128.png` für Benachrichtigungen und den Store |

Frames ohne AWS-Anzeige (zum Beispiel die Anleitung des Labs) finden kein `#vmstatus`, melden
nichts und bleiben untätig.

## Nachrichtenfluss

```mermaid
sequenceDiagram
  autonumber
  actor U as Nutzer
  participant L as Lab-Seite
  participant C as content.js + common.js
  participant B as background.js
  participant F as Firefox und Betriebssystem
  U->>L: Klick auf Start Lab
  L-->>C: click-Ereignis (Capture-Phase)
  C->>C: startClicked(), Zeitpunkt in sessionStorage
  L-->>C: Anzeige wird gelb (MutationObserver)
  C->>B: lab-state starting
  B->>B: labs in storage.session
  B->>F: Symbol „…“
  Note over L,C: Minuten später, der Tab liegt im Hintergrund
  L-->>C: Anzeige wird grün
  C->>C: Detector meldet ready, Dauer ab dem Klick
  C->>B: lab-state ready mit ready true und durationMs
  B->>B: Schalter an? Letzte Meldung über 60 s her?
  B->>F: Symbol „✓“ und notifications.create
  U->>F: Klick auf die Meldung
  F->>B: notifications.onClicked
  B->>F: tabs.update und windows.update holen den Lab-Tab nach vorne
```

Alle Nachrichten im Überblick:

| Nachricht | Von → an | Inhalt | Antwort |
| --- | --- | --- | --- |
| `lab-state` | Content Script → Hintergrundseite | `state`, `label`, `service`, `ready`, `durationMs` | – |
| `lab-gone` | Content Script → Hintergrundseite (bei `pagehide`) | – | – |
| `ping` | Hintergrundseite → Content Script (`tabs.sendMessage` an den gemeldeten Frame) | – | aktueller `state` und `label`, oder nichts, wenn keine Anzeige mehr da ist |
| `get-labs` | Pop-up → Hintergrundseite | – | alle Lab-Tabs, nachdem jeder per `ping` bestätigt hat |
| `test-notification` | Pop-up → Hintergrundseite | – | – |

`get-labs` und `test-notification` beantwortet die Hintergrundseite nur für Seiten der Erweiterung
selbst (Absender ohne Tab, URL unter `moz-extension://…`), nie für Content Scripts.

## Erkennung

`classify()` liest die Anzeige `<i id="vmstatus" class="led led-green" aria-label="AWS Status: Ready">`:

- Die Farbklasse entscheidet: `led-green` ist bereit, `led-yellow`, `led-orange` und `led-amber`
  heißen „startet“, `led-red`, `led-grey`, `led-gray` und `led-off` heißen „gestoppt“.
- Nur ohne bekannte Farbklasse zählt der Text nach dem Doppelpunkt aus `aria-label` oder `title`
  („Ready“, „In Creation“, „Stopped“ …).
- Alles andere ist „unbekannt“ und zählt wie jede andere Farbe als „noch nicht bereit“.

`createDetector()` macht aus der Folge der Zustände genau ein Ereignis „Start fertig“ pro Start.
Die Funktion bekommt die Zeit als Argument und hat keine Timer, deshalb lässt sie sich in den
Unit-Tests mit festen Zeitpunkten prüfen.

```mermaid
flowchart TD
  G["Anzeige wird grün"] --> E{"Erster Blick<br>auf die Anzeige?"}
  E -- ja --> N1["Keine Meldung:<br>das Lab lief schon"]
  E -- nein --> K{"Start Lab geklickt?<br>höchstens 2 min vor oder während<br>der nicht grünen Phase,<br>oder vor einem Neuladen"}
  K -- ja --> M1["Start erkannt,<br>Dauer ab dem Klick"]
  K -- nein --> T{"Mindestens 15 s<br>nicht grün?"}
  T -- ja --> M2["Start erkannt,<br>Dauer ab dem ersten Gelb,<br>falls die Seite es gesehen hat"]
  T -- nein --> N2["Keine Meldung:<br>nur ein Flackern"]
  M1 --> H{"Hintergrundseite:<br>Schalter an und letzte Meldung<br>über 60 s her?"}
  M2 --> H
  H -- ja --> B["Desktop-Benachrichtigung"]
  H -- nein --> N3["Nur Status und Symbol"]
```

**Start Lab erkennen:** Listener für `click` und `keydown` (nur Enter und Leertaste) in der
Capture-Phase prüfen, ob das Ziel der Knopf „Start Lab“ ist: die ID `launchclabsbtn` oder ein
Knopf, Link, Element mit `role="button"` oder `onclick` mit genau dem Text „Start Lab“. Mehr wird
aus den Ereignissen nicht gelesen.

**Neuladen während des Starts:** Ein Klick auf ein nicht grünes Lab landet zusätzlich im
`sessionStorage` der Seite (`lab-alarm:start-click`). Nach einem Neuladen (Navigationstyp `reload`)
übernimmt der neue Detector diesen Klick, wenn er höchstens 15 Minuten alt ist; er gilt dann für die
erste nicht grüne Phase. Kommt die Seite anders zustande (Link, Zurück-Taste, duplizierter Tab),
wird der Eintrag verworfen. Sobald die Anzeige grün ist, wird er gelöscht.

**Mehrere Tabs:** Jeder Lab-Tab erkennt seinen Start selbst. Die Hintergrundseite zeigt nach einer
Meldung 60 Sekunden lang keine weitere an, so gibt es pro Start eine Meldung.

**Zurück aus dem Cache:** Stellt Firefox die Seite aus dem Back/Forward-Cache wieder her
(`pageshow` mit `persisted`), beginnt ein neuer Detector, weil die alten Zeitpunkte nichts mehr
bedeuten.

## Zustand und Speicher

| Speicher | Schlüssel | Wer schreibt | Inhalt |
| --- | --- | --- | --- |
| `storage.local` | `enabled` | Pop-up | Ein/Aus-Schalter, Standard `true` |
| `storage.session` | `labs` | Hintergrundseite | je Tab-ID: `state`, `label` (höchstens 80 Zeichen), `service` (höchstens 20 Zeichen), `frameId`, `at` |
| `storage.session` | `lastReady` | Hintergrundseite | `at` und `tabId` der letzten Meldung |
| `sessionStorage` der Lab-Seite | `lab-alarm:start-click` | Content Script | Zeitpunkt des letzten Klicks auf „Start Lab“ |

Die Hintergrundseite ist eine Event Page und kann jederzeit entladen werden. Deshalb liegt der
Lab-Status in `storage.session` statt in Variablen. Jeder Lesen-Ändern-Schreiben-Vorgang läuft
über eine Warteschlange (`serial()`), damit sich gleichzeitig eintreffende Nachrichten nicht
gegenseitig überschreiben. Das Symbol fasst alle Tabs zusammen: „bereit“ vor „startet“ vor
„gestoppt“. Das Pop-up zeigt sofort den gespeicherten Stand und lässt die Hintergrundseite danach
jeden Tab per `ping` bestätigen; geschlossene oder verwaiste Einträge fallen dabei heraus.

## Sicherheit

- **Minimale Rechte:** `notifications` und `storage`, keine `host_permissions`. Der Websitezugriff
  ergibt sich nur aus dem Content Script für `https://*.vocareum.com/*`. Zum Wechseln in den
  Lab-Tab reichen `tabs.update` und `windows.update`, die keine Berechtigung brauchen.
- **Keine Netzwerkanfragen, kein nachgeladener Code:** kein `fetch`, kein `eval`, keine
  Bibliotheken. Texte kommen nur über `textContent` ins Pop-up. Ein Unit-Test sucht in den
  Laufzeitdateien nach Netzwerk-APIs, `eval` und `innerHTML`.
- **Nachrichten von Websites gelten als nicht vertrauenswürdig:** Die Hintergrundseite nimmt nur
  bekannte Zustände an (sonst `unknown`), kürzt `label` und `service` und zeigt nur eine Meldung,
  wenn `ready === true` und der Zustand wirklich `ready` ist.
- **Nur lesen:** Die Erweiterung klickt nie selbst etwas und verändert die Lab-Seite nicht. Ihr
  einziger Eintrag dort ist der Zeitpunkt im `sessionStorage`.

## Entscheidungen

| Entscheidung | Warum |
| --- | --- |
| `MutationObserver` statt Abfragen in Intervallen | meldet jede Änderung der Anzeige sofort und läuft in Hintergrund-Tabs weiter, wo Firefox Timer drosselt und `requestAnimationFrame` gar nicht läuft |
| Farbklasse vor Text | die Klasse steuert die Farbe der Anzeige und ist damit das verlässlichste Signal; der Text ist nur Rückfallebene |
| Start nur nach Klick oder 15 s nicht grün | beim Laden zeigt die Anzeige kurz Rot oder Gelb, bevor der echte Status kommt; jeder Wechsel auf Grün wäre sonst ein Fehlalarm |
| Klick im `sessionStorage` der Seite | gehört zu genau diesem Tab, übersteht ein Neuladen und verschwindet mit dem Tab; über den Navigationstyp lässt sich ein Neuladen von anderen Wegen auf die Seite unterscheiden |
| Lab-Status in `storage.session` | die Event Page kann jederzeit entladen werden; `storage.session` überlebt das, wird beim Beenden von Firefox aber gelöscht |
| Sperrzeit von 60 s über alle Tabs | mehrere Tabs mit demselben Lab sollen eine Meldung ergeben, nicht mehrere |
| Content Script in allen Frames | die Lab-Oberfläche kann in einem Frame liegen; Frames ohne Anzeige bleiben untätig |
| Keine Abhängigkeiten, kein Build-Schritt | nichts zu aktualisieren, keine Lieferkette, und Mozilla prüft genau den Code, der im Repository steht |
| SVG-Symbol plus PNG | Firefox zeichnet das SVG scharf in jeder Größe; Benachrichtigungen und das Store-Symbol bekommen das Rasterbild `icon-128.png` |
| Oberfläche nur auf Deutsch, Texte im Code | die Oberfläche hat nur wenige Texte; deshalb kein `default_locale` und keine `_locales` |

## Tests

| Ebene | Werkzeug | Was |
| --- | --- | --- |
| Unit | `node --test test/unit.test.js` | `classify()`, alle Pfade von `createDetector()` mit festen Zeitpunkten, `formatDuration()`, `background.js` in einem `vm`-Kontext mit nachgebauter Browser-API (Symbol, Benachrichtigung, Sperrzeit, Ein/Aus, Klick auf die Meldung, Tabs vergessen, `get-labs` mit `ping`, Absenderprüfung), dazu Manifest und Laufzeitdateien gegen die Versprechen in README und PRIVACY.md |
| End-to-End | `python test/e2e/run_e2e.py` (Selenium, Firefox headless) | Szenarien A bis J gegen eine nachgebaute Lab-Seite, jedes in einem frischen Firefox-Profil |
| Pop-up | `python test/e2e/popup_shots.py` | das echte Pop-up mit nachgebauter Browser-API in allen Zuständen, hell und dunkel: Titel, Schalter, Test-Knopf, Klick auf den Status, kein seitliches Überlaufen, Screenshots |
| Paket | `web-ext lint`, `web-ext build` | `web-ext lint` nutzt den addons-linter, den auch addons.mozilla.org verwendet; die CI prüft, dass die ZIP nur die Erweiterung und `LICENSE` enthält |

**Hängender Browser:** Hängt oder stürzt der Browser in einem Szenario ab (WebDriver-Fehler oder ein Aufruf, der in die Zeitgrenze läuft), läuft das Szenario genau einmal mit frischem Profil neu. So wird ein langsamer CI-Runner nicht zum roten Build; eine fehlgeschlagene Prüfung wird dagegen nie wiederholt.

**Testkopie für die End-to-End-Tests:** `run_e2e.py` kopiert die Erweiterung ohne `LICENSE` und
die übrigen Repository-Dateien nach `test/e2e/build/ext/` und ändert dort nur das: Das Content
Script passt zusätzlich auf `http://127.0.0.1`, wo ein kleiner Python-Server die nachgebaute
Lab-Seite (`test/e2e/mock/`) ausliefert, und `test-config.js` (Adresse des Testservers) sowie
`test-hook.js` laufen vor `background.js`. Der Hook meldet jede Benachrichtigung mit ihren
Optionen, jede Nachricht der Content Scripts und den Text des Symbols per POST an den Testserver.
Im Paket sind weder Hook noch `test-config.js` noch Testserver.

| Szenario | Prüft |
| --- | --- |
| A | echter Start mit Lab-Tab im Hintergrund: genau eine Meldung mit Text, Dauer und Symbol, nur der Frame mit der Anzeige meldet, Symbol „✓“, Schließen des Tabs leert das Symbol |
| B | Neuladen bei laufendem Lab (kurz Rot, dann Grün): keine Meldung |
| C | Anzeige wird komplett neu gerendert: Meldung trotzdem |
| D | kein Klick gesehen, lange Rot: Meldung ohne erfundene Dauer |
| E | zwei Lab-Tabs: beide erkennen den Start, aber nur eine Meldung |
| F | kurz Gelb ohne Klick: keine Meldung |
| G | „Start Lab“ als `<span role="button">`, nur per Tastatur ausgelöst: Meldung |
| H | Neuladen mitten im Start: Meldung, Dauer ab dem ursprünglichen Klick, gespeicherter Klick danach gelöscht |
| I | Klick auf „Start Lab“ bei grünem Lab, dann Neuladen: keine Meldung |
| J | erneutes Öffnen über einen Link statt Neuladen: gespeicherter Klick verworfen, keine Meldung |

**CI unter Linux:** GitHub Actions führt alle Tests auf `ubuntu-latest` aus, die Firefox-Tests
headless. Der Runner hat keinen Benachrichtigungsdienst, deshalb prüfen die Tests die Argumente von
`notifications.create` und nicht eine sichtbare Meldung. Firefox löst `notifications.create` auch
ohne Benachrichtigungsdienst auf: Den Fehler des Systemdienstes fängt Firefox intern ab und schließt
die Meldung gleich wieder. Eine Ablehnung bedeutet also, dass die Optionen ungültig sind, und ist
auf jedem System ein Fehler.

**Ohne Learner Lab ausprobieren:** Auf der öffentlichen Seite <https://www.vocareum.com/> greift
dasselbe Content Script. Ein kurzes Snippet in der Web-Konsole baut dort eine Anzeige und einen
Start-Lab-Knopf nach und schaltet die Farbe um; es steht in Abschnitt 4 von
[amo-einreichung.md](amo-einreichung.md).
