import { Badge, Button } from '@cloudflare/kumo';
import type { FormEvent } from 'react';
import { useState } from 'react';

import { TunnelDiagram } from '@/components/diagrams/tunnel-diagram';
import { CopyButton } from '@/components/ui/copy-button';
import { FieldWrapper, TextField } from '@/components/ui/form-field';
import { NextStep } from '@/components/ui/next-step';
import { Panel } from '@/components/ui/panel';
import { useAdminOutletContext } from '@/lib/admin-outlet';
import { getOrgBrand } from '@/lib/org-branding';
import { useCreateTunnel, useDeleteTunnel } from '@/lib/use-admin-api';
import { isProtectedDemoTunnel } from '@shared/domain';

/**
 * Build the copy-paste-ready cloudflared command for the sandbox terminal at
 * https://sandbox-sdk.site/#terminal. `curl -sL` silences the progress meter,
 * the cloudflared process is backgrounded (`&`), and stdout/stderr are
 * redirected to /dev/null so the prompt stays clean.
 */
function buildSandboxCommand(token: string): string {
	return (
		'curl -sL https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64 ' +
		'-o /tmp/cloudflared && chmod +x /tmp/cloudflared && ' +
		`/tmp/cloudflared tunnel run --token ${token} >/dev/null 2>&1 &`
	);
}

export function TunnelsPage() {
	const { dashboard, selectedOrganizationId } = useAdminOutletContext();
	const snapshot = dashboard?.selectedSnapshot;
	const organization = dashboard?.organizations.find((org) => org.id === selectedOrganizationId);
	const brand = getOrgBrand(selectedOrganizationId);
	const createTunnel = useCreateTunnel(selectedOrganizationId);
	const deleteTunnel = useDeleteTunnel(selectedOrganizationId);

	const [name, setName] = useState('');
	const [description, setDescription] = useState('');
	const [pendingDeleteId, setPendingDeleteId] = useState<string | null>(null);

	const createdTunnel = createTunnel.data as
		| { id?: string; name?: string; cfTunnelId?: string; token?: string; installCommand?: string }
		| undefined;

	function onSubmit(event: FormEvent<HTMLFormElement>) {
		event.preventDefault();
		if (!selectedOrganizationId) return;
		createTunnel.mutate(
			{ name: name.trim(), description: description.trim() },
			{
				onSuccess: () => {
					setName('');
					setDescription('');
				},
			},
		);
	}

	function onDelete(tunnelId: string) {
		setPendingDeleteId(tunnelId);
		deleteTunnel.mutate(tunnelId, {
			onSettled: () => {
				setPendingDeleteId((current) => (current === tunnelId ? null : current));
			},
		});
	}

	return (
		<div className="space-y-6">
			<Panel
				title="What a Cloudflare Tunnel is"
				description={
					'A Cloudflare Tunnel is an outbound-only connection from a private origin \u2014 a VM, a container, or your laptop \u2014 into Cloudflare. ' +
					'Cloudflare reaches the origin through the tunnel; the origin itself never accepts inbound connections from the public Internet. ' +
					'In this demo, each tenant has its own tunnel so traffic paths are physically separated.'
				}
			>
				<TunnelDiagram brand={brand} organizationName={organization?.name ?? 'tenant'} />
			</Panel>

			<Panel
				title={`Tunnels for ${organization?.name ?? 'this tenant'}`}
				description="The tunnels already registered for this organization. Each card is a distinct cfd_tunnel with its own ID and its own token. Any tunnel can be deleted from here except the two primary demo tunnels on ssh.demoflair.com and ssh2.demoflair.com, which the rest of the demo depends on."
			>
				{(snapshot?.tunnels.length ?? 0) === 0 ? (
					<p className="text-sm text-kumo-subtle">No tunnel registered yet for this tenant. Use the form below to create one.</p>
				) : null}

				<div className="space-y-4">
					{snapshot?.tunnels.map((tunnel) => {
						const protectedTunnel = isProtectedDemoTunnel(tunnel);
						const isDeleting = pendingDeleteId === tunnel.id && deleteTunnel.isPending;
						return (
							<div
								key={tunnel.id}
								className="min-w-0 rounded-xl border border-kumo-fill bg-kumo-base p-4"
								style={{ borderLeft: `3px solid ${brand.color}` }}
							>
								<div className="flex flex-wrap items-start justify-between gap-3">
									<div>
										<p className="font-medium text-kumo-default">{tunnel.name}</p>
										<p className="text-sm text-kumo-subtle">{tunnel.description}</p>
									</div>
									<div className="flex items-center gap-2">
										<Badge variant={tunnel.status === 'healthy' ? 'primary' : 'outline'}>{tunnel.status}</Badge>
										{protectedTunnel ? (
											<Badge variant="secondary">protected</Badge>
										) : (
											<Button
												type="button"
												variant="destructive"
												size="sm"
												loading={isDeleting}
												onClick={() => onDelete(tunnel.id)}
											>
												Delete
											</Button>
										)}
									</div>
								</div>
								<div className="mt-3 grid gap-2 text-xs text-kumo-subtle md:grid-cols-2">
									<div>
										Cloudflare Tunnel ID: <span className="font-mono">{tunnel.cfTunnelId}</span>
									</div>
									<div>Connectors online: {tunnel.connectorCount}</div>
								</div>
								{protectedTunnel ? (
									<p className="mt-2 text-xs text-kumo-subtle">
										Primary demo tunnel — anchors the ACME / Worldwide backend examples. Delete is disabled by the
										admin Worker so nobody accidentally breaks the rest of the demo.
									</p>
								) : null}
							</div>
						);
					})}
				</div>

				{deleteTunnel.isError && deleteTunnel.error ? (
					<div className="mt-4 rounded-lg border border-kumo-fill bg-kumo-base p-3 text-sm text-kumo-danger">
						<p className="font-medium">Tunnel deletion failed</p>
						<p className="mt-1 font-mono text-xs break-words">{(deleteTunnel.error as Error).message}</p>
						<p className="mt-2 text-xs text-kumo-subtle">
							Delete now force-kicks any active connectors before removing the tunnel. If this still fails it&rsquo;s
							usually a permissions issue on the runtime Cloudflare API token — it needs{' '}
							<span className="font-mono">Cloudflare Tunnel: Edit</span>.
						</p>
					</div>
				) : null}
			</Panel>

			<Panel
				title={`Only ${organization?.name ?? 'your'}\u2019s tunnels show up here`}
				description={
					'The dashboard scopes every tunnel query to the selected organization. Cross-tenant rows are not returned ' +
					'from D1 and cross-tenant tunnel IDs never land in ' + (organization?.name ?? 'your') + '\u2019s Worker bindings. ' +
					'The create flow also prefixes tunnel names with the tenant slug so attribution stays obvious in the Cloudflare ' +
					'Zero Trust UI.'
				}
			>
				<div className="space-y-4">
					<div>
						<p className="mb-2 text-xs font-semibold tracking-wide text-kumo-subtle uppercase">
							Listing tunnels for this tenant
						</p>
						<pre className="overflow-x-auto rounded-lg border border-kumo-fill bg-kumo-base p-3 text-xs leading-5"><code>{`// worker/db/client.ts :: listOrganizationTunnels
SELECT id, organization_id, name, description, cf_tunnel_id, created_at
FROM   tunnel
WHERE  organization_id = '${selectedOrganizationId ?? 'tenant'}'
ORDER  BY created_at DESC;`}</code></pre>
					</div>

					<div>
						<p className="mb-2 text-xs font-semibold tracking-wide text-kumo-subtle uppercase">
							Creating a tunnel (the admin Worker prefixes the name)
						</p>
						<pre className="overflow-x-auto rounded-lg border border-kumo-fill bg-kumo-base p-3 text-xs leading-5"><code>{`// worker/routes/index.ts
const tunnel = await createTunnel(env, \`\${organization.id}-\${input.name}\`);
// POST https://api.cloudflare.com/client/v4/accounts/:id/cfd_tunnel
//   body: { "name": "${selectedOrganizationId ?? 'tenant'}-<your-name>", "config_src": "cloudflare" }
//
// \u2192 guarantees Cloudflare-side attribution and keeps tenant names
//   from colliding across the account.`}</code></pre>
					</div>
				</div>
			</Panel>

			<Panel
				title="Create a new tunnel"
				description={
					'Creates a cfd_tunnel on Cloudflare using this environment\u2019s Cloudflare API token and records it against ' +
					`${organization?.name ?? 'this tenant'}. Cloudflare returns a tunnel token which you install on the origin with ` +
					'cloudflared. The origin can be a VM, a container, or your own laptop.'
				}
			>
				<form className="grid gap-4 md:grid-cols-2" onSubmit={onSubmit}>
					<FieldWrapper
						label="Name"
						htmlFor="tunnel-name"
						hint={<>Prefixed with the tenant slug on Cloudflare, e.g. <span className="font-mono">{selectedOrganizationId ?? 'tenant'}-laptop</span>.</>}
					>
						<TextField
							id="tunnel-name"
							value={name}
							onChange={(event) => setName(event.target.value)}
							placeholder="laptop"
							minLength={2}
							maxLength={80}
							required
							disabled={createTunnel.isPending}
						/>
					</FieldWrapper>
					<FieldWrapper
						label="Description"
						htmlFor="tunnel-description"
						hint="Optional — surfaced on the dashboard and audit log."
					>
						<TextField
							id="tunnel-description"
							value={description}
							onChange={(event) => setDescription(event.target.value)}
							placeholder="cloudflared on my MacBook"
							maxLength={280}
							disabled={createTunnel.isPending}
						/>
					</FieldWrapper>
					<div className="md:col-span-2">
						<Button type="submit" variant="primary" loading={createTunnel.isPending}>
							Create tunnel
						</Button>
					</div>
				</form>

				{createTunnel.isError && createTunnel.error ? (
					<div className="mt-4 rounded-lg border border-kumo-fill bg-kumo-base p-3 text-sm text-kumo-danger">
						<p className="font-medium">Tunnel creation failed</p>
						<p className="mt-1 font-mono text-xs break-words">{(createTunnel.error as Error).message}</p>
						<p className="mt-2 text-xs text-kumo-subtle">
							If the error mentions permissions, grant the runtime Cloudflare API token the <span className="font-mono">Cloudflare Tunnel: Edit</span> scope.
						</p>
					</div>
				) : null}

				{createdTunnel ? (
					<div
						className="mt-4 rounded-xl border border-kumo-fill bg-kumo-base p-4"
						style={{ borderLeft: `3px solid ${brand.color}` }}
					>
						<p className="text-sm font-medium text-kumo-default">Tunnel created: {createdTunnel.name}</p>
						<p className="mt-1 text-xs text-kumo-subtle">
							Cloudflare Tunnel ID: <span className="font-mono">{createdTunnel.cfTunnelId}</span>
						</p>
						<p className="mt-1 text-xs text-kumo-subtle">
							Copy the commands below once — Cloudflare only exposes the token on demand per request.
						</p>

						{createdTunnel.token ? (
							<>
								<div className="mt-4 flex items-center justify-between gap-2">
									<p className="text-xs font-semibold tracking-wide text-kumo-subtle uppercase">
										Run cloudflared on the origin
									</p>
									<CopyButton text={`cloudflared tunnel run --token ${createdTunnel.token}`} />
								</div>
								<pre className="mt-1 overflow-x-auto rounded-lg border border-kumo-fill bg-kumo-elevated p-3 text-xs">
									<code>cloudflared tunnel run --token {createdTunnel.token}</code>
								</pre>
							</>
						) : null}

						{createdTunnel.token ? (
							<>
								<div className="mt-4 flex items-center justify-between gap-2">
									<p className="text-xs font-semibold tracking-wide text-kumo-subtle uppercase">
										Or run in a browser sandbox (no local install)
									</p>
									<CopyButton text={buildSandboxCommand(createdTunnel.token)} />
								</div>
								<p className="mt-1 text-xs text-kumo-subtle">
									No VM handy? Open{' '}
									<a
										className="underline decoration-kumo-fill underline-offset-2 hover:decoration-kumo-default"
										href="https://sandbox-sdk.site/#terminal"
										target="_blank"
										rel="noreferrer"
									>
										sandbox-sdk.site/#terminal
									</a>{' '}
									and paste the command below. It downloads a static <span className="font-mono">cloudflared</span>
									{' '}binary into <span className="font-mono">/tmp</span>, backgrounds the tunnel process, and{' '}
									redirects logs to <span className="font-mono">/dev/null</span> so the prompt stays usable.
								</p>
								<pre className="mt-1 overflow-x-auto rounded-lg border border-kumo-fill bg-kumo-elevated p-3 text-xs">
									<code>{buildSandboxCommand(createdTunnel.token)}</code>
								</pre>
							</>
						) : null}

						{createdTunnel.installCommand ? (
							<>
								<div className="mt-4 flex items-center justify-between gap-2">
									<p className="text-xs font-semibold tracking-wide text-kumo-subtle uppercase">
										Or install cloudflared as a systemd service
									</p>
									<CopyButton text={createdTunnel.installCommand} />
								</div>
								<pre className="mt-1 overflow-x-auto rounded-lg border border-kumo-fill bg-kumo-elevated p-3 text-xs">
									<code>{createdTunnel.installCommand}</code>
								</pre>
							</>
						) : null}
					</div>
				) : null}
			</Panel>

			<NextStep
				to="/app/services"
				label="VPC Services"
				hint="Now that the tunnel is up, register a Workers VPC Service so a User Worker can reach the private API behind it."
			/>
		</div>
	);
}
