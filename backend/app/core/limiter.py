import ipaddress

from slowapi import Limiter
from starlette.requests import Request

from app.core.config import settings

_TRUSTED_PROXIES = {ip.strip() for ip in settings.TRUSTED_PROXIES.split(",") if ip.strip()}


def _is_trusted_proxy(peer: str) -> bool:
    if peer in _TRUSTED_PROXIES:
        return True
    if settings.TRUST_PRIVATE_PROXIES:
        try:
            return ipaddress.ip_address(peer).is_private
        except ValueError:
            return False
    return False


def get_real_client_ip(request: Request) -> str:
    """
    Returns the client IP used for rate limiting and audit logs.

    X-Forwarded-For is only trusted when the request's direct peer is a
    known proxy (nginx on the Docker network). Previously the header was
    trusted from anyone, so a client reaching the backend directly (port
    8000 was published in docker-compose) could send a fresh fake
    X-Forwarded-For on every request and never hit a rate limit.

    Nginx overwrites X-Forwarded-For with $remote_addr (see nginx.conf),
    so the value that reaches us through nginx is one nginx itself saw.
    """
    peer = request.client.host if request.client else "unknown"
    forwarded_for = request.headers.get("x-forwarded-for")
    if settings.BEHIND_VERCEL:
        # Vercel's edge replaces any client-sent X-Forwarded-For with the
        # address it saw, so here the left-most entry is the real client.
        real = request.headers.get("x-real-ip") or (forwarded_for or "").split(",")[0].strip()
        return real or peer
    if forwarded_for and _is_trusted_proxy(peer):
        # Take the right-most entry: the one appended by our own proxy.
        return forwarded_for.split(",")[-1].strip() or peer
    return peer


limiter = Limiter(key_func=get_real_client_ip)
