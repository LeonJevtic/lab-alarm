// Unit tests for common.js (state reading + start detection), background.js (mocked browser API)
// and the manifest promises that README.md and PRIVACY.md make.
// Run with: npm test   (or: node --test test/unit.test.js)
const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const EXT = path.join(__dirname, '..');
const AWSLAB = require(path.join(EXT, 'common.js'));

test('classify: colour classes decide', () => {
  assert.equal(AWSLAB.classify('led led-green', 'AWS Status: Ready'), 'ready');
  assert.equal(AWSLAB.classify('led led-yellow', ''), 'starting');
  assert.equal(AWSLAB.classify('led led-red', 'AWS Status: Ready'), 'stopped'); // class wins over label
  assert.equal(AWSLAB.classify('LED LED-GREEN', ''), 'ready');
});

test('classify: label fallback without a known colour class', () => {
  assert.equal(AWSLAB.classify('led', 'AWS Status: Ready'), 'ready');
  assert.equal(AWSLAB.classify('led', 'AWS Status: Not Ready'), 'stopped');
  assert.equal(AWSLAB.classify('led', 'AWS Status: In Creation'), 'starting');
  assert.equal(AWSLAB.classify('led', 'AWS Status: Stopped'), 'stopped');
  assert.equal(AWSLAB.classify('led', 'AWS Status: Starting'), 'starting');
  assert.equal(AWSLAB.classify('led', ''), 'unknown');
  assert.equal(AWSLAB.classify(null, null), 'unknown');
  assert.equal(AWSLAB.classify('led led-blue', 'AWS Status: ???'), 'unknown');
});

const S = 1000;

test('detector: already running on first look -> no notification', () => {
  const d = AWSLAB.createDetector();
  assert.deepEqual(d.update('ready', 0), { changed: true, ready: false, durationMs: null });
  assert.equal(d.update('ready', 5 * S).changed, false);
});

test('detector: reload with brief red flicker before real status -> no notification', () => {
  const d = AWSLAB.createDetector();
  d.update('stopped', 0);
  assert.equal(d.update('ready', 2 * S).ready, false);
});

test('detector: brief yellow on load -> no notification', () => {
  const d = AWSLAB.createDetector();
  d.update('starting', 0);
  assert.equal(d.update('ready', 3 * S).ready, false);
});

test('detector: real start (click, yellow, green after minutes) -> exactly one notification', () => {
  const d = AWSLAB.createDetector();
  d.update('stopped', 0);
  d.startClicked(10 * S);
  d.update('starting', 11 * S);
  const r = d.update('ready', 171 * S);
  assert.equal(r.ready, true);
  assert.equal(r.durationMs, 161 * S); // measured from the click
  assert.equal(d.update('ready', 172 * S).ready, false);
});

test('detector: start without detected click, long red then green -> notification, no duration', () => {
  const d = AWSLAB.createDetector();
  d.update('stopped', 0);
  const r = d.update('ready', 90 * S);
  assert.equal(r.ready, true);
  assert.equal(r.durationMs, null);
});

test('detector: duration from first yellow when no click was seen', () => {
  const d = AWSLAB.createDetector();
  d.update('stopped', 0);
  d.update('starting', 30 * S);
  d.update('stopped', 40 * S); // same not-green phase
  d.update('starting', 50 * S);
  const r = d.update('ready', 120 * S);
  assert.equal(r.ready, true);
  assert.equal(r.durationMs, 90 * S);
});

test('detector: fast restart right after a Start Lab click counts', () => {
  const d = AWSLAB.createDetector();
  d.update('ready', 0);
  d.startClicked(100 * S);
  d.update('starting', 101 * S);
  const r = d.update('ready', 106 * S);
  assert.equal(r.ready, true);
  assert.equal(r.durationMs, 6 * S);
});

test('detector: old click does not turn a later flicker into a notification', () => {
  const d = AWSLAB.createDetector();
  d.update('ready', 0);
  d.startClicked(10 * S);
  d.update('stopped', 10 * S + AWSLAB.CLICK_WINDOW_MS + 1);
  assert.equal(d.update('ready', 10 * S + AWSLAB.CLICK_WINDOW_MS + 3 * S).ready, false);
});

test('detector: session ends and is started again -> second notification', () => {
  const d = AWSLAB.createDetector();
  d.update('stopped', 0);
  assert.equal(d.update('ready', 60 * S).ready, true);
  d.update('stopped', 4 * 3600 * S);
  assert.equal(d.update('ready', 4 * 3600 * S + 80 * S).ready, true);
});

test('formatDuration', () => {
  assert.equal(AWSLAB.formatDuration(161000), '2 min 41 s');
  assert.equal(AWSLAB.formatDuration(48000), '48 s');
  assert.equal(AWSLAB.formatDuration(null), '');
  assert.equal(AWSLAB.formatDuration(-5), '');
});

test('detector: reload mid-start keeps the click (resumed) -> notification, full duration', () => {
  // Click at -170 s, page reloaded at 0 (first look yellow), green at 10 s.
  const d = AWSLAB.createDetector({ resumedClickAt: -170 * S });
  d.update('starting', 0);
  const r = d.update('ready', 10 * S);
  assert.equal(r.ready, true);
  assert.equal(r.durationMs, 180 * S);
});

test('detector: resumed click and green on first look -> no notification, click dropped', () => {
  const d = AWSLAB.createDetector({ resumedClickAt: -60 * S });
  assert.equal(d.update('ready', 0).ready, false);
  d.update('stopped', 3600 * S);
  assert.equal(d.update('ready', 3602 * S).ready, false); // short blip later is not a start
});

test('detector: resumed click only covers the first phase', () => {
  const d = AWSLAB.createDetector({ resumedClickAt: -30 * S });
  d.update('starting', 0);
  assert.equal(d.update('ready', 5 * S).ready, true);
  d.update('stopped', 1000 * S);
  assert.equal(d.update('ready', 1003 * S).ready, false);
});

test('detector: page opened mid-start without click -> notification but no made-up duration', () => {
  const d = AWSLAB.createDetector();
  d.update('starting', 0); // first look: already starting
  const r = d.update('ready', 60 * S);
  assert.equal(r.ready, true);
  assert.equal(r.durationMs, null);
});

test('detector: yellow seen after the page opened still gives a duration', () => {
  const d = AWSLAB.createDetector();
  d.update('stopped', 0);
  d.update('starting', 20 * S);
  assert.equal(d.update('ready', 80 * S).durationMs, 60 * S);
});

// ---------- background.js with a mocked browser API ----------
function makeBrowser() {
  const listeners = {};
  const on = (name) => ({ addListener: (fn) => { (listeners[name] ||= []).push(fn); } });
  const session = {};
  const local = {};
  const calls = { notifications: [], badge: [], cleared: [], focused: [], sent: [] };
  const area = (store) => ({
    async get(keys) {
      if (keys && typeof keys === 'object' && !Array.isArray(keys)) {
        return Object.fromEntries(Object.entries(keys).map(([k, v]) => [k, k in store ? structuredClone(store[k]) : v]));
      }
      const list = typeof keys === 'string' ? [keys] : keys ?? Object.keys(store);
      return Object.fromEntries(list.filter((k) => k in store).map((k) => [k, structuredClone(store[k])]));
    },
    async set(items) { Object.assign(store, structuredClone(items)); },
    async remove(keys) { for (const k of [].concat(keys)) delete store[k]; },
  });
  const pingReplies = {};
  const browser = {
    runtime: {
      getURL: (p) => `moz-extension://uuid/${p}`,
      onMessage: on('message'), onStartup: on('startup'), onInstalled: on('installed'),
    },
    storage: { session: area(session), local: area(local) },
    action: {
      setBadgeText: async (o) => calls.badge.push(['text', o.text]),
      setBadgeBackgroundColor: async (o) => calls.badge.push(['bg', o.color]),
      setBadgeTextColor: async () => {},
      setTitle: async (o) => calls.badge.push(['title', o.title]),
    },
    notifications: {
      create: async (id, opts) => { calls.notifications.push({ id, ...opts }); return id; },
      clear: async (id) => { calls.cleared.push(id); return true; },
      onClicked: on('notifClicked'),
    },
    tabs: {
      TAB_ID_NONE: -1,
      update: async (tabId) => { calls.focused.push(tabId); return { id: tabId, windowId: 7 }; },
      sendMessage: async (tabId, msg, opts) => {
        calls.sent.push([tabId, msg, opts]);
        if (!(tabId in pingReplies)) throw new Error('Could not establish connection');
        return pingReplies[tabId];
      },
      onRemoved: on('tabRemoved'),
    },
    windows: { update: async (id, o) => calls.focused.push(['window', id, o]) },
  };
  return { browser, listeners, session, local, calls, pingReplies };
}

function loadBackground() {
  const env = makeBrowser();
  const ctx = vm.createContext({ browser: env.browser, console, structuredClone });
  vm.runInContext(fs.readFileSync(path.join(EXT, 'common.js'), 'utf8'), ctx, { filename: 'common.js' });
  vm.runInContext(fs.readFileSync(path.join(EXT, 'background.js'), 'utf8'), ctx, { filename: 'background.js' });
  const send = (message, sender) => env.listeners.message.map((fn) => fn(message, sender)).find((r) => r !== undefined);
  return { ...env, send };
}

const tabSender = (id, frameId = 0) => ({ tab: { id, windowId: 7 }, frameId, url: 'https://labs.vocareum.com/main/main.php' });
const popupSender = { url: 'moz-extension://uuid/popup/popup.html' };

test('background: state report updates badge, ready report notifies once across two tabs', async () => {
  const bg = loadBackground();
  await bg.send({ type: 'lab-state', state: 'starting', label: 'AWS Status: Starting', service: 'AWS', ready: false }, tabSender(1));
  assert.ok(bg.calls.badge.some(([k, v]) => k === 'text' && v === '…'));
  await bg.send({ type: 'lab-state', state: 'ready', label: 'AWS Status: Ready', service: 'AWS', ready: true, durationMs: 161000 }, tabSender(1));
  await bg.send({ type: 'lab-state', state: 'ready', label: 'AWS Status: Ready', service: 'AWS', ready: true, durationMs: 160000 }, tabSender(2));
  assert.equal(bg.calls.notifications.length, 1);
  const n = bg.calls.notifications[0];
  assert.equal(n.id, 'lab-ready');
  assert.equal(n.type, 'basic');
  assert.match(n.message, /2 min 41 s/);
  assert.match(n.iconUrl, /icon-128\.png$/);
  assert.deepEqual(Object.keys(n).sort(), ['iconUrl', 'id', 'message', 'title', 'type']);
  assert.equal(bg.calls.badge.filter(([k]) => k === 'text').at(-1)[1], '✓');
});

test('background: disabled -> no notification, badge still updates', async () => {
  const bg = loadBackground();
  bg.local.enabled = false;
  await bg.send({ type: 'lab-state', state: 'ready', service: 'AWS', ready: true }, tabSender(1));
  assert.equal(bg.calls.notifications.length, 0);
  assert.equal(bg.calls.badge.filter(([k]) => k === 'text').at(-1)[1], '✓');
});

test('background: ready flag on a non-ready state is ignored; junk state becomes unknown', async () => {
  const bg = loadBackground();
  await bg.send({ type: 'lab-state', state: 'stopped', ready: true }, tabSender(1));
  await bg.send({ type: 'lab-state', state: '<script>', ready: false }, tabSender(2));
  assert.equal(bg.calls.notifications.length, 0);
  assert.equal(bg.session.labs[2].state, 'unknown');
});

test('background: notification click focuses the lab tab', async () => {
  const bg = loadBackground();
  await bg.send({ type: 'lab-state', state: 'ready', ready: true, service: 'AWS' }, tabSender(42));
  for (const fn of bg.listeners.notifClicked) await fn('lab-ready');
  assert.deepEqual(bg.calls.cleared, ['lab-ready']);
  assert.equal(bg.calls.focused[0], 42);
  assert.equal(JSON.stringify(bg.calls.focused[1]), JSON.stringify(['window', 7, { focused: true }]));
});

test('background: tab closed / pagehide removes the lab and clears the badge', async () => {
  const bg = loadBackground();
  await bg.send({ type: 'lab-state', state: 'starting', ready: false }, tabSender(5, 3));
  await bg.send({ type: 'lab-gone' }, tabSender(5, 0)); // other frame of the same tab: ignored
  assert.ok(bg.session.labs[5]);
  await bg.send({ type: 'lab-gone' }, tabSender(5, 3));
  assert.equal(bg.session.labs[5], undefined);
  await bg.send({ type: 'lab-state', state: 'ready', ready: false }, tabSender(6));
  bg.listeners.tabRemoved[0](6);
  await bg.send({ type: 'lab-state', state: 'stopped' }, tabSender(99)); // flushes the queue
  assert.equal(bg.session.labs[6], undefined);
});

test('background: get-labs pings tabs, drops dead ones, refuses content-script callers', async () => {
  const bg = loadBackground();
  await bg.send({ type: 'lab-state', state: 'starting' }, tabSender(1, 4));
  await bg.send({ type: 'lab-state', state: 'starting' }, tabSender(2));
  bg.pingReplies[1] = { state: 'ready', label: 'AWS Status: Ready' };
  const labs = await bg.send({ type: 'get-labs' }, popupSender);
  assert.deepEqual(Object.keys(labs), ['1']);
  assert.equal(labs[1].state, 'ready');
  assert.equal(JSON.stringify(bg.calls.sent.find(([id]) => id === 1)[2]), '{"frameId":4}');
  assert.equal(bg.send({ type: 'get-labs' }, tabSender(1)), undefined);
  assert.equal(bg.send({ type: 'test-notification' }, tabSender(1)), undefined);
});

test('background: test notification', async () => {
  const bg = loadBackground();
  await bg.send({ type: 'test-notification' }, popupSender);
  assert.equal(bg.calls.notifications[0].id, 'lab-test');
});

// ---------- manifest and runtime files: what README.md and PRIVACY.md promise ----------
const read = (file) => fs.readFileSync(path.join(EXT, file), 'utf8');
const manifest = JSON.parse(read('manifest.json'));
// Every script the extension runs: background and content scripts from the manifest plus the
// <script src> entries of the popup page, so a new runtime script cannot skip the checks below.
const POPUP_DIR = path.posix.dirname(manifest.action.default_popup);
const POPUP_SCRIPTS = [...read(manifest.action.default_popup).matchAll(/<script\b[^>]*\bsrc="([^"]+)"/g)]
  .map((m) => path.posix.join(POPUP_DIR, m[1]));
const RUNTIME_SCRIPTS = [...new Set([
  ...manifest.background.scripts,
  ...manifest.content_scripts.flatMap((script) => script.js),
  ...POPUP_SCRIPTS,
])];

test('runtime files: the script list comes from manifest and popup', () => {
  assert.deepEqual([...RUNTIME_SCRIPTS].sort(), ['background.js', 'common.js', 'content.js', 'popup/popup.js']);
  for (const file of RUNTIME_SCRIPTS) assert.ok(fs.existsSync(path.join(EXT, file)), file);
});

test('manifest: version matches package.json, README badges and PRIVACY.md', () => {
  const { version } = manifest;
  const first = (text, regex) => text.match(regex)?.[1];
  assert.equal(JSON.parse(read('package.json')).version, version, 'package.json');
  assert.equal(first(read('README.md'), /img\.shields\.io\/badge\/Version-(\d+(?:\.\d+)+)-/), version, 'README.md badge');
  assert.equal(first(read('README.en.md'), /img\.shields\.io\/badge\/version-(\d+(?:\.\d+)+)-/), version, 'README.en.md badge');
  const privacy = read('PRIVACY.md');
  assert.equal(first(privacy, /Gilt für Lab-Alarm (\d+(?:\.\d+)+)/), version, 'PRIVACY.md (German)');
  assert.equal(first(privacy, /Applies to Lab-Alarm (\d+(?:\.\d+)+)/), version, 'PRIVACY.md (English)');
});

test('manifest: only the documented permissions and site access', () => {
  assert.deepEqual(manifest.permissions, ['notifications', 'storage']);
  assert.equal(manifest.host_permissions, undefined);
  assert.equal(manifest.optional_permissions, undefined);
  assert.equal(manifest.optional_host_permissions, undefined);
  assert.deepEqual(manifest.content_scripts.map((script) => script.matches), [['https://*.vocareum.com/*']]);
  assert.deepEqual(manifest.browser_specific_settings.gecko.data_collection_permissions, { required: ['none'] });
});

test('manifest: every referenced file exists', () => {
  const files = [
    ...manifest.background.scripts,
    ...manifest.content_scripts.flatMap((script) => script.js),
    manifest.action.default_popup,
    manifest.action.default_icon,
    ...Object.values(manifest.icons),
  ];
  for (const file of files) assert.ok(fs.existsSync(path.join(EXT, file)), file);
});

test('runtime files: no network requests, no eval, no HTML injection', () => {
  const forbidden = /\b(fetch|XMLHttpRequest|WebSocket|EventSource|sendBeacon|importScripts|eval|innerHTML|outerHTML|insertAdjacentHTML)\b|new Function/;
  for (const file of RUNTIME_SCRIPTS) assert.doesNotMatch(read(file), forbidden, file);
  // The popup loads nothing from the internet.
  assert.doesNotMatch(read('popup/popup.html') + read('popup/popup.css'), /https?:|\/\//);
});

test('runtime files: storage keys match PRIVACY.md', () => {
  // Keys per storage area from the tables in PRIVACY.md, e.g. "| `storage.session` | `labs` | ...".
  const documented = (text) => {
    const keys = { 'storage.local': new Set(), 'storage.session': new Set(), sessionStorage: new Set() };
    const row = /^\|[^|\n]*`(storage\.local|storage\.session|sessionStorage)`[^|\n]*\|\s*`([^`]+)`\s*\|/gm;
    for (const [, area, key] of text.matchAll(row)) keys[area].add(key);
    return Object.fromEntries(Object.entries(keys).map(([area, set]) => [area, [...set].sort()]));
  };
  const [german, english] = read('PRIVACY.md').split(/^## English$/m);
  assert.ok(english, 'PRIVACY.md has an English part');
  const docs = documented(german);
  assert.deepEqual(documented(english), docs, 'German and English tables list the same keys');

  const sources = RUNTIME_SCRIPTS.map(read).join('\n');
  const sessionKeys = [...sources.matchAll(/storage\.session\.(?:get|set)\(\s*(?:'(\w+)'|\{\s*(\w+))/g)]
    .map((m) => m[1] ?? m[2]);
  assert.deepEqual([...new Set(sessionKeys)].sort(), docs['storage.session'], 'storage.session');
  assert.deepEqual(Object.keys(AWSLAB.DEFAULTS).sort(), docs['storage.local'], 'storage.local');
  const pageKeys = [...sources.matchAll(/const CLICK_KEY = '([^']+)';/g)].map((m) => m[1]);
  assert.deepEqual(pageKeys, docs.sessionStorage, 'sessionStorage of the lab page');
  // The lab page's storage is only ever used through CLICK_KEY.
  for (const [call, arg] of sources.matchAll(/sessionStorage\.\w+\(([^,)]*)/g)) assert.equal(arg, 'CLICK_KEY', call);
});
