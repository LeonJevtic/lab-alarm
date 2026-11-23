/*
 * Runs in every frame of Vocareum pages. In the frame that holds the Learner Lab
 * workbench it watches the AWS light (#vmstatus) and tells the background page when the
 * lab state changes and when a start has finished. Other frames find no light and stay idle.
 */
(() => {
  'use strict';

  const LED_ID = 'vmstatus';
  const BUTTON_ID = 'vmBtn';
  const START_BUTTON_ID = 'launchclabsbtn';
  const CLICKABLE = `#${START_BUTTON_ID}, button, a, [role="button"], [onclick]`;
  // The page's sessionStorage is per tab and survives reloads, so a Start Lab click is
  // not forgotten when the lab tab is reloaded during the start.
  const CLICK_KEY = 'lab-alarm:start-click';

  // Only a reload continues the start; arriving at the lab page any other way (link, back
  // button, duplicated tab) must not turn an older click into a "start".
  function isReload() {
    try {
      return performance.getEntriesByType('navigation')[0]?.type === 'reload';
    } catch {
      return false;
    }
  }

  function savedClick() {
    try {
      const raw = sessionStorage.getItem(CLICK_KEY);
      if (raw === null) return null;
      const at = Number(raw);
      const age = Date.now() - at;
      if (isReload() && at > 0 && age >= 0 && age <= AWSLAB.CLICK_RESUME_MS) return at;
      sessionStorage.removeItem(CLICK_KEY); // stale, or not a reload of the lab tab
      return null;
    } catch {
      return null; // storage blocked
    }
  }

  function saveClick(at) {
    try {
      if (at === null) sessionStorage.removeItem(CLICK_KEY);
      else sessionStorage.setItem(CLICK_KEY, String(at));
    } catch {
      // storage blocked: the click still counts until the next reload
    }
  }

  const newDetector = () => AWSLAB.createDetector({ resumedClickAt: savedClick() });

  let detector = newDetector();
  let reported = false;
  let alive = true;

  function read() {
    const led = document.getElementById(LED_ID);
    if (!led) return null;
    const label = led.getAttribute('aria-label') || led.getAttribute('title') || '';
    return { state: AWSLAB.classify(led.getAttribute('class'), label), label };
  }

  // "AWS" from <span id="vmBtn" title="AWS">; other cloud labs use the same button.
  function serviceName() {
    const button = document.getElementById(BUTTON_ID);
    const name = (button?.getAttribute('title') || button?.getAttribute('aria-label') || '').trim();
    return name && name.length <= 20 ? name : 'AWS';
  }

  function send(message) {
    if (!alive) return;
    try {
      browser.runtime.sendMessage(message).catch(() => {});
    } catch {
      // The extension was reloaded or removed; this copy of the script is orphaned.
      stop();
    }
  }

  function evaluate() {
    const current = read();
    if (!current) return;
    const result = detector.update(current.state, Date.now());
    if (!result.changed) return;
    if (current.state === 'ready') saveClick(null); // the start is over (or there was none)
    reported = true;
    send({
      type: 'lab-state',
      state: current.state,
      label: current.label,
      service: serviceName(),
      ready: result.ready,
      durationMs: result.durationMs,
    });
  }

  function isStartLab(element) {
    if (element.id === START_BUTTON_ID) return true;
    return /^start\s+lab$/i.test((element.textContent || '').replace(/\s+/g, ' ').trim());
  }

  function onActivate(event) {
    if (event.type === 'keydown' && event.key !== 'Enter' && event.key !== ' ') return;
    const element = event.target instanceof Element ? event.target.closest(CLICKABLE) : null;
    if (!element || !isStartLab(element)) return;
    const now = Date.now();
    // Only a click on a lab that is not running yet is carried over a reload. On a green
    // lab (Start Lab resets the session timer) a reload flicker must not become a "start".
    if (detector.state !== 'ready') saveClick(now);
    detector.startClicked(now);
  }

  // Attribute changes on the light and the light being (re)rendered both land here.
  // Mutation callbacks keep firing in background tabs, unlike requestAnimationFrame.
  const observer = new MutationObserver(evaluate);

  function stop() {
    alive = false;
    observer.disconnect();
  }

  observer.observe(document.documentElement, {
    subtree: true,
    childList: true,
    attributes: true,
    attributeFilter: ['class', 'aria-label', 'title'],
  });
  document.addEventListener('click', onActivate, true);
  document.addEventListener('keydown', onActivate, true);

  // The popup asks the frame that last reported whether the lab is still there.
  browser.runtime.onMessage.addListener((message) => {
    if (message?.type !== 'ping') return undefined;
    const current = read();
    return current ? Promise.resolve({ state: current.state, label: current.label }) : undefined;
  });

  window.addEventListener('pagehide', () => {
    if (reported) send({ type: 'lab-gone' });
  });
  window.addEventListener('pageshow', (event) => {
    if (!event.persisted) return;
    // Restored from the back/forward cache: the old timings no longer mean anything.
    detector = newDetector();
    evaluate();
  });

  evaluate();
})();
