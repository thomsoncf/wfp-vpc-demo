import type { DashboardResponse, OrganizationSnapshot, TunnelRecord } from '@shared/domain';

import {
	getOrganization,
	listOrganizations,
	listOrganizationServices,
	listOrganizationTunnels,
	listOrganizationUserWorkers,
	seedDefaultOrganizations,
} from '../db/client';
import { getTunnelToken, listTunnelConnections } from './cloudflare-api';
import { httpError } from './http-error';
import { renderSkillMarkdown } from './skill-renderer';

import type { AppBindings } from '../types';

async function enrichTunnel(env: AppBindings, tunnel: TunnelRecord): Promise<TunnelRecord> {
	const [connections, token] = await Promise.all([listTunnelConnections(env, tunnel.cfTunnelId), getTunnelToken(env, tunnel.cfTunnelId)]);
	const connectorCount = connections.length;

	return {
		...tunnel,
		status: connectorCount > 0 ? 'healthy' : 'inactive',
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
	const organizations = await listOrganizations(env.DB);
	const selectedOrganizationId = organizationId ?? organizations[0]?.id;
	const selectedSnapshot = selectedOrganizationId ? await buildSnapshot(env, selectedOrganizationId) : undefined;

	return {
		organizations,
		selectedOrganizationId,
		selectedSnapshot,
		accessProtectionEnabled: String(env.ACCESS_PROTECTION_ENABLED) === 'true',
		dispatchNamespace: env.DISPATCH_NAMESPACE,
	};
}
