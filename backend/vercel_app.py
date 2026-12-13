"""
Vercel entrypoint. Vercel routes /api/* to this service and keeps the
original path, while the app's routes have no /api prefix (nginx strips it
in the Docker setup). Mark /api as the ASGI root_path: Starlette then
matches routes without it, but still includes it in URLs it builds, such
as trailing-slash redirects.
"""
from app.main import app as _app

PREFIX = "/api"


async def app(scope, receive, send):
    if scope["type"] in ("http", "websocket"):
        path = scope.get("path", "")
        if path == PREFIX or path.startswith(PREFIX + "/"):
            scope = {**scope, "root_path": scope.get("root_path", "") + PREFIX}
    await _app(scope, receive, send)
