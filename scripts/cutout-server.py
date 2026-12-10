"""Local background cut-out service (BEN3, open source), started by `npm run dev` once `npm run cutout-setup` has run.

POST /cutout with the image bytes -> PNG with a transparent background, trimmed to the product with a small margin.
GET /health -> "ok". The model (about 430 MB) downloads on first use into ~/.u2net.
In production the same code runs as an AWS Lambda container (later).
"""
import io
import sys
import threading
import time
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

from PIL import Image
from rembg import new_session, remove

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8791
MODEL = 'ben3'

print(f'[cutout] loading {MODEL} (first run downloads it, about 430 MB)...', flush=True)
session = new_session(MODEL)
lock = threading.Lock()  # one image at a time: the model uses all cores
print(f'[cutout] ready on http://localhost:{PORT}', flush=True)


def cut(data: bytes) -> bytes:
    img = Image.open(io.BytesIO(data)).convert('RGB')
    with lock:
        out = remove(img, session=session)
    box = out.getchannel('A').point(lambda a: 255 if a > 8 else 0).getbbox()
    if box:
        pad = int(max(out.width, out.height) * 0.02)
        box = (max(0, box[0] - pad), max(0, box[1] - pad), min(out.width, box[2] + pad), min(out.height, box[3] + pad))
        out = out.crop(box)
    buf = io.BytesIO()
    out.save(buf, 'PNG')
    return buf.getvalue()


class Handler(BaseHTTPRequestHandler):
    def log_message(self, *args):
        pass

    def do_GET(self):
        self.send_response(200 if self.path == '/health' else 404)
        self.end_headers()
        self.wfile.write(b'ok')

    def do_POST(self):
        if self.path != '/cutout':
            self.send_response(404)
            self.end_headers()
            return
        try:
            data = self.rfile.read(int(self.headers.get('content-length', 0)))
            t = time.time()
            png = cut(data)
            print(f'[cutout] {len(data) // 1024} KB in {time.time() - t:.1f} s', flush=True)
            self.send_response(200)
            self.send_header('content-type', 'image/png')
            self.send_header('content-length', str(len(png)))
            self.end_headers()
            self.wfile.write(png)
        except Exception as e:  # keep serving
            print('[cutout] failed:', e, flush=True)
            self.send_response(500)
            self.end_headers()
            self.wfile.write(str(e).encode())


ThreadingHTTPServer(('127.0.0.1', PORT), Handler).serve_forever()
