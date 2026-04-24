import { z } from 'zod';

export const routeDefinitionSchema = z.object({
	method: z.enum(['GET', 'POST', 'PUT', 'PATCH', 'DELETE']).default('GET'),
	path: z.string().min(1),
	description: z.string().min(1),
});

export const createOrganizationSchema = z.object({
	id: z
		.string()
		.min(2)
		.max(48)
		.regex(/^[a-z0-9-]+$/),
	name: z.string().min(2).max(80),
	description: z.string().max(280).default(''),
});

export const createTunnelSchema = z.object({
	name: z.string().min(2).max(80),
	description: z.string().max(280).default(''),
});

export const createVpcServiceSchema = z.object({
	name: z.string().min(2).max(80),
	bindingName: z
		.string()
		.min(2)
		.max(64)
		.regex(/^[A-Z][A-Z0-9_]+$/),
	description: z.string().max(280).default(''),
	tunnelId: z.string().min(1),
	hostname: z.string().max(253).optional(),
	ipv4: z.string().max(64).optional(),
	ipv6: z.string().max(64).optional(),
	httpPort: z.coerce.number().int().positive().max(65535).optional(),
	httpsPort: z.coerce.number().int().positive().max(65535).optional(),
	routes: z.array(routeDefinitionSchema).min(1),
});

export const deployUserWorkerSchema = z.object({
	scriptName: z
		.string()
		.min(2)
		.max(64)
		.regex(/^[a-z0-9-]+$/)
		.optional(),
	/**
	 * Optional override for the Worker source. When provided, the admin Worker
	 * uploads this exact module source instead of regenerating the default
	 * forwarder template. Lets the /user-workers page show-and-edit the script
	 * before deploying so an operator can see how the VPC binding is used.
	 */
	scriptContent: z.string().min(1).max(120_000).optional(),
});

export type RouteDefinition = z.infer<typeof routeDefinitionSchema>;
export type CreateOrganizationInput = z.infer<typeof createOrganizationSchema>;
export type CreateTunnelInput = z.infer<typeof createTunnelSchema>;
export type CreateVpcServiceInput = z.infer<typeof createVpcServiceSchema>;
export type DeployUserWorkerInput = z.infer<typeof deployUserWorkerSchema>;

export interface OrganizationRecord {
	id: string;
	name: string;
	description: string;
	createdAt: number;
}

export type TunnelStatus = 'healthy' | 'degraded' | 'down' | 'inactive' | 'unknown';

export interface TunnelRecord {
	id: string;
	organizationId: string;
	name: string;
	description: string;
	cfTunnelId: string;
	createdAt: number;
	status: TunnelStatus;
	connectedAt?: string;
	connectorCount: number;
	token?: string;
	installCommand?: string;
	connectors: Array<{
		id: string;
		version: string;
		runAt: string;
	}>;
}

export interface VpcServiceRecord {
	id: string;
	organizationId: string;
	tunnelId: string;
	name: string;
	bindingName: string;
	description: string;
	cfVpcServiceId: string;
	hostname: string;
	ipv4: string;
	ipv6: string;
	httpPort?: number;
	httpsPort?: number;
	routes: RouteDefinition[];
	createdAt: number;
}

export interface UserWorkerRecord {
	id: string;
	organizationId: string;
	scriptName: string;
	dispatchNamespace: string;
	lastDeploymentId: string;
	lastDeploymentStatus: 'deployed';
	deployedAt: number;
}

export interface OrganizationSnapshot {
	organization: OrganizationRecord;
	tunnels: TunnelRecord[];
	services: VpcServiceRecord[];
	userWorkers: UserWorkerRecord[];
	skillMarkdown: string;
	metrics: {
		tunnelCount: number;
		connectedTunnelCount: number;
		serviceCount: number;
		deployedWorkerCount: number;
	};
}

export interface DashboardResponse {
	organizations: OrganizationRecord[];
	selectedOrganizationId?: string;
	selectedSnapshot?: OrganizationSnapshot;
	accessProtectionEnabled: boolean;
	dispatchNamespace: string;
	/**
	 * Public URL of the wfp-vpc-demo-dispatcher Worker. The admin UI uses this
	 * to show copy-pasteable curl commands that hit deployed templates.
	 */
	dispatcherUrl?: string;
}

/**
 * Hostnames of the VMs that host the canonical demo tunnels. The admin UI
 * adopts cloudflared connectors running on these hosts by name on dashboard
 * load (see DEMO_TUNNEL_SEEDS in worker/lib/dashboard-data.ts). The same
 * hostnames end up in each tunnel's description, so we can use that to
 * identify which tunnels must not be deleted from the UI.
 */
export const PROTECTED_DEMO_TUNNEL_HOSTS = ['ssh.demoflair.com', 'ssh2.demoflair.com'] as const;

/**
 * Returns true for the two seeded-from-scratch demo tunnels that live on the
 * ACME and Worldwide VMs. Deleting these would break the rest of the demo:
 *
 *   - ACME products-api on ssh.demoflair.com
 *   - Worldwide metrics-api on ssh2.demoflair.com
 *
 * Both the backend delete endpoint and the UI delete button consult this.
 */
export function isProtectedDemoTunnel(tunnel: Pick<TunnelRecord, 'description' | 'name'>): boolean {
	return PROTECTED_DEMO_TUNNEL_HOSTS.some((host) => tunnel.description.includes(host));
}

/**
 * The two canonical demo VPC services that anchor the /app/isolation proof:
 *
 *   - ACME's  PRODUCTS_API  (products-api on ssh.demoflair.com)
 *   - Worldwide's METRICS_API (metrics-api on ssh2.demoflair.com)
 *
 * These get auto-seeded on dashboard load, every user Worker for the tenant
 * holds a binding for them, and the isolation story is built around them.
 * Block delete in both the backend and the UI so the demo doesn't break.
 */
export const PROTECTED_DEMO_VPC_SERVICES: ReadonlyArray<{ organizationId: string; bindingName: string }> = [
	{ organizationId: 'acme', bindingName: 'PRODUCTS_API' },
	{ organizationId: 'worldwide', bindingName: 'METRICS_API' },
];

export function isProtectedDemoVpcService(
	service: Pick<VpcServiceRecord, 'organizationId' | 'bindingName'>,
): boolean {
	return PROTECTED_DEMO_VPC_SERVICES.some(
		(entry) => entry.organizationId === service.organizationId && entry.bindingName === service.bindingName,
	);
}
