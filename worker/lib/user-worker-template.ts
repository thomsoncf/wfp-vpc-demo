import type { VpcServiceRecord } from '@shared/domain';

export function buildUserWorkerScript(): string {
	return `
const JSON_HEADERS = { 'content-type': 'application/json; charset=utf-8' };

function normalizePathname(pathname) {
	if (pathname.length > 1 && pathname.endsWith('/')) {
		return pathname.slice(0, -1);
	}

	return pathname;
}

function parseServices(env) {
	try {
		return JSON.parse(env.CF_VIBE_SERVICES_JSON || '[]');
	} catch {
		return [];
	}
}

function matchesRoute(pathname, routePath) {
	const normalizedPath = normalizePathname(pathname);
	const normalizedRoute = normalizePathname(routePath);

	if (normalizedPath === normalizedRoute) {
		return true;
	}

	if (normalizedRoute.endsWith('/:id')) {
		const prefix = normalizedRoute.slice(0, -4);
		const remainder = normalizedPath.slice(prefix.length + 1);
		return normalizedPath.startsWith(prefix + '/') && remainder.length > 0 && !remainder.includes('/');
	}

	return normalizedPath.startsWith(normalizedRoute + '/');
}

function json(body, init = {}) {
	return new Response(JSON.stringify(body, null, 2), {
		...init,
		headers: {
			...JSON_HEADERS,
			...(init.headers || {}),
		},
	});
}

export default {
	async fetch(request, env) {
		const url = new URL(request.url);
		const services = parseServices(env);

		if (url.pathname === '/' || url.pathname === '/health') {
			return json({
				status: 'ok',
				platform: 'cf-vibe',
				organization: env.CF_VIBE_ORG_SLUG,
				availableBindings: services.map((service) => ({
					bindingName: service.bindingName,
					name: service.name,
					routes: service.routes,
				})),
			});
		}

		for (const service of services) {
			for (const route of service.routes) {
				if (route.method !== request.method) {
					continue;
				}

				if (!matchesRoute(url.pathname, route.path)) {
					continue;
				}

				const binding = env[service.bindingName];
				if (!binding || typeof binding.fetch !== 'function') {
					return json({ error: 'Binding is not available', bindingName: service.bindingName }, { status: 500 });
				}

				const upstreamRequest = new Request(new URL(url.pathname + url.search, 'http://internal.service').toString(), request);
				return binding.fetch(upstreamRequest);
			}
		}

		return json(
			{
				error: 'Route not found for this tenant worker',
				organization: env.CF_VIBE_ORG_SLUG,
				availableRoutes: services.flatMap((service) =>
					service.routes.map((route) => ({
						bindingName: service.bindingName,
						method: route.method,
						path: route.path,
						description: route.description,
					})),
				),
			},
			{ status: 404 },
		);
	},
};
`.trim();
}

export function buildServiceCatalog(services: VpcServiceRecord[]): string {
	return JSON.stringify(
		services.map((service) => ({
			bindingName: service.bindingName,
			name: service.name,
			routes: service.routes,
		})),
	);
}
