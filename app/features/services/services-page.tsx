import { Badge, Button } from '@cloudflare/kumo';
import type { FormEvent } from 'react';
import { useEffect, useMemo, useState } from 'react';

import { Link } from 'react-router';

import { VpcServiceDiagram } from '@/components/diagrams/vpc-service-diagram';
import { CopyButton } from '@/components/ui/copy-button';
import { FieldWrapper, SelectField, TextField } from '@/components/ui/form-field';
import { NextStep } from '@/components/ui/next-step';
import { Panel } from '@/components/ui/panel';
import { useAdminOutletContext } from '@/lib/admin-outlet';
import { getOrgBrand } from '@/lib/org-branding';
import { useCreateVpcService, useDeleteVpcService } from '@/lib/use-admin-api';
import { isProtectedDemoVpcService } from '@shared/domain';

const SAMPLE_API_PY = `python3 -c '
import http.server, json, uuid

# Generate the static UUID once at startup; every GET returns the same value.
ID = str(uuid.uuid4())

print("Serving static UUID", ID, "on http://127.0.0.1:8787")

class H(http.server.BaseHTTPRequestHandler):
    def log_request(self, *_a, **_k):
        pass

    def do_GET(self):
        self.send_response(200)
        self.send_header("content-type", "application/json")
        self.send_header("x-served-by", "sample-api@origin")
        self.end_headers()
        self.wfile.write(json.dumps({"uuid": ID}).encode())

http.server.HTTPServer(("127.0.0.1", 8787), H).serve_forever()
' &`;

interface ServiceFormState {
	name: string;
	bindingName: string;
	description: string;
	tunnelId: string;
	ipv4: string;
	httpPort: string;
	routePath: string;
	routeDescription: string;
}

const INITIAL_FORM: ServiceFormState = {
	name: '',
	bindingName: '',
	description: '',
	tunnelId: '',
	ipv4: '127.0.0.1',
	httpPort: '8080',
	routePath: '/',
	routeDescription: '',
};

const SAMPLE_FORM: Omit<ServiceFormState, 'tunnelId'> = {
	name: 'sample',
	bindingName: 'SAMPLE_API',
	description: 'Static UUID sample API reached through a Cloudflare Tunnel.',
	ipv4: '127.0.0.1',
	httpPort: '8787',
	routePath: '/',
	routeDescription: 'Returns { uuid: string } with a server-assigned static UUID.',
};

export function ServicesPage() {
	const { dashboard, selectedOrganizationId, withOrganization } = useAdminOutletContext();
	const snapshot = dashboard?.selectedSnapshot;
	const organization = dashboard?.organizations.find((org) => org.id === selectedOrganizationId);
	const brand = getOrgBrand(selectedOrganizationId);
	const createService = useCreateVpcService(selectedOrganizationId);
	const deleteService = useDeleteVpcService(selectedOrganizationId);
	const [pendingDeleteServiceId, setPendingDeleteServiceId] = useState<string | null>(null);

	const tunnels = snapshot?.tunnels ?? [];
	const firstTunnelId = tunnels[0]?.id ?? '';
	const [form, setForm] = useState<ServiceFormState>(() => ({ ...INITIAL_FORM, tunnelId: firstTunnelId }));

	// Keep the tunnel selection in sync when the tenant's tunnel list first
	// loads (the initial render runs before the dashboard query resolves).
	useEffect(() => {
		setForm((previous) => (previous.tunnelId ? previous : { ...previous, tunnelId: firstTunnelId }));
	}, [firstTunnelId]);

	const update = <K extends keyof ServiceFormState>(key: K, value: ServiceFormState[K]) => {
		setForm((previous) => ({ ...previous, [key]: value }));
	};

	function useSampleTemplate() {
		setForm((previous) => ({
			...previous,
			...SAMPLE_FORM,
			tunnelId: previous.tunnelId || firstTunnelId,
		}));
		// Scroll the form into view so the user can see the prefilled fields.
		if (typeof document !== 'undefined') {
			const target = document.getElementById('create-vpc-service-form');
			if (target) target.scrollIntoView({ behavior: 'smooth', block: 'start' });
		}
	}

	function onDeleteService(serviceId: string) {
		setPendingDeleteServiceId(serviceId);
		deleteService.mutate(serviceId, {
			onSettled: () => {
				setPendingDeleteServiceId((current) => (current === serviceId ? null : current));
			},
		});
	}

	function onSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!selectedOrganizationId || !form.tunnelId) return;

		const httpPort = form.httpPort.trim().length > 0 ? Number(form.httpPort) : undefined;

		createService.mutate(
			{
				name: form.name.trim(),
				bindingName: form.bindingName.trim().toUpperCase(),
				description: form.description.trim(),
				tunnelId: form.tunnelId,
				ipv4: form.ipv4.trim() || undefined,
				httpPort,
				routes: [
					{
						method: 'GET',
						path: form.routePath.trim() || '/',
						description: form.routeDescription.trim() || 'Returns data from the upstream API.',
					},
				],
			},
			{
				onSuccess: () => {
					setForm({ ...INITIAL_FORM, tunnelId: form.tunnelId });
				},
			},
		);
	}

	const tunnelOptions = useMemo(
		() => tunnels.map((tunnel) => ({ value: tunnel.id, label: `${tunnel.name} (${tunnel.cfTunnelId.slice(0, 8)}…)` })),
		[tunnels],
	);

	return (
		<div className="space-y-6">
			<Panel
				title="How a VPC Service fits in"
				description={
					'A Workers VPC Service is a Cloudflare-managed pointer to a private host:port behind a Cloudflare Tunnel. ' +
					'It is not reachable from the public Internet. Only a User Worker that holds a matching vpc_service binding ' +
					'for this service can call it. That is the isolation boundary.'
				}
			>
				<VpcServiceDiagram brand={brand} organizationName={organization?.name ?? 'tenant'} />
			</Panel>

			<Panel
				title={`Private APIs bound for ${organization?.name ?? 'this tenant'}`}
				description={
					'Each card below is a Workers VPC Service this tenant has registered. A card lists the binding name the User Worker ' +
					'uses (for example env.PRODUCTS_API.fetch()), the tunnel target, the Cloudflare VPC service ID, and the specific HTTP ' +
					'routes the User Worker is willing to forward. Cross-tenant services are physically absent from the User Worker\u2019s env.'
				}
			>
				{(snapshot?.services.length ?? 0) === 0 ? (
					<p className="text-sm text-kumo-subtle">
						No VPC services bound yet for {organization?.name ?? 'this tenant'}. Use the form below to create one.
					</p>
				) : null}

				<div className="space-y-4">
					{snapshot?.services.map((service) => (
						<article
							key={service.id}
							className="rounded-xl border border-kumo-fill bg-kumo-base p-4"
							style={{ borderLeft: `3px solid ${brand.color}` }}
						>
							<div className="flex flex-wrap items-start justify-between gap-3">
								<div>
									<p className="font-medium text-kumo-default">{service.name}</p>
									<p className="text-sm text-kumo-subtle">{service.description}</p>
								</div>
								<div className="flex flex-wrap items-center gap-2">
									<span
										className="rounded-full px-2 py-1 font-mono text-xs"
										style={{ backgroundColor: brand.tint, color: brand.color }}
									>
										{service.bindingName}
									</span>
									{isProtectedDemoVpcService(service) ? (
										<Badge variant="secondary">protected</Badge>
									) : (
										<Button
											type="button"
											variant="destructive"
											size="sm"
											loading={pendingDeleteServiceId === service.id && deleteService.isPending}
											onClick={() => onDeleteService(service.id)}
										>
											Delete
										</Button>
									)}
								</div>
							</div>

							<dl className="mt-3 grid gap-2 text-xs text-kumo-subtle md:grid-cols-2">
								<div>
									<dt className="font-medium text-kumo-default">Target</dt>
									<dd className="font-mono">
										{service.hostname || service.ipv4 || service.ipv6 || '\u2014'}
										{service.httpPort ? `:${String(service.httpPort)}` : ''}
									</dd>
								</div>
								<div>
									<dt className="font-medium text-kumo-default">VPC service ID</dt>
									<dd className="font-mono truncate">{service.cfVpcServiceId}</dd>
								</div>
							</dl>

							<div className="mt-4">
								<p className="mb-2 text-xs font-semibold tracking-wide text-kumo-subtle uppercase">Exposed routes</p>
								<div className="flex flex-col divide-y divide-kumo-fill rounded-xl border border-kumo-fill">
									{service.routes.map((route) => (
										<div key={`${service.id}-${route.method}-${route.path}`} className="grid grid-cols-[90px_1fr] items-center gap-3 px-3 py-2 text-sm">
											<span>
												<Badge variant={route.method === 'GET' ? 'primary' : 'secondary'}>{route.method}</Badge>
											</span>
											<div>
												<p className="font-mono text-kumo-default">{route.path}</p>
												<p className="text-xs text-kumo-subtle">{route.description}</p>
											</div>
										</div>
									))}
								</div>
							</div>

							{isProtectedDemoVpcService(service) ? (
								<p className="mt-3 text-xs text-kumo-subtle">
									Primary demo VPC service — every tenant Worker&rsquo;s bindings catalog depends on it. Delete is
									disabled by the admin Worker so nobody accidentally breaks the rest of the demo.
								</p>
							) : null}
						</article>
					))}
				</div>

				{deleteService.isError && deleteService.error ? (
					<div className="mt-4 rounded-lg border border-kumo-fill bg-kumo-base p-3 text-sm text-kumo-danger">
						<p className="font-medium">VPC service deletion failed</p>
						<p className="mt-1 font-mono text-xs break-words">{(deleteService.error as Error).message}</p>
						<p className="mt-2 text-xs text-kumo-subtle">
							The demo seed services (ACME <span className="font-mono">products</span>, Worldwide{' '}
							<span className="font-mono">metrics</span>) will be auto-recreated on next dashboard load.
						</p>
					</div>
				) : null}
			</Panel>

			<Panel
				title={`${organization?.name ?? 'Your'} Worker only sees ${organization?.name ?? 'your'}\u2019s bindings`}
				description={
					'When the admin deploys a tenant Worker, it ships a bindings array computed from this tenant\u2019s records ' +
					'alone. Only the services ' + (organization?.name ?? 'this tenant') + ' owns become `vpc_service` bindings in ' +
					'env; every other tenant\u2019s services are physically absent.'
				}
			>
				<div className="space-y-4">
					<div>
						<p className="mb-2 text-xs font-semibold tracking-wide text-kumo-subtle uppercase">
							1. Deploy time (admin Worker &rarr; Cloudflare)
						</p>
						<pre className="overflow-x-auto rounded-lg border border-kumo-fill bg-kumo-base p-3 text-xs leading-5"><code>{`// worker/lib/dashboard-data.ts
const services = await listOrganizationServices(db, '${selectedOrganizationId ?? 'tenant'}');
// \u2191 WHERE organization_id = ? \u2014 only this tenant's rows

const bindings = [
  { type: 'plain_text', name: 'WFP_DEMO_ORG_SLUG',      text: '${selectedOrganizationId ?? 'tenant'}' },
  { type: 'plain_text', name: 'WFP_DEMO_SERVICES_JSON', text: buildServiceCatalog(services) },
  ...services.map((service) => ({
    type: 'vpc_service',
    name: service.bindingName,           // e.g. '${snapshot?.services[0]?.bindingName ?? 'PRODUCTS_API'}'
    service_id: service.cfVpcServiceId,  // per-tenant Cloudflare VPC service ID
  })),
];`}</code></pre>
					</div>

					<div>
						<p className="mb-2 text-xs font-semibold tracking-wide text-kumo-subtle uppercase">
							2. Runtime (inside your Worker)
						</p>
						<pre className="overflow-x-auto rounded-lg border border-kumo-fill bg-kumo-base p-3 text-xs leading-5"><code>{`// shared/user-worker-templates.ts \u2014 default forwarder
const services = JSON.parse(env.WFP_DEMO_SERVICES_JSON);
for (const service of services) {
  const binding = env[service.bindingName];
  // binding is undefined for any service this tenant doesn't own.
  // Hardcoding env.METRICS_API from inside an ACME deploy still
  // resolves to undefined \u2014 the platform never attached it.
  return binding.fetch(request);
}`}</code></pre>
					</div>

					<p className="text-sm text-kumo-subtle">
						The <code className="font-mono">WFP_DEMO_SERVICES_JSON</code> catalog is the Worker&rsquo;s &ldquo;discovery
						API&rdquo;: parse it, iterate, call <code className="font-mono">env[bindingName]</code>. The custom and
						intrusion-test templates use the same pattern via{' '}
						<code className="font-mono">Object.keys(env).filter((n) =&gt; env[n]?.fetch)</code>.
					</p>
				</div>
			</Panel>

			<Panel
				title="Sample API"
				description={
					'A one-liner Python API that returns a static UUID. Combined with the tunnel you already created and a VPC ' +
					'service binding, it is the smallest possible end-to-end demo of the pattern.'
				}
			>
				<ol className="space-y-4 text-sm text-kumo-default">
					<li>
						<p className="font-medium">1. Start the sample API.</p>
						<div className="mt-2 flex items-center justify-between gap-2">
							<p className="text-xs text-kumo-subtle">
								Runs locally, or paste into{' '}
								<a
									className="underline decoration-kumo-fill underline-offset-2 hover:decoration-kumo-default"
									href="https://sandbox-sdk.site/#terminal"
									target="_blank"
									rel="noreferrer"
								>
									sandbox-sdk.site/#terminal
								</a>{' '}
								if you don&rsquo;t have Python on the machine cloudflared is running on. The{' '}
								<span className="font-mono">&amp;</span> at the end backgrounds the process so you can keep using the
								same terminal. On startup it prints the UUID it will serve; per-request logs are suppressed by the{' '}
								<span className="font-mono">log_request</span> override in the script.
							</p>
							<CopyButton text={SAMPLE_API_PY} />
						</div>
						<pre className="mt-2 overflow-x-auto rounded-lg border border-kumo-fill bg-kumo-base p-3 text-xs">
							<code>{SAMPLE_API_PY}</code>
						</pre>
						<p className="mt-2 text-xs text-kumo-subtle">
							Binds to <span className="font-mono">127.0.0.1:8787</span> only — not exposed on any public interface. No
							auth; the isolation boundary is the VPC binding itself, not a bearer token. Every{' '}
							<span className="font-mono">GET /</span> returns <span className="font-mono">{'{ uuid: "..." }'}</span>{' '}
							with the same value for the process lifetime.
						</p>
					</li>
					<li>
						<p className="font-medium">2. Register this sample API as a VPC service.</p>
						<div className="mt-2 flex flex-wrap items-center gap-3">
							<Button type="button" variant="primary" onClick={useSampleTemplate}>
								Use this template
							</Button>
							<span className="text-xs text-kumo-subtle">
								Prefills the form below with <span className="font-mono">name=sample</span>,{' '}
								<span className="font-mono">binding=SAMPLE_API</span>, <span className="font-mono">127.0.0.1:8787</span>, and{' '}
								<span className="font-mono">GET /</span>. You then pick which of your tunnels the sample API is running
								behind from the <span className="font-medium text-kumo-default">Tunnel</span> dropdown.
							</span>
						</div>
					</li>
				</ol>
			</Panel>

			<Panel
				title="Create a new VPC Service"
				description={
					'Registers a new Workers VPC Service against this tenant\u2019s tunnel. The service is immediately isolated: it only ' +
					'becomes callable once a User Worker is deployed with a vpc_service binding for it.'
				}
			>
				<form id="create-vpc-service-form" className="grid gap-4 md:grid-cols-2" onSubmit={onSubmit}>
					<FieldWrapper label="Name" htmlFor="service-name">
						<TextField
							id="service-name"
							value={form.name}
							onChange={(event) => update('name', event.target.value)}
							placeholder="sample"
							minLength={2}
							maxLength={80}
							required
							disabled={createService.isPending}
						/>
					</FieldWrapper>
					<FieldWrapper
						label="Binding name"
						htmlFor="service-binding"
						hint={<>Uppercase A–Z, 0–9, underscore. Used as <span className="font-mono">env.{form.bindingName || 'SAMPLE_API'}</span> inside the User Worker.</>}
					>
						<TextField
							id="service-binding"
							value={form.bindingName}
							onChange={(event) => update('bindingName', event.target.value.toUpperCase())}
							placeholder="SAMPLE_API"
							pattern="[A-Z][A-Z0-9_]+"
							minLength={2}
							maxLength={64}
							required
							disabled={createService.isPending}
						/>
					</FieldWrapper>
					<FieldWrapper label="Description" htmlFor="service-description" className="md:col-span-2">
						<TextField
							id="service-description"
							value={form.description}
							onChange={(event) => update('description', event.target.value)}
							placeholder="What this API does"
							maxLength={280}
							disabled={createService.isPending}
						/>
					</FieldWrapper>
					<FieldWrapper label="Tunnel" htmlFor="service-tunnel">
						<SelectField
							id="service-tunnel"
							value={form.tunnelId}
							onChange={(event) => update('tunnelId', event.target.value)}
							required
							disabled={createService.isPending || tunnels.length === 0}
						>
							{tunnels.length === 0 ? <option value="">No tunnels — create one on the Tunnels page first</option> : null}
							{tunnelOptions.map((option) => (
								<option key={option.value} value={option.value}>
									{option.label}
								</option>
							))}
						</SelectField>
					</FieldWrapper>
					<FieldWrapper label="IPv4 or hostname" htmlFor="service-ipv4">
						<TextField
							id="service-ipv4"
							value={form.ipv4}
							onChange={(event) => update('ipv4', event.target.value)}
							placeholder="127.0.0.1"
							maxLength={253}
							required
							disabled={createService.isPending}
						/>
					</FieldWrapper>
					<FieldWrapper label="HTTP port" htmlFor="service-port">
						<TextField
							id="service-port"
							type="number"
							min={1}
							max={65535}
							value={form.httpPort}
							onChange={(event) => update('httpPort', event.target.value)}
							placeholder="8787"
							required
							disabled={createService.isPending}
						/>
					</FieldWrapper>
					<FieldWrapper
						label="Route path"
						htmlFor="service-route-path"
						hint="The User Worker only forwards paths listed here. Start simple with a single route."
					>
						<TextField
							id="service-route-path"
							value={form.routePath}
							onChange={(event) => update('routePath', event.target.value)}
							placeholder="/"
							required
							disabled={createService.isPending}
						/>
					</FieldWrapper>
					<FieldWrapper label="Route description" htmlFor="service-route-description">
						<TextField
							id="service-route-description"
							value={form.routeDescription}
							onChange={(event) => update('routeDescription', event.target.value)}
							placeholder="What the route returns"
							disabled={createService.isPending}
						/>
					</FieldWrapper>
					<div className="md:col-span-2">
						<Button type="submit" variant="primary" loading={createService.isPending} disabled={!form.tunnelId}>
							Create VPC service
						</Button>
					</div>
				</form>

				{createService.isError && createService.error ? (
					<div className="mt-4 rounded-lg border border-kumo-fill bg-kumo-base p-3 text-sm text-kumo-danger">
						<p className="font-medium">VPC service creation failed</p>
						<p className="mt-1 font-mono text-xs break-words">{(createService.error as Error).message}</p>
					</div>
				) : null}
			</Panel>

			<Panel title="What happens on push">
				<ul className="space-y-2 text-sm text-kumo-subtle">
					<li>
						The VPC service is created on Cloudflare via the Connectivity Directory API and recorded in D1 against this tenant.
					</li>
					<li>
						<span className="font-medium text-kumo-default">It is not publicly accessible at any point.</span> The service has no
						public hostname. Only a User Worker with a <span className="font-mono">vpc_service</span> binding for this specific
						service can call it.
					</li>
					<li>
						To use it, head to{' '}
						<Link className="underline" to={withOrganization('/app/user-workers')}>User Workers</Link>{' '}
						and deploy a Worker template (for example the UUID webpage template) that includes this binding.
					</li>
				</ul>
			</Panel>

			<NextStep
				to="/app/user-workers"
				label="User Workers"
				hint="With a VPC service registered, deploy a User Worker that uses its binding to reach the private API."
			/>
		</div>
	);
}
