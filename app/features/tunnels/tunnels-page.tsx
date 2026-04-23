import { Badge, Button, Input, Link } from '@cloudflare/kumo';
import { useState } from 'react';

import { Panel } from '@/components/ui/panel';
import { useAdminOutletContext } from '@/lib/admin-outlet';
import { useCreateTunnel } from '@/lib/use-admin-api';

export function TunnelsPage() {
	const { dashboard, selectedOrganizationId } = useAdminOutletContext();
	const snapshot = dashboard?.selectedSnapshot;
	const createTunnel = useCreateTunnel(selectedOrganizationId);
	const [name, setName] = useState('');
	const [description, setDescription] = useState('');
	const [copiedTunnelId, setCopiedTunnelId] = useState<string | null>(null);

	async function copyInstallCommand(tunnelId: string, installCommand: string) {
		try {
			await navigator.clipboard.writeText(installCommand);
			setCopiedTunnelId(tunnelId);
			setTimeout(() => {
				setCopiedTunnelId((currentTunnelId) => (currentTunnelId === tunnelId ? null : currentTunnelId));
			}, 2000);
		} catch {
			setCopiedTunnelId(null);
		}
	}

	return (
  		<div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
			<Panel title="Tunnel Management" description="Every tenant can bring one or more cloudflared connectors into the platform.">
				<div className="space-y-4">
					{snapshot?.tunnels.map((tunnel) => (
						<div key={tunnel.id} className="min-w-0 rounded-xl border border-kumo-fill bg-kumo-base p-4">
							<div className="flex flex-wrap items-start justify-between gap-3">
								<div>
									<p className="font-medium text-kumo-default">{tunnel.name}</p>
									<p className="text-sm text-kumo-subtle">{tunnel.description}</p>
								</div>
								<Badge variant={tunnel.status === 'healthy' ? 'primary' : 'outline'}>{tunnel.status}</Badge>
							</div>
							<div className="mt-3 grid gap-2 text-xs text-kumo-subtle md:grid-cols-2">
								<div>Cloudflare Tunnel ID: <span className="font-mono">{tunnel.cfTunnelId}</span></div>
								<div>Connectors: {tunnel.connectorCount}</div>
							</div>
							{tunnel.installCommand ? (
								<>
									<div className="mt-3 w-full overflow-hidden rounded-xl border border-kumo-fill bg-kumo-elevated">
										<div className="flex items-center justify-between gap-3 border-b border-kumo-fill px-3 py-2">
											<p className="text-xs text-kumo-subtle">Install command</p>
											<Button
												type="button"
												onClick={() => {
													if (tunnel.installCommand) {
														void copyInstallCommand(tunnel.id, tunnel.installCommand);
													}
												}}
											>
												{copiedTunnelId === tunnel.id ? 'Copied' : 'Copy'}
											</Button>
										</div>
										<div className="w-full max-w-full overflow-x-auto">
											<pre className="min-w-max p-3 text-xs text-kumo-subtle">{tunnel.installCommand}</pre>
										</div>
									</div>
									<p className="mt-2 text-xs text-kumo-subtle">
										Need to install cloudflared first?{' '}
										<Link
											href="https://developers.cloudflare.com/cloudflare-one/networks/connectors/cloudflare-tunnel/do-more-with-tunnels/local-management/create-local-tunnel/"
											target="_blank"
											rel="noreferrer"
											variant="current"
										>
											View install instructions
										</Link>
									</p>
								</>
							) : null}
						</div>
					))}
				</div>
			</Panel>

			<Panel title="Add New Tunnel" description="This creates a remotely-managed Cloudflare Tunnel and returns the cloudflared install command.">
				<form
					className="space-y-4"
					onSubmit={(event) => {
						event.preventDefault();
						createTunnel.mutate(
							{ name, description },
							{
								onSuccess: () => {
									setName('');
									setDescription('');
								},
							},
						);
					}}
				>
					<div>
						<label className="mb-2 block text-sm text-kumo-subtle">Tunnel name</label>
						<Input value={name} onChange={(event) => setName(event.target.value)} placeholder="gcp-catalog-primary" />
					</div>
					<div>
						<label className="mb-2 block text-sm text-kumo-subtle">Description</label>
						<textarea
							value={description}
							onChange={(event) => setDescription(event.target.value)}
							className="min-h-28 w-full rounded-xl border border-kumo-fill bg-kumo-base px-3 py-2 text-sm outline-none"
							placeholder="Example: primary cloudflared daemon running next to the tenant's private API."
						/>
					</div>
					<Button type="submit" loading={createTunnel.isPending}>
						Create tunnel and onboarding command
					</Button>
				</form>
			</Panel>
		</div>
	);
}
