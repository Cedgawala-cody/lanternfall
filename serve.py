"""Tiny local server for Lanternfall: python serve.py [port]

Same as `python -m http.server`, plus two fixes: it always sends .js files with the
right type (some Windows setups do not), and it never caches, so edits show on reload.
Only this computer can reach it.
"""
import functools, http.server, os, sys, threading, webbrowser

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8137


class Handler(http.server.SimpleHTTPRequestHandler):
    extensions_map = {**http.server.SimpleHTTPRequestHandler.extensions_map,
                      ".js": "text/javascript", ".css": "text/css", ".webp": "image/webp"}

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, *args):
        pass


if __name__ == "__main__":
    root = os.path.dirname(os.path.abspath(__file__))
    url = f"http://localhost:{PORT}"
    try:
        server = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), functools.partial(Handler, directory=root))
    except OSError:
        print(f"Port {PORT} is busy. If the game is already running, open {url}")
        print(f"Otherwise try: python serve.py {PORT + 1}  (saves are separate for each port)")
        sys.exit(1)
    print(f"Lanternfall is running at {url}\nKeep this window open while you play. Press Ctrl+C to stop.")
    threading.Timer(0.5, webbrowser.open, [url]).start()
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
