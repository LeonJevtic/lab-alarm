# Sicherheit

## Sicherheitslücke melden

Bitte **kein öffentliches Issue** für Sicherheitsprobleme anlegen, sondern eine E-Mail an
leon@jevtic.dev mit dem Betreff „Security: lab-alarm“ schicken.

Hilfreich sind die Version von Lab-Alarm (unter `about:addons`), die Firefox-Version, das
Betriebssystem und die Schritte, mit denen sich das Problem nachstellen lässt. Bitte keine
Zugangsdaten und keine persönlichen Daten aus der AWS Academy mitschicken. Eine Antwort kommt
innerhalb von 7 Tagen. Behobene Probleme werden mit Namen erwähnt, außer du möchtest anonym bleiben.

## Unterstützte Versionen

Sicherheitskorrekturen gibt es nur für die jeweils neueste Version.

## Was die Erweiterung schützt

- **Wenig Rechte:** nur `notifications` und `storage`, dazu ein Content Script, das ausschließlich
  auf `https://*.vocareum.com/*` läuft. Keine `tabs`-Berechtigung, kein Zugriff auf andere Websites.
- **Keine Netzwerkanfragen und keine Datensammlung:** Die Laufzeitdateien enthalten weder `fetch`
  noch `XMLHttpRequest`, `WebSocket` oder `sendBeacon`. Ein Unit-Test prüft das.
- **Kein fremder oder nachgeladener Code:** keine Bibliotheken, kein `eval`, kein `innerHTML`,
  nichts minifiziert. Ausgeliefert wird der Quelltext aus diesem Repository.
- **Nur lesen:** Das Content Script liest die AWS-Anzeige und prüft bei Klicks und bei Enter oder
  Leertaste nur, ob das Ziel der Knopf „Start Lab“ ist. Eingaben werden weder gelesen noch
  gespeichert, und die Erweiterung klickt nie selbst etwas.
- **Geprüfte Nachrichten:** Die Hintergrundseite nimmt von Content Scripts nur bekannte Zustände an
  und kürzt Texte. Den Lab-Status abfragen und Test-Benachrichtigungen auslösen dürfen nur Seiten
  der Erweiterung selbst (das Pop-up), keine Websites.
- **Test-Code bleibt draußen:** Der Test-Hook der End-to-End-Tests kommt nur in eine Testkopie und
  nie ins Paket. Die CI prüft den Inhalt des Pakets.

Details stehen in [docs/ARCHITEKTUR.md](docs/ARCHITEKTUR.md#sicherheit) und [PRIVACY.md](PRIVACY.md).

---

**English:** please report security issues by e-mail to leon@jevtic.dev (subject "Security:
lab-alarm"), not as a public issue. You will get an answer within 7 days. Only the latest version
receives security fixes.
