import { Outlet, redirect, useLoaderData } from 'react-router';
import { useEffect } from 'react';

import type { Route } from './+types/app-layout';
import { AppShell } from '@/app-shell';
import { useDashboardQuery } from '@/lib/use-admin-api';
import { useOrganizationSelection } from '@/lib/use-organization-selection';

export async function loader({ request, context }: Route.LoaderArgs) {
	const url = new URL(request.url);
	const organizationId = url.searchParams.get('org') ?? undefined;

	// The /app area requires a selected organization. If one is missing,
	// send the visitor back to the landing page so they pick an entrypoint
	// (per the demo's "no org-switching once inside" rule).
	if (!organizationId) {
		throw redirect('/');
	}

	const { getDashboardData } = await import('@server/lib/dashboard-data');

	try {
		return await getDashboardData(context.cloudflare.env, organizationId);
	} catch (error) {
		const body = {
			error: 'Failed to load dashboard',
			detail: error instanceof Error ? error.message : String(error),
			name: error instanceof Error ? error.name : undefined,
			stack: error instanceof Error ? error.stack : undefined,
			organizationId,
			source: '/app loader (getDashboardData)',
		};
		console.error('[wfp-vpc-demo-admin] /app loader failed', error);
		throw new Response(JSON.stringify(body), {
			status: 500,
			statusText: 'Dashboard loader failed',
			headers: { 'content-type': 'application/json' },
		});
	}
}

export default function AppLayout() {
	const initialDashboard = useLoaderData<typeof loader>();
	const { selectedOrganizationId, setSelectedOrganizationId, withOrganization } = useOrganizationSelection();
	const dashboardQuery = useDashboardQuery(selectedOrganizationId, initialDashboard);
	const effectiveOrganizationId = selectedOrganizationId ?? dashboardQuery.data?.selectedOrganizationId;

	// Keep the URL's ?org= in sync with whatever the dashboard resolved for
	// us on the server (e.g. when the loader normalised a missing id).
	useEffect(() => {
		if (!selectedOrganizationId && dashboardQuery.data?.selectedOrganizationId) {
			setSelectedOrganizationId(dashboardQuery.data.selectedOrganizationId);
		}
	}, [dashboardQuery.data?.selectedOrganizationId, selectedOrganizationId, setSelectedOrganizationId]);

	return (
		<AppShell
			dashboard={dashboardQuery.data}
			selectedOrganizationId={effectiveOrganizationId}
			withOrganization={(pathname) => withOrganization(pathname, effectiveOrganizationId)}
			isLoading={dashboardQuery.isLoading}
			isFetching={dashboardQuery.isFetching}
		>
			<Outlet
				context={{
					dashboard: dashboardQuery.data,
					selectedOrganizationId: effectiveOrganizationId,
					withOrganization: (pathname: string) => withOrganization(pathname, effectiveOrganizationId),
					isLoading: dashboardQuery.isLoading,
					isFetching: dashboardQuery.isFetching,
				}}
			/>
		</AppShell>
	);
}
