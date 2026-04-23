import { Badge } from '@cloudflare/kumo';

import { Panel } from '@/components/ui/panel';
import { StatCard } from '@/components/ui/stat-card';
import { useAdminOutletContext } from '@/lib/admin-outlet';

export function DashboardPage() {
	const { dashboard } = useAdminOutletContext();
	const snapshot = dashboard?.selectedSnapshot;

	if (!snapshot) {
		return <Panel title="No organization selected">Choose an organization to see its tunnels, VPC services, and user workers.</Panel>;
	}

	return (
		<div className="space-y-6">
			<div className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
				<StatCard label="Tunnels" value={snapshot.metrics.tunnelCount} helpText="Cloudflare Tunnels registered for this org." />
				<StatCard label="Connected" value={snapshot.metrics.connectedTunnelCount} helpText="Tunnels with at least one live cloudflared connector." />
				<StatCard label="VPC Services" value={snapshot.metrics.serviceCount} helpText="Pinned host:port bindings used by tenant workers." />
				<StatCard label="User Workers" value={snapshot.metrics.deployedWorkerCount} helpText="Workers deployed into the shared dispatch namespace." />
			</div>

			<Panel title="Isolation Model" description="Each tenant worker only receives bindings for its own organization's private services.">
				<ul className="space-y-2 text-sm text-kumo-subtle">
					<li>ACME and Worldwide share the platform control plane, but their user Workers are isolated in the dispatch namespace.</li>
					<li>Each Worker receives only the VPC Service bindings configured for its organization.</li>
					<li>Workers can call private backends with `binding.fetch()` without exposing those APIs on the public Internet.</li>
				</ul>
			</Panel>

			<div className="grid gap-6 xl:grid-cols-2">
				<Panel title="Private Services">
					<div className="space-y-3">
						{snapshot.services.map((service) => (
							<div key={service.id} className="rounded-xl border border-kumo-fill bg-kumo-base p-4">
								<div className="flex items-center justify-between gap-3">
									<div>
										<p className="font-medium text-kumo-default">{service.name}</p>
										<p className="text-sm text-kumo-subtle">{service.description}</p>
									</div>
									<Badge variant="outline">{service.bindingName}</Badge>
								</div>
								<div className="mt-3 flex flex-wrap gap-2 text-xs text-kumo-subtle">
									{service.routes.map((route) => (
										<Badge key={`${service.id}-${route.method}-${route.path}`} variant="secondary">
											{route.method} {route.path}
										</Badge>
									))}
								</div>
							</div>
						))}
					</div>
				</Panel>

				<Panel title="Tunnel Status">
					<div className="space-y-3">
						{snapshot.tunnels.map((tunnel) => (
							<div key={tunnel.id} className="rounded-xl border border-kumo-fill bg-kumo-base p-4">
								<div className="flex items-center justify-between gap-3">
									<div>
										<p className="font-medium text-kumo-default">{tunnel.name}</p>
										<p className="text-sm text-kumo-subtle">{tunnel.description}</p>
									</div>
									<Badge variant={tunnel.status === 'healthy' ? 'primary' : 'outline'}>{tunnel.status}</Badge>
								</div>
								<p className="mt-3 text-xs text-kumo-subtle">Cloudflare Tunnel ID: {tunnel.cfTunnelId}</p>
							</div>
						))}
					</div>
				</Panel>
			</div>
		</div>
	);
}
