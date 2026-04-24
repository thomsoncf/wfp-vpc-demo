import { Hono } from 'hono';
import { zValidator } from '@hono/zod-validator';
import { z } from 'zod';
import {
	createOrganizationSchema,
	createTunnelSchema,
	createVpcServiceSchema,
	deployUserWorkerSchema,
	isProtectedDemoTunnel,
	isProtectedDemoVpcService,
	type DashboardResponse,
	type OrganizationSnapshot,
	type TunnelRecord,
} from '@shared/domain';
import {
	createOrganization,
	createTunnelRecord,
	createVpcServiceRecord,
	deleteTunnelRecord,
	deleteUserWorkerRecord,
	deleteVpcServiceRecord,
	getOrganization,
	getTunnel,
	getUserWorker,
	getVpcService,
	insertAuditLog,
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
	deleteTunnel,
	deleteVpcService,
	deleteWorkerScript,
	deployUserWorker,
	getTunnelToken,
	listTunnelConnections,
} from '../lib/cloudflare-api';
import { buildSnapshot, getDashboardData } from '../lib/dashboard-data';
import { httpError } from '../lib/http-error';
import {
	buildIntrusionTestWorkerScript,
	buildServiceCatalog,
	buildUserWorkerScript,
	buildUuidWebpageUserWorkerScript,
	intrusionTargetBindingFor,
} from '@shared/user-worker-templates';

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

adminRoutes.delete('/organizations/:organizationId/services/:serviceId', async (c) => {
	const { organizationId, serviceId } = c.req.param();
	const organization = await getOrganization(c.env.DB, organizationId);
	if (!organization) {
		throw httpError(404, 'Organization not found');
	}

	const service = await getVpcService(c.env.DB, organizationId, serviceId);
	if (!service) {
		throw httpError(404, 'VPC service not found for this organization');
	}

	// Block deletion of the two primary demo VPC services (ACME PRODUCTS_API
	// and Worldwide METRICS_API). They anchor the isolation proof and every
	// tenant Worker's bindings catalog.
	if (isProtectedDemoVpcService(service)) {
		throw httpError(
			403,
			`This is a primary demo VPC service (${service.bindingName} for ${service.organizationId}) and cannot be deleted from the dashboard.`,
		);
	}

	// Delete on Cloudflare first. Any Worker still holding a binding for this
	// service will start getting binding.fetch() failures until the operator
	// redeploys it — that's acceptable for the demo and matches what would
	// happen in production if the Connectivity Directory entry were removed.
	await deleteVpcService(c.env, service.cfVpcServiceId);
	await deleteVpcServiceRecord(c.env.DB, serviceId);
	await insertAuditLog(c.env.DB, c.var.actor, 'delete_vpc_service', 'service', serviceId, {
		organizationId,
		cfVpcServiceId: service.cfVpcServiceId,
		bindingName: service.bindingName,
	});

	return c.json({ id: serviceId, deleted: true });
});

adminRoutes.delete('/organizations/:organizationId/tunnels/:tunnelId', async (c) => {
	const { organizationId, tunnelId } = c.req.param();
	const organization = await getOrganization(c.env.DB, organizationId);
	if (!organization) {
		throw httpError(404, 'Organization not found');
	}

	const tunnel = await getTunnel(c.env.DB, tunnelId);
	if (!tunnel || tunnel.organizationId !== organizationId) {
		throw httpError(404, 'Tunnel not found for this organization');
	}

	// The two primary demo tunnels (ssh.demoflair.com / ssh2.demoflair.com)
	// anchor the rest of the demo — block deletion at the API so nobody
	// breaks the product-api / metrics-api examples by bypassing the UI.
	if (isProtectedDemoTunnel(tunnel)) {
		throw httpError(
			403,
			'This is a primary demo tunnel on ssh.demoflair.com / ssh2.demoflair.com and cannot be deleted from the dashboard.',
		);
	}

	// Same call the Cloudflare One dash makes:
	//   DELETE /accounts/:id/cfd_tunnel/:tid?cascade=true
	// Cascade cleans up active connectors and any ingress/policy
	// dependencies in one shot, so the delete succeeds even while
	// cloudflared is still running on the origin.
	await deleteTunnel(c.env, tunnel.cfTunnelId);
	await deleteTunnelRecord(c.env.DB, tunnelId);
	await insertAuditLog(c.env.DB, c.var.actor, 'delete_tunnel', 'tunnel', tunnelId, {
		organizationId,
		cfTunnelId: tunnel.cfTunnelId,
		cascade: true,
	});

	return c.json({ id: tunnelId, deleted: true });
});

adminRoutes.delete('/organizations/:organizationId/user-workers/:scriptName', async (c) => {
	const { organizationId, scriptName } = c.req.param();
	const organization = await getOrganization(c.env.DB, organizationId);
	if (!organization) {
		throw httpError(404, 'Organization not found');
	}

	// Ownership check — don't let operator A delete operator B's Workers
	// by guessing a script name.
	const worker = await getUserWorker(c.env.DB, organizationId, scriptName);
	if (!worker) {
		throw httpError(404, 'User Worker not found for this organization');
	}

	// Delete on Cloudflare first. If it fails we leave the D1 row alone so
	// the operator can retry; the UI will surface the error.
	await deleteWorkerScript(c.env, c.env.DISPATCH_NAMESPACE, scriptName);
	await deleteUserWorkerRecord(c.env.DB, organizationId, scriptName);
	await insertAuditLog(c.env.DB, c.var.actor, 'delete_user_worker', 'user_worker', worker.id, {
		organizationId,
		scriptName,
	});

	return c.json({ id: worker.id, scriptName, deleted: true });
});

adminRoutes.post('/organizations/:organizationId/user-workers/deploy', zValidator('json', deployUserWorkerSchema), async (c) => {
	const { organizationId } = c.req.param();
	const organization = await getOrganization(c.env.DB, organizationId);
	if (!organization) {
		throw httpError(404, 'Organization not found');
	}

	// No lower bound on VPC services — a Custom Worker might not use one.
	// The default forwarder will simply 404 everything when services.length
	// is zero, which is acceptable for the demo.
	const services = await listOrganizationServices(c.env.DB, organizationId);

	const input = c.req.valid('json');
	const scriptName = input.scriptName ?? `${organization.id}-default`;
	// If the UI sent an edited script body, deploy that verbatim. Otherwise
	// fall back to the canonical forwarder template.
	const scriptContent = input.scriptContent && input.scriptContent.length > 0 ? input.scriptContent : buildUserWorkerScript();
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
					name: 'WFP_DEMO_ORG_SLUG',
					text: organization.id,
				},
				{
					type: 'plain_text',
					name: 'WFP_DEMO_SERVICES_JSON',
					text: buildServiceCatalog(services),
				},
				...services.map((service) => ({
					type: 'vpc_service',
					name: service.bindingName,
					service_id: service.cfVpcServiceId,
				})),
			],
			tags: [`org:${organization.id}`, 'wfp-vpc-demo:tenant-worker'],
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

/**
 * Deploy a user Worker that serves a static HTML page showing the UUID
 * returned by the tenant's SAMPLE_API VPC service. The Worker is deployed
 * under the script name "<tenantId>-uuid" and is reached via the dispatcher
 * at /<tenantId>/uuid. It coexists with the tenant's -default forwarder so
 * the existing isolation proof URLs stay working.
 */
const deployUuidSchema = z.object({
	scriptContent: z.string().min(1).max(120_000).optional(),
});

/**
 * Read an optional script-content override from the request. If the caller
 * doesn't send a JSON body (or sends an empty one) we fall back to the
 * canonical template below — that keeps the /isolation page's fire-and-forget
 * call pattern working while also letting the /user-workers editor ship a
 * user-edited script.
 */
async function readOptionalScriptOverride(request: Request): Promise<string | undefined> {
	const contentType = request.headers.get('content-type') ?? '';
	if (!contentType.includes('application/json')) {
		return undefined;
	}
	let text: string;
	try {
		text = await request.text();
	} catch {
		return undefined;
	}
	if (!text) {
		return undefined;
	}
	let parsed: unknown;
	try {
		parsed = JSON.parse(text);
	} catch {
		throw httpError(400, 'Request body is not valid JSON');
	}
	const result = deployUuidSchema.safeParse(parsed);
	if (!result.success) {
		throw httpError(400, result.error.issues.map((issue) => issue.message).join(', '));
	}
	return result.data.scriptContent;
}

adminRoutes.post('/organizations/:organizationId/user-workers/deploy-uuid-template', async (c) => {
	const { organizationId } = c.req.param();
	const organization = await getOrganization(c.env.DB, organizationId);
	if (!organization) {
		throw httpError(404, 'Organization not found');
	}

	// It is fine to deploy the UUID template without a SAMPLE_API binding.
	// The Worker script handles the missing-binding case at runtime and
	// renders an HTML page explaining what the operator needs to do. This
	// lets the operator see the isolation failure mode directly in the demo.
	const services = await listOrganizationServices(c.env.DB, organizationId);
	const sampleService = services.find((service) => service.bindingName === 'SAMPLE_API');

	const override = await readOptionalScriptOverride(c.req.raw);
	const scriptName = `${organization.id}-uuid`;
	const scriptContent = override ?? buildUuidWebpageUserWorkerScript('SAMPLE_API');
	const bindings: Array<Record<string, unknown>> = [
		{ type: 'plain_text', name: 'WFP_DEMO_ORG_SLUG', text: organization.id },
	];
	if (sampleService) {
		bindings.push({ type: 'vpc_service', name: 'SAMPLE_API', service_id: sampleService.cfVpcServiceId });
	}
	const deployment = await deployUserWorker(c.env, {
		namespace: c.env.DISPATCH_NAMESPACE,
		scriptName,
		scriptContent,
		metadata: {
			main_module: 'index.mjs',
			compatibility_date: '2026-04-23',
			bindings,
			tags: [`org:${organization.id}`, 'wfp-vpc-demo:uuid-template'],
		},
	});

	const worker = await upsertUserWorkerRecord(
		c.env.DB,
		organizationId,
		scriptName,
		c.env.DISPATCH_NAMESPACE,
		deployment.id ?? crypto.randomUUID(),
	);
	await insertAuditLog(c.env.DB, c.var.actor, 'deploy_uuid_user_worker', 'user_worker', worker.id, {
		organizationId,
		scriptName,
		sampleServiceId: sampleService?.cfVpcServiceId,
		sampleBindingAttached: Boolean(sampleService),
	});

	// Include a hint so the UI knows whether to warn the operator that the
	// Worker will render its "missing binding" page until a SAMPLE_API VPC
	// service is created.
	return c.json({ ...worker, sampleBindingAttached: Boolean(sampleService) }, 201);
});

/**
 * Deploy a user Worker whose code explicitly tries to invoke a cross-tenant
 * VPC binding that this tenant does NOT have configured (e.g. ACME's Worker
 * calling env.METRICS_API). The deploy metadata only includes this tenant's
 * own bindings, so at runtime env[target] is undefined and the Worker
 * returns a structured "blocked" JSON payload. Reached via /<tenantId>/intrusion
 * through the dispatcher.
 *
 * We intentionally don't call the Worker server-side — the UI shows the
 * operator the testUrl so they click through to see the response themselves,
 * which lands the "this is a real Worker running in the edge" point.
 */
adminRoutes.post('/organizations/:organizationId/user-workers/run-intrusion-test', async (c) => {
	const { organizationId } = c.req.param();
	const organization = await getOrganization(c.env.DB, organizationId);
	if (!organization) {
		throw httpError(404, 'Organization not found');
	}

	const dispatcherUrl = c.env.DISPATCHER_URL;
	if (!dispatcherUrl) {
		throw httpError(500, 'DISPATCHER_URL is not configured on the admin Worker.');
	}

	const services = await listOrganizationServices(c.env.DB, organizationId);
	const targetBinding = intrusionTargetBindingFor(organization.id);
	const scriptName = `${organization.id}-intrusion`;
	// Let the caller override the Worker source so the /isolation page's
	// editor can ship user-written code. When omitted, we fall back to the
	// canonical intrusion template targeting the other tenant's binding.
	const scriptOverride = await readOptionalScriptOverride(c.req.raw);
	const scriptContent = scriptOverride ?? buildIntrusionTestWorkerScript(targetBinding);
	const deployment = await deployUserWorker(c.env, {
		namespace: c.env.DISPATCH_NAMESPACE,
		scriptName,
		scriptContent,
		metadata: {
			main_module: 'index.mjs',
			compatibility_date: '2026-04-23',
			bindings: [
				{ type: 'plain_text', name: 'WFP_DEMO_ORG_SLUG', text: organization.id },
				// Include this tenant's own bindings so the Worker's
				// env.availableVpcBindings report shows what it *does* have,
				// which makes the contrast with the missing cross-tenant
				// binding obvious.
				...services.map((service) => ({
					type: 'vpc_service',
					name: service.bindingName,
					service_id: service.cfVpcServiceId,
				})),
			],
			tags: [`org:${organization.id}`, 'wfp-vpc-demo:intrusion-test'],
		},
	});

	const worker = await upsertUserWorkerRecord(
		c.env.DB,
		organizationId,
		scriptName,
		c.env.DISPATCH_NAMESPACE,
		deployment.id ?? crypto.randomUUID(),
	);
	await insertAuditLog(c.env.DB, c.var.actor, 'run_intrusion_test', 'user_worker', worker.id, {
		organizationId,
		scriptName,
		targetBinding,
	});

	const testUrl = `${dispatcherUrl.replace(/\/$/, '')}/${organization.id}/intrusion`;
	return c.json({ worker, targetBinding, scriptName, scriptContent, testUrl }, 201);
});

export { adminRoutes };
export type AdminRoutes = typeof adminRoutes;
