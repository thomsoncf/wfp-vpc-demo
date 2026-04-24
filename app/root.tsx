import {
	isRouteErrorResponse,
	Links,
	Meta,
	Outlet,
	Scripts,
	ScrollRestoration,
} from "react-router";
import { Toasty, TooltipProvider } from '@cloudflare/kumo';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import type { ReactNode } from 'react';
import { useState } from 'react';

import type { Route } from "./+types/root";
import "./app.css";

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
			<Outlet />
		</AppProviders>
	);
}

export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
	let headline = 'Something went wrong';
	let status: number | string = '';
	let statusText = '';
	let details = '';
	let responseBody: string | undefined;
	let stack: string | undefined;

	if (isRouteErrorResponse(error)) {
		status = error.status;
		statusText = error.statusText ?? '';
		headline = `${status} ${statusText}`.trim();
		const data: unknown = (error as { data?: unknown }).data;
		if (typeof data === 'string') {
			responseBody = data;
		} else if (data && typeof data === 'object') {
			try {
				responseBody = JSON.stringify(data, null, 2);
			} catch {
				responseBody = String(data);
			}
		}
		details = statusText || 'Server returned an error response.';
	} else if (error instanceof Error) {
		details = error.message || error.name || 'Unknown error';
		stack = error.stack;
		headline = error.name && error.name !== 'Error' ? error.name : 'Application error';
	} else if (typeof error === 'string') {
		details = error;
	} else if (error) {
		try {
			details = JSON.stringify(error, null, 2);
		} catch {
			details = String(error);
		}
	}

	const currentPath = typeof window !== 'undefined' ? window.location.pathname + window.location.search : '';

	return (
		<main className="min-h-screen bg-kumo-base px-6 py-16 text-kumo-default">
			<div className="mx-auto max-w-3xl space-y-5">
				<div>
					<p className="text-xs font-semibold tracking-wide text-kumo-subtle uppercase">WFP-VPC Demo · error</p>
					<h1 className="mt-1 text-3xl font-semibold">{headline}</h1>
				</div>
				<div className="rounded-2xl border border-kumo-fill bg-kumo-elevated p-5">
					<dl className="grid grid-cols-[110px_1fr] gap-y-3 text-sm">
						{status !== '' ? (
							<>
								<dt className="font-medium text-kumo-subtle">Status</dt>
								<dd className="font-mono">{String(status)}</dd>
							</>
						) : null}
						<dt className="font-medium text-kumo-subtle">Message</dt>
						<dd className="font-mono break-words">{details}</dd>
						{currentPath ? (
							<>
								<dt className="font-medium text-kumo-subtle">Path</dt>
								<dd className="font-mono">{currentPath}</dd>
							</>
						) : null}
					</dl>
				</div>
				{responseBody ? (
					<div className="rounded-2xl border border-kumo-fill bg-kumo-elevated p-5">
						<p className="mb-2 text-xs font-semibold tracking-wide text-kumo-subtle uppercase">Response body</p>
						<pre className="overflow-x-auto rounded-lg border border-kumo-fill bg-kumo-base p-3 text-xs">
							<code>{responseBody}</code>
						</pre>
					</div>
				) : null}
				{stack ? (
					<details className="rounded-2xl border border-kumo-fill bg-kumo-elevated p-5">
						<summary className="cursor-pointer text-xs font-semibold tracking-wide text-kumo-subtle uppercase">Stack trace</summary>
						<pre className="mt-3 overflow-x-auto rounded-lg border border-kumo-fill bg-kumo-base p-3 text-xs">
							<code>{stack}</code>
						</pre>
					</details>
				) : null}
				<p className="text-sm text-kumo-subtle">
					Copy the block above and send it back to the maintainer if you need help.
				</p>
			</div>
		</main>
	);
}
