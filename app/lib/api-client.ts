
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

export async function readJson<T>(response: Response): Promise<T> {
	if (!response.ok) {
		const payload = await response.clone().json().catch(() => undefined);
		const fallbackText = await response.text().catch(() => '');
		throw new Error((getErrorMessage(payload) ?? fallbackText) || 'Request failed');
	}

	return (await response.json()) as T;
}

export async function fetchJson<T>(path: string, init?: RequestInit): Promise<T> {
	const response = await fetch(path, init);
	return readJson<T>(response);
}
