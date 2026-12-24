# The CVision API, with the Chromium that prints PDFs.
FROM python:3.12-slim-bookworm

ENV PYTHONUNBUFFERED=1 \
    PYTHONDONTWRITEBYTECODE=1 \
    PIP_NO_CACHE_DIR=1 \
    PLAYWRIGHT_BROWSERS_PATH=/ms-playwright

WORKDIR /srv

# Packages first: they change rarely, so most builds reuse this layer.
COPY requirements.txt .
RUN pip install -r requirements.txt \
    && python -m playwright install --with-deps --only-shell chromium \
    && rm -rf /var/lib/apt/lists/*

COPY main.py .
COPY app ./app

# Chromium opens HTML that people send us, so nothing here runs as root.
RUN useradd --create-home cvision
USER cvision

EXPOSE 8000

# No access log: it would record IP addresses. main.py logs each request without them.
# `exec` lets the host's stop signal reach the server, so requests in progress can finish.
CMD ["sh", "-c", "exec uvicorn main:app --host 0.0.0.0 --port ${PORT:-8000} --no-access-log"]
