import { Button, Input } from '@cloudflare/kumo';
import { useState } from 'react';

import { Panel } from '@/components/ui/panel';
import { useAdminOutletContext } from '@/lib/admin-outlet';
import { useCreateOrganization } from '@/lib/use-admin-api';
import { formatDate } from '@/lib/utilities';

export function OrganizationsPage() {
	const { dashboard } = useAdminOutletContext();
	const createOrganization = useCreateOrganization();
	const [id, setId] = useState('');
	const [name, setName] = useState('');
	const [description, setDescription] = useState('');

	return (
		<div className="grid gap-6 xl:grid-cols-[1.3fr_0.9fr]">
			<Panel title="Organizations" description="These tenants share the CF Vibe control plane but get isolated user Worker bindings.">
				<div className="space-y-3">
					{dashboard?.organizations.map((organization) => (
						<div key={organization.id} className="rounded-xl border border-kumo-fill bg-kumo-base p-4">
							<div className="flex items-center justify-between gap-3">
								<div>
									<p className="font-medium text-kumo-default">{organization.name}</p>
									<p className="text-sm text-kumo-subtle">{organization.description}</p>
								</div>
								<p className="text-xs font-mono text-kumo-subtle">{organization.id}</p>
							</div>
							<p className="mt-2 text-xs text-kumo-subtle">Created {formatDate(organization.createdAt)}</p>
						</div>
					))}
				</div>
			</Panel>

			<Panel title="Add Organization" description="Useful for expanding the demo beyond the two seeded tenants.">
				<form
					className="space-y-4"
					onSubmit={(event) => {
						event.preventDefault();
						createOrganization.mutate(
							{ id, name, description },
							{
								onSuccess: () => {
									setId('');
									setName('');
									setDescription('');
								},
							},
						);
					}}
				>
					<div>
						<label className="mb-2 block text-sm text-kumo-subtle">Slug</label>
						<Input value={id} onChange={(event) => setId(event.target.value)} placeholder="example: northstar" />
					</div>
					<div>
						<label className="mb-2 block text-sm text-kumo-subtle">Display name</label>
						<Input value={name} onChange={(event) => setName(event.target.value)} placeholder="Northstar Retail" />
					</div>
					<div>
						<label className="mb-2 block text-sm text-kumo-subtle">Description</label>
						<textarea
							value={description}
							onChange={(event) => setDescription(event.target.value)}
							className="min-h-28 w-full rounded-xl border border-kumo-fill bg-kumo-base px-3 py-2 text-sm outline-none"
							placeholder="Describe the tenant and its private backend footprint."
						/>
					</div>
					<Button type="submit" loading={createOrganization.isPending}>
						Create organization
					</Button>
				</form>
			</Panel>
		</div>
	);
}
