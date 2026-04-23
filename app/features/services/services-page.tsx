import { Button, Input, Select } from '@cloudflare/kumo';
import { useEffect, useMemo, useState } from 'react';

import { Panel } from '@/components/ui/panel';
import { useAdminOutletContext } from '@/lib/admin-outlet';
import { useCreateVpcService } from '@/lib/use-admin-api';

import type { RouteDefinition } from '@shared/domain';

function getDefaultRoutes(organizationId: string | undefined): RouteDefinition[] {
	if (organizationId === 'worldwide') {
		return [
			{ method: 'GET', path: '/metrics', description: 'List raw analytics metric points.' },
			{ method: 'GET', path: '/metrics/summary', description: 'Return the rolled-up customer analytics summary.' },
			{ method: 'GET', path: '/health', description: 'Origin health check.' },
		];
	}

	return [
		{ method: 'GET', path: '/products', description: 'List product catalog entries.' },
		{ method: 'GET', path: '/products/:id', description: 'Fetch one catalog product.' },
		{ method: 'GET', path: '/health', description: 'Origin health check.' },
	];
}

function getSamplePythonServerCommand(organizationId: string | undefined, port: string): string {
	const listenPort = Number(port) > 0 ? Number(port) : 8080;

	if (organizationId === 'worldwide') {
		return [
			"python3 - <<'PY'",
			'from http.server import BaseHTTPRequestHandler, HTTPServer',
			'import json',
			'',
			'class Handler(BaseHTTPRequestHandler):',
			'    def do_GET(self):',
			"        print(f'received {self.command} {self.path}', flush=True)",
			"        if self.path == '/metrics':",
			"            body = [{'timestamp': '2026-04-23T12:00:00Z', 'requests': 128}, {'timestamp': '2026-04-23T12:05:00Z', 'requests': 131}]",
			"        elif self.path == '/metrics/summary':",
			"            body = {'requests': 259, 'errors': 3, 'window': '5m'}",
			"        elif self.path == '/health':",
			"            body = {'status': 'ok'}",
			'        else:',
			"            body = {'error': 'not found', 'path': self.path}",
			'            self.send_response(404)',
			"            self.send_header('Content-Type', 'application/json')",
			'            self.end_headers()',
			'            self.wfile.write(json.dumps(body).encode())',
			'            return',
			'',
			'        self.send_response(200)',
			"        self.send_header('Content-Type', 'application/json')",
			'        self.end_headers()',
			'        self.wfile.write(json.dumps(body).encode())',
			'',
			`print('listening on 0.0.0.0:${String(listenPort)}', flush=True)`,
			`HTTPServer(('0.0.0.0', ${String(listenPort)}), Handler).serve_forever()`,
			'PY',
		].join('\n');
	}

	return [
		"python3 - <<'PY'",
		'from http.server import BaseHTTPRequestHandler, HTTPServer',
		'import json',
		'',
		'class Handler(BaseHTTPRequestHandler):',
		'    def do_GET(self):',
		"        print(f'received {self.command} {self.path}', flush=True)",
		"        if self.path == '/products':",
			"            body = [{'id': 'sku_123', 'name': 'Workers Hoodie'}, {'id': 'sku_456', 'name': 'Tunnel Mug'}]",
		"        elif self.path.startswith('/products/') and self.path.count('/') == 2:",
			"            product_id = self.path.rsplit('/', 1)[-1]",
			"            body = {'id': product_id, 'name': f'Demo product {product_id}'}",
		"        elif self.path == '/health':",
			"            body = {'status': 'ok'}",
		'        else:',
			"            body = {'error': 'not found', 'path': self.path}",
			'            self.send_response(404)',
			"            self.send_header('Content-Type', 'application/json')",
			'            self.end_headers()',
			'            self.wfile.write(json.dumps(body).encode())',
			'            return',
		'',
		'        self.send_response(200)',
		"        self.send_header('Content-Type', 'application/json')",
		'        self.end_headers()',
		'        self.wfile.write(json.dumps(body).encode())',
		'',
		`print('listening on 0.0.0.0:${String(listenPort)}', flush=True)`,
		`HTTPServer(('0.0.0.0', ${String(listenPort)}), Handler).serve_forever()`,
		'PY',
	].join('\n');
}

export function ServicesPage() {
	const { dashboard, selectedOrganizationId } = useAdminOutletContext();
	const snapshot = dashboard?.selectedSnapshot;
	const createVpcService = useCreateVpcService(selectedOrganizationId);
	const defaultRoutes = useMemo(() => getDefaultRoutes(selectedOrganizationId), [selectedOrganizationId]);
	const [name, setName] = useState('');
	const [bindingName, setBindingName] = useState(selectedOrganizationId === 'worldwide' ? 'WORLDWIDE_ANALYTICS' : 'ACME_CATALOG');
	const [description, setDescription] = useState('');
	const [tunnelId, setTunnelId] = useState(snapshot?.tunnels[0]?.id);
	const [hostname, setHostname] = useState('');
	const [ipv4, setIpv4] = useState('');
	const [httpPort, setHttpPort] = useState('8080');
	const samplePythonServerCommand = useMemo(
		() => getSamplePythonServerCommand(selectedOrganizationId, httpPort),
		[selectedOrganizationId, httpPort],
	);
	const [copiedSampleCommand, setCopiedSampleCommand] = useState(false);

	async function copySampleCommand() {
		try {
			await navigator.clipboard.writeText(samplePythonServerCommand);
			setCopiedSampleCommand(true);
			setTimeout(() => {
				setCopiedSampleCommand(false);
			}, 2000);
		} catch {
			setCopiedSampleCommand(false);
		}
	}

	useEffect(() => {
		setBindingName(selectedOrganizationId === 'worldwide' ? 'WORLDWIDE_ANALYTICS' : 'ACME_CATALOG');
		setTunnelId(snapshot?.tunnels[0]?.id);
	}, [selectedOrganizationId, snapshot?.tunnels]);

	return (
		<div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
			<Panel title="VPC Services" description="Each service is pinned to a private host and port behind a specific tenant tunnel.">
				<div className="space-y-4">
					{snapshot?.services.map((service) => (
						<div key={service.id} className="rounded-xl border border-kumo-fill bg-kumo-base p-4">
							<div className="flex flex-wrap items-start justify-between gap-3">
								<div>
									<p className="font-medium text-kumo-default">{service.name}</p>
									<p className="text-sm text-kumo-subtle">{service.description}</p>
								</div>
								<p className="rounded-full bg-kumo-tint px-2 py-1 text-xs font-mono text-kumo-default">{service.bindingName}</p>
							</div>
							<p className="mt-3 text-xs text-kumo-subtle">
								Target: {service.hostname || service.ipv4 || service.ipv6} {service.httpPort ? `(HTTP ${service.httpPort})` : ''}
							</p>
							<ul className="mt-3 space-y-1 text-xs text-kumo-subtle">
								{service.routes.map((route) => (
									<li key={`${service.id}-${route.method}-${route.path}`}>{route.method} {route.path} — {route.description}</li>
								))}
							</ul>
						</div>
					))}
				</div>
			</Panel>

			<Panel title="Create VPC Service" description="Create a Cloudflare VPC Service by choosing the tenant tunnel, origin host, and port. Demo route metadata is applied automatically.">
				<form
					className="space-y-4"
					onSubmit={(event) => {
						event.preventDefault();
						createVpcService.mutate({
							name,
							bindingName,
							description,
							tunnelId: tunnelId ?? '',
							hostname: hostname || undefined,
							ipv4: ipv4 || undefined,
							httpPort: httpPort ? Number(httpPort) : undefined,
							routes: defaultRoutes,
						});
					}}
				>
					<div>
						<label className="mb-2 block text-sm text-kumo-subtle">Service name</label>
						<Input value={name} onChange={(event) => setName(event.target.value)} placeholder="catalog-api" />
					</div>
					<div>
						<label className="mb-2 block text-sm text-kumo-subtle">Binding name</label>
						<Input value={bindingName} onChange={(event) => setBindingName(event.target.value.toUpperCase())} placeholder="ACME_CATALOG" />
					</div>
					<div>
						<label className="mb-2 block text-sm text-kumo-subtle">Description</label>
						<Input value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Private product catalog service" />
					</div>
					<div>
						<label className="mb-2 block text-sm text-kumo-subtle">Tunnel</label>
						<Select value={tunnelId} onValueChange={(value) => setTunnelId(String(value))}>
							{snapshot?.tunnels.map((tunnel) => (
								<Select.Option key={tunnel.id} value={tunnel.id}>
									{tunnel.name}
								</Select.Option>
							))}
						</Select>
					</div>
					<div className="grid gap-4 md:grid-cols-2">
						<div>
							<label className="mb-2 block text-sm text-kumo-subtle">Hostname</label>
							<Input value={hostname} onChange={(event) => setHostname(event.target.value)} placeholder="internal-api.company.local" />
						</div>
						<div>
							<label className="mb-2 block text-sm text-kumo-subtle">IPv4</label>
							<Input value={ipv4} onChange={(event) => setIpv4(event.target.value)} placeholder="10.0.1.50" />
						</div>
					</div>
					<div>
						<label className="mb-2 block text-sm text-kumo-subtle">HTTP port</label>
						<Input value={httpPort} onChange={(event) => setHttpPort(event.target.value)} placeholder="8080" />
					</div>
					<div className="rounded-xl border border-kumo-fill bg-kumo-base">
						<div className="flex items-center justify-between gap-3 border-b border-kumo-fill px-4 py-3">
							<div>
								<p className="font-medium text-kumo-default">Sample VM server</p>
								<p className="text-xs text-kumo-subtle">Run this on the VM to serve the default demo routes and log each request.</p>
							</div>
							<Button type="button" onClick={() => void copySampleCommand()}>
								{copiedSampleCommand ? 'Copied' : 'Copy'}
							</Button>
						</div>
						<div className="w-full max-w-full overflow-x-auto">
							<pre className="min-w-max p-4 text-xs text-kumo-subtle">{samplePythonServerCommand}</pre>
						</div>
					</div>
					<Button type="submit" loading={createVpcService.isPending}>Create VPC service</Button>
				</form>
			</Panel>
		</div>
	);
}
