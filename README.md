# CF Vibe

CF Vibe is a functional reference demo for a multi-tenant vibe-coding platform built on top of **Workers for Platforms** and **Workers VPC**.

It shows:

- an admin control plane for onboarding tenant tunnels and private services
- isolated per-tenant user Workers deployed into a shared dispatch namespace
- private backend access through tenant-scoped VPC Service bindings
- a per-tenant markdown skill file that shows what an LLM or agent would learn about private data sources

## Architecture

```text
Cloudflare Access
  -> cf-vibe-admin Worker
     - React admin UI
     - Hono API
     - D1 metadata store
     - Cloudflare API orchestration

cf-vibe-dispatcher Worker
  -> dispatch namespace: cf-vibe-prod
     -> acme-default user Worker
     -> worldwide-default user Worker

Workers VPC
  -> tunnel(s) per tenant
  -> one or more VPC Services per tunnel
  -> private GCP backends behind cloudflared
```

## Repo layout

- `app/` — admin UI
- `worker/` — admin API, Access auth, Cloudflare API wrappers, WfP deploy flow
- `dispatcher/` — dynamic dispatch Worker
- `user-worker-template/` — illustrative tenant Worker source
- `migrations/` — D1 schema
- `terraform/` — Cloudflare-side infrastructure scaffolding

## Local development

1. Install dependencies:

```bash
npm install
```

2. Copy `.dev.vars.example` to `.dev.vars` and fill in:

- `ACCESS_TEAM_DOMAIN` (optional for local dev)
- `ACCESS_AUD` (optional for local dev)
- `CLOUDFLARE_ACCOUNT_ID`
- `CLOUDFLARE_API_TOKEN`

3. Create or bind a D1 database in `wrangler.jsonc`.

4. Apply migrations:

```bash
npm run db:migrate:local
```

5. Start the admin app:

```bash
npm run dev
```

## Cloudflare permissions

The admin worker's runtime API token needs the following **account-scoped** permissions:

- `Account` > `Workers Scripts` > `Edit`
- `Account` > `Cloudflare Tunnel` > `Edit`
- `Account` > `Connectivity Directory` > `Admin`

If you use a separate deploy or Terraform credential for custom domains, DNS, routes, or Access applications, grant those permissions to that separate credential instead of broadening the runtime admin token.

## Demo workflow

### 1. Add or select an organization

The app seeds two demo tenants automatically on first load:

- `acme`
- `worldwide`

### 2. Create a tunnel

In the **Tunnels** page, create a remotely-managed Cloudflare Tunnel. The UI returns the `cloudflared` install command for the tenant VM.

### 3. Create a VPC Service

In the **VPC Services** page, select a tenant tunnel and register a service target by hostname or IP plus port.

Typical demo shapes:

- ACME: `/products`, `/products/:id`, `/health`
- Worldwide: `/metrics`, `/metrics/summary`, `/health`

### 4. Deploy the tenant worker

In **User Workers**, deploy `<tenant>-default` into the `cf-vibe-prod` dispatch namespace.

Each tenant Worker receives:

- `CF_VIBE_ORG_SLUG`
- `CF_VIBE_SERVICES_JSON`
- one `vpc_service` binding per configured private API

### 5. Test through the dispatcher

With the dispatcher deployed, call:

- `/acme/products`
- `/worldwide/metrics`

Cross-tenant routes fail because the target Worker only has bindings for its own organization.

## Skill endpoint

The admin API renders a tenant-specific markdown skill document at:

```text
/api/admin/organizations/:organizationId/skill.md
```

This is intended to show how a platform can pass private data-source discovery to a developer agent or LLM.

## Dispatcher

Deploy the dispatcher separately:

```bash
npm run deploy:dispatcher
```

It expects the dispatch namespace name `cf-vibe-prod`.

## Notes

- Local development works without Cloudflare Access. `wrangler.jsonc` defaults `ACCESS_PROTECTION_ENABLED` to `false`, and `vite dev` also uses a dev actor for API requests.
- For a real deployment, set `ACCESS_PROTECTION_ENABLED=true` and protect the admin hostname with Cloudflare Access.
