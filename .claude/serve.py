# Local preview: http.server, plus the partial downloads that video skipping needs
import sys,os,re,functools,http.server as h
class S(h.ThreadingHTTPServer): request_queue_size=256; daemon_threads=True
class H(h.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
    def send_head(self):
        m=re.match(r'bytes=(\d+)-(\d*)$',self.headers.get('Range') or ''); p=self.translate_path(self.path)
        if not m or not os.path.isfile(p): return super().send_head()
        n=os.path.getsize(p); a=int(m[1]); b=min(int(m[2] or n-1),n-1)
        if a>=n: self.send_error(416); return None
        self.send_response(206); self.send_header('Content-Type',self.guess_type(p)); self.send_header('Content-Range',f'bytes {a}-{b}/{n}'); self.send_header('Content-Length',str(b-a+1)); self.end_headers()
        f=open(p,'rb'); f.seek(a); left=[b-a+1]
        class F:
            def read(s,k=65536):
                d=f.read(min(k if k and k>0 else 65536,left[0])); left[0]-=len(d); return d
            def close(s): f.close()
        return F()
    def end_headers(self): self.send_header('Accept-Ranges','bytes'); super().end_headers()
S(('',int(sys.argv[1])),H).serve_forever()
