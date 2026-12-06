import http.server
import socketserver

class BrotliHandler(http.server.SimpleHTTPRequestHandler):
    def guess_type(self, path):
        clean_path = path.split('?')[0]
        if clean_path.endswith('.wasm.br'):
            return 'application/wasm'
        if clean_path.endswith('.js.br'):
            return 'application/javascript'
        if clean_path.endswith('.data.br'):
            return 'application/octet-stream'
        return super().guess_type(path)

    def end_headers(self):
        clean_path = self.path.split('?')[0]
        if clean_path.endswith('.br'):
            self.send_header('Content-Encoding', 'br')
        super().end_headers()

PORT = 8081
socketserver.TCPServer.allow_reuse_address = True
with socketserver.TCPServer(("", PORT), BrotliHandler) as httpd:
    print(f"Brotli 伺服器已啟動：http://127.0.0.1:{PORT}")
    httpd.serve_forever()