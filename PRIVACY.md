# Datenschutz

Gilt für Lab-Alarm 1.0.0. [English version below](#english)

**Kurz:** Lab-Alarm sammelt keine Daten, schickt nichts ins Internet und speichert nur das
Nötigste lokal in deinem Firefox.

## Was gelesen wird

Das Content Script läuft nur auf Seiten unter `https://*.vocareum.com/*` und liest dort:

- die AWS-Anzeige des Learner Labs (`<i id="vmstatus">`): ihre Farbklasse und ihren Text aus
  `aria-label` oder `title`, zum Beispiel „AWS Status: Ready“,
- den Titel des AWS-Knopfs (`#vmBtn`, normalerweise „AWS“) für den Text der Benachrichtigung,
- bei einem Klick und bei Enter oder Leertaste nur, ob das Ziel der Knopf „Start Lab“ ist. Was du
  tippst, wird weder gelesen noch gespeichert.

Sonst nichts: keine Inhalte des Labs, keine Namen, keine Kurse, keine Zugangsdaten, keine anderen
Websites.

## Was gespeichert wird

| Speicher | Schlüssel | Inhalt | Gelöscht |
| --- | --- | --- | --- |
| `storage.local` | `enabled` | Ein/Aus-Schalter für Benachrichtigungen (`true` oder `false`) | beim Entfernen der Erweiterung |
| `storage.session` | `labs` | je offenem Lab-Tab: Zustand (`ready`, `starting`, `stopped` oder `unknown`), Text der Anzeige (höchstens 80 Zeichen), Name des Knopfs (höchstens 20 Zeichen), Frame-Nummer, Zeitpunkt der letzten Änderung | sobald der Tab geschlossen oder die Lab-Seite verlassen wird, spätestens beim Beenden von Firefox |
| `storage.session` | `lastReady` | Zeitpunkt und Tab-Nummer der letzten Benachrichtigung, damit mehrere Tabs nur eine Meldung auslösen und ein Klick auf die Meldung den richtigen Tab findet | beim Beenden von Firefox |
| `sessionStorage` der Lab-Seite | `lab-alarm:start-click` | Zeitpunkt des letzten Klicks auf „Start Lab“, damit ein Neuladen während des Starts nichts verliert | sobald die Anzeige grün ist; beim nächsten Laden der Seite, wenn es kein Neuladen war oder der Klick älter als 15 Minuten ist; spätestens beim Schließen des Tabs |

Der letzte Eintrag liegt im Speicher der Lab-Seite selbst, weil nur dieser ein Neuladen des Tabs
übersteht. Er enthält nur eine Uhrzeit.

## Was gesendet wird

Nichts. Die Erweiterung stellt keine Netzwerkanfragen, hat keine Analyse- oder Telemetrie-Funktion
und lädt keinen Code nach. Im Manifest steht deshalb `data_collection_permissions: none`. Die
Benachrichtigung zeigt Firefox über das Benachrichtigungssystem deines Betriebssystems an; ob es
Meldungen in einer Mitteilungszentrale aufbewahrt, entscheidet das Betriebssystem.

## Berechtigungen

| Berechtigung | Wofür |
| --- | --- |
| `notifications` | die Desktop-Benachrichtigung, wenn das Lab bereit ist, und die Test-Benachrichtigung aus dem Pop-up |
| `storage` | Ein/Aus-Schalter (`storage.local`) und Lab-Status (`storage.session`) |
| Websitezugriff auf `https://*.vocareum.com/*` | das Content Script, das die AWS-Anzeige liest und Klicks auf „Start Lab“ erkennt |

Zum Wechseln in den Lab-Tab nach einem Klick auf die Meldung oder den Status im Pop-up braucht die
Erweiterung keine weitere Berechtigung.

## Daten löschen

Erweiterung in `about:addons` entfernen: Damit ist auch der Ein/Aus-Schalter gelöscht. Alles in
`storage.session` verschwindet beim Beenden von Firefox, der Eintrag im `sessionStorage` spätestens
beim Schließen des Lab-Tabs.

## Kontakt

Fragen zum Datenschutz an leon@jevtic.dev.

---

## English

Applies to Lab-Alarm 1.0.0.

**In short:** Lab-Alarm collects no data, sends nothing to the internet and stores only what it
needs locally in your Firefox.

**What is read.** The content script runs only on pages under `https://*.vocareum.com/*`. It reads
the Learner Lab's AWS light (`<i id="vmstatus">`: its colour class and its `aria-label` or `title`
text, e.g. "AWS Status: Ready"), the title of the AWS button (`#vmBtn`, usually "AWS") for the
notification text, and, on a click or on Enter or Space, only whether the target is the
"Start Lab" button. Nothing you type is read or stored. Nothing else is read: no lab content, no
names, no courses, no credentials, no other websites.

**What is stored.**

| Storage | Key | Content | Removed |
| --- | --- | --- | --- |
| `storage.local` | `enabled` | the on/off switch for notifications | when the extension is removed |
| `storage.session` | `labs` | per open lab tab: state (`ready`, `starting`, `stopped` or `unknown`), text of the light (max. 80 characters), button name (max. 20 characters), frame number, time of the last change | when the tab is closed or navigates away from the lab page, at the latest when Firefox quits |
| `storage.session` | `lastReady` | time and tab number of the last notification, so that several tabs cause only one notification and a click on it finds the right tab | when Firefox quits |
| the lab page's `sessionStorage` | `lab-alarm:start-click` | time of the last "Start Lab" click, so that a reload during the start loses nothing | when the light is green; on the next page load if it was not a reload or the click is older than 15 minutes; at the latest when the tab is closed |

The last entry lives in the lab page's own storage because only that survives a reload of the tab.
It holds nothing but a time.

**What is sent.** Nothing. The extension makes no network requests, has no analytics or telemetry
and loads no remote code; the manifest declares `data_collection_permissions: none`. Firefox shows
the notification through your operating system's notification system, which decides whether it
keeps notifications in a notification centre.

**Permissions.** `notifications` for the desktop notification and the test notification,
`storage` for the on/off switch and the lab state, and site access to `https://*.vocareum.com/*`
for the content script. Switching to the lab tab needs no further permission.

**Deleting data.** Remove the extension in `about:addons`; this also deletes the on/off switch.
Everything in `storage.session` is gone when Firefox quits, the `sessionStorage` entry at the
latest when the lab tab is closed.

**Contact:** leon@jevtic.dev.
