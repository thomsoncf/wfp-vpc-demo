/**
 * Per-org visual identity. Deliberately a fixed map (not stored in D1) so a
 * given tenant always looks the same across page loads and screenshots.
 *
 * Colors are pulled from the Cloudflare Workers design system product
 * categories so each tenant feels distinct but on-brand:
 *   - ACME       → compute blue (#0A95FF)
 *   - Worldwide  → storage magenta (#EE0DDB)
 *   - default    → Cloudflare orange (#FF4801)
 */

export interface OrgBrand {
	color: string;
	tint: string;
	strong: string;
	label: string;
}

const BRANDS: Record<string, OrgBrand> = {
	acme: {
		color: '#0A95FF',
		tint: 'rgba(10, 149, 255, 0.08)',
		strong: 'rgba(10, 149, 255, 0.2)',
		label: 'ACME',
	},
	worldwide: {
		color: '#EE0DDB',
		tint: 'rgba(238, 13, 219, 0.08)',
		strong: 'rgba(238, 13, 219, 0.2)',
		label: 'WW',
	},
};

const DEFAULT_BRAND: OrgBrand = {
	color: '#FF4801',
	tint: 'rgba(255, 72, 1, 0.08)',
	strong: 'rgba(255, 72, 1, 0.2)',
	label: '•',
};

export function getOrgBrand(organizationId: string | undefined | null): OrgBrand {
	if (!organizationId) return DEFAULT_BRAND;
	return BRANDS[organizationId] ?? {
		...DEFAULT_BRAND,
		label: organizationId.slice(0, 2).toUpperCase(),
	};
}
