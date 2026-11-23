"""
End-to-end test of the Lab-Alarm extension in a real Firefox (via Selenium/Marionette).

    python test/e2e/run_e2e.py                 all scenarios, headless
    python test/e2e/run_e2e.py --headed        watch it
    python test/e2e/run_e2e.py "--only=B reload with running lab"

Needs Firefox and `pip install selenium` (Selenium Manager finds or fetches geckodriver).
The test copy of the extension differs from the shipped one only in:
  * content script (and host permissions, if any) also match http://127.0.0.1 where the
    mock Vocareum workbench is served,
  * test-config.js + test-hook.js run before background.js and report notifications,
    content-script messages and the badge text to the mock server.
Every scenario gets a fresh Firefox profile, so no state leaks between scenarios.

Notifications on Linux CI: the checks look at the arguments of notifications.create (as
reported by test-hook.js), not at a notification on screen. Firefox resolves create() even
when the system has no notification service, as on a headless CI runner: the alert service
error is caught inside Firefox (toolkit/components/extensions/parent/ext-notifications.js)
and the notification is closed again. A rejected create() therefore means that the options
failed Firefox's schema validation, which is a failure on every platform.
"""
import http.server, json, pathlib, re, shutil, sys, threading, time

from selenium import webdriver
from selenium.webdriver.common.by import By
from selenium.webdriver.common.keys import Keys
from selenium.webdriver.firefox.options import Options
from selenium.common.exceptions import WebDriverException
from urllib3.exceptions import ReadTimeoutError

# The log contains "✓" and umlauts; keep printing when stdout is a file or pipe on Windows.
sys.stdout.reconfigure(encoding="utf-8", errors="replace")

HERE = pathlib.Path(__file__).resolve().parent
EXT_SRC = HERE.parent.parent  # the extension root
# Everything in the repository that is not part of the extension itself (mirrors ignoreFiles
# in web-ext-config.mjs; ".*" covers .git, .github, .venv and the other dotfiles).
NOT_EXTENSION = shutil.ignore_patterns(
    "test", "docs", ".*", "*.md", "LICENSE", "package.json", "package-lock.json",
    "node_modules", "web-ext-config.mjs", "web-ext-artifacts", "__pycache__",
    "desktop.ini", "Thumbs.db",
)
HEADLESS = "--headed" not in sys.argv
ONLY = [a.split("=", 1)[1] for a in sys.argv if a.startswith("--only=")]

events, events_lock = [], threading.Lock()
results = []


def check(name, ok, detail=""):
    results.append((name, bool(ok), detail))
    print(("PASS " if ok else "FAIL ") + name + (f"  [{detail}]" if detail else ""), flush=True)


class Handler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *a, **k):
        super().__init__(*a, directory=str(HERE / "mock"), **k)

    def log_message(self, *a):
        pass

    def do_POST(self):
        if self.path == "/report":
            body = self.rfile.read(int(self.headers.get("content-length", 0)))
            with events_lock:
                events.append(json.loads(body))
        self.send_response(204)
        self.send_header("access-control-allow-origin", "*")
        self.end_headers()


server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), Handler)
threading.Thread(target=server.serve_forever, daemon=True).start()
ORIGIN = f"http://127.0.0.1:{server.server_address[1]}"
MOCK = ORIGIN + "/main.html"

# ---- test copy of the extension ----
ext = HERE / "build" / "ext"
if ext.exists():
    shutil.rmtree(ext)
shutil.copytree(EXT_SRC, ext, ignore=NOT_EXTENSION)
manifest = json.loads((ext / "manifest.json").read_text(encoding="utf-8"))
manifest["content_scripts"][0]["matches"].append("http://127.0.0.1/*")
if "host_permissions" in manifest:
    manifest["host_permissions"].append("http://127.0.0.1/*")
manifest["background"]["scripts"][:0] = ["test-config.js", "test-hook.js"]
(ext / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
shutil.copy(HERE / "test-hook.js", ext / "test-hook.js")
(ext / "test-config.js").write_text(f"var TEST_REPORT_URL = '{ORIGIN}/report';\n", encoding="utf-8")


def snapshot():
    with events_lock:
        return list(events)


def clear():
    with events_lock:
        events.clear()


def of(kind, evs=None):
    return [e for e in (evs if evs is not None else snapshot()) if e["kind"] == kind]


def ready_notes(evs=None):
    return [e for e in of("notification", evs) if e["id"] == "lab-ready"]


def last_badge(evs=None):
    b = of("badge", evs)
    return b[-1]["text"] if b else None


def wait_for(predicate, timeout, step=0.25):
    end = time.time() + timeout
    while time.time() < end:
        value = predicate()
        if value:
            return value
        time.sleep(step)
    return predicate()


def new_driver():
    opts = Options()
    if HEADLESS:
        opts.add_argument("-headless")
    driver = webdriver.Firefox(options=opts)
    clear()
    driver.install_addon(str(ext), temporary=True)
    ok = wait_for(lambda: of("hook-loaded"), 20)  # the first start on a CI runner can be slow
    if not ok:
        raise RuntimeError("background page of the test copy did not start")
    return driver


# A browser that hangs or crashes (a WebDriver error, a driver call that times out) gets one
# more try with a fresh profile, so a slow CI runner does not fail the run. Failed checks are
# never retried, and the checks of the aborted attempt are discarded.
BROWSER_ERRORS = (WebDriverException, ReadTimeoutError)


def scenario(name):
    def wrap(fn):
        if ONLY and name not in ONLY:
            return fn
        for attempt in (1, 2):
            retry = " (second try after a browser error)" if attempt == 2 else ""
            print(f"\n--- {name}{retry}", flush=True)
            first_check = len(results)
            driver = None
            try:
                driver = new_driver()
                fn(driver)
                break
            except BROWSER_ERRORS as error:
                if attempt == 1:
                    print(f"browser error, trying once more: {repr(error)[:200]}", flush=True)
                    del results[first_check:]
                    continue
                check(f"{name}: ran without error", False, repr(error)[:300])
            except Exception as error:  # a crash in a scenario is a failed check, not an aborted run
                check(f"{name}: ran without error", False, repr(error)[:300])
                break
            finally:
                if driver:
                    try:
                        driver.quit()
                    except Exception:  # the browser may already be gone after a crash
                        pass
        return fn
    return wrap


def open_lab(driver, query):
    driver.switch_to.new_window("tab")
    driver.get(MOCK + query)
    return driver.current_window_handle


def background(driver):
    """Puts the lab tab into the background by opening a neutral tab in front of it."""
    driver.switch_to.new_window("tab")
    driver.get("about:blank")


# ---------------------------------------------------------------------------
@scenario("A real start, lab tab in background")
def _(driver):
    lab = open_lab(driver, "?scenario=start&delay=20")
    time.sleep(1.5)
    driver.find_element(By.ID, "launchclabsbtn").click()
    time.sleep(0.8)
    background(driver)
    wait_for(lambda: ready_notes(), 40)
    evs = snapshot()
    notes = ready_notes(evs)
    check("A: exactly one notification", len(notes) == 1, f"{len(notes)}")
    if notes:
        n = notes[0]
        opts = n["options"]
        check("A: notifications.create got a basic notification with icon, title and message only",
              sorted(opts) == ["iconUrl", "message", "title", "type"] and opts["type"] == "basic", str(sorted(opts)))
        # Resolves without a system notification service, too (see the module docstring).
        check("A: notifications.create resolved (options valid)", "error" not in n, n.get("error", n.get("result")))
        msg = opts["message"]
        lines = msg.split("\n")
        check("A: text with duration measured from the click", opts["title"] == "Dein Lab ist bereit"
              and len(lines) == 3
              and lines[0] == "Die AWS-Anzeige ist grün, du kannst loslegen."
              and re.fullmatch(r"Der Start hat (19|2[0-3]) s gedauert\.", lines[1])
              and lines[2] == "Klicken, um zum Lab zu wechseln.", msg.replace("\n", " | "))
        check("A: icon is the packaged PNG", opts["iconUrl"].endswith("/icons/icon-128.png"), opts["iconUrl"])
    msgs = [e["message"] for e in of("message", evs)]
    check("A: reported stopped -> starting -> ready(flagged)",
          [m["state"] for m in msgs] == ["stopped", "starting", "ready"] and msgs[-1]["ready"] is True,
          str([(m["state"], m.get("ready")) for m in msgs]))
    frames = {e["frameId"] for e in of("message", evs)}
    check("A: only the workbench frame reported (README iframe stays quiet)", len(frames) == 1, str(frames))
    time.sleep(0.6)
    check("A: badge shows the check mark", last_badge() == "✓", repr(last_badge()))
    driver.switch_to.window(lab)
    vis = driver.execute_script("return window.__visibility")
    check("A: lab tab really was hidden while the lab started", vis[:1] == ["hidden"], str(vis))
    driver.close()
    wait_for(lambda: last_badge() == "", 5)
    check("A: closing the lab tab clears the badge", last_badge() == "", repr(last_badge()))


@scenario("B reload with running lab")
def _(driver):
    open_lab(driver, "?scenario=running")
    time.sleep(3.5)
    evs = snapshot()
    msgs = [e["message"] for e in of("message", evs)]
    check("B: red then green reported", [m["state"] for m in msgs] == ["stopped", "ready"], str([m["state"] for m in msgs]))
    check("B: green not flagged as a start", bool(msgs) and msgs[-1].get("ready") is False, str(msgs[-1:]))
    check("B: no notification", not ready_notes(evs))
    time.sleep(0.6)
    check("B: badge still shows ready", last_badge() == "✓", repr(last_badge()))


@scenario("C button re-rendered")
def _(driver):
    open_lab(driver, "?scenario=replace&delay=6")
    time.sleep(1.5)
    driver.find_element(By.ID, "launchclabsbtn").click()
    background(driver)
    wait_for(lambda: ready_notes(), 20)
    check("C: notification when the light element is replaced", len(ready_notes()) == 1,
          str([e["message"]["state"] for e in of("message")]))


@scenario("D no click seen, long red")
def _(driver):
    open_lab(driver, "?scenario=auto&delay=17")
    background(driver)
    wait_for(lambda: ready_notes(), 30)
    notes = ready_notes()
    check("D: notification via the long-not-green fallback", len(notes) == 1, f"{len(notes)}")
    if notes:
        check("D: no duration claimed without a start signal", "gedauert" not in notes[0]["options"]["message"],
              notes[0]["options"]["message"].replace("\n", " | "))


@scenario("E two lab tabs")
def _(driver):
    a = open_lab(driver, "?scenario=start&delay=8")
    b = open_lab(driver, "?scenario=start&delay=8")
    time.sleep(1.5)
    driver.find_element(By.ID, "launchclabsbtn").click()
    driver.switch_to.window(a)
    driver.find_element(By.ID, "launchclabsbtn").click()
    background(driver)
    time.sleep(12)
    flagged = [e for e in of("message") if e["message"].get("ready")]
    check("E: both tabs detected the start", len(flagged) == 2, f"{len(flagged)}")
    check("E: but only one notification", len(ready_notes()) == 1, f"{len(ready_notes())}")


@scenario("F short fast-path guard")
def _(driver):
    # Yellow for 3 s on page load without a click (e.g. a status check) -> must not notify.
    open_lab(driver, "?scenario=start&delay=3")
    time.sleep(1)
    driver.execute_script("document.getElementById('vmstatus').className='led led-yellow'")
    time.sleep(3)
    driver.execute_script("document.getElementById('vmstatus').className='led led-green'")
    time.sleep(1)
    msgs = [e["message"] for e in of("message")]
    check("F: short yellow without click is no start", not ready_notes() and msgs and msgs[-1]["ready"] is False,
          str([(m["state"], m.get("ready")) for m in msgs]))


@scenario("G keyboard start on a span button")
def _(driver):
    # Start Lab rendered as <span role="button">Start Lab</span> without the guessed id,
    # started with the keyboard only (no click event): text match + keydown path.
    open_lab(driver, "?scenario=start&delay=4&startbtn=span")
    time.sleep(1.5)
    driver.find_element(By.ID, "startspan").send_keys(Keys.ENTER)
    background(driver)
    wait_for(lambda: ready_notes(), 12)
    check("G: Start Lab via keyboard counts as a start", len(ready_notes()) == 1, str([e["message"] for e in of("message")]))


@scenario("H reload during the start")
def _(driver):
    # Click, reload 15 s later while still yellow, green 10 s after the reload (< 15 s guard).
    lab = open_lab(driver, "?scenario=resume&delay=25")
    time.sleep(1.5)
    driver.find_element(By.ID, "launchclabsbtn").click()
    time.sleep(15)
    driver.refresh()
    time.sleep(1)
    background(driver)
    wait_for(lambda: ready_notes(), 20)
    notes = ready_notes()
    msgs = [(e["message"].get("state", "gone"), e["message"].get("ready")) for e in of("message")]
    check("H: notification although the tab was reloaded mid-start", len(notes) == 1, str(msgs))
    if notes:
        msg = notes[0]["options"]["message"]
        check("H: duration counts from the original click", re.search(r"Der Start hat 2[5-8] s gedauert\.", msg),
              msg.replace("\n", " | "))
    driver.switch_to.window(lab)
    left = driver.execute_script("return sessionStorage.getItem('lab-alarm:start-click')")
    check("H: saved click is cleared once the lab is green", left is None, repr(left))


@scenario("I reload of a running lab after a Start Lab click on green")
def _(driver):
    # Start Lab on a green lab (session timer reset) must not survive a reload as a "start".
    lab = open_lab(driver, "?scenario=running")
    time.sleep(2)
    driver.find_element(By.ID, "launchclabsbtn").click()
    time.sleep(0.5)
    driver.refresh()
    time.sleep(3)
    msgs = [(e["message"].get("state", "gone"), e["message"].get("ready")) for e in of("message")]
    check("I: no notification after the reload", not ready_notes(), str(msgs))


@scenario("J coming back by navigation does not reuse an old click")
def _(driver):
    # Click Start Lab, then open the lab page again by navigating (not reloading). The saved
    # click must be dropped, so a green light shortly after the page opens gives no notification.
    open_lab(driver, "?scenario=resume&delay=8")
    time.sleep(1.5)
    driver.find_element(By.ID, "launchclabsbtn").click()
    time.sleep(1)
    driver.get(MOCK + "?scenario=resume&delay=8")
    time.sleep(1)
    left = driver.execute_script("return sessionStorage.getItem('lab-alarm:start-click')")
    time.sleep(7)
    msgs = [(e["message"].get("state", "gone"), e["message"].get("ready")) for e in of("message")]
    check("J: saved click dropped after a navigation", left is None, repr(left))
    check("J: no notification", not ready_notes(), str(msgs))


server.shutdown()

failed = [r for r in results if not r[1]]
print(f"\n{len(results) - len(failed)}/{len(results)} checks passed")
for name, _, detail in failed:
    print("  FAILED:", name, detail)
sys.exit(1 if failed else 0)
