"""Worldwide metrics API — a private, tenant-specific mock backend.

This service is the Worldwide-tenant counterpart to products-api. It runs on
a second VM, behind a second Cloudflare Tunnel, bound to a different Workers
VPC Service, and is exposed to the `worldwide-default` user Worker only. The
ACME tenant Worker has no binding to this service and therefore cannot reach
it, even if an attacker manages to get the ACME Worker to try.

No upstream auth — the binding itself is the isolation boundary.

See ../../README.md for the full architecture and isolation properties.
"""

import os
import socket

from fastapi import FastAPI, Request
from starlette.middleware.base import BaseHTTPMiddleware

from data import METRICS_POINTS, METRICS_SUMMARY

SERVICE_NAME = os.environ.get("SERVICE_NAME", "metrics-api")
SERVICE_VERSION = os.environ.get("SERVICE_VERSION", "1.0.0")
HOSTNAME = os.environ.get("SERVICE_HOSTNAME", socket.gethostname())


class ServedByMiddleware(BaseHTTPMiddleware):
    async def dispatch(self, request: Request, call_next):  # type: ignore[override]
        response = await call_next(request)
        response.headers["x-served-by"] = f"{SERVICE_NAME}@{HOSTNAME}"
        response.headers["x-service-version"] = SERVICE_VERSION
        return response


app = FastAPI(
    title="Worldwide metrics API",
    version=SERVICE_VERSION,
    description=(
        "Tenant-private operational metrics API for Worldwide. Reachable only "
        "through the tenant's Cloudflare Tunnel + Workers VPC Service binding."
    ),
)

app.add_middleware(ServedByMiddleware)


@app.get("/health", tags=["meta"])
def health() -> dict[str, object]:
    """Liveness probe. Used by cloudflared and the admin UI."""
    return {
        "status": "ok",
        "service": SERVICE_NAME,
        "version": SERVICE_VERSION,
        "hostname": HOSTNAME,
    }


@app.get("/metrics", tags=["metrics"])
def list_metrics() -> dict[str, object]:
    """Per-minute traffic metrics across all regions."""
    return {"points": METRICS_POINTS, "count": len(METRICS_POINTS)}


@app.get("/metrics/summary", tags=["metrics"])
def metrics_summary() -> dict[str, object]:
    """Pre-computed rollup. Cheap to call, good for agent tool-use demos."""
    return METRICS_SUMMARY
