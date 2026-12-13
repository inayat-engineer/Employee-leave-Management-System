"""
Vercel entrypoint. Vercel routes /api/* to this service but keeps the
original path, while the app's routes have no /api prefix (nginx strips it
in the Docker setup). Strip it here so both deployments share one app.
"""
from app.main import app as _app


async def app(scope, receive, send):
    if scope["type"] in ("http", "websocket"):
        path = scope.get("path", "")
        if path == "/api" or path.startswith("/api/"):
            scope = dict(scope)
            scope["path"] = path[4:] or "/"
            raw = scope.get("raw_path")
            if raw and raw.startswith(b"/api"):
                scope["raw_path"] = raw[4:] or b"/"
    await _app(scope, receive, send)
