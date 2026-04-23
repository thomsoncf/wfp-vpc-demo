import { clsx } from 'clsx';

export function cn(...values: Array<string | false | null | undefined>): string {
	return clsx(values);
}

export function formatDate(timestamp: number | undefined): string {
	if (!timestamp) {
		return '—';
	}

	return new Date(timestamp).toLocaleString();
}
