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
}
