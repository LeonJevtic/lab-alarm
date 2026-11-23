(async () => {
  'use strict';

  const $enabled = document.getElementById('enabled');
  const $lab = document.getElementById('lab');
  const $labTitle = document.getElementById('lab-title');
  const $labDetail = document.getElementById('lab-detail');
  const $mode = document.getElementById('mode');
  const $test = document.getElementById('test');
  const $testResult = document.getElementById('test-result');

  const ORDER = AWSLAB.STATES;
  let settings = await AWSLAB.load();
  let labs = null; // null until known, so the card keeps "Suche Learner Lab …"

  // The lab tab that matters most: ready before starting before stopped, newest first.
  function pickLab() {
    return Object.entries(labs ?? {})
      .map(([tabId, lab]) => ({ ...lab, tabId: Number(tabId) }))
      .filter((lab) => ORDER.includes(lab.state))
      .sort((a, b) => ORDER.indexOf(a.state) - ORDER.indexOf(b.state) || b.at - a.at)[0] ?? null;
  }

  function detailFor(state) {
    const notify = settings.enabled;
    switch (state) {
      case 'ready':
        return 'Klicken, um zum Lab-Tab zu wechseln.';
      case 'starting':
        return notify
          ? 'Du bekommst eine Benachrichtigung, sobald es bereit ist.'
          : 'Benachrichtigungen sind aus, schalte sie oben rechts ein.';
      case 'stopped':
        return notify
          ? 'Drück im Lab auf „Start Lab“, dann meldet sich die Erweiterung, sobald es bereit ist.'
          : 'Benachrichtigungen sind aus, schalte sie oben rechts ein.';
      default:
        return 'Die AWS-Anzeige hat eine unbekannte Farbe. Klicken, um zum Lab-Tab zu wechseln.';
    }
  }

  function render() {
    document.body.classList.toggle('off', !settings.enabled);
    $enabled.checked = settings.enabled;
    $mode.textContent = settings.enabled
      ? 'Sobald die AWS-Anzeige im Lab grün wird, kommt eine Desktop-Benachrichtigung.'
      : 'Aus: Es kommen keine Benachrichtigungen.';

    if (labs === null) return;
    const lab = pickLab();
    $lab.dataset.state = lab?.state ?? 'none';
    $lab.disabled = !lab;
    if (!lab) {
      $labTitle.textContent = 'Kein Learner Lab offen';
      $labDetail.textContent = 'Öffne das Lab in AWS Academy, die Erweiterung findet es von selbst.';
      return;
    }
    $labTitle.textContent = AWSLAB.STATE_INFO[lab.state].text;
    $labDetail.textContent = detailFor(lab.state);
  }

  async function refreshLabs() {
    try {
      labs = (await browser.runtime.sendMessage({ type: 'get-labs' })) ?? {};
    } catch {
      labs = {};
    }
    render();
  }

  $enabled.addEventListener('change', () => {
    settings = AWSLAB.sanitize({ ...settings, enabled: $enabled.checked });
    render();
    browser.storage.local.set(settings);
  });

  $lab.addEventListener('click', async () => {
    const lab = pickLab();
    if (!lab) return;
    try {
      const tab = await browser.tabs.update(lab.tabId, { active: true });
      await browser.windows.update(tab.windowId, { focused: true });
      window.close();
    } catch {
      await refreshLabs();
    }
  });

  $test.addEventListener('click', async () => {
    $test.disabled = true;
    try {
      await browser.runtime.sendMessage({ type: 'test-notification' });
      $testResult.textContent = 'Gesendet. Keine Meldung zu sehen? Siehe Hinweis unten.';
    } catch (error) {
      $testResult.textContent = `Konnte nicht gesendet werden: ${error.message}`;
    } finally {
      $test.disabled = false;
    }
  });

  browser.storage.onChanged.addListener((changes, area) => {
    if (area === 'session' && changes.labs) {
      labs = changes.labs.newValue ?? {};
      render();
    } else if (area === 'local') {
      AWSLAB.load().then((next) => {
        settings = next;
        render();
      });
    }
  });

  // Show the last known state at once, then let the background check the tabs.
  try {
    const { labs: stored } = await browser.storage.session.get('labs');
    if (stored && typeof stored === 'object') labs = stored;
  } catch {
    // storage.session unavailable: wait for the background's answer
  }
  render();
  await refreshLabs();
})();
