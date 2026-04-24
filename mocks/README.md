# Mock tenant backends

Two FastAPI services, one per tenant, intended to be deployed on two separate
VMs. Each service represents a customer's private API — the kind of backend
that, in production, would live inside a customer's VPC, behind a firewall,
with no public IP.

Both VMs already exist:

- `ssh.demoflair.com` → ACME → `products-api`
- `ssh2.demoflair.com` → Worldwide → `metrics-api`

## Why one service per VM

The isolation story this demo makes is physical, not just logical:

1. Each tenant has its **own Cloudflare Tunnel** (`cfd_tunnel`) created from
   the admin UI.
2. Each tunnel has **its own `cloudflared` install on a different VM**.
3. Each tunnel backs **a different Workers VPC Service** with a different
   `service_id`.
4. Each VPC Service is **bound to exactly one user Worker** in the
   `wfp-vpc-demo` dispatch namespace, keyed by the tenant slug.

If the ACME Worker tries to reach the Worldwide metrics API, there is no path
through the platform for the request to take. The Worker literally has no
binding for it.

## Per-service setup

Each service has its own step-by-step bootstrap:

- [`products-api/README.md`](./products-api/README.md) — for `ssh.demoflair.com`
- [`metrics-api/README.md`](./metrics-api/README.md) — for `ssh2.demoflair.com`

## Shared conventions

- Binds to `127.0.0.1:8080` only. Never exposed on a public interface.
- No upstream auth — the `vpc_service` binding itself is the isolation
  boundary. Only the tenant's own user Worker can resolve the binding at
  runtime; cross-tenant Workers have no such name in `env`.
- Every response includes `x-served-by: <service>@<hostname>` so the edge can
  prove which backend answered.
- Runs under systemd as a non-root `cfvibe` user with filesystem hardening.
- Hand-crafted seed data in `data.py` — no database, no external state, demos
  are perfectly reproducible.

## Order of operations

This is the correct sequence when standing up a fresh demo:

1. Deploy the admin Worker and dispatcher (see repo root `README.md`).
2. In the admin UI, create a tunnel for each tenant. Copy each install
   command (or the sandbox equivalent).
3. On each VM (or sandbox terminal):
   1. Run the per-service bootstrap.
   2. Run the tunnel install / `cloudflared tunnel run` command.
   3. Verify `/health` responds over localhost and that the admin UI shows
      the tunnel as healthy.
4. In the admin UI, register the VPC Service for each tenant pointing at
   `127.0.0.1:8080` through the tenant's tunnel.
5. Wait for the admin UI to auto-deploy the tenant's `<tenant>-default`
   Worker (or click Deploy yourself on the User Workers page). The Worker
   ships with a `vpc_service` binding for every service the tenant owns.
