# Hands one request at a time to the project's own request handler, the way a network connection would.
import io, json


class _Wire:
    def settimeout(self, *a): pass
    def setsockopt(self, *a): pass


def serve(handler, host, jar=None):
    def answer(method, path, headers, body):
        head = json.loads(headers); head = {k: v for k, v in head.items() if k.lower() not in ("host", "origin", "cookie", "content-length", "accept-encoding")}
        body = body.to_bytes() if hasattr(body, "to_bytes") else bytes(body)
        head["Host"] = host; head["Content-Length"] = str(len(body))
        if jar: head["Cookie"] = "; ".join(f"{k}={v}" for k, v in jar.items())
        text = f"{method} {path} HTTP/1.1\r\n" + "".join(f"{k}: {v}\r\n" for k, v in head.items()) + "\r\n"
        h = handler.__new__(handler); h.request = h.connection = _Wire(); h.client_address = ("127.0.0.1", 1); h.server = None; h.close_connection = True
        h.rfile = io.BytesIO(text.encode("latin-1", "replace") + body); h.wfile = io.BytesIO(); h.raw_requestline = h.rfile.readline(65537)
        if h.parse_request(): getattr(h, "do_" + method)()
        top, _, data = h.wfile.getvalue().partition(b"\r\n\r\n"); lines = top.decode("latin-1").split("\r\n"); out = []
        for line in lines[1:]:
            k, _, v = line.partition(":"); v = v.strip()
            if k.lower() == "set-cookie" and jar is not None:
                name, _, value = v.split(";")[0].partition("=")
                if value and "Max-Age=0" not in v: jar[name] = value
                else: jar.pop(name, None)
            elif k.lower() not in ("content-length", "date", "server"): out.append((k, v))
        return int(lines[0].split()[1]), out, data
    return answer
