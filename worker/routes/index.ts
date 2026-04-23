import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import {
	createOrganizationSchema,
	createTunnelSchema,
	createVpcServiceSchema,
	deployUserWorkerSchema,
	type DashboardResponse,
	type OrganizationSnapshot,
	type TunnelRecord,
} from '@shared/domain';
import {
	createOrganization,
	createTunnelRecord,
	createVpcServiceRecord,
	getOrganization,
	getTunnel,
	insertAuditLog,
	listOrganizations,
	listOrganizationServices,
	listOrganizationTunnels,
	listOrganizationUserWorkers,
	seedDefaultOrganizations,
	upsertUserWorkerRecord,
} from '../db/client';
import { createTunnel, createVpcService, deployUserWorker, getTunnelToken, listTunnelConnections } from '../lib/cloudflare-api';
import { buildSnapshot, getDashboardData } from '../lib/dashboard-data';
import { httpError } from '../lib/http-error';
import { buildServiceCatalog, buildUserWorkerScript } from '../lib/user-worker-template';

import type { AdminEnvironment, AppBindings } from '../types';

const dashboardQuerySchema = z.object({
	organizationId: z.string().optional(),
});

const adminRoutes = new Hono<AdminEnvironment>();

adminRoutes.get('/dashboard', zValidator('query', dashboardQuerySchema), async (c) => {
	return c.json(await getDashboardData(c.env, c.req.valid('query').organizationId));
});

adminRoutes.post('/organizations', zValidator('json', createOrganizationSchema), async (c) => {
	const organization = await createOrganization(c.env.DB, c.req.valid('json'));
	await insertAuditLog(c.env.DB, c.var.actor, 'create_organization', 'organization', organization.id, organization);
	return c.json(organization, 201);
});

adminRoutes.post('/organizations/:organizationId/tunnels', zValidator('json', createTunnelSchema), async (c) => {
	const { organizationId } = c.req.param();
	const organization = await getOrganization(c.env.DB, organizationId);
	if (!organization) {
		throw httpError(404, 'Organization not found');
	}

	const input = c.req.valid('json');
	const tunnel = await createTunnel(c.env, `${organization.id}-${input.name}`);
	const record = await createTunnelRecord(c.env.DB, organizationId, input, tunnel.tunnelId);
	await insertAuditLog(c.env.DB, c.var.actor, 'create_tunnel', 'tunnel', record.id, { organizationId, tunnelId: tunnel.tunnelId });

	return c.json(
		{
			...record,
			status: 'inactive',
			connectorCount: 0,
			connectors: [],
			token: tunnel.token,
			installCommand: tunnel.installCommand,
		},
		201,
	);
});

adminRoutes.post('/organizations/:organizationId/services', zValidator('json', createVpcServiceSchema), async (c) => {
	const { organizationId } = c.req.param();
	const organization = await getOrganization(c.env.DB, organizationId);
	if (!organization) {
		throw httpError(404, 'Organization not found');
	}

	const input = c.req.valid('json');
	const tunnel = await getTunnel(c.env.DB, input.tunnelId);
	if (!tunnel || tunnel.organizationId !== organizationId) {
		throw httpError(404, 'Tunnel not found for this organization');
	}

	const service = await createVpcService(c.env, {
		name: `${organization.id}-${input.name}`,
		tunnelId: tunnel.cfTunnelId,
		hostname: input.hostname,
		ipv4: input.ipv4,
		ipv6: input.ipv6,
		httpPort: input.httpPort,
		httpsPort: input.httpsPort,
	});

	const serviceId = service.service_id;
	if (!serviceId) {
		throw httpError(502, 'Cloudflare did not return a VPC service ID');
	}

	const record = await createVpcServiceRecord(c.env.DB, organizationId, input, serviceId);
	await insertAuditLog(c.env.DB, c.var.actor, 'create_vpc_service', 'service', record.id, { organizationId, serviceId });
	return c.json(record, 201);
});

adminRoutes.post('/organizations/:organizationId/user-workers/deploy', zValidator('json', deployUserWorkerSchema), async (c) => {
	const { organizationId } = c.req.param();
	const organization = await getOrganization(c.env.DB, organizationId);
	if (!organization) {
		throw httpError(404, 'Organization not found');
	}

	const services = await listOrganizationServices(c.env.DB, organizationId);
	if (services.length === 0) {
		throw httpError(422, 'Configure at least one VPC service before deploying a user Worker');
	}

	const input = c.req.valid('json');
	const scriptName = input.scriptName ?? `${organization.id}-default`;
	const scriptContent = buildUserWorkerScript();
	const deployment = await deployUserWorker(c.env, {
		namespace: c.env.DISPATCH_NAMESPACE,
		scriptName,
		scriptContent,
		metadata: {
			main_module: 'index.mjs',
			compatibility_date: '2026-04-23',
			bindings: [
				{
					type: 'plain_text',
					name: 'CF_VIBE_ORG_SLUG',
					text: organization.id,
				},
				{
					type: 'plain_text',
					name: 'CF_VIBE_SERVICES_JSON',
					text: buildServiceCatalog(services),
				},
				...services.map((service) => ({
					type: 'vpc_service',
					name: service.bindingName,
					service_id: service.cfVpcServiceId,
				})),
			],
			tags: [`org:${organization.id}`, 'cf-vibe:tenant-worker'],
		},
	});

	const worker = await upsertUserWorkerRecord(
		c.env.DB,
		organizationId,
		scriptName,
		c.env.DISPATCH_NAMESPACE,
		deployment.id ?? crypto.randomUUID(),
	);
	await insertAuditLog(c.env.DB, c.var.actor, 'deploy_user_worker', 'user_worker', worker.id, { organizationId, scriptName });

	return c.json(worker, 201);
});

adminRoutes.get('/organizations/:organizationId/skill', async (c) => {
	const snapshot = await buildSnapshot(c.env, c.req.param('organizationId'));
	return c.json({ markdown: snapshot.skillMarkdown });
});

adminRoutes.get('/organizations/:organizationId/skill.md', async (c) => {
	const snapshot = await buildSnapshot(c.env, c.req.param('organizationId'));
	return new Response(snapshot.skillMarkdown, {
		headers: { 'content-type': 'text/markdown; charset=utf-8' },
	});
});

export { adminRoutes };
export type AdminRoutes = typeof adminRoutes;
