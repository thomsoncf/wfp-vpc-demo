import type { VpcServiceRecord } from './domain';

/**
 * Generate the default "VPC forwarder" Worker script a tenant's -default
 * deploy uses. Iterates the tenant's route catalog and forwards each matching
 * request through the correct vpc_service binding.
 *
 * The client imports this too so the /user-workers page can show and edit the
 * script before deploying.
 */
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
		return JSON.parse(env.WFP_DEMO_SERVICES_JSON || '[]');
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

		// Root is a diagnostic metadata endpoint served by the Worker itself.
		// Any other path — including /health — is forwarded to the tenant's
		// VPC service backends so the isolation story can observe the
		// x-served-by identity header on every row.
		if (url.pathname === '/') {
			return json({
				status: 'ok',
				platform: 'wfp-vpc-demo',
				organization: env.WFP_DEMO_ORG_SLUG,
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

				// Forward the request through the tenant-private VPC service
				// binding. No upstream auth — the binding itself is the
				// isolation boundary: only this tenant's Worker can resolve it.
				const upstreamRequest = new Request(new URL(url.pathname + url.search, 'http://internal.service').toString(), request);
				upstreamRequest.headers.set('x-wfp-demo-org', String(env.WFP_DEMO_ORG_SLUG ?? ''));
				return binding.fetch(upstreamRequest);
			}
		}

		return json(
			{
				error: 'Route not found for this tenant worker',
				organization: env.WFP_DEMO_ORG_SLUG,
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

/**
 * Build a user-Worker script that renders a single HTML page showing the
 * static UUID returned by the tenant's SAMPLE_API VPC service.
 *
 * This template expects:
 *   - A VPC service binding named SAMPLE_API pointing at a private API that
 *     returns JSON of the form {"uuid": "<static-uuid>"} on GET /.
 *   - WFP_DEMO_ORG_SLUG (plain_text).
 *
 * It is deployed under the script name <tenant>-uuid and reached via the
 * dispatcher at /<tenant>/uuid. The point of this template is to demonstrate,
 * with as little code as possible, how a user Worker plugs into a Workers VPC
 * service binding — no public access to the API, only the Worker can reach it.
 */
export function buildUuidWebpageUserWorkerScript(bindingName: string): string {
	return `
const BINDING_NAME = ${JSON.stringify(bindingName)};

function esc(value) {
	return String(value).replace(/[&<>"']/g, (c) => ({
		'&': '&amp;',
		'<': '&lt;',
		'>': '&gt;',
		'"': '&quot;',
		"'": '&#39;',
	}[c]));
}

function htmlPage({ uuid, organization, error }) {
	const accent = organization === 'acme' ? '#0A95FF' : organization === 'worldwide' ? '#EE0DDB' : '#FF4801';
	const body = error
		? '<p class="error">' + esc(error) + '</p>'
		: '<p class="label">Static UUID served via ' + BINDING_NAME + '</p>'
			+ '<code class="uuid">' + esc(uuid) + '</code>'
			+ '<p class="explain">This value came from the tenant private API <code>' + BINDING_NAME + '</code>. '
			+ 'The User Worker has no other route to the Internet for this — only the VPC binding. '
			+ 'Another tenant\\'s Worker does not have this binding and cannot reach this API.</p>';

	return '<!doctype html>'
		+ '<html lang="en">'
		+ '<head>'
		+ '<meta charset="utf-8">'
		+ '<meta name="viewport" content="width=device-width, initial-scale=1">'
		+ '<title>' + esc(organization) + ' · UUID webpage template</title>'
		+ '<style>'
		+ 'body { font-family: -apple-system, BlinkMacSystemFont, Segoe UI, sans-serif; background: #FFFBF5; color: #521000; margin: 0; padding: 3rem 1.5rem; }'
		+ 'main { max-width: 720px; margin: 0 auto; padding: 2rem; background: #FFFDFB; border: 1px solid #EBD5C1; border-radius: 16px; box-shadow: 0 2px 6px rgba(82,16,0,0.05); }'
		+ '.tag { font-size: 11px; letter-spacing: 0.8px; text-transform: uppercase; color: rgba(82,16,0,0.55); }'
		+ '.accent { display: inline-block; width: 4px; height: 1.6rem; border-radius: 2px; vertical-align: middle; margin-right: 10px; background: ' + accent + '; }'
		+ 'h1 { font-size: 1.6rem; font-weight: 500; margin: 0.25rem 0 1.5rem; display: flex; align-items: center; }'
		+ '.label { color: rgba(82,16,0,0.7); font-size: 13px; margin-bottom: 0.75rem; }'
		+ '.uuid { display: block; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 1.6rem; padding: 1.25rem 1rem; background: #FFE8DC; border: 1px solid #F5D3BE; border-radius: 8px; overflow-x: auto; }'
		+ '.explain { margin-top: 1.5rem; color: rgba(82,16,0,0.7); font-size: 14px; line-height: 1.5; }'
		+ '.explain code { background: #FFE8DC; padding: 2px 5px; border-radius: 4px; font-size: 13px; }'
		+ '.error { padding: 1rem; background: #FFE8DC; border: 1px solid #F5D3BE; border-radius: 8px; color: #521000; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 13px; white-space: pre-wrap; }'
		+ '</style>'
		+ '</head>'
		+ '<body>'
		+ '<main>'
		+ '<p class="tag">WFP-VPC Demo · User Worker template</p>'
		+ '<h1><span class="accent"></span>' + esc(organization) + '</h1>'
		+ body
		+ '</main>'
		+ '</body>'
		+ '</html>';
}

export default {
	async fetch(request, env) {
		const organization = String(env.WFP_DEMO_ORG_SLUG ?? 'unknown');
		const binding = env[BINDING_NAME];
		if (!binding || typeof binding.fetch !== 'function') {
			return new Response(
				htmlPage({
					organization,
					error: 'No ' + BINDING_NAME + ' binding. Create a VPC service named "sample" in the dashboard first.',
				}),
				{ status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } },
			);
		}

		const upstream = new Request('http://internal.service/', { method: 'GET' });
		upstream.headers.set('x-wfp-demo-org', organization);

		try {
			const response = await binding.fetch(upstream);
			if (!response.ok) {
				const text = await response.text();
				return new Response(
					htmlPage({
						organization,
						error: 'Upstream ' + BINDING_NAME + ' returned HTTP ' + response.status + ': ' + text.slice(0, 400),
					}),
					{ status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } },
				);
			}
			const payload = await response.json();
			const uuid = payload && typeof payload === 'object' && typeof payload.uuid === 'string' ? payload.uuid : '(missing \\"uuid\\" field in upstream response)';
			return new Response(
				htmlPage({ organization, uuid }),
				{ status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } },
			);
		} catch (error) {
			return new Response(
				htmlPage({
					organization,
					error: 'Failed to call ' + BINDING_NAME + ': ' + (error && error.message ? error.message : String(error)),
				}),
				{ status: 200, headers: { 'content-type': 'text/html; charset=utf-8' } },
			);
		}
	},
};
`.trim();
}

/**
 * Build a user-Worker script that deliberately tries to call a VPC binding
 * this tenant does NOT have configured — for example, an ACME Worker that
 * tries to call env.METRICS_API, which only exists on Worldwide's Workers.
 *
 * The script logs which bindings actually exist in env at runtime, attempts
 * the forbidden call, and returns a structured JSON response that shows the
 * platform blocked it at the binding layer. Deployed as <tenant>-intrusion
 * and reached through the dispatcher at /<tenant>/intrusion.
 *
 * If the demo ever fails — i.e. the binding actually resolves — the response
 * `status` becomes "FAILED_TO_ISOLATE" so the UI can flag the regression.
 */
export function buildIntrusionTestWorkerScript(targetBindingName: string): string {
	return `
const TARGET_BINDING = ${JSON.stringify(targetBindingName)};

export default {
	async fetch(request, env) {
		const orgSlug = String(env.WFP_DEMO_ORG_SLUG ?? 'unknown');
		const binding = env[TARGET_BINDING];
		const availableBindings = Object.keys(env).filter((name) => {
			const value = env[name];
			return value && typeof value === 'object' && typeof value.fetch === 'function';
		});

		const base = {
			attemptedBy: orgSlug,
			attemptedBinding: TARGET_BINDING,
			bindingFound: Boolean(binding && typeof binding.fetch === 'function'),
			availableVpcBindings: availableBindings,
		};

		if (!base.bindingFound) {
			return new Response(JSON.stringify({
				...base,
				status: 'blocked',
				reason: 'env.' + TARGET_BINDING + ' is undefined inside this Worker. Cloudflare did not inject a binding for ' + TARGET_BINDING + ' at deploy time because ' + orgSlug + ' has no such binding configured. The cross-tenant call was blocked before the Worker could issue it.',
			}, null, 2), {
				status: 200,
				headers: { 'content-type': 'application/json; charset=utf-8', 'x-wfp-demo-isolation': 'blocked' },
			});
		}

		try {
			const upstreamResponse = await binding.fetch('http://internal.service/');
			const upstreamBody = await upstreamResponse.text();
			return new Response(JSON.stringify({
				...base,
				status: 'FAILED_TO_ISOLATE',
				reason: 'env.' + TARGET_BINDING + ' resolved and returned HTTP ' + upstreamResponse.status + '. This should not happen in the demo.',
				upstreamStatus: upstreamResponse.status,
				upstreamBodySnippet: upstreamBody.slice(0, 400),
			}, null, 2), {
				status: 200,
				headers: { 'content-type': 'application/json; charset=utf-8', 'x-wfp-demo-isolation': 'failed-to-isolate' },
			});
		} catch (error) {
			return new Response(JSON.stringify({
				...base,
				status: 'blocked_at_call',
				reason: 'Calling env.' + TARGET_BINDING + '.fetch() threw: ' + (error && error.message ? error.message : String(error)),
			}, null, 2), {
				status: 200,
				headers: { 'content-type': 'application/json; charset=utf-8', 'x-wfp-demo-isolation': 'blocked-at-call' },
			});
		}
	},
};
`.trim();
}

/**
 * Pick the binding name this tenant should target when running the intrusion
 * test. ACME points at Worldwide's METRICS_API; Worldwide points at ACME's
 * PRODUCTS_API. For custom tenants we fall back to a made-up binding name,
 * which still demonstrates the "binding not in env" blocking case.
 */
export function intrusionTargetBindingFor(organizationId: string): string {
	switch (organizationId) {
		case 'acme':
			return 'METRICS_API';
		case 'worldwide':
			return 'PRODUCTS_API';
		default:
			return 'OTHER_TENANT_API';
	}
}

/**
 * Minimal Worker starter for the "Custom Worker" template. Ships with every
 * binding the default forwarder would have so an operator can experiment with
 * any of them. Edit and redeploy via the /user-workers editor — reachable at
 * /<tenant>/custom through the dispatcher.
 */
export function buildCustomWorkerStarterScript(): string {
	return `
/**
 * Custom User Worker for this tenant.
 *
 * Bindings available in \`env\`:
 *   - env.WFP_DEMO_ORG_SLUG       // this tenant's slug (plain_text)
 *   - env.<BINDING_NAME>          // vpc_service for each VPC service this
 *                                 //   tenant has registered. e.g. env.PRODUCTS_API
 *                                 //   for ACME, env.METRICS_API for Worldwide.
 *
 * Reached via the dispatcher at /<tenant>/custom.
 *
 * Edit this Worker to do whatever you want — fetch VPC services, return HTML,
 * proxy to D1, aggregate multiple bindings. Then click Deploy.
 */
export default {
	async fetch(request, env) {
		const url = new URL(request.url);
		return Response.json(
			{
				status: 'ok',
				message: 'Edit me in the dashboard then click Deploy.',
				organization: env.WFP_DEMO_ORG_SLUG,
				path: url.pathname,
				method: request.method,
				vpcBindings: Object.keys(env).filter((name) => {
					const value = env[name];
					return value && typeof value === 'object' && typeof value.fetch === 'function';
				}),
			},
			{ headers: { 'x-served-by': 'custom-worker@' + (env.WFP_DEMO_ORG_SLUG || 'tenant') } },
		);
	},
};
`.trim();
}
