"""Real headless-Chromium rendering. Skipped when Chromium isn't installed (python -m playwright install chromium)."""

import http.server
import io
import threading

import pytest

from app.services import pdf_render

try:
    from playwright.sync_api import sync_playwright

    with sync_playwright() as _pw:
        _pw.chromium.launch().close()
    HAVE_CHROMIUM = True
except Exception:
    HAVE_CHROMIUM = False

pytestmark = pytest.mark.skipif(not HAVE_CHROMIUM, reason="Chromium for Playwright is not installed")


def pdf_text(pdf: bytes) -> str:
    from PyPDF2 import PdfReader

    return "\n".join(page.extract_text() for page in PdfReader(io.BytesIO(pdf)).pages)


def test_prints_real_selectable_text_including_angle_brackets():
    html = "<!DOCTYPE html><html><body><h1>Jordan Ellis</h1><p>Loves C&lt;T&gt; generics &amp; React</p></body></html>"
    pdf = pdf_render.html_to_pdf(html)
    assert pdf.startswith(b"%PDF")
    text = pdf_text(pdf)
    assert "Jordan Ellis" in text and "C<T> generics & React" in text


def test_long_cvs_flow_onto_more_pages():
    html = "<html><body>" + "".join(f"<p>Line {i}</p>" for i in range(200)) + "</body></html>"
    from PyPDF2 import PdfReader

    assert len(PdfReader(io.BytesIO(pdf_render.html_to_pdf(html))).pages) > 1


def test_page_cannot_reach_local_servers_or_run_scripts():
    hits = []

    class Spy(http.server.BaseHTTPRequestHandler):
        def do_GET(self):
            hits.append(self.path)
            self.send_response(200)
            self.end_headers()

        def log_message(self, *a):
            pass

    server = http.server.HTTPServer(("127.0.0.1", 0), Spy)
    port = server.server_address[1]
    threading.Thread(target=server.serve_forever, daemon=True).start()
    try:
        html = (
            f'<html><body><img src="http://127.0.0.1:{port}/img">'
            f'<link rel="stylesheet" href="http://127.0.0.1:{port}/css">'
            f'<iframe src="http://127.0.0.1:{port}/frame"></iframe>'
            f"<script>document.body.innerHTML = 'SCRIPT RAN'; fetch('http://127.0.0.1:{port}/js')</script>"
            "<p>static only</p></body></html>"
        )
        text = pdf_text(pdf_render.html_to_pdf(html))
    finally:
        server.shutdown()
    assert hits == []
    assert "SCRIPT RAN" not in text and "static only" in text


def test_oversized_html_is_refused_before_starting_chromium():
    with pytest.raises(pdf_render.PdfRenderError):
        pdf_render.html_to_pdf("x" * (pdf_render.MAX_HTML_BYTES + 1))


@pytest.mark.skipif(__import__("sys").platform != "win32", reason="Windows-only event loop issue")
def test_works_under_uvicorn_reload_loop_policy():
    """uvicorn --reload on Windows sets the Selector loop policy, which can't start Chromium."""
    import asyncio

    old = asyncio.get_event_loop_policy()
    asyncio.set_event_loop_policy(asyncio.WindowsSelectorEventLoopPolicy())
    out = {}
    try:
        t = threading.Thread(target=lambda: out.setdefault("pdf", pdf_render.html_to_pdf("<p>reload mode</p>")))
        t.start()
        t.join()
    finally:
        asyncio.set_event_loop_policy(old)
    assert out["pdf"].startswith(b"%PDF")
