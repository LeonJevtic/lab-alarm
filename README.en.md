<div align="center">

<img src="icons/icon-128.png" alt="Lab-Alarm icon: a bell with a dot" width="96">

# Lab-Alarm for AWS Academy

**Press Start Lab and keep working: Firefox lets you know as soon as your Learner Lab is ready.**

[![CI](https://github.com/LeonJevtic/lab-alarm/actions/workflows/ci.yml/badge.svg)](https://github.com/LeonJevtic/lab-alarm/actions/workflows/ci.yml)
[![Version 1.0.0](https://img.shields.io/badge/version-1.0.0-4d7c0f)](CHANGELOG.md)
[![Firefox 142+](https://img.shields.io/badge/Firefox-142%2B-ff7139)](#installation)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)
[![Data collection: none](https://img.shields.io/badge/data%20collection-none-2ea44f)](PRIVACY.md)

[Installation](#installation) · [Usage](#usage) · [How it works](#how-it-works) · [Privacy](#privacy-and-permissions) · [Contributing](CONTRIBUTING.md#english) · [Deutsche Version](README.md)

</div>

> [!NOTE]
> **Unofficial, not affiliated with Amazon Web Services (or Vocareum).** Lab-Alarm is a personal
> open-source project and is neither reviewed nor endorsed by Amazon Web Services, AWS Academy or
> Vocareum. (German: *Inoffiziell, nicht mit Amazon Web Services (oder Vocareum) verbunden.*)

<p align="center"><img src="docs/images/1-start-lab.png" width="100%" alt="Start Lab has been pressed: the toolbar icon shows “…” and the popup says the lab is starting. The lab page is a simplified reconstruction."></p>

<table>
  <tr>
    <td width="50%"><img src="docs/images/2-benachrichtigung.png" alt="Desktop notification saying the lab is ready, with the start-up time; the toolbar icon shows “✓”"></td>
    <td width="50%"><img src="docs/images/3-popup.png" alt="Popup showing “Lab bereit” (lab ready), the on/off switch and the test notification button"></td>
  </tr>
  <tr>
    <td align="center"><sub>Green in the lab, a notification on the desktop</sub></td>
    <td align="center"><sub>Status and test in the popup</sub></td>
  </tr>
</table>

The extension's interface is in German.

## What it does

After **Start Lab**, the AWS Academy Learner Lab often takes a few minutes until the AWS light in
the lab interface (Vocareum) turns from yellow to green. Instead of checking the tab again and
again, leave it in the background and keep working. Lab-Alarm watches the light and sends a desktop
notification as soon as the lab is ready.

## Features

- **Desktop notification** as soon as the AWS light is green, with the start-up time when it is
  known ("Der Start hat 2 min 41 s gedauert.", the start took 2 min 41 s). Clicking it brings the
  lab tab to the front.
- **Works in the background:** the lab tab has to be open but may sit behind other tabs.
- **No false alarm** when you open or reload a page whose lab is already running.
- **Reloading during the start** is fine: the Start Lab click is kept and the duration stays right.
- **One notification per start**, even with the lab open in several tabs.
- **Toolbar badge:** "…" while the lab starts, "✓" when it is ready.
- **Popup** with the current status, an on/off switch and a test notification, light and dark.
- **Private:** no data collection, no network requests, only two permissions plus access to a
  single website.

## Installation

### From addons.mozilla.org

Lab-Alarm has been submitted to addons.mozilla.org:
**<https://addons.mozilla.org/firefox/addon/lab-alarm/>**

> [!IMPORTANT]
> The listing goes live once Mozilla has reviewed the extension. Until then, use the temporary
> installation below.

Requires Firefox 142 or newer on the desktop. Firefox for Android is not supported.

### Temporary, to try it out

1. Clone this repository or download it via **Code → Download ZIP** and unpack it.
2. Open `about:debugging#/runtime/this-firefox` in Firefox.
3. Click **Load Temporary Add-on…** and select `manifest.json` from the repository.

Firefox removes temporary add-ons when it quits.

### Signing it yourself

Release versions of Firefox only permanently install extensions that Mozilla has signed. The ID in
`manifest.json` (`lab-alarm@jevtic.dev`) belongs to the addons.mozilla.org listing, so set your own
ID in `browser_specific_settings.gecko.id` first, e.g. `lab-alarm@example.org`.

1. Build the package: `npm run build` creates `web-ext-artifacts/lab-alarm-<version>.zip`.
2. Sign in at <https://addons.mozilla.org/developers/>, choose **Submit a New Add-on** and
   **On your own** as the distribution.
3. Upload the ZIP file and drag the signed `.xpi` into a Firefox window.

## Usage

1. Open the Learner Lab in AWS Academy.
2. In the popup, press **Test-Benachrichtigung senden** (send test notification) once. This shows
   right away whether your operating system displays notifications from Firefox.
3. Press **Start Lab** and leave the tab in the background. As soon as the AWS light turns green,
   the notification "Dein Lab ist bereit" (your lab is ready) appears.

<p align="center"><img src="docs/images/popup.png" width="560" alt="The popup in light mode showing the lab as ready and in dark mode showing it as starting"></p>

| Popup shows | Meaning |
| --- | --- |
| Lab startet … | The AWS light is yellow. The notification comes when it turns green. |
| Lab bereit | The AWS light is green. Clicking the status switches to the lab tab. |
| Lab gestoppt | The AWS light is red or grey. After **Start Lab** the extension reports back. |
| Status unbekannt | The light has a colour Lab-Alarm does not know. |
| Kein Learner Lab offen | No tab has a lab page with an AWS light open. |

The switch in the top right turns notifications off. Status and badge keep working, only the
notification is skipped.

## How it works

```mermaid
flowchart LR
  L["Lab page on vocareum.com<br>AWS light and Start Lab"] -- "changes, clicks" --> C["content.js + common.js<br>detects a finished start"]
  C -- "lab-state" --> B["background.js<br>lab state per tab"]
  B --> N["Desktop notification<br>Dein Lab ist bereit"]
  B --> S["Toolbar badge<br>… or ✓"]
  P["Popup"] -- "get-labs, test-notification" --> B
```

A content script reads the AWS light of the lab on pages under `vocareum.com`
(`<i id="vmstatus" class="led led-green">`, green means ready) and notices clicks on **Start Lab**.
A `MutationObserver` reports every change, in background tabs too. A notification is sent when the
light turns green and before that

- **Start Lab** was clicked (even if the tab was reloaded in between), or
- the light was not green for at least 15 seconds.

A short flicker while the page loads therefore triggers nothing. Lab-Alarm never clicks anything
itself and sends no requests to Vocareum, AWS or anywhere else. Components, message flow and design
decisions are described in [docs/ARCHITEKTUR.md](docs/ARCHITEKTUR.md) (German).

## Privacy and permissions

Lab-Alarm collects **no data** and sends nothing to the internet. The manifest declares this to
Firefox as well (`data_collection_permissions: none`). The only things stored locally are:

| Where | What | How long |
| --- | --- | --- |
| `storage.local` | the on/off switch for notifications | until the extension is removed |
| `storage.session` | the lab state of each open lab tab and the time of the last notification | until Firefox quits |
| the lab page's `sessionStorage` (`lab-alarm:start-click`) | the time of the last **Start Lab** click | until the light is green, at the latest until the tab is closed |

| Permission | Used for |
| --- | --- |
| `notifications` | the desktop notification when the lab is ready, and the test notification |
| `storage` | the on/off switch and the lab state (see above) |
| Site access to `https://*.vocareum.com/*` (content script) | reading the AWS light and noticing clicks on **Start Lab** |

Nothing else is needed: no `tabs` permission, no access to other websites, no history. All details
are in [PRIVACY.md](PRIVACY.md#english).

## Troubleshooting

- **The test notification does not appear:** allow notifications for Firefox in your operating
  system and turn off *Do not disturb* or focus mode. Windows: *Settings → System →
  Notifications*, macOS: *System Settings → Notifications → Firefox*.
- **The popup says "Kein Learner Lab offen" (no lab open):** reload the lab tab. Tabs that were
  already open when the extension was installed or updated are only detected reliably after you
  reload them. In `about:addons`, the permissions of Lab-Alarm must allow access to vocareum.com.
- **No notification although the lab turned green:** is the switch in the popup on? If the lab was
  already green when the page was opened, no notification is sent on purpose. After a notification,
  Lab-Alarm stays quiet for 60 seconds so that several lab tabs only cause one notification.
- **The icon is missing from the toolbar:** pin it via the Firefox puzzle icon.

If Vocareum changes the page and detection stops working, an
[issue](https://github.com/LeonJevtic/lab-alarm/issues/new/choose) with the HTML of the AWS light
(right-click the light → *Inspect*) helps. Please copy only that one element and no personal data.

## Development

The extension itself has no dependencies and no build step: every file is hand-written JavaScript,
HTML and CSS and ships as it is.

**Requirements**

- [Node.js](https://nodejs.org/) 22 or newer for the unit tests. For linting and packaging, `npx`
  fetches Mozilla's `web-ext` 10.8.0; nothing else is installed.
- Firefox 142 or newer and Python 3 with [Selenium](https://pypi.org/project/selenium/) for the
  Firefox tests, easiest in a virtual environment: `python -m venv .venv`, activate it,
  `pip install -r test/e2e/requirements.txt` (Selenium at a fixed version). The npm scripts call `python`.
- Only for the store screenshots: [Pillow](https://pypi.org/project/pillow/) and Chrome or
  Chromium (set the `CHROME` environment variable if it is not found).

| Command | What |
| --- | --- |
| `npm test` | unit tests for detection, background logic and manifest (`node --test`) |
| `npm run test:e2e` | end-to-end tests in a real Firefox against a mock lab page |
| `npm run test:popup` | the popup in every state, light and dark, with screenshots in `test/e2e/build/shots/` |
| `npm run lint` | `web-ext lint` with addons-linter, which addons.mozilla.org uses as well |
| `npm run check` | unit tests and lint (warnings count as errors) |
| `npm run build` | ZIP package in `web-ext-artifacts/` with only the extension and `LICENSE` |
| `npm run screenshots` | renders the three store screenshots into `docs/images/` |

The [CI](.github/workflows/ci.yml) runs the unit tests (Node 22 and 26), lint with a package check
and the Firefox tests headless on Linux for every push to `main` and every pull request.

**Project structure**

```text
lab-alarm/
├── manifest.json        Manifest V3: permissions, content script, Gecko ID
├── common.js            shared logic: read the light, detect a start, format the duration
├── content.js           content script: watches the AWS light and Start Lab clicks
├── background.js        background page: lab state, notification, badge
├── popup/               popup (HTML, CSS, JavaScript)
├── icons/               icon.svg (extension), icon-128.png (notification, store)
├── test/
│   ├── unit.test.js     unit tests with node:test and a mocked browser API
│   └── e2e/             Firefox tests with Selenium, mock lab page in mock/
├── docs/
│   ├── ARCHITEKTUR.md   components, message flow, decisions, tests (German)
│   ├── amo-einreichung.md  entries for addons.mozilla.org (German)
│   ├── images/          screenshots for the README and the store
│   └── screenshots/     source and render script of the store screenshots
├── .github/             CI, issue and pull request templates, Dependabot
├── web-ext-config.mjs   decides what goes into the package
└── package.json         npm scripts, no dependencies
```

Contributions are welcome, see [CONTRIBUTING.md](CONTRIBUTING.md#english). Changes are listed in
the [changelog](CHANGELOG.md) (German); please report security issues as described in
[SECURITY.md](SECURITY.md).

## Related

[Video Turbo for AWS Academy](https://github.com/LeonJevtic/video-turbo) plays the course videos in
AWS Academy faster automatically and shows the real remaining time. Both extensions share the
colours and layout of the popup.

## License and trademarks

[MIT](LICENSE), Copyright (c) 2026 LeonJevtic. Contact: [leon@jevtic.dev](mailto:leon@jevtic.dev).

AWS, AWS Academy and Vocareum are trademarks of their respective owners. The names are used here
only to describe what the extension is for. Lab-Alarm is unofficial, not affiliated with Amazon Web
Services (or Vocareum) and uses none of their logos.
