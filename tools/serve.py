#!/usr/bin/env python3
"""手元で確かめるための配信（リポジトリの根を http://127.0.0.1:8765/ に出す）。

    python3 tools/serve.py          # 止めるときは Ctrl+C
    python3 tools/serve.py 9000     # 番号を変える

`python3 -m http.server` との違いは 1 つだけ: ブラウザに何も覚えさせない（Cache-Control: no-store）。
CSS や JS を直してすぐ読み込み直しても、古いバージョンが出ない。
"""
import sys
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8765


class NoStoreHandler(SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, format, *args):  # 1 行ずつの記録は出さない
        pass


if __name__ == "__main__":
    server = ThreadingHTTPServer(("127.0.0.1", PORT), partial(NoStoreHandler, directory=str(ROOT)))
    print(f"http://127.0.0.1:{PORT}/")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        pass
