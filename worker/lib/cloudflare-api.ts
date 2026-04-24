import { httpError } from './http-error';

import type { AppBindings } from '../types';

interface CloudflareEnvelope<T> {
	success: boolean;
	result: T;
	errors: Array<{ code: number; message: string }>;
	messages: Array<{ code: number; message: string }>;
	result_info?: {
		page?: number;
		per_page?: number;
		total_count?: number;
	};
}

interface CloudflareErrorEnvelope {
	success?: boolean;
	error?: string;
	errors?: Array<{
		code?: number;
		message?: string;
		source?: {
			pointer?: string;
		};
	}>;
}

interface TunnelConnection {
	id?: string;
	version?: string;
	run_at?: string;
	conns?: Array<{ id?: string }>;
}

interface TunnelResponse {
	id?: string;
	name?: string;
	status?: string;
}

interface VpcServiceResponse {
	service_id?: string;
	name?: string;
	host?: {
		hostname?: string;
		ipv4?: string;
		ipv6?: string;
	};
	http_port?: number;
	https_port?: number;
}

interface DeployWorkerResult {
	id?: string;
	startup_time_ms?: number;
	created_on?: string;
	modified_on?: string;
}

interface CreateVpcServiceInput {
	name: string;
	tunnelId: string;
	hostname?: string;
	ipv4?: string;
	ipv6?: string;
	httpPort?: number;
	httpsPort?: number;
}

interface DeployUserWorkerInput {
	namespace: string;
	scriptName: string;
	scriptContent: string;
	metadata: Record<string, unknown>;
}

function requireSecret(value: string | undefined, key: string): string {
	if (!value) {
		throw httpError(500, `Missing required secret: ${key}`);
	}

	return value;
}

function getApiBasePath(env: AppBindings): string {
	const accountId = requireSecret(env.CLOUDFLARE_ACCOUNT_ID, 'CLOUDFLARE_ACCOUNT_ID');
	return `/accounts/${accountId}`;
}

function formatCloudflareErrorMessages(errors: CloudflareErrorEnvelope['errors']): string {
	if (!errors || errors.length === 0) {
		return '';
	}

	return errors
		.map((error) => {
			if (!error.message) {
				return undefined;
			}

			return error.source?.pointer ? `${error.source.pointer}: ${error.message}` : error.message;
		})
		.filter(Boolean)
		.join('; ');
}

async function getCloudflareErrorMessage(response: Response): Promise<string> {
	const payload = (await response.clone().json().catch(() => undefined)) as CloudflareErrorEnvelope | undefined;
	const message = formatCloudflareErrorMessages(payload?.errors);
	if (message) {
		return message;
	}

	if (typeof payload?.error === 'string' && payload.error) {
		return payload.error;
	}

	const text = await response.text().catch(() => '');
	return text || 'Cloudflare API request failed';
}

async function cloudflareRequest<T>(env: AppBindings, path: string, init: RequestInit): Promise<T> {
	const token = requireSecret(env.CLOUDFLARE_API_TOKEN, 'CLOUDFLARE_API_TOKEN');
	const response = await fetch(`https://api.cloudflare.com/client/v4${path}`, {
		...init,
		headers: {
			Authorization: `Bearer ${token}`,
			...init.headers,
		},
	});

	if (!response.ok) {
		throw httpError(
			response.status as 400 | 401 | 403 | 404 | 409 | 422 | 500 | 502,
			await getCloudflareErrorMessage(response),
		);
	}

	// DELETE responses — and occasionally a PUT with the empty-body success
	// shape — can come back as 204 No Content. Return undefined cast to T;
	// callers that don't care about the result (like deleteWorkerScript) pass
	// unknown.
	if (response.status === 204) {
		return undefined as T;
	}

	const text = await response.text();
	if (!text) {
		return undefined as T;
	}

	let payload: CloudflareEnvelope<T>;
	try {
		payload = JSON.parse(text) as CloudflareEnvelope<T>;
	} catch {
		throw httpError(502, `Cloudflare returned a non-JSON response: ${text.slice(0, 200)}`);
	}

	if (!payload.success) {
		throw httpError(502, payload.errors.map((error) => error.message).join('; ') || 'Cloudflare API request failed');
	}

	return payload.result;
}

function buildTunnelInstallCommand(token: string): string {
	return [
		'curl -L --output cloudflared.tgz https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64.tgz',
		'tar -xzf cloudflared.tgz',
		'sudo install ./cloudflared /usr/local/bin/cloudflared',
		`sudo cloudflared service install ${token}`,
		'sudo systemctl enable cloudflared',
		'sudo systemctl restart cloudflared',
	].join('\n');
}

interface ListTunnelEntry {
	id?: string;
	name?: string;
	deleted_at?: string | null;
}

export async function findExistingTunnelByName(env: AppBindings, name: string): Promise<string | undefined> {
	const search = encodeURIComponent(name);
	const tunnels = await cloudflareRequest<ListTunnelEntry[]>(
		env,
		`${getApiBasePath(env)}/cfd_tunnel?name=${search}&is_deleted=false&per_page=5`,
		{ method: 'GET' },
	);
	const match = tunnels.find((tunnel) => tunnel.name === name && !tunnel.deleted_at);
	return match?.id;
}

export async function createTunnel(env: AppBindings, name: string): Promise<{ tunnelId: string; token: string; installCommand: string }> {
	const tunnel = await cloudflareRequest<TunnelResponse>(env, `${getApiBasePath(env)}/cfd_tunnel`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify({ name, config_src: 'cloudflare' }),
	});

	const tunnelId = tunnel.id;
	if (!tunnelId) {
		throw httpError(502, 'Cloudflare did not return a tunnel ID');
	}

	const token = await cloudflareRequest<string>(env, `${getApiBasePath(env)}/cfd_tunnel/${tunnelId}/token`, {
		method: 'GET',
	});

	return {
		tunnelId,
		token,
		installCommand: buildTunnelInstallCommand(token),
	};
}

export async function listTunnelConnections(env: AppBindings, tunnelId: string): Promise<TunnelConnection[]> {
	return cloudflareRequest<TunnelConnection[]>(env, `${getApiBasePath(env)}/cfd_tunnel/${tunnelId}/connections`, {
		method: 'GET',
	});
}

export async function getTunnelToken(env: AppBindings, tunnelId: string): Promise<string> {
	return cloudflareRequest<string>(env, `${getApiBasePath(env)}/cfd_tunnel/${tunnelId}/token`, {
		method: 'GET',
	});
}

/**
 * Delete a cfd_tunnel on Cloudflare with `cascade=true`, which is the same
 * call the Cloudflare One dashboard makes on its Tunnels page. Cascade tells
 * Cloudflare to clean up dependents (active connectors, ingress, etc.) in
 * one call, so the DELETE succeeds even while cloudflared is still running
 * on the origin.
 */
export async function deleteTunnel(env: AppBindings, tunnelId: string): Promise<void> {
	await cloudflareRequest<unknown>(env, `${getApiBasePath(env)}/cfd_tunnel/${tunnelId}?cascade=true`, {
		method: 'DELETE',
	});
}

function buildVpcServiceRequest(input: CreateVpcServiceInput): Record<string, unknown> {
	if (!input.hostname && !input.ipv4 && !input.ipv6) {
		throw httpError(422, 'A VPC service needs either a hostname or an IP address');
	}

	const host: Record<string, unknown> = {
		hostname: input.hostname,
		ipv4: input.ipv4,
		ipv6: input.ipv6,
	};

	if (input.hostname) {
		host.resolver_network = { tunnel_id: input.tunnelId };
	} else {
		host.network = { tunnel_id: input.tunnelId };
	}

	return {
		name: input.name,
		type: 'http',
		host,
		http_port: input.httpPort,
		https_port: input.httpsPort,
	};
}

export async function createVpcService(env: AppBindings, input: CreateVpcServiceInput): Promise<VpcServiceResponse> {
	return cloudflareRequest<VpcServiceResponse>(env, `${getApiBasePath(env)}/connectivity/directory/services`, {
		method: 'POST',
		headers: { 'content-type': 'application/json' },
		body: JSON.stringify(buildVpcServiceRequest(input)),
	});
}

/**
 * Find an existing VPC service by exact name match, or return undefined. Used
 * by the auto-seed path to reconcile D1 with Cloudflare when a previous run
 * created the service but crashed before recording the D1 row.
 */
export async function findExistingVpcServiceByName(env: AppBindings, name: string): Promise<VpcServiceResponse | undefined> {
	const services = await cloudflareRequest<VpcServiceResponse[]>(
		env,
		`${getApiBasePath(env)}/connectivity/directory/services?per_page=200`,
		{ method: 'GET' },
	);
	return services.find((service) => service.name === name);
}

/**
 * Delete a Workers VPC Service by its Cloudflare `service_id`. Any tenant
 * Worker still holding a binding for this service will start getting runtime
 * errors from `binding.fetch()` — the expectation is the operator then either
 * redeploys the Worker without that binding or lets the auto-seed path
 * recreate the service on the next dashboard load.
 */
export async function deleteVpcService(env: AppBindings, serviceId: string): Promise<void> {
	await cloudflareRequest<unknown>(env, `${getApiBasePath(env)}/connectivity/directory/services/${serviceId}`, {
		method: 'DELETE',
	});
}

function toMultipartFormData(scriptContent: string, metadata: Record<string, unknown>): FormData {
	const formData = new FormData();
	formData.append('metadata', new Blob([JSON.stringify(metadata)], { type: 'application/json' }));
	formData.append('index.mjs', new Blob([scriptContent], { type: 'application/javascript+module' }), 'index.mjs');
	return formData;
}

export async function deployUserWorker(env: AppBindings, input: DeployUserWorkerInput): Promise<DeployWorkerResult> {
	return cloudflareRequest<DeployWorkerResult>(
		env,
		`/accounts/${requireSecret(env.CLOUDFLARE_ACCOUNT_ID, 'CLOUDFLARE_ACCOUNT_ID')}/workers/dispatch/namespaces/${input.namespace}/scripts/${input.scriptName}`,
		{
			method: 'PUT',
			body: toMultipartFormData(input.scriptContent, input.metadata),
		},
	);
}

/**
 * Delete a user Worker from a dispatch namespace. Cloudflare responds 204 on
 * success (no JSON envelope) — swallow the empty-body edge case in
 * cloudflareRequest by discarding the result type.
 */
export async function deleteWorkerScript(env: AppBindings, namespace: string, scriptName: string): Promise<void> {
	await cloudflareRequest<unknown>(
		env,
		`/accounts/${requireSecret(env.CLOUDFLARE_ACCOUNT_ID, 'CLOUDFLARE_ACCOUNT_ID')}/workers/dispatch/namespaces/${namespace}/scripts/${scriptName}`,
		{ method: 'DELETE' },
	);
}
