#!/usr/bin/env python3
"""Prepboard server: serves dist/ and keeps imported Chess.com games in database/.

GET /api/player/<user>  -> that player's stored games ({"months": {"YYYY/MM": {"final": bool, "games": [...]}}}); empty months if none
PUT /api/player/<user>  -> replace that player's stored games
The database is capped at 2 GB. When a save would exceed it, the least recently visited players are deleted
first. A player whose games alone exceed the cap is not stored at all. A deleted database/ folder is recreated empty.
"""
import json, os, re, sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer

ROOT = os.path.dirname(os.path.abspath(__file__))
DB = os.path.join(ROOT, 'database')
CAP = 2 * 1024 ** 3


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):  # no per-request lines in the terminal
        pass

    def end_headers(self):
        self.send_header('Cache-Control', 'no-cache')  # browsers re-check files, so updates are never mixed with stale copies
        self.send_header('Cross-Origin-Opener-Policy', 'same-origin')  # these two make the page cross-origin isolated,
        self.send_header('Cross-Origin-Embedder-Policy', 'credentialless')  # which the multi-threaded engine needs (credentialless keeps Google Fonts working)
        super().end_headers()

    def player_file(self):
        m = re.fullmatch(r'/api/player/([a-z0-9_-]{1,50})', self.path)
        if m:
            os.makedirs(DB, exist_ok=True)
            return os.path.join(DB, m[1] + '.json')

    def reply(self, code, body=b''):
        self.send_response(code)
        self.send_header('Content-Type', 'application/json')
        self.send_header('Content-Length', str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def do_GET(self):
        if not self.path.startswith('/api/'):
            return super().do_GET()
        f = self.player_file()
        if not f:
            return self.reply(400)
        if not os.path.exists(f):
            return self.reply(200, b'{"months": {}}')  # nothing stored yet (200 keeps the browser console clean)
        os.utime(f)  # file time = last visit; the least recently visited player is evicted first
        with open(f, 'rb') as fh:
            self.reply(200, fh.read())

    def do_PUT(self):
        f = self.player_file()
        if not f:
            return self.reply(400)
        size = int(self.headers.get('Content-Length', 0))
        if size > CAP:  # this player alone would not fit: store none of their games
            if os.path.exists(f):
                os.remove(f)
            self.close_connection = True
            return self.reply(413)
        body = self.rfile.read(size)
        try:
            json.loads(body)
        except ValueError:
            return self.reply(400)
        others = sorted((os.path.join(DB, x) for x in os.listdir(DB) if x.endswith('.json') and os.path.join(DB, x) != f), key=os.path.getmtime)
        used = sum(map(os.path.getsize, others))
        while used + size > CAP and others:
            victim = others.pop(0)
            used -= os.path.getsize(victim)
            os.remove(victim)
        with open(f + '.tmp', 'wb') as fh:
            fh.write(body)
        os.replace(f + '.tmp', f)
        self.reply(204)


if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8780
    os.makedirs(DB, exist_ok=True)
    server = ThreadingHTTPServer(('127.0.0.1', port), partial(Handler, directory=os.path.join(ROOT, 'dist')))
    print(f'Prepboard at http://localhost:{port} (Ctrl+C to stop)', flush=True)
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
