import type {
	CreateOrganizationInput,
	CreateTunnelInput,
	CreateVpcServiceInput,
	OrganizationRecord,
	RouteDefinition,
	TunnelRecord,
	UserWorkerRecord,
	VpcServiceRecord,
} from '@shared/domain';

interface DatabaseRow {
	[key: string]: unknown;
}

interface TunnelRow extends DatabaseRow {
	id: string;
	organization_id: string;
	name: string;
	description: string;
	cf_tunnel_id: string;
	created_at: number;
}

interface VpcServiceRow extends DatabaseRow {
	id: string;
	organization_id: string;
	tunnel_id: string;
	name: string;
	binding_name: string;
	description: string;
	cf_vpc_service_id: string;
	hostname: string;
	ipv4: string;
	ipv6: string;
	http_port: number | null;
	https_port: number | null;
	routes_json: string;
	created_at: number;
}

interface UserWorkerRow extends DatabaseRow {
	id: string;
	organization_id: string;
	script_name: string;
	dispatch_namespace: string;
	last_deployment_id: string;
	last_deployment_status: 'deployed';
	deployed_at: number;
}

interface OrganizationRow extends DatabaseRow {
	id: string;
	name: string;
	description: string;
	created_at: number;
}

function now(): number {
	return Date.now();
}

function createId(prefix: string): string {
	return `${prefix}_${crypto.randomUUID()}`;
}

async function getOne<T extends DatabaseRow>(database: D1Database, query: string, ...bindings: unknown[]): Promise<T | undefined> {
	const result = await database.prepare(query).bind(...bindings).first<T>();
	return result ?? undefined;
}

async function getAll<T extends DatabaseRow>(database: D1Database, query: string, ...bindings: unknown[]): Promise<T[]> {
	const result = await database.prepare(query).bind(...bindings).all<T>();
	return result.results ?? [];
}

function mapOrganization(row: OrganizationRow): OrganizationRecord {
	return {
		id: row.id,
		name: row.name,
		description: row.description,
		createdAt: row.created_at,
	};
}

function mapTunnel(row: TunnelRow): TunnelRecord {
	return {
		id: row.id,
		organizationId: row.organization_id,
		name: row.name,
		description: row.description,
		cfTunnelId: row.cf_tunnel_id,
		createdAt: row.created_at,
		status: 'unknown',
		connectorCount: 0,
		connectors: [],
	};
}

function mapService(row: VpcServiceRow): VpcServiceRecord {
	return {
		id: row.id,
		organizationId: row.organization_id,
		tunnelId: row.tunnel_id,
		name: row.name,
		bindingName: row.binding_name,
		description: row.description,
		cfVpcServiceId: row.cf_vpc_service_id,
		hostname: row.hostname,
		ipv4: row.ipv4,
		ipv6: row.ipv6,
		httpPort: row.http_port ?? undefined,
		httpsPort: row.https_port ?? undefined,
		routes: JSON.parse(row.routes_json) as RouteDefinition[],
		createdAt: row.created_at,
	};
}

function mapUserWorker(row: UserWorkerRow): UserWorkerRecord {
	return {
		id: row.id,
		organizationId: row.organization_id,
		scriptName: row.script_name,
		dispatchNamespace: row.dispatch_namespace,
		lastDeploymentId: row.last_deployment_id,
		lastDeploymentStatus: row.last_deployment_status,
		deployedAt: row.deployed_at,
	};
}

export async function seedDefaultOrganizations(database: D1Database): Promise<void> {
	const count = await getOne<{ count: number }>(database, 'SELECT COUNT(*) AS count FROM organization');
	if ((count?.count ?? 0) > 0) {
		return;
	}

	const createdAt = now();
	await database
		.batch([
			database.prepare('INSERT INTO organization (id, name, description, created_at) VALUES (?, ?, ?, ?)').bind(
				'acme',
				'ACME Corp',
				'Product catalog tenant with a private catalog API behind Workers VPC.',
				createdAt,
			),
			database.prepare('INSERT INTO organization (id, name, description, created_at) VALUES (?, ?, ?, ?)').bind(
				'worldwide',
				'Worldwide Corp',
				'Customer analytics tenant with a private metrics API behind Workers VPC.',
				createdAt,
			),
		])
		.then(() => undefined);
}

export async function listOrganizations(database: D1Database): Promise<OrganizationRecord[]> {
	const rows = await getAll<OrganizationRow>(database, 'SELECT id, name, description, created_at FROM organization ORDER BY name ASC');
	return rows.map(mapOrganization);
}

export async function getOrganization(database: D1Database, organizationId: string): Promise<OrganizationRecord | undefined> {
	const row = await getOne<OrganizationRow>(
		database,
		'SELECT id, name, description, created_at FROM organization WHERE id = ? LIMIT 1',
		organizationId,
	);

	return row ? mapOrganization(row) : undefined;
}

export async function createOrganization(database: D1Database, input: CreateOrganizationInput): Promise<OrganizationRecord> {
	const createdAt = now();
	await database
		.prepare('INSERT INTO organization (id, name, description, created_at) VALUES (?, ?, ?, ?)')
		.bind(input.id, input.name, input.description, createdAt)
		.run();

	return {
		id: input.id,
		name: input.name,
		description: input.description,
		createdAt,
	};
}

export async function listOrganizationTunnels(database: D1Database, organizationId: string): Promise<TunnelRecord[]> {
	const rows = await getAll<TunnelRow>(
		database,
		`SELECT id, organization_id, name, description, cf_tunnel_id, created_at
		 FROM tunnel
		 WHERE organization_id = ?
		 ORDER BY created_at DESC`,
		organizationId,
	);

	return rows.map(mapTunnel);
}

export async function getTunnel(database: D1Database, tunnelId: string): Promise<TunnelRecord | undefined> {
	const row = await getOne<TunnelRow>(
		database,
		`SELECT id, organization_id, name, description, cf_tunnel_id, created_at
		 FROM tunnel
		 WHERE id = ?
		 LIMIT 1`,
		tunnelId,
	);

	return row ? mapTunnel(row) : undefined;
}

export async function deleteTunnelRecord(database: D1Database, tunnelId: string): Promise<void> {
	await database.prepare('DELETE FROM tunnel WHERE id = ?').bind(tunnelId).run();
}

export async function createTunnelRecord(
		database: D1Database,
		organizationId: string,
		input: CreateTunnelInput,
		cfTunnelId: string,
): Promise<TunnelRecord> {
	const record: TunnelRecord = {
		id: createId('tunnel'),
		organizationId,
		name: input.name,
		description: input.description,
		cfTunnelId,
		createdAt: now(),
		status: 'inactive',
		connectorCount: 0,
		connectors: [],
	};

	await database
		.prepare('INSERT INTO tunnel (id, organization_id, name, description, cf_tunnel_id, created_at) VALUES (?, ?, ?, ?, ?, ?)')
		.bind(record.id, record.organizationId, record.name, record.description, record.cfTunnelId, record.createdAt)
		.run();

	return record;
}

export async function getVpcService(
	database: D1Database,
	organizationId: string,
	serviceId: string,
): Promise<VpcServiceRecord | undefined> {
	const row = await getOne<VpcServiceRow>(
		database,
		`SELECT id, organization_id, tunnel_id, name, binding_name, description, cf_vpc_service_id, hostname, ipv4, ipv6, http_port, https_port, routes_json, created_at
		 FROM vpc_service
		 WHERE organization_id = ? AND id = ?
		 LIMIT 1`,
		organizationId,
		serviceId,
	);
	return row ? mapService(row) : undefined;
}

export async function deleteVpcServiceRecord(database: D1Database, serviceId: string): Promise<void> {
	await database.prepare('DELETE FROM vpc_service WHERE id = ?').bind(serviceId).run();
}

export async function listOrganizationServices(database: D1Database, organizationId: string): Promise<VpcServiceRecord[]> {
	const rows = await getAll<VpcServiceRow>(
		database,
		`SELECT id, organization_id, tunnel_id, name, binding_name, description, cf_vpc_service_id, hostname, ipv4, ipv6, http_port, https_port, routes_json, created_at
		 FROM vpc_service
		 WHERE organization_id = ?
		 ORDER BY created_at DESC`,
		organizationId,
	);

	return rows.map(mapService);
}

export async function createVpcServiceRecord(
		database: D1Database,
		organizationId: string,
		input: CreateVpcServiceInput,
		cfVpcServiceId: string,
): Promise<VpcServiceRecord> {
	const record: VpcServiceRecord = {
		id: createId('service'),
		organizationId,
		tunnelId: input.tunnelId,
		name: input.name,
		bindingName: input.bindingName,
		description: input.description,
		cfVpcServiceId,
		hostname: input.hostname ?? '',
		ipv4: input.ipv4 ?? '',
		ipv6: input.ipv6 ?? '',
		httpPort: input.httpPort,
		httpsPort: input.httpsPort,
		routes: input.routes,
		createdAt: now(),
	};

	await database
		.prepare(
			`INSERT INTO vpc_service (id, organization_id, tunnel_id, name, binding_name, description, cf_vpc_service_id, hostname, ipv4, ipv6, http_port, https_port, routes_json, created_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
		)
		.bind(
			record.id,
			record.organizationId,
			record.tunnelId,
			record.name,
			record.bindingName,
			record.description,
			record.cfVpcServiceId,
			record.hostname,
			record.ipv4,
			record.ipv6,
			record.httpPort ?? null,
			record.httpsPort ?? null,
			JSON.stringify(record.routes),
			record.createdAt,
		)
		.run();

	return record;
}

export async function getUserWorker(
	database: D1Database,
	organizationId: string,
	scriptName: string,
): Promise<UserWorkerRecord | undefined> {
	const row = await getOne<UserWorkerRow>(
		database,
		`SELECT id, organization_id, script_name, dispatch_namespace, last_deployment_id, last_deployment_status, deployed_at
		 FROM user_worker
		 WHERE organization_id = ? AND script_name = ?
		 LIMIT 1`,
		organizationId,
		scriptName,
	);
	return row ? mapUserWorker(row) : undefined;
}

export async function deleteUserWorkerRecord(
	database: D1Database,
	organizationId: string,
	scriptName: string,
): Promise<void> {
	await database
		.prepare('DELETE FROM user_worker WHERE organization_id = ? AND script_name = ?')
		.bind(organizationId, scriptName)
		.run();
}

export async function listOrganizationUserWorkers(database: D1Database, organizationId: string): Promise<UserWorkerRecord[]> {
	const rows = await getAll<UserWorkerRow>(
		database,
		`SELECT id, organization_id, script_name, dispatch_namespace, last_deployment_id, last_deployment_status, deployed_at
		 FROM user_worker
		 WHERE organization_id = ?
		 ORDER BY deployed_at DESC`,
		organizationId,
	);

	return rows.map(mapUserWorker);
}

export async function upsertUserWorkerRecord(
		database: D1Database,
		organizationId: string,
		scriptName: string,
		dispatchNamespace: string,
		lastDeploymentId: string,
): Promise<UserWorkerRecord> {
	const existing = await getOne<UserWorkerRow>(
		database,
		`SELECT id, organization_id, script_name, dispatch_namespace, last_deployment_id, last_deployment_status, deployed_at
		 FROM user_worker
		 WHERE organization_id = ? AND script_name = ?
		 LIMIT 1`,
		organizationId,
		scriptName,
	);

	const deployedAt = now();
	if (existing) {
		await database
			.prepare(
				`UPDATE user_worker
				 SET last_deployment_id = ?, last_deployment_status = 'deployed', deployed_at = ?
				 WHERE id = ?`,
			)
			.bind(lastDeploymentId, deployedAt, existing.id)
			.run();

		return {
			id: existing.id,
			organizationId,
			scriptName,
			dispatchNamespace,
			lastDeploymentId,
			lastDeploymentStatus: 'deployed',
			deployedAt,
		};
	}

	const record: UserWorkerRecord = {
		id: createId('worker'),
		organizationId,
		scriptName,
		dispatchNamespace,
		lastDeploymentId,
		lastDeploymentStatus: 'deployed',
		deployedAt,
	};

	await database
		.prepare(
			`INSERT INTO user_worker (id, organization_id, script_name, dispatch_namespace, last_deployment_id, last_deployment_status, deployed_at)
			 VALUES (?, ?, ?, ?, ?, ?, ?)`,
		)
		.bind(
			record.id,
			record.organizationId,
			record.scriptName,
			record.dispatchNamespace,
			record.lastDeploymentId,
			record.lastDeploymentStatus,
			record.deployedAt,
		)
		.run();

	return record;
}

export async function insertAuditLog(
		database: D1Database,
		actor: string,
		action: string,
		targetType: string,
		targetId: string,
		metadata: unknown,
): Promise<void> {
	await database
		.prepare('INSERT INTO admin_audit_log (id, actor, action, target_type, target_id, metadata, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
		.bind(createId('audit'), actor, action, targetType, targetId, JSON.stringify(metadata), now())
		.run();
}
