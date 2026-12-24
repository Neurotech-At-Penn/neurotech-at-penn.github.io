#!/usr/bin/env python3
"""Shows the website on this computer:  python3 _build/serve.py  and open http://localhost:8000

`python3 -m http.server` does nearly the same, but it drops files when a page asks for many at once,
and then a drawing or a demo stays empty. This one lets them wait in line.
Another port:  python3 _build/serve.py 8123
"""
import functools
import http.server
import pathlib
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-cache")  # a reload always shows the last change
        super().end_headers()

    def log_message(self, *args):
        pass


class Server(http.server.ThreadingHTTPServer):
    request_queue_size = 128


if __name__ == "__main__":
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
    try:
        server = Server(("127.0.0.1", port), functools.partial(Handler, directory=str(ROOT)))
    except OSError:
        sys.exit(f"Port {port} is taken by another program. Try: python3 _build/serve.py {port + 1}")
    print(f"The site is at http://localhost:{port} (Ctrl+C stops it)", flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
