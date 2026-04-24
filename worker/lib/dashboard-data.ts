import type { DashboardResponse, OrganizationSnapshot, RouteDefinition, TunnelRecord } from '@shared/domain';

import {
	createTunnelRecord,
	createVpcServiceRecord,
	getOrganization,
	listOrganizations,
	listOrganizationServices,
	listOrganizationTunnels,
	listOrganizationUserWorkers,
	seedDefaultOrganizations,
	upsertUserWorkerRecord,
} from '../db/client';
import {
	createTunnel,
	createVpcService,
	deployUserWorker,
	findExistingTunnelByName,
	findExistingVpcServiceByName,
	getTunnelToken,
	listTunnelConnections,
} from './cloudflare-api';
import { httpError } from './http-error';
import { renderSkillMarkdown } from './skill-renderer';
import { buildServiceCatalog, buildUserWorkerScript } from '@shared/user-worker-templates';

import type { AppBindings } from '../types';

/**
 * Seed orgs whose fixture name we recognise. Called from getDashboardData on
 * every load; the per-org checks make this cheap and idempotent.
 *
 * The seeder prefers to adopt an existing Cloudflare Tunnel by name
 * (`adoptTunnelNames` below). In the demo environment, `thomson-vm` and
 * `thomson-vm2` are healthy cloudflared connectors already running on the
 * ACME and Worldwide VMs, so adopting them means the dashboard is usable
 * without any extra cloudflared install step. If no match is found, the
 * seeder falls back to creating a fresh tunnel (requires
 * Cloudflare Tunnel: Edit on the runtime token).
 */
const DEMO_TUNNEL_SEEDS: Array<{
	organizationId: string;
	name: string;
	description: string;
	adoptTunnelNames: string[];
}> = [
	{
		organizationId: 'acme',
		name: 'primary',
		description: 'cloudflared on ssh.demoflair.com — fronting the ACME products API',
		adoptTunnelNames: ['thomson-vm', 'acme-primary'],
	},
	{
		organizationId: 'worldwide',
		name: 'primary',
		description: 'cloudflared on ssh2.demoflair.com — fronting the Worldwide metrics API',
		adoptTunnelNames: ['thomson-vm2', 'worldwide-primary'],
	},
];

async function adoptOrCreateTunnel(env: AppBindings, seed: typeof DEMO_TUNNEL_SEEDS[number]): Promise<string | undefined> {
	// First try to adopt an existing tunnel by name. This path only needs
	// Cloudflare Tunnel: Read on the runtime token.
	for (const candidate of seed.adoptTunnelNames) {
		try {
			const id = await findExistingTunnelByName(env, candidate);
			if (id) {
				return id;
			}
		} catch (error) {
			console.warn(`[wfp-vpc-demo-admin] lookup for existing tunnel "${candidate}" failed`, error);
		}
	}

	// Fall back to create. Requires Cloudflare Tunnel: Edit.
	try {
		const created = await createTunnel(env, `${seed.organizationId}-${seed.name}`);
		return created.tunnelId;
	} catch (error) {
		console.warn(`[wfp-vpc-demo-admin] failed to create tunnel for ${seed.organizationId}`, error);
		return undefined;
	}
}

async function ensureDemoTunnels(env: AppBindings): Promise<void> {
	if (!env.CLOUDFLARE_ACCOUNT_ID || !env.CLOUDFLARE_API_TOKEN) {
		return;
	}

	for (const seed of DEMO_TUNNEL_SEEDS) {
		const existing = await listOrganizationTunnels(env.DB, seed.organizationId);
		if (existing.length > 0) {
			continue;
		}

		const tunnelId = await adoptOrCreateTunnel(env, seed);
		if (!tunnelId) {
			continue;
		}

		try {
			await createTunnelRecord(
				env.DB,
				seed.organizationId,
				{ name: seed.name, description: seed.description },
				tunnelId,
			);
		} catch (error) {
			console.warn(`[wfp-vpc-demo-admin] failed to record adopted tunnel for ${seed.organizationId}`, error);
		}
	}
}

/**
 * Per-tenant VPC service seed. Each row corresponds to a single private API
 * that lives on that tenant's VM. Host/port and routes match the FastAPI mock
 * in `mocks/`.
 */
interface DemoServiceSeed {
	organizationId: string;
	name: string;
	bindingName: string;
	description: string;
	ipv4: string;
	httpPort: number;
	routes: RouteDefinition[];
}

const DEMO_SERVICE_SEEDS: DemoServiceSeed[] = [
	{
		organizationId: 'acme',
		name: 'products',
		bindingName: 'PRODUCTS_API',
		description: 'ACME private product catalog API (FastAPI on ssh.demoflair.com).',
		ipv4: '127.0.0.1',
		httpPort: 8080,
		routes: [
			{ method: 'GET', path: '/products', description: 'List the catalog.' },
			{ method: 'GET', path: '/products/:id', description: 'Fetch one product by id.' },
			{ method: 'GET', path: '/health', description: 'Origin liveness probe.' },
		],
	},
	{
		organizationId: 'worldwide',
		name: 'metrics',
		bindingName: 'METRICS_API',
		description: 'Worldwide private operational metrics API (FastAPI on ssh2.demoflair.com).',
		ipv4: '127.0.0.1',
		httpPort: 8080,
		routes: [
			{ method: 'GET', path: '/metrics', description: 'Per-minute time-series across regions.' },
			{ method: 'GET', path: '/metrics/summary', description: 'Pre-computed rollup.' },
			{ method: 'GET', path: '/health', description: 'Origin liveness probe.' },
		],
	},
];

async function ensureDemoVpcServices(env: AppBindings): Promise<void> {
	if (!env.CLOUDFLARE_ACCOUNT_ID || !env.CLOUDFLARE_API_TOKEN) {
		return;
	}

	for (const seed of DEMO_SERVICE_SEEDS) {
		const existing = await listOrganizationServices(env.DB, seed.organizationId);
		if (existing.some((service) => service.bindingName === seed.bindingName)) {
			continue;
		}

		const [tunnel] = await listOrganizationTunnels(env.DB, seed.organizationId);
		if (!tunnel) {
			continue; // tunnel seeding didn't complete yet
		}

		const cloudflareName = `${seed.organizationId}-${seed.name}`;
		let serviceId: string | undefined;

		// Adopt an existing Cloudflare VPC service by name if one already
		// exists. Keeps D1 and the Cloudflare side in sync when a previous
		// run crashed after creating but before recording.
		try {
			const existingCf = await findExistingVpcServiceByName(env, cloudflareName);
			if (existingCf?.service_id) {
				serviceId = existingCf.service_id;
			}
		} catch (error) {
			console.warn(`[wfp-vpc-demo-admin] lookup for VPC service "${cloudflareName}" failed`, error);
		}

		if (!serviceId) {
			try {
				const cfService = await createVpcService(env, {
					name: cloudflareName,
					tunnelId: tunnel.cfTunnelId,
					ipv4: seed.ipv4,
					httpPort: seed.httpPort,
				});
				serviceId = cfService.service_id;
			} catch (error) {
				console.warn(`[wfp-vpc-demo-admin] failed to create VPC service for ${seed.organizationId}`, error);
			}
		}

		if (!serviceId) {
			continue;
		}

		try {
			await createVpcServiceRecord(
				env.DB,
				seed.organizationId,
				{
					name: seed.name,
					bindingName: seed.bindingName,
					description: seed.description,
					tunnelId: tunnel.id,
					ipv4: seed.ipv4,
					httpPort: seed.httpPort,
					routes: seed.routes,
				},
				serviceId,
			);
		} catch (error) {
			console.warn(`[wfp-vpc-demo-admin] failed to record VPC service for ${seed.organizationId}`, error);
		}
	}
}

async function ensureTenantUserWorkers(env: AppBindings): Promise<void> {
	if (!env.CLOUDFLARE_ACCOUNT_ID || !env.CLOUDFLARE_API_TOKEN) {
		return;
	}

	const orgs = await listOrganizations(env.DB);
	for (const organization of orgs) {
		const scriptName = `${organization.id}-default`;
		const existing = await listOrganizationUserWorkers(env.DB, organization.id);
		if (existing.some((worker) => worker.scriptName === scriptName)) {
			continue;
		}

		const services = await listOrganizationServices(env.DB, organization.id);
		if (services.length === 0) {
			continue; // skip — VPC services haven't been seeded yet
		}

		try {
			const deployment = await deployUserWorker(env, {
				namespace: env.DISPATCH_NAMESPACE,
				scriptName,
				scriptContent: buildUserWorkerScript(),
				metadata: {
					main_module: 'index.mjs',
					compatibility_date: '2026-04-23',
					bindings: [
						{ type: 'plain_text', name: 'WFP_DEMO_ORG_SLUG', text: organization.id },
						{ type: 'plain_text', name: 'WFP_DEMO_SERVICES_JSON', text: buildServiceCatalog(services) },
						...services.map((service) => ({
							type: 'vpc_service',
							name: service.bindingName,
							service_id: service.cfVpcServiceId,
						})),
					],
					tags: [`org:${organization.id}`, 'wfp-vpc-demo:tenant-worker'],
				},
			});

			await upsertUserWorkerRecord(
				env.DB,
				organization.id,
				scriptName,
				env.DISPATCH_NAMESPACE,
				deployment.id ?? crypto.randomUUID(),
			);
		} catch (error) {
			console.warn(`[wfp-vpc-demo-admin] failed to auto-deploy user Worker for ${organization.id}`, error);
		}
	}
}

async function enrichTunnel(env: AppBindings, tunnel: TunnelRecord): Promise<TunnelRecord> {
	// Both calls are best-effort. If the runtime API token lacks
	// Cloudflare Tunnel: Read/Edit, we still want the tunnel card to render
	// (name, description, id), we just can't show health or the install
	// command. The admin UI reads the absence of these fields as "unknown".
	const [connectionsResult, tokenResult] = await Promise.allSettled([
		listTunnelConnections(env, tunnel.cfTunnelId),
		getTunnelToken(env, tunnel.cfTunnelId),
	]);

	const connections = connectionsResult.status === 'fulfilled' ? connectionsResult.value : [];
	const token = tokenResult.status === 'fulfilled' ? tokenResult.value : undefined;
	const connectorCount = connections.length;

	return {
		...tunnel,
		status: connectionsResult.status === 'rejected' ? 'unknown' : connectorCount > 0 ? 'healthy' : 'inactive',
		connectedAt: connections[0]?.run_at,
		connectorCount,
		connectors: connections.map((connection) => ({
			id: connection.id ?? 'unknown',
			version: connection.version ?? 'unknown',
			runAt: connection.run_at ?? '',
		})),
		token,
		installCommand: token ? [`cloudflared service install ${token}`].join('\n') : undefined,
	};
}

export async function buildSnapshot(env: AppBindings, organizationId: string): Promise<OrganizationSnapshot> {
	const organization = await getOrganization(env.DB, organizationId);
	if (!organization) {
		throw httpError(404, 'Organization not found');
	}

	const [tunnels, services, userWorkers] = await Promise.all([
		listOrganizationTunnels(env.DB, organizationId),
		listOrganizationServices(env.DB, organizationId),
		listOrganizationUserWorkers(env.DB, organizationId),
	]);
	const enrichedTunnels = await Promise.all(tunnels.map((tunnel) => enrichTunnel(env, tunnel)));
	const skillMarkdown = renderSkillMarkdown(organization, services);

	return {
		organization,
		tunnels: enrichedTunnels,
		services,
		userWorkers,
		skillMarkdown,
		metrics: {
			tunnelCount: enrichedTunnels.length,
			connectedTunnelCount: enrichedTunnels.filter((tunnel) => tunnel.status === 'healthy').length,
			serviceCount: services.length,
			deployedWorkerCount: userWorkers.length,
		},
	};
}

export async function getDashboardData(env: AppBindings, organizationId?: string): Promise<DashboardResponse> {
	await seedDefaultOrganizations(env.DB);
	await ensureDemoTunnels(env);
	await ensureDemoVpcServices(env);
	await ensureTenantUserWorkers(env);
	const organizations = await listOrganizations(env.DB);
	const selectedOrganizationId = organizationId ?? organizations[0]?.id;
	const selectedSnapshot = selectedOrganizationId ? await buildSnapshot(env, selectedOrganizationId) : undefined;

	return {
		organizations,
		selectedOrganizationId,
		selectedSnapshot,
		accessProtectionEnabled: String(env.ACCESS_PROTECTION_ENABLED) === 'true',
		dispatchNamespace: env.DISPATCH_NAMESPACE,
		dispatcherUrl: env.DISPATCHER_URL,
	};
}
