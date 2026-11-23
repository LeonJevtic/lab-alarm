/*
 * Test-only, loaded before background.js in the test copy: reports every notification,
 * every content-script message and the badge text to the mock server (TEST_REPORT_URL,
 * defined in test-config.js). A text/plain POST is a "simple" request, so it reaches the
 * server without host permissions even though the response is CORS-blocked.
 */
'use strict';
(() => {
  const report = (event) => {
    fetch(TEST_REPORT_URL, {
      method: 'POST',
      headers: { 'content-type': 'text/plain' },
      body: JSON.stringify({ ...event, at: Date.now() }),
    }).catch(() => {});
  };

  const realCreate = browser.notifications.create.bind(browser.notifications);
  browser.notifications.create = async (id, options) => {
    try {
      const result = await realCreate(id, options);
      report({ kind: 'notification', id, options, result: String(result) });
      return result;
    } catch (error) {
      report({ kind: 'notification', id, options, error: String(error?.message || error) });
      throw error;
    }
  };

  browser.runtime.onMessage.addListener((message, sender) => {
    if (message?.type === 'lab-state' || message?.type === 'lab-gone') {
      report({ kind: 'message', message, tabId: sender.tab?.id, frameId: sender.frameId, url: sender.url });
      setTimeout(async () => report({ kind: 'badge', text: await browser.action.getBadgeText({}) }), 300);
    }
    return undefined;
  });

  browser.tabs.onRemoved.addListener(() => {
    setTimeout(async () => report({ kind: 'badge', text: await browser.action.getBadgeText({}) }), 300);
  });

  report({ kind: 'hook-loaded' });
})();
