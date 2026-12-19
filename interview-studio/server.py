"""Local, dependency-free demo web server. Bind only to loopback."""
import importlib.util
import json
import os
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from agents import run_turn, MODEL
from pose import analyze_jpeg, MODEL_NAME

ROOT = Path(__file__).resolve().parent / "static"
PORT = int(os.getenv("STUDIO_PORT", "8765"))

class Handler(BaseHTTPRequestHandler):
    server_version = "AIJAStudio/1.0"

    def log_message(self, *args):
        # Do not store transcript, camera data, or query strings in logs.
        pass

    def respond(self, code, data, content_type="application/json"):
        body = json.dumps(data).encode("utf-8") if content_type == "application/json" else data
        self.send_response(code)
        self.send_header("Content-Type", content_type)
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Cache-Control", "no-store")
        self.send_header("X-Content-Type-Options", "nosniff")
        self.send_header("Referrer-Policy", "no-referrer")
        self.send_header("Content-Security-Policy",
                         "default-src 'self'; script-src 'self'; style-src 'self'; "
                         "img-src 'self' blob: data:; media-src 'self' blob:; "
                         "connect-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'")
        self.end_headers()
        self.wfile.write(body)

    def local_request(self):
        allowed = {f"localhost:{PORT}", f"127.0.0.1:{PORT}"}
        if self.headers.get("Host") not in allowed:
            return False
        origin = self.headers.get("Origin")
        return not origin or origin in {f"http://{host}" for host in allowed}

    def do_GET(self):
        if not self.local_request():
            return self.respond(403, {"error": "Local requests only."})
        if self.path == "/api/status":
            return self.respond(200, {
                "astra": bool(os.getenv("OPENAI_API_KEY") and importlib.util.find_spec("openai")),
                "model": MODEL, "pose": bool(importlib.util.find_spec("ultralytics") and
                                           importlib.util.find_spec("PIL")),
                "pose_model": MODEL_NAME,
            })
        files = {"/": ("index.html", "text/html; charset=utf-8"),
                 "/app.js": ("app.js", "text/javascript; charset=utf-8"),
                 "/style.css": ("style.css", "text/css; charset=utf-8")}
        if self.path in files:
            name, mime = files[self.path]
            return self.respond(200, (ROOT / name).read_bytes(), mime)
        return self.respond(404, {"error": "Not found"})

    def do_POST(self):
        if not self.local_request():
            return self.respond(403, {"error": "Local requests only."})
        try:
            size = int(self.headers.get("Content-Length", "0"))
            limit = 500_000 if self.path == "/api/pose" else 100_000
            if not 0 < size <= limit:
                return self.respond(413, {"error": "Request too large or empty"})
            if self.path == "/api/turn":
                if self.headers.get_content_type() != "application/json":
                    return self.respond(415, {"error": "Expected JSON"})
                data = json.loads(self.rfile.read(size))
                if isinstance(data, dict) and data.get("engine") == "astra" and not os.getenv("OPENAI_API_KEY"):
                    return self.respond(503, {"error": "Astra is not configured; choose Local demo."})
                return self.respond(200, run_turn(data))
            if self.path == "/api/pose":
                if self.headers.get_content_type() != "image/jpeg":
                    return self.respond(415, {"error": "Expected JPEG"})
                if self.headers.get("X-Studio-Consent") != "camera-frame":
                    return self.respond(403, {"error": "Start pose analysis explicitly."})
                return self.respond(200, analyze_jpeg(self.rfile.read(size)))
            return self.respond(404, {"error": "Not found"})
        except (ValueError, json.JSONDecodeError) as e:
            return self.respond(400, {"error": str(e)[:200]})
        except ImportError:
            return self.respond(503, {"error": "Install the optional dependency in requirements.txt."})
        except Exception:
            # Avoid echoing credentials, provider payloads, or local filesystem paths.
            return self.respond(503, {"error": "Agent or model unavailable. Check setup and retry."})

if __name__ == "__main__":
    print(f"AIJA Interview Studio: http://127.0.0.1:{PORT}")
    ThreadingHTTPServer(("127.0.0.1", PORT), Handler).serve_forever()
