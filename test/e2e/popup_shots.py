"""
Renders the real popup (HTML/CSS/JS) with a stubbed browser API in Firefox, for every state,
light and dark, checks the texts and interactions and saves screenshots to test/e2e/build/shots.

    python test/e2e/popup_shots.py
"""
import http.server, functools, pathlib, shutil, sys, threading, time
from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.firefox.options import Options

# The log contains "…" and umlauts; keep printing when stdout is a file or pipe on Windows.
sys.stdout.reconfigure(encoding="utf-8", errors="replace")

HERE = pathlib.Path(__file__).resolve().parent
EXT_SRC = HERE.parent.parent  # the extension root
# Same filter as in run_e2e.py: everything in the repository that is not the extension.
NOT_EXTENSION = shutil.ignore_patterns(
    "test", "docs", ".*", "*.md", "LICENSE", "package.json", "package-lock.json",
    "node_modules", "web-ext-config.mjs", "web-ext-artifacts", "__pycache__",
    "desktop.ini", "Thumbs.db",
)
OUT = HERE / "build" / "shots"
root = HERE / "build" / "popup-site"
if root.exists():
    shutil.rmtree(root)
shutil.copytree(EXT_SRC, root, ignore=NOT_EXTENSION)
OUT.mkdir(parents=True, exist_ok=True)

STUB = r"""
(() => {
  const q = new URLSearchParams(location.search);
  const state = q.get('state');
  const local = { enabled: q.get('enabled') !== '0' };
  const labs = state && state !== 'none' ? { 12: { state, label: 'AWS Status: x', service: 'AWS', frameId: 0, at: 1 } } : {};
  window.__sent = [];
  const slow = q.get('slow') === '1';
  window.browser = {
    storage: {
      local: {
        get: async (defaults) => ({ ...defaults, ...local }),
        set: async (items) => { Object.assign(local, items); window.__saved = { ...local }; },
      },
      session: { get: async () => (q.get('prefill') === '1' ? { labs } : {}) },
      onChanged: { addListener() {} },
    },
    runtime: {
      sendMessage: async (m) => {
        window.__sent.push(m.type);
        if (m.type === 'get-labs') {
          if (slow) await new Promise((r) => setTimeout(r, 1500));
          return labs;
        }
        return undefined;
      },
    },
    tabs: { update: async (id) => { window.__focused = id; return { id, windowId: 1 }; } },
    windows: { update: async () => {} },
  };
})();
"""
(root / "popup" / "stub.js").write_text(STUB, encoding="utf-8")
html = (root / "popup" / "popup.html").read_text(encoding="utf-8")
html = html.replace('<script src="../common.js"></script>', '<script src="stub.js"></script>\n  <script src="../common.js"></script>')
assert "stub.js" in html
(root / "popup" / "harness.html").write_text(html, encoding="utf-8")

class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


handler = functools.partial(QuietHandler, directory=str(root))
server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
BASE = f"http://127.0.0.1:{server.server_address[1]}/popup/harness.html"

# Card title per state, as popup.js renders it from AWSLAB.STATE_INFO.
TITLES = {
    "none": "Kein Learner Lab offen",
    "stopped": "Lab gestoppt",
    "starting": "Lab startet …",
    "ready": "Lab bereit",
    "unknown": "Status unbekannt",
}
MODE_OFF = "Aus: Es kommen keine Benachrichtigungen."

failures = []
for theme in ("light", "dark"):
    opts = Options()
    opts.add_argument("-headless")
    # 0 = dark, 1 = light for content prefers-color-scheme
    opts.set_preference("layout.css.prefers-color-scheme.content-override", 0 if theme == "dark" else 1)
    # Reduced motion stops the pulsing "starting" light, so screenshots show it at full colour.
    opts.set_preference("ui.prefersReducedMotion", 1)
    driver = webdriver.Firefox(options=opts)
    driver.set_window_size(420, 700)
    try:
        for state, enabled in [("none", "1"), ("stopped", "1"), ("starting", "1"), ("ready", "1"), ("unknown", "1"), ("starting", "0")]:
            driver.get(f"{BASE}?state={state}&enabled={enabled}")
            time.sleep(0.4)
            body = driver.find_element(By.TAG_NAME, "body")
            title = driver.find_element(By.ID, "lab-title").text
            detail = driver.find_element(By.ID, "lab-detail").text
            mode = driver.find_element(By.ID, "mode").text
            disabled = driver.find_element(By.ID, "lab").get_attribute("disabled")
            overflow = driver.execute_script(
                "return [...document.querySelectorAll('body *')].some(el => el.getBoundingClientRect().right > document.body.getBoundingClientRect().right + 0.5)")
            name = f"{theme}-{state}-{'on' if enabled == '1' else 'off'}"
            body.screenshot(str(OUT / f"{name}.png"))
            print(f"{name}: title={title!r} detail={detail!r} mode={mode!r} cardDisabled={disabled} overflow={overflow}")
            if overflow:
                failures.append(f"{name}: horizontal overflow")
            if title != TITLES[state]:
                failures.append(f"{name}: title {title!r}")
            if (disabled is not None) != (state == "none"):
                failures.append(f"{name}: card disabled={disabled!r}")
            if (mode == MODE_OFF) != (enabled == "0"):
                failures.append(f"{name}: mode {mode!r}")
        # interactions (light run only)
        if theme == "light":
            # Slow background answer, nothing cached: keep the placeholder instead of claiming "no lab".
            driver.get(f"{BASE}?state=starting&enabled=1&slow=1")
            time.sleep(0.4)
            early = driver.find_element(By.ID, "lab-title").text
            time.sleep(1.6)
            late = driver.find_element(By.ID, "lab-title").text
            print("slow answer:", repr(early), "->", repr(late))
            if early != "Suche Learner Lab …" or late != "Lab startet …":
                failures.append(f"placeholder while waiting: {early!r} -> {late!r}")
            # Cached state from storage.session is shown at once, even with a slow background.
            driver.get(f"{BASE}?state=ready&enabled=1&slow=1&prefill=1")
            time.sleep(0.4)
            early = driver.find_element(By.ID, "lab-title").text
            print("prefilled:", repr(early))
            if early != "Lab bereit":
                failures.append(f"prefill: {early!r}")
            driver.get(f"{BASE}?state=ready&enabled=1")
            time.sleep(0.4)
            driver.find_element(By.ID, "test").click()
            time.sleep(0.3)
            sent = driver.execute_script("return window.__sent")
            res = driver.find_element(By.ID, "test-result").text
            print("test button ->", sent, repr(res))
            if "test-notification" not in sent or "Gesendet" not in res:
                failures.append("test button")
            driver.find_element(By.CSS_SELECTOR, ".switch").click()
            time.sleep(0.2)
            saved = driver.execute_script("return window.__saved")
            print("switch ->", saved, driver.find_element(By.ID, "mode").text)
            if not saved or saved.get("enabled") is not False:
                failures.append("switch")
            driver.find_element(By.ID, "lab").click()
            time.sleep(0.2)
            print("card click focused tab", driver.execute_script("return window.__focused"))
            if driver.execute_script("return window.__focused") != 12:
                failures.append("card click")
    finally:
        driver.quit()
server.shutdown()
print("FAILURES:", failures or "none")
sys.exit(1 if failures else 0)
