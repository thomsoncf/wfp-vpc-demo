import { Button } from '@cloudflare/kumo';
import { useState } from 'react';

interface CopyButtonProperties {
	/** Text to copy to the clipboard. */
	text: string;
	/** Button label before the copy happens. */
	label?: string;
	/** Label to show briefly after a successful copy. */
	copiedLabel?: string;
	/** Variant passed through to Kumo's Button component. */
	variant?: 'primary' | 'secondary' | 'ghost' | 'outline';
	size?: 'xs' | 'sm' | 'base' | 'lg';
}

/**
 * Small "Copy to clipboard" button. Uses the modern async clipboard API on
 * secure contexts and falls back to a one-shot textarea selection for
 * environments where the API is unavailable (a few sandboxes still don't
 * grant clipboard permission).
 */
export function CopyButton({ text, label = 'Copy', copiedLabel = 'Copied!', variant = 'secondary', size = 'sm' }: CopyButtonProperties) {
	const [copied, setCopied] = useState(false);

	async function handleCopy() {
		let ok = false;
		try {
			if (typeof navigator !== 'undefined' && navigator.clipboard?.writeText) {
				await navigator.clipboard.writeText(text);
				ok = true;
			}
		} catch {
			ok = false;
		}

		if (!ok && typeof document !== 'undefined') {
			// Fallback: hidden textarea + execCommand('copy'). Works inside
			// iframes where navigator.clipboard is blocked.
			const textarea = document.createElement('textarea');
			textarea.value = text;
			textarea.setAttribute('readonly', '');
			textarea.style.position = 'absolute';
			textarea.style.left = '-9999px';
			document.body.appendChild(textarea);
			textarea.select();
			try {
				ok = document.execCommand('copy');
			} catch {
				ok = false;
			}
			document.body.removeChild(textarea);
		}

		if (ok) {
			setCopied(true);
			setTimeout(() => setCopied(false), 1500);
		}
	}

	return (
		<Button type="button" variant={variant} size={size} onClick={handleCopy}>
			{copied ? copiedLabel : label}
		</Button>
	);
}
