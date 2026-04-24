
function formatIssue(issue: unknown): string | undefined {
	if (!issue || typeof issue !== 'object') {
		return undefined;
	}

	const path = Array.isArray((issue as { path?: unknown }).path)
		? ((issue as { path: Array<string | number> }).path.join('.'))
		: '';
	const message = typeof (issue as { message?: unknown }).message === 'string'
		? (issue as { message: string }).message
		: undefined;

	if (!message) {
		return undefined;
	}

	return path ? `${path}: ${message}` : message;
}

function getErrorMessage(payload: unknown): string | undefined {
	if (typeof payload === 'string') {
		return payload;
	}

	if (!payload || typeof payload !== 'object') {
		return undefined;
	}

	const { error, errors, message, issues } = payload as {
		error?: unknown;
		errors?: unknown;
		message?: unknown;
		issues?: unknown;
	};

	if (Array.isArray(issues)) {
		const issueMessage = issues.map(formatIssue).filter(Boolean).join(', ');
		if (issueMessage) {
			return issueMessage;
		}
	}

	if (Array.isArray(errors)) {
		const errorMessage = errors.map(getErrorMessage).filter(Boolean).join(', ');
		if (errorMessage) {
			return errorMessage;
		}
	}

	if (typeof message === 'string') {
		return message;
	}

	if (error) {
		return getErrorMessage(error);
	}

	return undefined;
}

export class HttpError extends Error {
	readonly status: number;
	readonly statusText: string;
	readonly url: string;
	readonly bodySnippet: string;
	readonly method: string;

	constructor(
		response: Response,
		body: string,
		parsedMessage: string | undefined,
		method: string,
	) {
		const snippet = body.length > 400 ? body.slice(0, 400) + '\u2026' : body;
		const message = parsedMessage
			? `${String(response.status)} ${response.statusText || ''} on ${method} ${response.url} \u2014 ${parsedMessage}`
			: `${String(response.status)} ${response.statusText || ''} on ${method} ${response.url}${snippet ? ` \u2014 ${snippet}` : ''}`;
		super(message.trim());
		this.name = 'HttpError';
		this.status = response.status;
		this.statusText = response.statusText;
		this.url = response.url;
		this.bodySnippet = snippet;
		this.method = method;
	}
}

export async function readJson<T>(response: Response, method: string): Promise<T> {
	if (!response.ok) {
		const text = await response.clone().text().catch(() => '');
		let parsed: unknown;
		try {
			parsed = text ? JSON.parse(text) : undefined;
		} catch {
			parsed = undefined;
		}
		const parsedMessage = parsed ? getErrorMessage(parsed) : undefined;
		throw new HttpError(response, text, parsedMessage, method);
	}

	return (await response.json()) as T;
}

export async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
	const method = (init?.method ?? 'GET').toUpperCase();
	let response: Response;
	try {
		response = await fetch(path, init);
	} catch (error) {
		const cause = error instanceof Error ? error.message : String(error);
		throw new Error(`Network error on ${method} ${path}: ${cause}`);
	}
	return readJson<T>(response, method);
}
