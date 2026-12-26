import http.server,os
R='/tmp/claude-0/s/033905966916/scratchpad/options/c'; L='/tmp/claude-0/s/033905966916/scratchpad/kit/work-c'
class H(http.server.SimpleHTTPRequestHandler):
    def translate_path(s,p):
        p=p.split('?')[0].split('#')[0]
        if p.startswith('/lab/'): p=p[5:]; q=L+'/r/'+p; return q if os.path.exists(q) else L+'/'+p
        return R+(p if p!='/' else '/index.html')
    def end_headers(s): s.send_header('Cache-Control','no-store'); super().end_headers()
    def log_message(s,*a): pass
http.server.ThreadingHTTPServer(('127.0.0.1',8103),H).serve_forever()
