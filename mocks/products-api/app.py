"""ACME products API — a private, tenant-specific mock backend.

This service is intentionally reachable only from localhost (127.0.0.1). It is
exposed to Cloudflare Workers solely through a Cloudflare Tunnel that is bound
to a tenant-specific VPC Service in Workers VPC. The tenant Worker receives a
`vpc_service` binding for this service and no other; it cannot reach the
Worldwide metrics API.

No upstream auth — the binding itself is the isolation boundary. Only the
ACME tenant Worker can resolve PRODUCTS_API; every other tenant Worker has
no such binding in env, so the request never leaves the Worker.

See ../../README.md for the full architecture and isolation properties.
"""

import os
import socket

from fastapi import FastAPI, HTTPException, Request
from starlette.middleware.base import BaseHTTPMiddleware

from data import PRODUCTS, PRODUCTS_BY_ID

SERVICE_NAME = os.environ.get("SERVICE_NAME", "products-api")
SERVICE_VERSION = os.environ.get("SERVICE_VERSION", "1.0.0")
HOSTNAME = os.environ.get("SERVICE_HOSTNAME", socket.gethostname())


class ServedByMiddleware(BaseHTTPMiddleware):
    """Stamp every response with the service identity so the edge can prove which
    backend actually answered. This is the main signal the isolation story relies
    on to demonstrate that cross-tenant calls never reach the wrong VM."""

    async def dispatch(self, request: Request, call_next):  # type: ignore[override]
        response = await call_next(request)
        response.headers["x-served-by"] = f"{SERVICE_NAME}@{HOSTNAME}"
        response.headers["x-service-version"] = SERVICE_VERSION
        return response


app = FastAPI(
    title="ACME products API",
    version=SERVICE_VERSION,
    description=(
        "Tenant-private catalog API for ACME. Reachable only through the "
        "tenant's Cloudflare Tunnel + Workers VPC Service binding."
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


@app.get("/products", tags=["products"])
def list_products() -> dict[str, object]:
    """List the catalog."""
    return {"items": PRODUCTS, "count": len(PRODUCTS)}


@app.get("/products/{product_id}", tags=["products"])
def get_product(product_id: str) -> dict[str, object]:
    """Fetch a single product by id."""
    product = PRODUCTS_BY_ID.get(product_id)
    if product is None:
        raise HTTPException(status_code=404, detail={"error": "product_not_found", "id": product_id})
    return product
