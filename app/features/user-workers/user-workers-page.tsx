import { Badge, Button, Input } from '@cloudflare/kumo';
import { useEffect, useState } from 'react';

import { Panel } from '@/components/ui/panel';
import { useAdminOutletContext } from '@/lib/admin-outlet';
import { useDeployUserWorker } from '@/lib/use-admin-api';
import { formatDate } from '@/lib/utilities';

export function UserWorkersPage() {
	const { dashboard, selectedOrganizationId } = useAdminOutletContext();
	const snapshot = dashboard?.selectedSnapshot;
	const deployUserWorker = useDeployUserWorker(selectedOrganizationId);
	const [scriptName, setScriptName] = useState(selectedOrganizationId ? `${selectedOrganizationId}-default` : 'tenant-default');

	useEffect(() => {
		if (selectedOrganizationId) {
			setScriptName(`${selectedOrganizationId}-default`);
		}
	}, [selectedOrganizationId]);

	return (
		<div className="grid gap-6 xl:grid-cols-[1.2fr_1fr]">
			<Panel title="Deployed User Workers" description="These are the isolated tenant Workers uploaded into the shared dispatch namespace.">
				<div className="space-y-4">
					{snapshot?.userWorkers.length ? (
						snapshot.userWorkers.map((worker) => (
							<div key={worker.id} className="rounded-xl border border-kumo-fill bg-kumo-base p-4">
								<div className="flex items-center justify-between gap-3">
									<div>
										<p className="font-medium text-kumo-default">{worker.scriptName}</p>
										<p className="text-sm text-kumo-subtle">Dispatch namespace: {worker.dispatchNamespace}</p>
									</div>
									<Badge variant="primary">{worker.lastDeploymentStatus}</Badge>
								</div>
								<p className="mt-3 text-xs text-kumo-subtle">Deployed {formatDate(worker.deployedAt)}</p>
							</div>
						))
					) : (
						<p className="text-sm text-kumo-subtle">No user Worker has been deployed for this tenant yet.</p>
					)}
				</div>
			</Panel>

			<Panel title="Deploy Tenant Worker" description="Deploy a generic tenant Worker wired to this organization's configured VPC Service bindings.">
				<div className="rounded-xl border border-kumo-fill bg-kumo-base p-4 text-sm text-kumo-subtle">
					<p className="font-medium text-kumo-default">Bindings to include</p>
					{snapshot?.services.length ? (
						<ul className="mt-2 space-y-1">
							{snapshot.services.map((service) => (
								<li key={service.id}>{service.bindingName} → {service.name}</li>
							))}
						</ul>
					) : (
						<p className="mt-2">No VPC service bindings are available for this tenant yet.</p>
					)}
				</div>

				<form
					className="mt-4 space-y-4"
					onSubmit={(event) => {
						event.preventDefault();
						deployUserWorker.mutate({ scriptName });
					}}
				>
					<div>
						<label className="mb-2 block text-sm text-kumo-subtle">Script name</label>
						<Input value={scriptName} onChange={(event) => setScriptName(event.target.value)} />
					</div>
					<Button type="submit" loading={deployUserWorker.isPending}>Deploy user Worker</Button>
				</form>
			</Panel>
		</div>
	);
}
