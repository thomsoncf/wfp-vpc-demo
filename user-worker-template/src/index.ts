export default {
	async fetch(request: Request, env: Record<string, { fetch: typeof fetch } | string>): Promise<Response> {
		const url = new URL(request.url);
		const services = JSON.parse(String(env.CF_VIBE_SERVICES_JSON ?? '[]')) as Array<{
			bindingName: string;
			routes: Array<{ method: string; path: string }>;
		}>;

		if (url.pathname === '/' || url.pathname === '/health') {
			return Response.json({
				status: 'ok',
				organization: env.CF_VIBE_ORG_SLUG,
				availableBindings: services,
			});
		}

		for (const service of services) {
			for (const route of service.routes) {
				if (route.method !== request.method) {
					continue;
				}

				if (url.pathname === route.path || url.pathname.startsWith(`${route.path}/`)) {
					const binding = env[service.bindingName];
					if (!binding || typeof binding !== 'object' || !('fetch' in binding)) {
						return Response.json({ error: 'Missing VPC binding', bindingName: service.bindingName }, { status: 500 });
					}

					return binding.fetch(new Request(new URL(url.pathname + url.search, 'http://internal.service').toString(), request));
				}
			}
		}

		return Response.json({ error: 'No matching route for this tenant worker' }, { status: 404 });
	},
};
