# metrics-api (Worldwide, VM2 — ssh2.demoflair.com)

Tenant-private operational metrics API for Worldwide. Listens only on
`127.0.0.1:8080`. Exposed to Cloudflare Workers solely through a Cloudflare
Tunnel bound to a Workers VPC Service that is itself bound to the
`worldwide-default` user Worker.

## Endpoints

| Method | Path                     | Purpose                          |
| ------ | ------------------------ | -------------------------------- |
| GET    | `/health`                | liveness probe                   |
| GET    | `/metrics`               | per-minute points across regions |
| GET    | `/metrics/summary`       | pre-computed rollup              |
| GET    | `/openapi.json`          | machine-readable schema          |
| GET    | `/docs`                  | Swagger UI                       |

No upstream auth — the isolation boundary is the `vpc_service` binding itself.
Only the Worldwide tenant Worker can resolve `METRICS_API` at runtime.

Every response carries `x-served-by: metrics-api@<hostname>`.

## Bootstrap (VM2)

Run these once, as an administrator, on `ssh2.demoflair.com`.

```bash
# 1. Create a dedicated user for the mock service.
sudo useradd --system --create-home --home-dir /opt/cf-vibe-mock --shell /usr/sbin/nologin cfvibe

# 2. Copy the service into place.
sudo cp -r mocks/metrics-api/* /opt/cf-vibe-mock/
sudo chown -R cfvibe:cfvibe /opt/cf-vibe-mock

# 3. Create the venv and install deps.
sudo -u cfvibe python3 -m venv /opt/cf-vibe-mock/.venv
sudo -u cfvibe /opt/cf-vibe-mock/.venv/bin/pip install -r /opt/cf-vibe-mock/requirements.txt

# 4. Configure cosmetic metadata (SERVICE_NAME, SERVICE_HOSTNAME).
sudo -u cfvibe cp /opt/cf-vibe-mock/.env.example /opt/cf-vibe-mock/.env

# 5. Install and start the systemd unit.
sudo cp /opt/cf-vibe-mock/systemd/cf-vibe-metrics-api.service /etc/systemd/system/
sudo systemctl daemon-reload
sudo systemctl enable --now cf-vibe-metrics-api.service

# 6. Smoke test from the VM.
curl -sS http://127.0.0.1:8080/health | jq
curl -sS http://127.0.0.1:8080/metrics/summary | jq
```

## Cloudflare Tunnel (on VM2)

Install the `cloudflared` service with the token returned by the admin UI's
**Tunnels** page for the Worldwide tenant. Keep this tunnel distinct from the
ACME tunnel — it is a core part of the isolation story.

```bash
curl -L --output cloudflared.tgz \
  https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.tgz
tar -xzf cloudflared.tgz
sudo install ./cloudflared /usr/local/bin/cloudflared
sudo cloudflared service install <TOKEN>
sudo systemctl enable --now cloudflared
```

## Register the VPC Service

In the admin UI's **VPC Services** page, with Worldwide selected:

- **Name:** `metrics`
- **Binding:** `METRICS_API`
- **Tunnel:** the Worldwide tunnel
- **Target IPv4:** `127.0.0.1`
- **HTTP port:** `8080`
- **Routes:**
  - `GET /metrics`
  - `GET /metrics/summary`
  - `GET /health`
