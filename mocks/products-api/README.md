# products-api (ACME, VM1 — ssh.demoflair.com)

Tenant-private catalog API for ACME. Listens only on `127.0.0.1:8080`. Reaches
the outside world exclusively through a Cloudflare Tunnel bound to a Workers
VPC Service that is itself bound to the `acme-default` user Worker.

## Endpoints

| Method | Path                   | Purpose                          |
| ------ | ---------------------- | -------------------------------- |
| GET    | `/health`              | liveness probe                   |
| GET    | `/products`            | list the catalog                 |
| GET    | `/products/{id}`       | fetch one product                |
| GET    | `/openapi.json`        | machine-readable schema          |
| GET    | `/docs`                | Swagger UI                       |

No upstream auth — the isolation boundary is the `vpc_service` binding itself.
Only the ACME tenant Worker can resolve `PRODUCTS_API` at runtime; every other
tenant Worker has no such binding in `env`, so the request never leaves the
Worker.

Every response carries `x-served-by: products-api@<hostname>` so the edge can
prove which VM actually answered.

## Bootstrap (VM1)

Run these once, as an administrator, on `ssh.demoflair.com`.

```bash
# 1. Create a dedicated user for the mock service.
sudo useradd --system --create-home --home-dir /opt/cf-vibe-mock --shell /usr/sbin/nologin cfvibe

# 2. Copy the service into place.
sudo cp -r mocks/products-api/* /opt/cf-vibe-mock/
sudo chown -R cfvibe:cfvibe /opt/cf-vibe-mock

# 3. Create the venv and install deps.
sudo -u cfvibe python3 -m venv /opt/cf-vibe-mock/.venv
sudo -u cfvibe /opt/cf-vibe-mock/.venv/bin/pip install -r /opt/cf-vibe-mock/requirements.txt

# 4. Configure cosmetic metadata (SERVICE_NAME, SERVICE_HOSTNAME).
sudo -u cfvibe cp /opt/cf-vibe-mock/.env.example /opt/cf-vibe-mock/.env

# 5. Install and start the systemd unit.
sudo cp /opt/cf-vibe-mock/systemd/cf-vibe-products-api.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now cf-vibe-products-api.service

# 6. Smoke test from the VM.
curl -sS http://127.0.0.1:8080/health | jq
curl -sS http://127.0.0.1:8080/products | jq '.count'
```

## Cloudflare Tunnel (on VM1)

Install the `cloudflared` service with the token returned by the admin UI's
**Tunnels** page for the ACME tenant:

```bash
# Copy/paste the install command the UI hands back. It looks roughly like:
curl -L --output cloudflared.tgz \
  https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.tgz
tar -xzf cloudflared.tgz
sudo install ./cloudflared /usr/local/bin/cloudflared
sudo cloudflared service install <TOKEN>
sudo systemctl enable --now cloudflared
```

The admin UI will report the tunnel as healthy within ~30s. Nothing else on the
VM needs inbound network access.

## Register the VPC Service

In the admin UI's **VPC Services** page, with ACME selected:

- **Name:** `products`
- **Binding:** `PRODUCTS_API`
- **Tunnel:** the ACME tunnel you just created
- **Target IPv4:** `127.0.0.1`
- **HTTP port:** `8080`
- **Routes:**
  - `GET /products`
  - `GET /products/:id`
  - `GET /health`
