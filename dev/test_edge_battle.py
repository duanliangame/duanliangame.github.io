"""Run Chromium against the Cloudflare relay in Wrangler's local runtime and a fake DB."""
import base64
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import os
import signal
from pathlib import Path
import shutil
from socket import socket
import subprocess
import sys
from tempfile import TemporaryDirectory
from threading import Thread
from time import monotonic, sleep
from urllib.request import urlopen


ROOT = Path(__file__).resolve().parent.parent


class AdmissionDatabase(BaseHTTPRequestHandler):
    def log_message(self, *_):
        pass

    def do_POST(self):
        try:
            token = self.headers["authorization"].split()[1].split(".")
            claim = json.loads(base64.urlsafe_b64decode(token[1] + "=" * (-len(token[1]) % 4)))
            request = json.loads(self.rfile.read(int(self.headers["content-length"])))
            valid = (self.path == "/rest/v1/rpc/online_game" and
                     token[-1] == "localtest" and request["p_game"] == claim["id"] and
                     claim["sub"] in (claim["host"], claim["guest"]))
        except (KeyError, IndexError, ValueError):
            valid = False
        data = {"host": claim["host"], "guest": claim["guest"], "setup": {"protocol": 35}} if valid else None
        body = json.dumps(data).encode()
        self.send_response(200)
        self.send_header("content-type", "application/json")
        self.send_header("content-length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)


with TemporaryDirectory(prefix="duanlian-battle-test-") as temporary, ThreadingHTTPServer(("127.0.0.1", 0), AdmissionDatabase) as database:
    thread = Thread(target=database.serve_forever, daemon=True)
    thread.start()
    with socket() as port_holder:
        port_holder.bind(("127.0.0.1", 0))
        port = port_holder.getsockname()[1]
    origin = f"http://127.0.0.1:{port}"
    page_origin = os.environ["URL"].split("/index.html")[0]
    npx = shutil.which("npx.cmd") or shutil.which("npx")
    command = [
        npx, "--yes", "wrangler@4.173.0", "dev", "--config", str(ROOT / "edge/battle/wrangler.toml"),
        "--local", "--ip", "127.0.0.1", "--port", str(port), "--persist-to", temporary,
        "--var", f"SUPABASE_URL:http://127.0.0.1:{database.server_port}",
        "--var", "SUPABASE_PUBLISHABLE_KEY:mock",
        "--var", "EDGE_TICKET_SECRET:locally-generated-fixture-32-bytes-only",
        "--var", "ALLOWED_ORIGINS:" + page_origin,
    ]
    env = os.environ | {"WRANGLER_SEND_METRICS":"false", "DUANLIAN_TEST_EDGE":origin, "RTC":"off", "SHOTS":temporary}
    process = subprocess.Popen(command, env=env, cwd=temporary, start_new_session=os.name != "nt")
    try:
        until = monotonic() + 55
        while monotonic() < until:
            if process.poll() is not None:
                raise RuntimeError(f"Wrangler exited {process.returncode}")
            try:
                with urlopen(origin + "/health", timeout=1) as health:
                    if json.load(health) == {"relay":"duanlian-v1"}:
                        break
            except OSError:
                sleep(.4)
        else:
            raise RuntimeError("Local battle relay did not start")
        job = ["dev/test_friends.py"] if "--friends" in sys.argv else ["dev/test_online.py", "50", "40", "reload", "0.15"]
        subprocess.run([sys.executable, *job], cwd=ROOT, env=env, check=True)
    finally:
        if process.poll() is None:
            if os.name == "nt":
                subprocess.run(["taskkill", "/PID", str(process.pid), "/T", "/F"],
                               stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False)
            else:
                os.killpg(process.pid, signal.SIGTERM)
            process.wait(timeout=10)
        database.shutdown()
        thread.join(timeout=5)
