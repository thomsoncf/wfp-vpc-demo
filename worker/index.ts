import { Hono } from 'hono';
import { HTTPException } from 'hono/http-exception';
import { createRequestHandler } from 'react-router';

import { accessAuth } from './lib/access-auth';
import { adminRoutes } from './routes';

import type { AdminEnvironment } from './types';

declare module 'react-router' {
	export interface AppLoadContext {
		cloudflare: {
			env: Env;
			ctx: ExecutionContext;
		};
	}
}

const requestHandler = createRequestHandler(() => import('virtual:react-router/server-build'), import.meta.env.MODE);

const application = new Hono<AdminEnvironment>();

application.onError((error, c) => {
	console.error(`[wfp-vpc-demo-admin] ${c.req.method} ${c.req.path}`, error);
	if (error instanceof HTTPException) {
		return error.getResponse();
	}

	return c.json({ error: 'Internal server error' }, 500);
});

if (import.meta.env.DEV) {
	application.use('/api/*', async (c, next) => {
		c.set('actor', 'dev@localhost');
		await next();
	});
} else {
	application.use('/api/*', accessAuth);
}

application.get('/api/health', (c) => {
	return c.json({ status: 'ok', actor: c.var.actor, app: 'wfp-vpc-demo-admin' });
});

application.route('/api/admin', adminRoutes);

export default {
	async fetch(request, env, ctx) {
		const url = new URL(request.url);
		if (url.pathname.startsWith('/api/')) {
			return application.fetch(request, env, ctx);
		}

		return requestHandler(request, {
			cloudflare: { env, ctx },
		});
	},
} satisfies ExportedHandler<Env>;
