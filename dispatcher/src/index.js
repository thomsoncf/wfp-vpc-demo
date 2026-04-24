/**
 * Dispatches public requests into the correct per-tenant user Worker in the
 * wfp-vpc-demo dispatch namespace.
 *
 * URL shape:
 *   /<tenant>/<rest>                  → <tenant>-default
 *   /<tenant>/<appName>/<rest>        → <tenant>-<appName>   (when <appName> is in KNOWN_APP_SUFFIXES)
 *
 * Adding a new "template app" (like the UUID webpage template) means:
 *   1. Register its suffix in KNOWN_APP_SUFFIXES below.
 *   2. Deploy the tenant's <tenant>-<suffix> script in the dispatch namespace.
 *
 * Everything else (unknown app names, routes that don't start with a known
 * suffix) still falls through to <tenant>-default, so the existing isolation
 * proof URLs (/acme/products, /worldwide/metrics, etc.) are unchanged.
 */
const KNOWN_APP_SUFFIXES = new Set(['uuid', 'intrusion', 'custom']);

function errorResponse(status, error, organization) {
	return Response.json(
		{
			error,
			organization,
		},
		{ status },
	);
}

export default {
	async fetch(request, env) {
		const url = new URL(request.url);
		const [, organizationId, maybeApp, ...restAfterApp] = url.pathname.split('/');

		if (!organizationId) {
			return Response.json({
				platform: 'wfp-vpc-demo-dispatcher',
				usage: 'Call /<organization-id>/<route> to dispatch into that tenant worker.',
				examples: ['/acme/products', '/acme/uuid', '/worldwide/metrics'],
			});
		}

		// Decide which user Worker handles this request and what path it sees.
		// When the first segment after the tenant is a known app suffix
		// ("uuid" today), route to <tenant>-<appName> with the remainder of
		// the path. Otherwise, route the full remainder to <tenant>-default.
		let scriptSuffix = 'default';
		let innerPath;
		if (maybeApp && KNOWN_APP_SUFFIXES.has(maybeApp)) {
			scriptSuffix = maybeApp;
			innerPath = `/${restAfterApp.join('/')}`.replace(/\/$/, '') || '/';
		} else {
			const rest = [maybeApp, ...restAfterApp].filter((segment) => segment !== undefined);
			innerPath = `/${rest.join('/')}`.replace(/\/$/, '') || '/';
		}

		const scriptName = `${organizationId}-${scriptSuffix}`;

		let worker;
		try {
			worker = env.DISPATCHER.get(scriptName, {}, { limits: { cpuMs: 1000 } });
		} catch (error) {
			console.warn(`[wfp-vpc-demo-dispatcher] missing tenant worker ${scriptName}`, error);
			return errorResponse(404, 'Organization worker not found', organizationId);
		}

		url.pathname = innerPath;

		try {
			return await worker.fetch(new Request(url.toString(), request));
		} catch (error) {
			// Distinguish "tenant script does not exist in the dispatch namespace"
			// (a 404 for the unknown tenant) from "tenant script exists but its
			// fetch handler threw" (a real 502).
			const message = (error && typeof error === 'object' && 'message' in error) ? String(error.message || '') : String(error);
			const missing = /Worker not found|script not found|not.*exist|1042/i.test(message);
			if (missing) {
				console.warn(`[wfp-vpc-demo-dispatcher] no tenant worker ${scriptName}: ${message}`);
				return errorResponse(404, 'Organization worker not found', organizationId);
			}
			console.error(`[wfp-vpc-demo-dispatcher] tenant worker request failed for ${scriptName}`, error);
			return errorResponse(502, 'Tenant worker request failed', organizationId);
		}
	},
};
