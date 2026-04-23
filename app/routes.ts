import { type RouteConfig, index, route } from '@react-router/dev/routes';

export default [
	index('routes/dashboard.tsx'),
	route('organizations', 'routes/organizations.tsx'),
	route('tunnels', 'routes/tunnels.tsx'),
	route('services', 'routes/services.tsx'),
	route('user-workers', 'routes/user-workers.tsx'),
	route('skill', 'routes/skill.tsx'),
] satisfies RouteConfig;
