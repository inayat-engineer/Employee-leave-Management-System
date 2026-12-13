from urllib.parse import urlparse

from starlette.middleware.base import BaseHTTPMiddleware
from starlette.requests import Request
from starlette.responses import JSONResponse

from app.core.config import settings

UNSAFE_METHODS = {"POST", "PUT", "PATCH", "DELETE"}


def _allowed_origins() -> set[str]:
    origins = {o.strip().rstrip("/") for o in settings.CORS_ORIGINS.split(",") if o.strip()}
    origins.add(settings.FRONTEND_URL.rstrip("/"))
    return origins


class SecurityMiddleware(BaseHTTPMiddleware):
    """
    1. CSRF defence in depth. The auth cookie is already SameSite=Lax, which
       stops most cross-site POSTs. This also rejects any state-changing
       request whose Origin (or Referer) is a site we don't serve. Requests
       with neither header (curl, server-to-server) carry no browser cookie
       risk and are let through.
    2. Security headers on every API response, so they apply even if the
       backend is reached without nginx in front.
    """

    def __init__(self, app):
        super().__init__(app)
        self.allowed = _allowed_origins()

    def _origin_ok(self, request: Request) -> bool:
        source = request.headers.get("origin") or request.headers.get("referer")
        if not source:
            return True
        parsed = urlparse(source)
        origin = f"{parsed.scheme}://{parsed.netloc}"
        if origin in self.allowed:
            return True
        # Same-origin through the reverse proxy: page and API share a host.
        host = request.headers.get("x-forwarded-host") or request.headers.get("host")
        return bool(host) and parsed.netloc == host

    async def dispatch(self, request: Request, call_next):
        if request.method in UNSAFE_METHODS and not self._origin_ok(request):
            return JSONResponse(status_code=403, content={"detail": "Cross-site request blocked."})

        response = await call_next(request)
        response.headers.setdefault("X-Content-Type-Options", "nosniff")
        response.headers.setdefault("X-Frame-Options", "DENY")
        response.headers.setdefault("Referrer-Policy", "strict-origin-when-cross-origin")
        path = request.url.path
        root = request.scope.get("root_path", "")
        if root and path.startswith(root):
            path = path[len(root):]
        if not path.startswith(("/docs", "/redoc", "/openapi.json")):
            # API responses carry personal data; never let a shared cache or
            # the browser's back/forward cache keep them.
            response.headers.setdefault("Cache-Control", "no-store")
        return response
