import { LandingPage } from '@/features/landing/landing-page';

import type { Route } from './+types/landing';

export function meta(_: Route.MetaArgs) {
	return [
		{ title: 'WFP-VPC Demo · Per-tenant isolation on Cloudflare' },
		{
			name: 'description',
			content:
				'Multi-tenant private APIs for AI agents, isolated per-tenant by Cloudflare Workers for Platforms + Workers VPC.',
		},
	];
}

export default function LandingRoute() {
	return <LandingPage />;
}
