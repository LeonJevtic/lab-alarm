"""
Renders the three addons.mozilla.org screenshots (1280×800 PNG) from listing.html.

    python docs/screenshots/render.py [output-folder]

Default output: docs/images/ in this repository (the README uses the same files). The popup
in shot 3 is the real popup (popup.html/css/js and common.js copied from the extension) with
the browser API stubbed. Needs Pillow and Chrome or Chromium; the CHROME environment variable
overrides the browser path when it is not found automatically.
"""
import functools, http.server, os, pathlib, shutil, subprocess, sys, tempfile, threading

from PIL import Image

HERE = pathlib.Path(__file__).resolve().parent
REPO = HERE.parent.parent
OUT = pathlib.Path(sys.argv[1]).resolve() if len(sys.argv) > 1 else REPO / "docs" / "images"
SHOTS = {"1": "1-start-lab.png", "2": "2-benachrichtigung.png", "3": "3-popup.png"}
WIDTH, HEIGHT = 1280, 800

STUB = r"""
(() => {
  const q = new URLSearchParams(location.search);
  const state = q.get('state');
  const local = { enabled: q.get('enabled') !== '0' };
  const labs = state && state !== 'none' ? { 7: { state, label: '', service: 'AWS', frameId: 0, at: 1 } } : {};
  window.browser = {
    storage: {
      local: { get: async (d) => ({ ...d, ...local }), set: async (i) => Object.assign(local, i) },
      session: { get: async () => ({ labs }) },
      onChanged: { addListener() {} },
    },
    runtime: { sendMessage: async (m) => (m.type === 'get-labs' ? labs : undefined) },
    tabs: { update: async (id) => ({ id, windowId: 1 }) },
    windows: { update: async () => {} },
  };
  if (q.get('test') === '1') {
    addEventListener('load', () => setTimeout(() => document.getElementById('test').click(), 150));
  }
})();
"""


def find_chrome() -> str:
    """CHROME if set, else a Chrome or Chromium on PATH or in its usual install location."""
    if os.environ.get("CHROME"):
        return os.environ["CHROME"]
    for name in ("chrome", "google-chrome", "google-chrome-stable", "chromium", "chromium-browser"):
        found = shutil.which(name)
        if found:
            return found
    candidates = [
        pathlib.Path(os.environ.get(var, "")) / "Google" / "Chrome" / "Application" / "chrome.exe"
        for var in ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA")
        if os.environ.get(var)
    ]
    candidates.append(pathlib.Path("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"))
    for path in candidates:
        if path.is_file():
            return str(path)
    raise SystemExit("Chrome or Chromium not found: set CHROME to the path of the browser executable")


class QuietHandler(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def build_site(root: pathlib.Path) -> None:
    shutil.copy(HERE / "listing.html", root / "listing.html")
    shutil.copy(REPO / "icons" / "icon-128.png", root / "icon-128.png")
    shutil.copy(REPO / "common.js", root / "common.js")
    shutil.copytree(REPO / "icons", root / "icons")
    shutil.copytree(REPO / "popup", root / "popup")
    (root / "popup" / "stub.js").write_text(STUB, encoding="utf-8")
    html = (root / "popup" / "popup.html").read_text(encoding="utf-8")
    marker = '<script src="../common.js"></script>'
    if marker not in html:
        raise SystemExit("popup.html changed: cannot inject the API stub")
    html = html.replace(marker, '<script src="stub.js"></script>\n  ' + marker)
    (root / "popup" / "harness.html").write_text(html, encoding="utf-8")


def main() -> None:
    chrome = find_chrome()
    OUT.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory() as tmp:
        root = pathlib.Path(tmp)
        build_site(root)
        server = http.server.ThreadingHTTPServer(("127.0.0.1", 0), functools.partial(QuietHandler, directory=str(root)))
        threading.Thread(target=server.serve_forever, daemon=True).start()
        base = f"http://127.0.0.1:{server.server_address[1]}/listing.html"
        try:
            for shot, name in SHOTS.items():
                raw = root / f"raw-{shot}.png"
                cmd = [
                    chrome, "--headless=new", "--hide-scrollbars", "--force-device-scale-factor=1",
                    "--window-size=1296,895", "--force-dark-mode", "--force-prefers-reduced-motion",
                    "--virtual-time-budget=3000", "--no-first-run", "--no-default-browser-check",
                    f"--user-data-dir={root / 'profile'}", f"--screenshot={raw}", f"{base}?shot={shot}",
                ]
                subprocess.run(cmd, check=True, capture_output=True, timeout=120)
                image = Image.open(raw)
                if image.width < WIDTH or image.height < HEIGHT:
                    raise SystemExit(f"shot {shot}: Chrome wrote {image.size}, expected at least {WIDTH}×{HEIGHT}")
                image.crop((0, 0, WIDTH, HEIGHT)).convert("RGB").save(OUT / name, optimize=True)
                print(f"{OUT / name}  (raw {image.width}×{image.height})")
        finally:
            server.shutdown()


if __name__ == "__main__":
    main()
