"""Read-only local preview with byte range support for the short film."""
import os,re,sys,webbrowser
from pathlib import Path
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
from functools import partial
site=Path(__file__).resolve().parents[1]/'site'
class Site(SimpleHTTPRequestHandler):
    def list_directory(self,path):self.send_error(403);return None
    def end_headers(self):
        self.send_header('Cache-Control','no-store')
        self.send_header('X-Content-Type-Options','nosniff')
        super().end_headers()
    def send_head(self):
        p=Path(self.translate_path(self.path)).resolve()
        if not p.is_relative_to(site):
            self.send_error(403);return None
        self.left=None
        rng=self.headers.get('Range','')
        if rng and p.is_file():
            m=re.fullmatch(r'bytes=(\d*)-(\d*)',rng)
            size=p.stat().st_size
            if m and any(m.groups()):
                a,b=m.groups()
                start=int(a) if a else max(0,size-int(b))
                end=min(int(b),size-1) if a and b else size-1
                if 0<=start<=end<size:
                    self.left=end-start+1
                    self.send_response(206)
                    self.send_header('Content-Type',self.guess_type(str(p)))
                    self.send_header('Accept-Ranges','bytes')
                    self.send_header('Content-Length',str(self.left))
                    self.send_header('Content-Range',f'bytes {start}-{end}/{size}')
                    self.end_headers()
                    f=p.open('rb');f.seek(start);return f
            self.send_error(416);return None
        return super().send_head()
    def copyfile(self,source,output):
        try:
            if self.left is None:return super().copyfile(source,output)
            while self.left:
                buf=source.read(min(262144,self.left))
                if not buf:break
                output.write(buf);self.left-=len(buf)
        except (ConnectionAbortedError,ConnectionResetError,BrokenPipeError):pass
    def log_message(self,*args):pass
if __name__=='__main__':
    with ThreadingHTTPServer(('127.0.0.1',0),partial(Site,directory=str(site))) as server:
        url='http://127.0.0.1:%d/'%server.server_port
        print(url,flush=True)
        if '--no-browser' not in sys.argv:webbrowser.open(url+('?east=1#walk' if '--walk' in sys.argv else ''))
        try:server.serve_forever()
        except KeyboardInterrupt:pass
