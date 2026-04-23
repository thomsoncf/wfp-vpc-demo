import {
	isRouteErrorResponse,
	Links,
	Meta,
	Outlet,
	Scripts,
	ScrollRestoration,
	useLoaderData,
} from "react-router";
import { Toasty, TooltipProvider } from '@cloudflare/kumo';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useEffect, useState } from 'react';

import type { Route } from "./+types/root";
import { AppShell } from './app-shell';
import "./app.css";
import { useDashboardQuery } from './lib/use-admin-api';
import { useOrganizationSelection } from './lib/use-organization-selection';

export const links: Route.LinksFunction = () => [
  { rel: "preconnect", href: "https://fonts.googleapis.com" },
  {
    rel: "preconnect",
    href: "https://fonts.gstatic.com",
    crossOrigin: "anonymous",
  },
  {
    rel: "stylesheet",
    href: "https://fonts.googleapis.com/css2?family=Inter:ital,opsz,wght@0,14..32,100..900;1,14..32,100..900&display=swap",
	},
];

export async function loader({ request, context }: Route.LoaderArgs) {
	const url = new URL(request.url);
	const organizationId = url.searchParams.get('org') ?? undefined;
	const { getDashboardData } = await import('@server/lib/dashboard-data');

	return getDashboardData(context.cloudflare.env, organizationId);
}

function AppProviders({ children }: { children: ReactNode }) {
	const [queryClient] = useState(
		() =>
			new QueryClient({
				defaultOptions: {
					queries: {
						staleTime: 5_000,
						refetchOnWindowFocus: false,
					},
				},
			}),
	);

	return (
		<QueryClientProvider client={queryClient}>
			<Toasty>
				<TooltipProvider>{children}</TooltipProvider>
			</Toasty>
		</QueryClientProvider>
	);
}

function AppContent() {
	const initialDashboard = useLoaderData<typeof loader>();
	const { selectedOrganizationId, setSelectedOrganizationId, withOrganization } = useOrganizationSelection();
	const dashboardQuery = useDashboardQuery(selectedOrganizationId, initialDashboard);
	const effectiveOrganizationId = selectedOrganizationId ?? dashboardQuery.data?.selectedOrganizationId;

	useEffect(() => {
		if (!selectedOrganizationId && dashboardQuery.data?.selectedOrganizationId) {
			setSelectedOrganizationId(dashboardQuery.data.selectedOrganizationId);
		}
	}, [dashboardQuery.data?.selectedOrganizationId, selectedOrganizationId, setSelectedOrganizationId]);

	return (
		<AppShell
			dashboard={dashboardQuery.data}
			selectedOrganizationId={effectiveOrganizationId}
			setSelectedOrganizationId={setSelectedOrganizationId}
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

export function Layout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <Meta />
        <Links />
      </head>
      <body>
        {children}
        <ScrollRestoration />
        <Scripts />
      </body>
    </html>
  );
}

export default function App() {
	return (
		<AppProviders>
			<AppContent />
		</AppProviders>
	);
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  let message = "Oops!";
  let details = "An unexpected error occurred.";
  let stack: string | undefined;

  if (isRouteErrorResponse(error)) {
    message = error.status === 404 ? "404" : "Error";
    details =
      error.status === 404
        ? "The requested page could not be found."
        : error.statusText || details;
  } else if (import.meta.env.DEV && error && error instanceof Error) {
    details = error.message;
    stack = error.stack;
  }

  return (
    <main className="pt-16 p-4 container mx-auto">
      <h1>{message}</h1>
      <p>{details}</p>
      {stack && (
        <pre className="w-full p-4 overflow-x-auto">
          <code>{stack}</code>
        </pre>
      )}
    </main>
  );
}
