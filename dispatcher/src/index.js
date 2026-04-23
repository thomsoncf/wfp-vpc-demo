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
		const [, organizationId, ...rest] = url.pathname.split('/');

		if (!organizationId) {
			return Response.json({
				platform: 'cf-vibe-dispatcher',
				usage: 'Call /<organization-id>/<route> to dispatch into that tenant worker.',
				example: '/acme/products',
			});
		}

		let worker;
		try {
			worker = env.DISPATCHER.get(`${organizationId}-default`, {}, { limits: { cpuMs: 1000 } });
		} catch (error) {
			console.warn(`[cf-vibe-dispatcher] missing tenant worker for ${organizationId}`, error);
			return errorResponse(404, 'Organization worker not found', organizationId);
		}

		url.pathname = `/${rest.join('/')}`.replace(/\/$/, '') || '/';

		try {
			return await worker.fetch(new Request(url.toString(), request));
		} catch (error) {
			console.error(`[cf-vibe-dispatcher] tenant worker request failed for ${organizationId}`, error);
			return errorResponse(502, 'Tenant worker request failed', organizationId);
		}
	},
};
