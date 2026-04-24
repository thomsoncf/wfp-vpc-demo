import { Badge, LinkButton, Loader } from '@cloudflare/kumo';
import { BuildingsIcon, CpuIcon, DatabaseIcon, FlowArrowIcon, LockKeyIcon, SignOutIcon } from '@phosphor-icons/react';
import { NavLink } from 'react-router';

import { getOrgBrand } from './lib/org-branding';
import { cn } from './lib/utilities';

import type { DashboardResponse } from '@shared/domain';
import type { CSSProperties, PropsWithChildren } from 'react';

interface AppShellProperties extends PropsWithChildren {
	dashboard?: DashboardResponse;
	selectedOrganizationId?: string;
	withOrganization: (pathname: string) => string;
	isLoading: boolean;
	isFetching: boolean;
}

const navigationItems = [
	{ to: '/app', label: 'Dashboard', end: true },
	{ to: '/app/tunnels', label: 'Tunnels' },
	{ to: '/app/services', label: 'VPC Services' },
	{ to: '/app/user-workers', label: 'User Workers' },
	{ to: '/app/isolation', label: 'Isolation proof' },
];

export function AppShell({
	dashboard,
	selectedOrganizationId,
	withOrganization,
	isLoading,
	isFetching,
	children,
}: AppShellProperties) {
	const selectedOrganization = dashboard?.organizations.find((organization) => organization.id === selectedOrganizationId);
	const snapshot = dashboard?.selectedSnapshot;
	const brand = getOrgBrand(selectedOrganizationId);
	const brandStyle = {
		'--brand-color': brand.color,
		'--brand-tint': brand.tint,
		'--brand-strong': brand.strong,
	} as CSSProperties;

	return (
		<div className="min-h-screen bg-kumo-base text-kumo-default" style={brandStyle}>
			<div className="grid min-h-screen lg:grid-cols-[280px_1fr]">
				<aside className="border-b border-kumo-fill bg-kumo-elevated lg:border-r lg:border-b-0">
					<div className="border-b border-kumo-fill p-6">
						<div className="flex items-center gap-3">
							<div
								className="flex h-10 w-10 items-center justify-center rounded-xl text-sm font-semibold text-white transition-colors"
								style={{ backgroundColor: 'var(--brand-color)' }}
							>
								{brand.label}
							</div>
							<div>
								<p className="text-sm font-semibold text-kumo-default">WFP-VPC Demo</p>
								<p className="text-xs text-kumo-subtle">Workers for Platforms + Workers VPC</p>
							</div>
						</div>
					</div>

					<div className="space-y-5 p-5">
						<div>
							<p className="mb-2 text-xs font-semibold tracking-wide text-kumo-subtle uppercase">Signed in as</p>
							<div
								className="flex items-start justify-between gap-3 rounded-xl border border-kumo-fill bg-kumo-base p-3"
								style={{ borderLeft: '3px solid var(--brand-color)' }}
							>
								<div className="min-w-0">
									<p className="truncate text-sm font-medium text-kumo-default">
										{selectedOrganization?.name ?? 'Organization'}
									</p>
									<p className="truncate text-xs text-kumo-subtle">
										{selectedOrganizationId ? `org: ${selectedOrganizationId}` : 'Loading…'}
									</p>
								</div>
								<LinkButton
									href="/"
									variant="outline"
									size="sm"
									icon={SignOutIcon}
									aria-label="Log out and return to landing"
								>
									Logout
								</LinkButton>
							</div>
							<p className="mt-2 text-xs text-kumo-subtle">
								Org-switching is disabled inside the app. Log out to pick a different org.
							</p>
						</div>

						<nav className="space-y-1">
							{navigationItems.map((item) => (
								<NavLink
									key={item.to}
									to={withOrganization(item.to)}
									end={item.end}
									className={({ isActive }) =>
										cn(
											'block rounded-xl px-3 py-2 text-sm transition-colors',
											isActive ? 'text-kumo-default' : 'text-kumo-subtle hover:bg-kumo-tint hover:text-kumo-default',
										)
									}
									style={({ isActive }) =>
										(isActive
											? { backgroundColor: 'var(--brand-tint)', borderLeft: '2px solid var(--brand-color)', paddingLeft: '10px' }
											: undefined)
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
					{/* Brand accent strip — changes color with the selected org. */}
					<div className="h-1" style={{ backgroundColor: 'var(--brand-color)' }} />
					<header
						className="border-b border-kumo-fill px-6 py-5"
						style={{ backgroundColor: 'var(--brand-tint)' }}
					>
						<div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
							<div>
								<div className="flex items-center gap-3">
									<span
										className="inline-block h-6 w-1 rounded-full"
										style={{ backgroundColor: 'var(--brand-color)' }}
										aria-hidden
									/>
									<h1 className="text-2xl font-semibold text-kumo-default">{selectedOrganization?.name ?? 'WFP-VPC Demo Admin'}</h1>
									{isFetching ? <Loader size={16} /> : null}
								</div>
								<p className="mt-1 text-sm text-kumo-subtle">
									{selectedOrganization?.description ?? 'Provision tunnels, VPC services, and isolated user Workers for each tenant.'}
								</p>
							</div>

							<div className="flex flex-wrap gap-2">
								<Badge variant="primary">Dispatch: {dashboard?.dispatchNamespace ?? 'wfp-vpc-demo'}</Badge>
								<Badge variant={dashboard?.accessProtectionEnabled ? 'secondary' : 'outline'}>
									{dashboard?.accessProtectionEnabled ? 'Access enabled' : 'Access disabled'}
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
