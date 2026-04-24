import { Link } from 'react-router';

import { useAdminOutletContext } from '@/lib/admin-outlet';
import { getOrgBrand } from '@/lib/org-branding';

interface NextStepProperties {
	/** Route pathname — e.g. "/app/services". Will be decorated with ?org=… automatically. */
	to: string;
	/** Short label for what the next step represents, e.g. "VPC Services". */
	label: string;
	/** Optional helper text above the button, e.g. "Now register a VPC service for this tunnel." */
	hint?: string;
}

/**
 * Demo-flow navigation footer. Rendered at the very bottom of the Tunnels,
 * VPC Services, and User Workers pages so an operator can walk the demo
 * start-to-finish without hunting for the next panel in the side nav.
 *
 * Generous top padding intentionally — this is the visual "end of page" and
 * should feel like a chapter break, not more content.
 */
export function NextStep({ to, label, hint }: NextStepProperties) {
	const { selectedOrganizationId, withOrganization } = useAdminOutletContext();
	const brand = getOrgBrand(selectedOrganizationId);

	return (
		<div className="flex flex-col items-end gap-3 pt-16 pb-8">
			{hint ? (
				<p className="max-w-md text-right text-sm text-kumo-subtle">{hint}</p>
			) : null}
			<Link
				to={withOrganization(to)}
				className="inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-medium text-white shadow-sm transition-colors hover:opacity-95"
				style={{ backgroundColor: brand.color }}
			>
				Next: {label}
				<span aria-hidden>&rarr;</span>
			</Link>
		</div>
	);
}
