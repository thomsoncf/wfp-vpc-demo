import { createMiddleware } from 'hono/factory';

import { httpError } from './http-error';

import type { AdminEnvironment, AppBindings } from '../types';

interface AccessJwtPayload {
	aud: string[];
	email: string;
	exp: number;
	iat: number;
	iss: string;
	sub: string;
	type: string;
}

interface AccessJwk extends JsonWebKey {
	kid?: string;
}

interface AccessCertsResponse {
	keys: AccessJwk[];
}

let cachedKeys: Map<string, CryptoKey> = new Map();
let cacheExpiry = 0;

function requireAccessBinding(value: string | undefined, key: string): string {
	if (!value) {
		throw httpError(500, `Missing required secret: ${key}`);
	}

	return value;
}

async function getPublicKeys(certsUrl: string): Promise<Map<string, CryptoKey>> {
	const now = Date.now();
	if (cachedKeys.size > 0 && now < cacheExpiry) {
		return cachedKeys;
	}

	const response = await fetch(certsUrl);
	if (!response.ok) {
		throw httpError(502, 'Failed to fetch Cloudflare Access public keys');
	}

	const data = (await response.json()) as AccessCertsResponse;
	const keys = new Map<string, CryptoKey>();

	for (const jwk of data.keys) {
		if (!jwk.kid) {
			continue;
		}

		const key = await crypto.subtle.importKey('jwk', jwk, { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' }, false, ['verify']);
		keys.set(jwk.kid, key);
	}

	cachedKeys = keys;
	cacheExpiry = now + 5 * 60 * 1000;

	return keys;
}

function decodeJwtPart<T>(value: string): T {
	const base64 = value.replaceAll('-', '+').replaceAll('_', '/');
	return JSON.parse(atob(base64)) as T;
}

async function verifyAccessJwt(token: string, env: AppBindings): Promise<AccessJwtPayload> {
	const parts = token.split('.');
	if (parts.length !== 3) {
		throw httpError(401, 'Malformed Cloudflare Access token');
	}

	const header = decodeJwtPart<{ kid: string }>(parts[0]);
	const payload = decodeJwtPart<AccessJwtPayload>(parts[1]);
	const expectedAudience = requireAccessBinding(env.ACCESS_AUD, 'ACCESS_AUD');

	if (!payload.aud.includes(expectedAudience)) {
		throw httpError(401, 'Invalid Cloudflare Access audience');
	}

	if (payload.exp < Math.floor(Date.now() / 1000)) {
		throw httpError(401, 'Cloudflare Access token has expired');
	}

	const certsUrl = `https://${requireAccessBinding(env.ACCESS_TEAM_DOMAIN, 'ACCESS_TEAM_DOMAIN')}/cdn-cgi/access/certs`;
	let keys = await getPublicKeys(certsUrl);
	let key = keys.get(header.kid);
	if (!key) {
		cacheExpiry = 0;
		keys = await getPublicKeys(certsUrl);
		key = keys.get(header.kid);
	}

	if (!key) {
		throw httpError(401, 'Unknown signing key');
	}

	const signedContent = new TextEncoder().encode(`${parts[0]}.${parts[1]}`);
	const signature = Uint8Array.from(atob(parts[2].replaceAll('-', '+').replaceAll('_', '/')), (character) => character.codePointAt(0) ?? 0);
	const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', key, signature, signedContent);

	if (!valid) {
		throw httpError(401, 'Invalid Cloudflare Access signature');
	}

	return payload;
}

export const accessAuth = createMiddleware<AdminEnvironment>(async (c, next) => {
	if (String(c.env.ACCESS_PROTECTION_ENABLED) !== 'true') {
		c.set('actor', 'access-disabled@localhost');
		await next();
		return;
	}

	const token = c.req.header('Cf-Access-Jwt-Assertion');
	if (!token) {
		throw httpError(401, 'Missing Cloudflare Access token');
	}

	const payload = await verifyAccessJwt(token, c.env);
	c.set('actor', payload.email);
	await next();
});
