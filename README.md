# WFP-VPC Demo

**Multi-tenant private APIs for AI agents, with per-tenant isolation enforced
by Workers for Platforms + Workers VPC.**

A functional reference demo that shows how Cloudflare's developer platform can
give each tenant's agent access to that tenant's private backends — and only
that tenant's backends — without relying on the model or the application to
enforce the boundary.

## Why this exists

When an AI agent needs to call a customer's private API, the usual failure
modes are (a) one over-scoped credential held by the agent, (b) trusting the
model's prompt to stay in its lane, or (c) a quarter of mTLS and egress
plumbing for every new tenant. This demo shows a fourth option: put each
tenant's agent inside its own Worker, wire that Worker's bindings from that
tenant's records at deploy time, and let the platform enforce the boundary.
The agent literally has nothing to call that isn't its own tenant.

## Architecture

<p align="center">
  <img src="docs/architecture.svg" alt="WFP-VPC Demo end-to-end architecture: public client → wfp-vpc-demo-dispatcher Worker → two isolated tenant Workers in the wfp-vpc-demo dispatch namespace → two Cloudflare Tunnels → two tenant origins running FastAPI. The wfp-vpc-demo-admin Worker, backed by D1, orchestrates the whole graph from the side." width="100%" />
</p>

Each tenant has its own Worker in the `wfp-vpc-demo` dispatch namespace.
Each Worker only holds bindings for its own tenant: the VPC services it is
allowed to reach, plus a tenant-slug identifier. There is no shared binding.

## Isolation properties

Every claim below is enforced by Cloudflare primitives, not by application
logic or prompt engineering.

1. **Binding-level service isolation — in two layers.**
   - **Catalog layer.** Each tenant Worker receives a
     `WFP_DEMO_SERVICES_JSON` `plain_text` binding built from
     `listOrganizationServices(db, organizationId)` — the SQL filters by
     `organization_id`, so the JSON catalog contains only this tenant's VPC
     services. ACME's catalog lists `PRODUCTS_API`; Worldwide's lists
     `METRICS_API`.
   - **Binding layer.** For every entry in that catalog, the admin Worker
     also attaches a matching `vpc_service` binding
     (`{ type: 'vpc_service', name: service.bindingName, service_id: … }`).
     The ACME Worker has `env.PRODUCTS_API` and nothing else; Worldwide's has
     `env.METRICS_API` and nothing else.

   Even if a tenant Worker is edited to reference `env.METRICS_API` from
   inside ACME's deploy, Cloudflare never attached that binding, so it is
   `undefined` at runtime — the cross-tenant call stops inside the Worker
   before any network hop. This is exactly what the **Isolation** page's
   intrusion test surfaces in `availableVpcBindings`.
2. **Distinct tunnels.** Each tenant's Cloudflare Tunnel is a separate
   `cfd_tunnel`, with its own token, running on its own origin. Compromising
   one tunnel gives an attacker access to one tenant's traffic only. The
   dashboard scopes tunnel lookups by `organization_id` too, so a tenant
   never sees another tenant's tunnel rows.
3. **Dispatcher prefix routing.** The public dispatcher splits on
   `/<tenant>/`. A request for an unknown tenant is rejected before any
   Worker is loaded. Known "app" suffixes (`uuid`, `intrusion`, `custom`)
   route to a second-level script per tenant; everything else falls through
   to the tenant's `-default` forwarder.
4. **Audit trail.** Every admin action is recorded in D1
   (`admin_audit_log`) with actor, target, and metadata.

## Tenant Worker binding contract

Every tenant Worker the admin deploys — whether the default forwarder, the
UUID webpage, the intrusion test, or a custom script — receives the same
three binding shapes, all computed per tenant:

| Binding name                        | Type          | Source                                | Shape in `env`                                             |
| ----------------------------------- | ------------- | ------------------------------------- | ---------------------------------------------------------- |
| `WFP_DEMO_ORG_SLUG`                 | `plain_text`  | `organization.id`                     | `string`, e.g. `"acme"`                                    |
| `WFP_DEMO_SERVICES_JSON`            | `plain_text`  | `buildServiceCatalog(services)`       | JSON string of `[{ bindingName, name, routes }]`            |
| `<SERVICE.bindingName>` (e.g. `PRODUCTS_API`) | `vpc_service` | per-tenant `cfVpcServiceId`           | object with a `.fetch()` method                            |

The `services` array is the result of
`listOrganizationServices(db, organizationId)`, so it contains *only*
this tenant's VPC services. The admin Worker then ships the bindings array
to Cloudflare's "upload script to dispatch namespace" endpoint:

```ts
// worker/lib/dashboard-data.ts
const bindings = [
  { type: 'plain_text', name: 'WFP_DEMO_ORG_SLUG',      text: organization.id },
  { type: 'plain_text', name: 'WFP_DEMO_SERVICES_JSON', text: buildServiceCatalog(services) },
  ...services.map((service) => ({
    type: 'vpc_service',
    name: service.bindingName,           // e.g. 'PRODUCTS_API'
    service_id: service.cfVpcServiceId,  // Cloudflare-side VPC service ID
  })),
];
```

At runtime the Worker uses the catalog to discover what it can reach, and
looks each binding up by name:

```js
// shared/user-worker-templates.ts — default forwarder
const services = JSON.parse(env.WFP_DEMO_SERVICES_JSON);
for (const service of services) {
  for (const route of service.routes) {
    if (route.method === request.method && matchesRoute(url.pathname, route.path)) {
      const binding = env[service.bindingName];
      // `binding` is `undefined` for any service this tenant doesn't own.
      // Even hardcoding `env.METRICS_API` inside ACME's Worker resolves to undefined.
      return binding.fetch(new Request('http://internal.service' + url.pathname, request));
    }
  }
}
```

The intrusion-test and custom-starter templates discover bindings the same
way using `Object.keys(env).filter((name) => env[name]?.fetch)` — the exact
filter the **Isolation** page uses to print `availableVpcBindings` for the
operator.

## Repo layout

| Path                                   | Role                                                                                     |
| -------------------------------------- | ---------------------------------------------------------------------------------------- |
| `app/`                                 | React Router 7 admin UI (Kumo + Tailwind, TanStack Query)                                |
| `app/features/landing/`                | Landing page with clickable architecture diagram                                         |
| `app/features/isolation/`              | Deploy-your-own-Worker page that demonstrates cross-tenant binding lookup failure        |
| `worker/`                              | Admin Worker: Hono API, Access JWT, Cloudflare API orchestration, WfP deploy flow        |
| `worker/lib/dashboard-data.ts`         | Auto-seeds tunnels, VPC services, and tenant user Workers on dashboard load              |
| `worker/lib/cloudflare-api.ts`         | Thin wrappers over the Cloudflare REST API (cfd_tunnel, VPC services, WfP)               |
| `dispatcher/`                          | `wfp-vpc-demo-dispatcher` Worker with a `dispatch_namespaces` binding                    |
| `shared/user-worker-templates.ts`      | Source of the four User Worker templates (default forwarder, UUID webpage, intrusion test, custom starter) |
| `shared/domain.ts`                     | Zod schemas + TS types shared by admin API and UI                                        |
| `mocks/`                               | FastAPI mock backends, one per origin (`products-api`, `metrics-api`)                    |
| `docs/architecture.svg`                | Hand-drawn architecture diagram at the top of this README                                |
| `migrations/`                          | D1 schema                                                                                |
| `terraform/`                           | Cloudflare-side infra scaffolding                                                        |

## Five-minute tour

The dashboard self-provisions on first load. When you open the admin UI:

- Both demo tenants (`acme`, `worldwide`) are seeded in D1.
- Each tenant's **tunnel** is adopted (or created) from Cloudflare.
- Each tenant's **VPC service** is created via the Connectivity Directory API.
- Each tenant's **user Worker** is deployed into the shared dispatch
  namespace with a `vpc_service` binding for its own service only.
- The dashboard is color-coded by organization — ACME uses compute blue,
  Worldwide uses storage magenta.

Then:

1. Pick either tenant from the landing-page diagram (or from the organization
   entry pills in the sidebar). The whole UI re-themes to that tenant's
   brand color.
2. Open **Tunnels** — create a new tunnel, copy the `cloudflared tunnel run
   --token …` command (or the sandbox variant for `https://sandbox-sdk.site/#terminal`),
   stand up the origin. Delete inactive ones any time; the primary demo
   tunnels are protected.
3. Open **VPC Services** — run the "Sample API" Python one-liner on your
   origin, click **Use this template** to prefill the create form, pick the
   tunnel from the dropdown, and hit Create. The primary demo services
   (`PRODUCTS_API`, `METRICS_API`) are protected from deletion.
4. Open **User Workers** — see and edit the Worker script before deploying.
   Four templates ship:
   - **VPC forwarder (default)** — matches the request path against the
     tenant's VPC service catalog and forwards via the matching
     `vpc_service` binding.
   - **UUID webpage** — renders an HTML page with the static UUID from the
     `SAMPLE_API` binding. Deployable even before the binding exists — the
     Worker renders its missing-binding page until you create one.
   - **Custom Worker** — empty starter, write whatever you want.
   - Every row is a click-through link to the live Worker on the dispatcher.
5. Open **Isolation proof** — the editor starts with a Worker whose code
   calls `env.METRICS_API.fetch()` (for ACME; `env.PRODUCTS_API.fetch()`
   for Worldwide). Edit it, click **Deploy**, then open the returned URL.
   The Worker returns structured JSON showing which bindings it actually
   has in `env` and that the cross-tenant binding is `undefined`.

## Runbook

### Prereqs

- Cloudflare account with Workers for Platforms and Workers VPC enabled.
- A Cloudflare API token with:
  - `Workers Scripts: Edit`
  - `Connectivity Directory: Admin`
  - `Cloudflare One Networks: Edit` (for creating/deleting Cloudflare Tunnels)
  - `Access: Apps and Policies: Edit` (only if protecting the admin UI with Access)
- Two origins reachable by `cloudflared` running the mock FastAPI services
  (or any other tenant backend you want to plug in). Defaults in the
  auto-seed code: `ssh.demoflair.com`, `ssh2.demoflair.com`.
- Node 22+, npm, `wrangler` in your path.

### 1. Admin Worker

```bash
npm install
cp .dev.vars.example .dev.vars   # fill in CLOUDFLARE_ACCOUNT_ID and CLOUDFLARE_API_TOKEN
npm run db:migrate:remote        # or db:migrate:local for local dev against the emulator
npm run deploy                   # deploys wfp-vpc-demo-admin
```

### 2. Dispatcher

```bash
npm run deploy:dispatcher        # deploys wfp-vpc-demo-dispatcher
```

### 3. Mock backends (per tenant, per origin)

- ACME on `ssh.demoflair.com`: follow `mocks/products-api/README.md`.
- Worldwide on `ssh2.demoflair.com`: follow `mocks/metrics-api/README.md`.

Each origin needs the FastAPI service running under systemd on
`127.0.0.1:8080`. No upstream auth — the `vpc_service` binding itself is the
isolation boundary.

### 4. Verify

- Open the admin UI and run through the five-minute tour above.
- From a terminal:

  ```bash
  # own-tenant route, served by products-api
  curl -sSI https://<your-dispatcher-url>/acme/products

  # cross-tenant route — 404 inside the Worker, never leaves the platform
  curl -sS  https://<your-dispatcher-url>/acme/metrics

  # unknown tenant — 404 at the dispatcher, no Worker loaded
  curl -sS  https://<your-dispatcher-url>/ghost/anything
  ```
