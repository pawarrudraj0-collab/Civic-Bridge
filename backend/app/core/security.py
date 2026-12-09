"""Pure ASGI HTTP security headers middleware for CivicBridge."""

from typing import List, Tuple

from starlette.types import ASGIApp, Message, Receive, Scope, Send

CONTENT_SECURITY_POLICY = (
    "default-src 'self'; "
    "script-src 'self'; "
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; "
    "font-src 'self' https://fonts.gstatic.com data:; "
    "img-src 'self' blob: data: https://*.supabase.co; "
    "connect-src 'self'; "
    "frame-ancestors 'none'; "
    "base-uri 'self'; "
    "form-action 'self'; "
    "object-src 'none'"
)

_BASE_SECURITY_HEADERS: List[Tuple[bytes, bytes]] = [
    (b"x-content-type-options", b"nosniff"),
    (b"x-frame-options", b"DENY"),
    (b"referrer-policy", b"strict-origin-when-cross-origin"),
    (b"permissions-policy", b"camera=(), microphone=(self), geolocation=()"),
]
_CSP_HEADER = (b"content-security-policy", CONTENT_SECURITY_POLICY.encode("latin-1"))


class SecurityHeadersMiddleware:
    """Pure ASGI middleware attaching security headers without BaseHTTPMiddleware buffering."""

    def __init__(self, app: ASGIApp) -> None:
        self.app = app

    async def __call__(self, scope: Scope, receive: Receive, send: Send) -> None:
        if scope["type"] != "http":
            await self.app(scope, receive, send)
            return

        path: str = scope.get("path", "")
        include_csp = not path.startswith(("/api/docs", "/api/redoc"))

        async def send_with_security_headers(message: Message) -> None:
            if message["type"] == "http.response.start":
                headers = list(message.get("headers", []))
                existing_keys = {k.lower() for k, _ in headers}
                for key, value in _BASE_SECURITY_HEADERS:
                    if key not in existing_keys:
                        headers.append((key, value))
                if include_csp and b"content-security-policy" not in existing_keys:
                    headers.append(_CSP_HEADER)
                message["headers"] = headers
            await send(message)

        await self.app(scope, receive, send_with_security_headers)
