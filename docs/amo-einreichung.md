# Einreichung bei addons.mozilla.org: Lab-Alarm 1.0.0

Alles zum Kopieren für <https://addons.mozilla.org/developers/> → **Submit a New Add-on**.
Stand: 20.11.2026, geprüft mit Firefox 160 und `web-ext lint` 10.

---

## 1. Vertrieb und Upload

**Vorher:** AMO unten auf der Seite auf **Deutsch** umstellen. Das Manifest hat kein
`default_locale`, und so werden die deutschen Texte als Standardsprache gespeichert. Falls AMO
später nach der Standardsprache (*Default Locale*) fragt: **Deutsch**.

| Formularfeld | Eintrag |
| --- | --- |
| How to Distribute this Version | **On this site** |
| Datei | `web-ext-artifacts/lab-alarm-1.0.0.zip` aus `npm run build` (16 449 Bytes, SHA-256 `f2a3b89b1dec3cb5b5e5c66eb33f967c20a4187b830bd74b1eecd5b10ea8e39d`) |
| Compatibility | nur **Firefox** ankreuzen, **Firefox for Android** nicht |

Größe und Prüfsumme gelten für die eingereichte Datei. Ein neuer Build enthält dieselben Dateien
mit gleichem Inhalt (gleiche Größen und CRC-32), hat aber eine andere SHA-256, weil die ZIP die
Zeitstempel der Dateien speichert.

**Erwartetes Ergebnis der Validierung:** bestanden mit 0 Fehlern und 0 Warnungen. `web-ext lint` 10
(mit dem addons-linter, den auch AMO verwendet) meldet lokal 0 errors, 0 warnings, 0 notices.

Gut zu wissen:

- Die Version `1.0.0` lässt sich nach dem Upload nie wieder verwenden. Jede neue ZIP braucht eine
  höhere `version` in `manifest.json`.
- Die ID `lab-alarm@jevtic.dev` ist danach dauerhaft an das AMO-Konto des Entwicklers gebunden.
- `gecko_android` ist absichtlich nicht im Manifest. Sonst würde AMO das Add-on fest als
  Android-kompatibel markieren.

## 2. „Do you need to submit source code?“

**No.**

Begründung: Alle Dateien in der ZIP sind von Hand geschriebenes, nicht minifiziertes und nicht
transpiliertes JavaScript, HTML und CSS. Es gibt keinen Build-Schritt außer dem Verpacken mit
`web-ext build`, keine Bundler, keine Bibliotheken und keinen generierten Code. `icons/icon-128.png`
ist aus `icons/icon.svg` gerendert, das ebenfalls in der ZIP liegt.

## 3. Describe Add-on

| Feld | Eintrag |
| --- | --- |
| Name | `Lab-Alarm für AWS Academy` |
| Add-on URL (Slug) | `lab-alarm` (vergeben an diese Erweiterung) |
| This add-on is experimental | **Nein** (nicht ankreuzen) |
| This add-on requires payment, non-free services or software, or additional hardware | **Nein** (nicht ankreuzen). Die Erweiterung braucht nur einen AWS-Academy-Kurszugang, den Schulen kostenlos vergeben. |
| Categories (bis zu 3) | **Hinweise und Benachrichtigungen** (englisch: *Alerts & Updates*). Sonst keine; die übrigen Kategorien passen nicht. |
| Support email | `leon@jevtic.dev` |
| Support website | `https://github.com/LeonJevtic/lab-alarm/issues` (bei der Einreichung von 1.0.0 stand hier noch `https://jevtic.dev`; änderbar unter **Manage Listing → Edit Product Page**) |
| License | **MIT License** |
| This add-on has a privacy policy | **Nein** (nicht ankreuzen), siehe unten |

### Summary (201 von 250 Zeichen)

```text
Schickt eine Desktop-Benachrichtigung, sobald dein Learner Lab in der AWS Academy bereit ist. Der Lab-Tab darf im Hintergrund liegen. Inoffiziell, nicht mit Amazon Web Services oder Vocareum verbunden.
```

### Description

```markdown
Start Lab drücken und weiterarbeiten: Lab-Alarm schickt dir eine Desktop-Benachrichtigung, sobald die AWS-Anzeige in deinem AWS Academy Learner Lab grün ist. Der Lab-Tab muss offen sein, darf aber im Hintergrund liegen.

**Inoffiziell:** Lab-Alarm ist ein privates Projekt und nicht mit Amazon Web Services, AWS Academy oder Vocareum verbunden.

**Funktionen**

- Desktop-Benachrichtigung, sobald das Lab bereit ist, mit der Dauer des Starts, wenn sie bekannt ist. Ein Klick darauf holt den Lab-Tab nach vorne.
- Keine Meldung, wenn du eine Seite mit bereits laufendem Lab öffnest oder neu lädst.
- Eine Meldung pro Start, auch wenn das Lab in mehreren Tabs offen ist.
- Symbol in der Symbolleiste: „…“, während das Lab startet, „✓“, wenn es bereit ist.
- Pop-up mit Status, Ein/Aus-Schalter und Test-Benachrichtigung.

**So funktioniert es**

Lab-Alarm liest auf Seiten unter vocareum.com die AWS-Statusanzeige des Labs und erkennt Klicks auf „Start Lab“. Die Erweiterung klickt nie selbst etwas und schickt keine Anfragen an Vocareum oder AWS.

**Datenschutz**

Lab-Alarm sammelt keine Daten und sendet nichts ins Internet. Lokal im Browser gespeichert werden nur: der Ein/Aus-Schalter, der aktuelle Lab-Status, der Zeitpunkt der letzten Meldung und der Zeitpunkt des letzten Klicks auf „Start Lab“.

**Hinweise**

- Kommt beim Test keine Meldung, Firefox in den Benachrichtigungseinstellungen des Betriebssystems erlauben (Windows: Einstellungen → System → Benachrichtigungen) und „Nicht stören“ ausschalten.
- Die Oberfläche ist auf Deutsch.

Amazon Web Services, AWS, AWS Academy und Vocareum sind Marken ihrer jeweiligen Inhaber. Die Namen dienen nur der Beschreibung, wofür die Erweiterung gedacht ist.
```

### Warum keine Privacy Policy

Im Code geprüft: In den Laufzeitdateien gibt es weder `fetch`, `XMLHttpRequest`, `WebSocket` noch
`sendBeacon`, und die einzige URL ist das Match-Pattern `https://*.vocareum.com/*`. Gespeichert wird nur:

- `storage.local`: der Ein/Aus-Schalter,
- `storage.session`: Lab-Status je Tab und Zeitpunkt der letzten Meldung, gelöscht beim Schließen von Firefox,
- das `sessionStorage` der Lab-Seite: der Zeitpunkt des letzten Start-Lab-Klicks, gelöscht, sobald das Lab grün ist.

Nichts davon verlässt das Gerät. Das Manifest erklärt das mit
`data_collection_permissions: { "required": ["none"] }`.

## 4. Notes to Reviewer (höchstens 3000 Zeichen)

```text
What it does
Shows a desktop notification when the AWS Academy Learner Lab (Vocareum workbench, https://*.vocareum.com) is ready. The content script (all frames, document_idle):
- reads the status light <i id="vmstatus" class="led led-…"> (colour class, aria-label/title as fallback; led-green = ready) and the title of #vmBtn ("AWS");
- uses capture-phase click/keydown listeners only to check whether the target is the "Start Lab" button (id launchclabsbtn or text "Start Lab"; keydown: Enter/Space only). Nothing typed is read or stored;
- keeps the time of a "Start Lab" click in the page's sessionStorage (key lab-alarm:start-click), used only after a reload and removed when the light turns green;
- never clicks anything and makes no network requests.
A start counts when "Start Lab" was clicked or the light was not green for at least 15 s, so opening or reloading a page with a running lab gives no notification. At most one notification per 60 s. Badge: "…" while starting, "✓" when ready. UI in German.

No test account
Learner Lab access needs an AWS Academy course account issued by an educational institution; the developer's account cannot be shared.

Test without an account (Firefox 142+, about 1 minute)
1. In the popup, click "Test-Benachrichtigung senden" once to make sure OS notifications for Firefox are allowed.
2. Open https://www.vocareum.com/ (public page, same content-script match).
3. Open the Web Console (Ctrl+Shift+K); type "allow pasting" if asked.
4. Paste this snippet (it only changes your local copy of the page):

document.body.insertAdjacentHTML('afterbegin', '<p id="lab-alarm-test">AWS <i id="vmstatus" class="led led-red"></i> <button id="launchclabsbtn">Start Lab</button></p>');
document.getElementById('launchclabsbtn').click();
setTimeout(() => { document.getElementById('vmstatus').className = 'led led-yellow'; }, 1000);
setTimeout(() => { document.getElementById('vmstatus').className = 'led led-green'; }, 6000);

5. The badge shows "…", then "✓". About 6 s later a notification "Dein Lab ist bereit" appears ("Der Start hat 6 s gedauert"); clicking it focuses the tab. Switching tabs meanwhile is fine.
6. To repeat: reload the page and wait 60 s after the previous notification.

Code
No remote code, eval, innerHTML, minification, bundler or third-party libraries; all files are hand-written source as shipped. Permissions: notifications, storage (on/off switch, lab state, time of the last notification). Host access only via the content-script match. No data collected (data_collection_permissions: none). Unit and Firefox end-to-end tests exist but are not part of the package.
```

## 5. Release Notes für 1.0.0

```text
Erste Version: Desktop-Benachrichtigung, sobald dein Learner Lab in der AWS Academy bereit ist, auch wenn der Lab-Tab im Hintergrund liegt. Symbol in der Symbolleiste mit „…“ beim Start und „✓“, wenn das Lab bereit ist. Pop-up mit Status, Ein/Aus-Schalter und Test-Benachrichtigung. Sammelt keine Daten.
```

## 6. Manage Listing: Icon und Screenshots

### Icon

Unter **Manage Listing → Edit Product Page → Icon** die Option **Custom Icon** wählen und
`icons/icon-128.png` aus dem Repository hochladen.

Grund: Das Manifest nennt nur SVG-Icons (`icons/icon.svg`), und die übernimmt AMO nicht als
Store-Icon. Ohne eigenes Icon zeigt die Seite das Standard-Puzzleteil.

Die Datei ist geprüft: 128×128 PNG mit Alphakanal, alle vier Ecken voll transparent (abgerundete
Kachel), byte-identisch mit der PNG in der ZIP.

### Screenshots

Ordner `docs/images/`, je 1280×800 PNG. In dieser Reihenfolge hochladen:

| Nr. | Datei | Bildunterschrift |
| --- | --- | --- |
| 1 | `1-start-lab.png` | Start Lab drücken und weiterarbeiten: Symbol („…“) und Pop-up zeigen, dass das Lab startet. |
| 2 | `2-benachrichtigung.png` | Desktop-Benachrichtigung, sobald die AWS-Anzeige grün ist. Ein Klick bringt dich zurück zum Lab. |
| 3 | `3-popup.png` | Pop-up mit Status, Ein/Aus-Schalter und Test-Benachrichtigung. |

Die Lab-Seite in Bild 1 ist eine vereinfachte, markenfreie Nachbildung, kein Bildschirmfoto der echten
Seite. Das Pop-up in Bild 1 und 3 ist die echte Oberfläche der Erweiterung, die Benachrichtigung in
Bild 2 zeigt genau den Text, den die Erweiterung schickt. Die Bilder lassen sich mit
`python docs/screenshots/render.py` neu erzeugen; das Skript schreibt nach `docs/images/`.
