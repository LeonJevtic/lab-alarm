/* Shows the desktop notification and keeps the toolbar badge in sync with the lab state. */
'use strict';

const READY_ID = 'lab-ready';
const TEST_ID = 'lab-test';
// Several Learner Lab tabs can watch the same lab. Only the first "ready" inside this
// window is announced, so one start gives one notification.
const READY_COOLDOWN_MS = 60 * 1000;
const ICON_URL = browser.runtime.getURL('icons/icon-128.png');
const TITLE = 'Lab-Alarm';

// This event page can be unloaded at any time, so the lab state lives in storage.session.
// Every read-modify-write of it goes through this queue to keep messages from racing.
let queue = Promise.resolve();
function serial(task) {
  const run = queue.then(task);
  queue = run.catch((error) => console.error('[Lab-Alarm]', error));
  return run;
}

function cleanText(value, max) {
  return typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}

async function readLabs() {
  const { labs } = await browser.storage.session.get('labs');
  return labs && typeof labs === 'object' ? labs : {};
}

async function writeLabs(labs) {
  await browser.storage.session.set({ labs });
  await refreshBadge(labs);
}

// The most relevant state across all open lab tabs.
function summarize(labs) {
  const states = Object.values(labs).map((lab) => lab.state);
  return AWSLAB.STATES.find((state) => states.includes(state)) ?? null;
}

async function refreshBadge(labs) {
  const state = summarize(labs);
  const info = state ? AWSLAB.STATE_INFO[state] : null;
  const calls = [
    browser.action.setBadgeText({ text: info?.badge ?? '' }),
    browser.action.setTitle({ title: info ? `${TITLE}: ${info.text}` : TITLE }),
  ];
  if (info?.badge) {
    calls.push(
      browser.action.setBadgeBackgroundColor({ color: info.color }),
      browser.action.setBadgeTextColor({ color: info.ink }),
    );
  }
  await Promise.all(calls);
}

async function handleState(message, sender) {
  const tab = sender.tab;
  if (!tab || tab.id === browser.tabs.TAB_ID_NONE) return;
  const state = AWSLAB.STATES.includes(message.state) ? message.state : 'unknown';
  const service = cleanText(message.service, 20) || 'AWS';

  const labs = await readLabs();
  labs[tab.id] = {
    state,
    label: cleanText(message.label, 80),
    service,
    frameId: sender.frameId ?? 0,
    at: Date.now(),
  };
  await writeLabs(labs);

  if (message.ready === true && state === 'ready') await announce(tab.id, service, message.durationMs);
}

async function announce(tabId, service, durationMs) {
  const { enabled } = await AWSLAB.load();
  if (!enabled) return;

  const now = Date.now();
  const { lastReady } = await browser.storage.session.get('lastReady');
  if (lastReady && now - lastReady.at < READY_COOLDOWN_MS) return;
  await browser.storage.session.set({ lastReady: { at: now, tabId } });

  const took = AWSLAB.formatDuration(durationMs);
  const lines = [`Die ${service}-Anzeige ist grün, du kannst loslegen.`];
  if (took) lines.push(`Der Start hat ${took} gedauert.`);
  lines.push('Klicken, um zum Lab zu wechseln.');

  await browser.notifications.create(READY_ID, {
    type: 'basic',
    iconUrl: ICON_URL,
    title: 'Dein Lab ist bereit',
    message: lines.join('\n'),
  });
}

async function forgetTab(tabId, frameId) {
  const labs = await readLabs();
  const lab = labs[tabId];
  if (!lab || (frameId !== undefined && lab.frameId !== frameId)) return;
  delete labs[tabId];
  await writeLabs(labs);
}

// For the popup: asks every known lab tab for its current state and drops the ones
// that are gone (closed, navigated away, or the extension was reloaded since).
async function currentLabs() {
  const labs = await readLabs();
  let changed = false;
  await Promise.all(Object.entries(labs).map(async ([tabId, lab]) => {
    let reply;
    try {
      reply = await browser.tabs.sendMessage(Number(tabId), { type: 'ping' }, { frameId: lab.frameId });
    } catch {
      reply = null;
    }
    if (!reply || !AWSLAB.STATES.includes(reply.state)) {
      delete labs[tabId];
      changed = true;
    } else if (reply.state !== lab.state) {
      lab.state = reply.state;
      lab.label = cleanText(reply.label, 80);
      changed = true;
    }
  }));
  if (changed) await writeLabs(labs);
  return labs;
}

async function showTest() {
  await browser.notifications.create(TEST_ID, {
    type: 'basic',
    iconUrl: ICON_URL,
    title: 'Test: Lab-Alarm',
    message: 'So meldet sich die Erweiterung, sobald dein Lab bereit ist.',
  });
}

async function focusTab(tabId) {
  const tab = await browser.tabs.update(tabId, { active: true });
  await browser.windows.update(tab.windowId, { focused: true });
}

const fromExtensionPage = (sender) => !sender.tab && sender.url?.startsWith(browser.runtime.getURL(''));

browser.runtime.onMessage.addListener((message, sender) => {
  switch (message?.type) {
    case 'lab-state':
      return serial(() => handleState(message, sender)).then(() => undefined);
    case 'lab-gone':
      if (sender.tab) return serial(() => forgetTab(sender.tab.id, sender.frameId ?? 0)).then(() => undefined);
      return undefined;
    case 'get-labs':
      return fromExtensionPage(sender) ? serial(currentLabs) : undefined;
    case 'test-notification':
      return fromExtensionPage(sender) ? showTest() : undefined;
    default:
      return undefined;
  }
});

browser.notifications.onClicked.addListener(async (id) => {
  browser.notifications.clear(id);
  if (id !== READY_ID) return;
  const { lastReady } = await browser.storage.session.get('lastReady');
  if (!lastReady) return;
  try {
    await focusTab(lastReady.tabId);
  } catch {
    // The lab tab was closed in the meantime.
  }
});

browser.tabs.onRemoved.addListener((tabId) => {
  serial(() => forgetTab(tabId));
});

const restoreBadge = () => serial(async () => refreshBadge(await readLabs()));
browser.runtime.onStartup.addListener(restoreBadge);
browser.runtime.onInstalled.addListener(restoreBadge);
