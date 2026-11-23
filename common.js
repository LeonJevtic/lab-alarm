/* Shared by the content script, the background page and the popup. */
var AWSLAB = (() => {
  'use strict';

  const DEFAULTS = Object.freeze({ enabled: true });

  const STATES = Object.freeze(['ready', 'starting', 'stopped', 'unknown']);

  const STATE_INFO = Object.freeze({
    ready: { text: 'Lab bereit', badge: '✓', color: '#c6f432', ink: '#121412' },
    starting: { text: 'Lab startet …', badge: '…', color: '#fbbf24', ink: '#121412' },
    stopped: { text: 'Lab gestoppt', badge: '', color: '', ink: '' },
    unknown: { text: 'Status unbekannt', badge: '', color: '', ink: '' },
  });

  // A real lab start takes minutes. While the workbench loads, the AWS light can be
  // not-green for a moment before the real status arrives (e.g. a reload while the lab
  // is already running). A not-green phase shorter than this only counts as a start
  // when the user clicked "Start Lab" shortly before or during it.
  const MIN_NOT_READY_MS = 15 * 1000;
  const CLICK_WINDOW_MS = 2 * 60 * 1000;
  // A Start Lab click survives a reload of the lab tab for this long (a start takes minutes).
  const CLICK_RESUME_MS = 15 * 60 * 1000;

  function sanitize(raw) {
    return { enabled: typeof raw?.enabled === 'boolean' ? raw.enabled : DEFAULTS.enabled };
  }

  async function load() {
    return sanitize(await browser.storage.local.get(DEFAULTS));
  }

  /*
   * Reads the Vocareum AWS light:
   *   <i id="vmstatus" class="led led-green" aria-label="AWS Status: Ready">
   * The colour class decides; the label is only used when no known colour class is set.
   */
  function classify(className, label) {
    const classes = String(className ?? '').toLowerCase().split(/\s+/);
    if (classes.includes('led-green')) return 'ready';
    if (classes.some((c) => c === 'led-yellow' || c === 'led-orange' || c === 'led-amber')) return 'starting';
    if (classes.some((c) => c === 'led-red' || c === 'led-grey' || c === 'led-gray' || c === 'led-off')) return 'stopped';

    const text = String(label ?? '').toLowerCase();
    const status = text.slice(text.lastIndexOf(':') + 1).trim();
    if (!status) return 'unknown';
    if (/\bnot\b|stop|\bend|terminat|\boff\b|\bdown\b|fail|error|expired/.test(status)) return 'stopped';
    if (/\bready\b|\brunning\b/.test(status)) return 'ready';
    if (/start|creat|progress|pending|wait|init|launch|provision/.test(status)) return 'starting';
    return 'unknown';
  }

  /*
   * Turns the stream of observed states into "the lab has just become ready" events.
   * update() returns { changed, ready, durationMs }; ready is true exactly once per start.
   */
  function createDetector({
    minNotReadyMs = MIN_NOT_READY_MS,
    clickWindowMs = CLICK_WINDOW_MS,
    resumedClickAt = null, // Start Lab click made in this tab before it was reloaded
  } = {}) {
    let state = null; // last state seen, null before the first observation
    let notReadySince = null; // when the current not-green phase began
    // When this page saw the light turn "starting" in the current not-green phase. Stays null
    // when it was already "starting" on the first look: that start began at an unknown time.
    let startingSince = null;
    let clickedAt = resumedClickAt; // last "Start Lab" click
    // A click from before a reload belongs to the not-green phase the page sees first,
    // however long ago it was.
    let clickOwnsPhase = resumedClickAt !== null;

    return {
      get state() {
        return state;
      },

      startClicked(now) {
        clickedAt = now;
        clickOwnsPhase = false;
      },

      update(next, now) {
        const previous = state;
        if (next === previous) return { changed: false, ready: false, durationMs: null };
        state = next;

        if (next !== 'ready') {
          if (previous === null || previous === 'ready') {
            notReadySince = now;
            startingSince = null;
          }
          if (next === 'starting' && startingSince === null && previous !== null) startingSince = now;
          return { changed: true, ready: false, durationMs: null };
        }

        // Green on the very first look: the lab was already running when the page opened
        // (or finished starting during a reload, while the user was looking at the tab).
        if (previous === null) {
          clickedAt = null;
          clickOwnsPhase = false;
          return { changed: true, ready: false, durationMs: null };
        }

        const clicked = clickedAt !== null && (clickOwnsPhase || clickedAt >= notReadySince - clickWindowMs);
        const ready = clicked || now - notReadySince >= minNotReadyMs;
        // No click and no observed red->yellow change: the start time is unknown, so no
        // duration is claimed (e.g. the page was opened while a start was already running).
        const from = clicked ? clickedAt : startingSince;
        const durationMs = ready && from !== null ? Math.max(0, now - from) : null;

        notReadySince = null;
        startingSince = null;
        clickOwnsPhase = false;
        if (ready) clickedAt = null;
        return { changed: true, ready, durationMs };
      },
    };
  }

  // 161000 -> "2 min 41 s", 48000 -> "48 s"
  function formatDuration(ms) {
    if (!Number.isFinite(ms) || ms < 0) return '';
    const total = Math.round(ms / 1000);
    const minutes = Math.floor(total / 60);
    const seconds = total % 60;
    return minutes ? `${minutes} min ${seconds} s` : `${seconds} s`;
  }

  return {
    DEFAULTS,
    STATES,
    STATE_INFO,
    MIN_NOT_READY_MS,
    CLICK_WINDOW_MS,
    CLICK_RESUME_MS,
    sanitize,
    load,
    classify,
    createDetector,
    formatDuration,
  };
})();

if (typeof module !== 'undefined' && module.exports) module.exports = AWSLAB;
