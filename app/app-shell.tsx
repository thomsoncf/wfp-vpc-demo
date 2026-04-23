import { Badge, Loader, Select } from '@cloudflare/kumo';
import { BuildingsIcon, CpuIcon, DatabaseIcon, FlowArrowIcon, LockKeyIcon } from '@phosphor-icons/react';
import { NavLink } from 'react-router';

import { cn } from './lib/utilities';

import type { DashboardResponse } from '@shared/domain';
import type { PropsWithChildren } from 'react';

interface AppShellProperties extends PropsWithChildren {
	dashboard?: DashboardResponse;
	selectedOrganizationId?: string;
	setSelectedOrganizationId: (organizationId: string) => void;
	withOrganization: (pathname: string) => string;
	isLoading: boolean;
	isFetching: boolean;
}

const navigationItems = [
	{ to: '/', label: 'Dashboard' },
	{ to: '/organizations', label: 'Organizations' },
	{ to: '/tunnels', label: 'Tunnels' },
	{ to: '/services', label: 'VPC Services' },
	{ to: '/user-workers', label: 'User Workers' },
	{ to: '/skill', label: 'LLM Skill' },
];

export function AppShell({
	dashboard,
	selectedOrganizationId,
	setSelectedOrganizationId,
	withOrganization,
	isLoading,
	isFetching,
	children,
}: AppShellProperties) {
	const selectedOrganization = dashboard?.organizations.find((organization) => organization.id === selectedOrganizationId);
	const snapshot = dashboard?.selectedSnapshot;
    const organizationItems = dashboard?.organizations.reduce<Record<string, string>>((items, organization) => {
		items[organization.id] = organization.name;
		return items;
	}, {});

	return (
		<div className="min-h-screen bg-kumo-base text-kumo-default">
			<div className="grid min-h-screen lg:grid-cols-[280px_1fr]">
				<aside className="border-b border-kumo-fill bg-kumo-elevated lg:border-r lg:border-b-0">
					<div className="border-b border-kumo-fill p-6">
						<div className="flex items-center gap-3">
							<div className="rounded-xl bg-kumo-brand px-3 py-2 text-sm font-semibold text-white">CF</div>
							<div>
								<p className="text-sm font-semibold text-kumo-default">CF Vibe</p>
								<p className="text-xs text-kumo-subtle">Workers for Platforms + Workers VPC</p>
							</div>
						</div>
					</div>

					<div className="space-y-5 p-5">
						<div>
							<p className="mb-2 text-xs font-semibold tracking-wide text-kumo-subtle uppercase">Org Switcher</p>
							<Select
								aria-label="Organization"
								value={selectedOrganizationId}
								placeholder="Select an organization"
								items={organizationItems}
								onValueChange={(value) => {
									if (value) {
										setSelectedOrganizationId(String(value));
									}
								}}
								className="w-full"
							/>
						</div>

						<nav className="space-y-1">
							{navigationItems.map((item) => (
								<NavLink
									key={item.to}
									to={withOrganization(item.to)}
									className={({ isActive }) =>
										cn(
											'block rounded-xl px-3 py-2 text-sm transition-colors',
											isActive ? 'bg-kumo-tint text-kumo-default' : 'text-kumo-subtle hover:bg-kumo-tint hover:text-kumo-default',
										)
									}
								>
									{item.label}
								</NavLink>
							))}
						</nav>

						<div className="space-y-3 rounded-2xl border border-kumo-fill bg-kumo-base p-4 text-sm text-kumo-subtle">
							<div className="flex items-center gap-2"><BuildingsIcon size={16} /> Multi-tenant admin control plane</div>
							<div className="flex items-center gap-2"><FlowArrowIcon size={16} /> Dispatch routes into isolated user Workers</div>
							<div className="flex items-center gap-2"><DatabaseIcon size={16} /> VPC Services stay pinned to private host + port</div>
							<div className="flex items-center gap-2"><CpuIcon size={16} /> Per-org tenant Worker deployment via WfP API</div>
							<div className="flex items-center gap-2"><LockKeyIcon size={16} /> Admin app is intended to sit behind Cloudflare Access</div>
						</div>
					</div>
				</aside>

				<div className="min-w-0">
					<header className="border-b border-kumo-fill bg-kumo-elevated px-6 py-5">
						<div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
							<div>
								<div className="flex items-center gap-2">
									<h1 className="text-2xl font-semibold text-kumo-default">{selectedOrganization?.name ?? 'CF Vibe Admin'}</h1>
									{isFetching ? <Loader size={16} /> : null}
								</div>
								<p className="mt-1 text-sm text-kumo-subtle">
									{selectedOrganization?.description ?? 'Provision tunnels, VPC services, and isolated user Workers for each tenant.'}
								</p>
							</div>

							<div className="flex flex-wrap gap-2">
								<Badge variant="primary">Dispatch: {dashboard?.dispatchNamespace ?? 'cf-vibe-prod'}</Badge>
								<Badge variant={dashboard?.accessProtectionEnabled ? 'secondary' : 'outline'}>
									{dashboard?.accessProtectionEnabled ? 'Access expected' : 'Access disabled'}
								</Badge>
								{snapshot ? <Badge variant="outline">{snapshot.metrics.serviceCount} VPC services</Badge> : null}
							</div>
						</div>
					</header>

					<main className="p-6">
						{isLoading ? (
							<div className="flex min-h-[40vh] items-center justify-center">
								<Loader size={28} />
							</div>
						) : (
							children
						)}
					</main>
				</div>
			</div>
		</div>
	);
}
