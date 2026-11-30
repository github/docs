# syntax=docker/dockerfile:1.7
# Multi-stage build. Dependencies come only from the hash-locked requirements.txt (--require-hashes).
# The base image is pinned by tag. Pin the digest in CI with: docker buildx imagetools inspect <image>

ARG PYTHON_IMAGE=python:3.13.18-slim-bookworm

FROM ${PYTHON_IMAGE} AS builder
ENV PIP_NO_CACHE_DIR=1 \
    PIP_DISABLE_PIP_VERSION_CHECK=1 \
    PYTHONDONTWRITEBYTECODE=1
WORKDIR /build
COPY requirements.txt ./
RUN python -m venv /opt/venv \
 && /opt/venv/bin/pip install --require-hashes --no-deps -r requirements.txt

FROM ${PYTHON_IMAGE} AS runtime
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    PATH=/opt/venv/bin:$PATH \
    HOME=/tmp \
    TMPDIR=/tmp \
    REPAIR_HTTP_HOST=0.0.0.0 \
    REPAIR_HTTP_PORT=8080 \
    REPAIR_MEMORY_PATH=/data/memory/experience.jsonl \
    REPAIR_BACKUP_DIR=/data/backups \
    REPAIR_REPORT_DIR=/data/reports \
    LOG_LEVEL=INFO
RUN groupadd --system --gid 10001 repair \
 && useradd --system --uid 10001 --gid repair --home-dir /nonexistent --shell /usr/sbin/nologin repair \
 && mkdir -p /data/memory /data/backups /data/reports /app \
 && chown -R repair:repair /data
COPY --from=builder /opt/venv /opt/venv
WORKDIR /app
COPY mcp_cumulative_repair_engine.py /app/mcp_cumulative_repair_engine.py
USER 10001:10001
VOLUME ["/data"]
EXPOSE 8080
HEALTHCHECK --interval=15s --timeout=3s --start-period=20s --retries=3 \
  CMD ["python", "-c", "import sys, urllib.request; sys.exit(0 if urllib.request.urlopen('http://127.0.0.1:8080/readyz', timeout=2).status == 200 else 1)"]
ENTRYPOINT ["python", "/app/mcp_cumulative_repair_engine.py"]
CMD ["serve-http"]
