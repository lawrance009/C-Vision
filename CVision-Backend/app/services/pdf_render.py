"""
HTML to PDF with headless Chromium (docs/decisions/0009-pdf-from-the-preview.md).

The browser draws the CV with the same React component and CSS as the live preview, turns
it into static HTML, and sends it here. Chromium prints that HTML, so the PDF is the preview.

The HTML comes from the user, so Chromium is locked down:
- JavaScript is off: the page is static markup and CSS, nothing runs.
- Every network request is blocked except the two Google Fonts hosts. No file://, no
  localhost, no internal addresses: the server can't be used to reach anything else (SSRF).
- At most MAX_CONCURRENT renders at once. Each Chromium uses a few hundred MB of memory;
  a flood of PDF requests must queue, not take the server down.

Each render runs on its own event loop, created here. On Windows it must be a Proactor loop:
uvicorn's auto-reload switches Python's default to the Selector loop, which can't start
child processes (and Chromium is a child process). Creating the loop ourselves means PDFs
work however the server was started.
"""

import asyncio
import logging
import os
import sys
import threading
from urllib.parse import urlparse

log = logging.getLogger("cvision.pdf")

MAX_HTML_BYTES = 1_500_000
MAX_CONCURRENT = int(os.getenv("PDF_CONCURRENCY") or 2)  # use 1 on a server with 512 MB
RENDER_TIMEOUT_MS = 20_000
ALLOWED_HOSTS = {"fonts.googleapis.com", "fonts.gstatic.com"}

_slots = threading.BoundedSemaphore(MAX_CONCURRENT)


class PdfRenderError(Exception):
    pass


class PdfBusy(PdfRenderError):
    pass


def _allowed(url: str) -> bool:
    if url.startswith("data:"):
        return True
    u = urlparse(url)
    return u.scheme == "https" and u.hostname in ALLOWED_HOSTS


def _new_loop() -> asyncio.AbstractEventLoop:
    if sys.platform == "win32":
        return asyncio.ProactorEventLoop()
    return asyncio.new_event_loop()


async def _render(html: str) -> tuple[bytes, list]:
    from playwright.async_api import async_playwright

    blocked = []
    async with async_playwright() as pw:
        browser = await pw.chromium.launch()
        try:
            context = await browser.new_context(java_script_enabled=False)
            page = await context.new_page()

            async def gate(route):
                if _allowed(route.request.url):
                    await route.continue_()
                else:
                    blocked.append(urlparse(route.request.url).scheme)
                    await route.abort()

            await page.route("**/*", gate)
            await page.set_content(html, wait_until="networkidle", timeout=RENDER_TIMEOUT_MS)
            pdf = await page.pdf(format="A4", print_background=True, prefer_css_page_size=True)
        finally:
            await browser.close()
    return pdf, blocked


def html_to_pdf(html: str) -> bytes:
    """Print static HTML to an A4 PDF. Raises PdfBusy when all render slots stay taken."""
    if len(html.encode("utf-8")) > MAX_HTML_BYTES:
        raise PdfRenderError("This CV is too large to print.")

    if not _slots.acquire(timeout=30):
        raise PdfBusy("We're making a lot of PDFs right now. Try again in a minute.")
    loop = _new_loop()
    try:
        pdf, blocked = loop.run_until_complete(_render(html))
    except Exception as e:
        # Any failure (Playwright, a missing browser, the OS) is a clean 502, never a crash.
        log.error("pdf.failed", extra={"ctx": {"error": type(e).__name__}})
        raise PdfRenderError("We couldn't make the PDF. Try again.") from e
    finally:
        loop.close()
        _slots.release()

    if blocked:
        log.warning("pdf.blocked_requests", extra={"ctx": {"count": len(blocked), "schemes": sorted(set(blocked))}})
    log.info("pdf.rendered", extra={"ctx": {"bytes": len(pdf)}})
    return pdf
