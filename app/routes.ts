import { type RouteConfig, index, route } from '@react-router/dev/routes';

export default [
	index('routes/landing.tsx'),
	route('app', 'routes/app-layout.tsx', [
		index('routes/dashboard.tsx'),
		route('tunnels', 'routes/tunnels.tsx'),
		route('services', 'routes/services.tsx'),
		route('user-workers', 'routes/user-workers.tsx'),
		route('isolation', 'routes/isolation.tsx'),
	]),
] satisfies RouteConfig;
