"""Local, single-user backup service for the loopback training site."""
import json
import sqlite3
from pathlib import Path
from http.server import BaseHTTPRequestHandler, HTTPServer

ORIGIN = "http://127.0.0.1:8770"
folder = Path.home() / "Library" / "Application Support" / "TempoChess"
folder.mkdir(mode=0o700, parents=True, exist_ok=True)
db = sqlite3.connect(folder / "progress.sqlite")
db.execute("CREATE TABLE IF NOT EXISTS progress (key TEXT PRIMARY KEY, value TEXT)")


class Backup(BaseHTTPRequestHandler):
    def allowed(self):
        return (self.headers.get("Origin") == ORIGIN and
                self.headers.get("Host") == "127.0.0.1:8771" and self.path == "/progress")

    def reply(self, body):
        self.send_response(200)
        self.send_header("Access-Control-Allow-Origin", ORIGIN)
        self.send_header("Cache-Control", "no-store")
        self.send_header("Content-Type", "application/json")
        self.end_headers()
        self.wfile.write(json.dumps(body).encode())

    def do_GET(self):
        if not self.allowed():
            return self.send_error(403)
        self.reply(dict(db.execute("SELECT key,value FROM progress")))

    def do_POST(self):
        if not self.allowed():
            return self.send_error(403)
        try:
            length = int(self.headers["Content-Length"])
            if not 0 < length < 16000000:
                raise ValueError()
            changes = json.loads(self.rfile.read(length))
            if not isinstance(changes, dict):
                raise ValueError()
            with db:
                for key, value in changes.items():
                    if not key.startswith(("tempo:", "openreps:")):
                        raise ValueError()
                    if value is None:
                        db.execute("DELETE FROM progress WHERE key=?", (key,))
                    elif isinstance(value, str):
                        db.execute("INSERT OR REPLACE INTO progress VALUES (?,?)", (key, value))
                    else:
                        raise ValueError()
        except (ValueError, TypeError):
            return self.send_error(400)
        self.reply(True)


if __name__ == "__main__":
    HTTPServer(("127.0.0.1", 8771), Backup).serve_forever()
