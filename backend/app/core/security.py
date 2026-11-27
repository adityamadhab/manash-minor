from collections import defaultdict, deque
import re
import time
from typing import Deque, Dict

from bs4 import BeautifulSoup
from fastapi import Request
from fastapi.responses import JSONResponse
from starlette.middleware.base import BaseHTTPMiddleware

CONTROL_CHARS_RE = re.compile(r"[\x00-\x08\x0b\x0c\x0e-\x1f\x7f]")


def sanitize_input_text(value: str | None) -> str:
    """Remove dangerous control/null bytes while preserving standard email text."""
    if not value:
        return ""
    cleaned = CONTROL_CHARS_RE.sub("", value)
    return cleaned.strip()


def strip_html_safely(raw_html: str) -> str:
    """Safely extract visible text from untrusted HTML without executing or fetching resources."""
    if not raw_html:
        return ""
    soup = BeautifulSoup(raw_html, "html.parser")
    for tag in soup(["script", "style", "iframe", "object", "embed", "noscript"]):
        tag.decompose()
    return soup.get_text(separator=" ")


class RequestSizeLimitMiddleware(BaseHTTPMiddleware):
    def __init__(self, app, max_bytes: int = 262144) -> None:
        super().__init__(app)
        self.max_bytes = max_bytes

    async def dispatch(self, request: Request, call_next):
        content_length = request.headers.get("content-length")
        if content_length:
            try:
                if int(content_length) > self.max_bytes:
                    return JSONResponse(
                        status_code=413,
                        content={
                            "detail": f"Request payload exceeds maximum allowed size of {self.max_bytes} bytes."
                        },
                    )
            except ValueError:
                return JSONResponse(status_code=400, content={"detail": "Invalid Content-Length header."})
        return await call_next(request)


class InMemoryRateLimiterMiddleware(BaseHTTPMiddleware):
    """Lightweight sliding-window rate limiter for prediction endpoints."""

    def __init__(self, app, max_requests: int = 120, window_seconds: int = 60) -> None:
        super().__init__(app)
        self.max_requests = max_requests
        self.window_seconds = window_seconds
        self._hits: Dict[str, Deque[float]] = defaultdict(deque)

    async def dispatch(self, request: Request, call_next):
        if request.url.path == "/api/predict" and request.method == "POST":
            client_ip = request.client.host if request.client else "unknown"
            now = time.monotonic()
            window_start = now - self.window_seconds
            bucket = self._hits[client_ip]
            while bucket and bucket[0] < window_start:
                bucket.popleft()
            if len(bucket) >= self.max_requests:
                return JSONResponse(
                    status_code=429,
                    content={"detail": "Rate limit exceeded. Please wait before submitting more requests."},
                )
            bucket.append(now)
        return await call_next(request)
