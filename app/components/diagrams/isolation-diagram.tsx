import type { OrgBrand } from '@/lib/org-branding';

interface IsolationDiagramProperties {
	/** Brand palette for the *selected* tenant (the only Worker rendered). */
	brand: OrgBrand;
	/** Display name of the selected tenant, e.g. "ACME Corp". */
	organizationName: string;
	/** Slug of the selected tenant, used in the script name under the card. */
	organizationId: string;
	/** Binding name the selected tenant *has* (allowed path). */
	ownBindingName: string;
	/** Binding name the selected tenant is *missing* (blocked path). */
	otherBindingName: string;
	/** Display name of the other tenant, shown on the blocked API card. */
	otherOrganizationName: string;
}

/**
 * Per-tenant isolation diagram. Shows the selected tenant's Worker on the
 * left with two outbound arrows:
 *
 *   - Green arrow to the tenant's own private API (allowed — binding exists)
 *   - Red blocked arrow to the other tenant's private API (blocked — binding
 *     is not in env)
 *
 * Deliberately does not render the other tenant's Worker at all. When the
 * operator switches orgs in the sidebar, the whole diagram swaps to show only
 * their Worker's perspective.
 */
export function IsolationDiagram({
	brand,
	organizationName,
	organizationId,
	ownBindingName,
	otherBindingName,
	otherOrganizationName,
}: IsolationDiagramProperties) {
	const crossTenantColor = organizationId === 'acme' ? '#EE0DDB' : '#0A95FF';
	return (
		<div className="overflow-x-auto rounded-xl border border-kumo-fill bg-[#FFFBF5]">
			<svg
				viewBox="0 0 1080 360"
				width="100%"
				className="block"
				role="img"
				aria-label={`Isolation diagram: ${organizationName}'s Worker cannot reach ${otherOrganizationName}'s API`}
			>
				<defs>
					<pattern id="isolation-diagram-dots" x="0" y="0" width="16" height="16" patternUnits="userSpaceOnUse">
						<circle cx="2" cy="2" r="0.75" fill="#EBD5C1" />
					</pattern>
					<filter id="isolation-diagram-shadow" x="-5%" y="-5%" width="110%" height="115%">
						<feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#521000" floodOpacity="0.04" />
						<feDropShadow dx="0" dy="6" stdDeviation="10" floodColor="#521000" floodOpacity="0.025" />
					</filter>
					<marker id="isolation-diagram-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
						<path d="M0,0 L10,5 L0,10 Z" fill="#22A06B" />
					</marker>
					<marker id="isolation-diagram-cross" viewBox="0 0 14 14" refX="7" refY="7" markerWidth="14" markerHeight="14" orient="auto">
						<circle cx="7" cy="7" r="6" fill="#FFFBF5" stroke="#C43B1A" strokeWidth="1.5" />
						<line x1="4" y1="4" x2="10" y2="10" stroke="#C43B1A" strokeWidth="1.8" />
						<line x1="10" y1="4" x2="4" y2="10" stroke="#C43B1A" strokeWidth="1.8" />
					</marker>
				</defs>

				<rect width="1080" height="360" fill="#FFFBF5" />
				<rect width="1080" height="360" fill="url(#isolation-diagram-dots)" opacity="0.7" />

				<text x="40" y="36" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="11" fontWeight="600" letterSpacing="0.8" fill="#521000" fillOpacity="0.5">
					WHAT THIS PROOF SHOWS
				</text>
				<text x="40" y="58" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="14" fill="#521000" fillOpacity="0.75">
					{organizationName}&rsquo;s Worker reaches {organizationName}&rsquo;s API through its vpc_service binding. A call to
				</text>
				<text x="40" y="76" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="14" fill="#521000" fillOpacity="0.75">
					{otherOrganizationName}&rsquo;s API fails inside the Worker — the binding simply isn&rsquo;t in env.
				</text>

				{/* Tenant Worker */}
				<g transform="translate(60, 130)" filter="url(#isolation-diagram-shadow)">
					<rect width="340" height="200" rx="14" fill="#FFFDFB" stroke="#EBD5C1" />
					<rect x="0" y="16" width="4" height="170" rx="2" fill={brand.color} />
					<text x="20" y="32" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="11" fontWeight="600" letterSpacing="0.8" fill="#521000" fillOpacity="0.5">
						TENANT WORKER · {organizationName.toUpperCase()}
					</text>
					<text x="20" y="56" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="16" fontWeight="500" fill="#521000">
						{organizationId}-default
					</text>

					<text x="20" y="84" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="11" fontWeight="600" letterSpacing="0.6" fill="#521000" fillOpacity="0.5">
						ENV
					</text>
					<rect x="20" y="92" width="300" height="26" rx="5" fill="#FFE8DC" stroke="#F5D3BE" />
					<text x="32" y="110" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="12" fill="#521000">
						env.{ownBindingName} ✓
					</text>
					<rect x="20" y="124" width="300" height="26" rx="5" fill="#FFFBF5" stroke="#EBD5C1" />
					<text x="32" y="142" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="12" fill="#521000" fillOpacity="0.5">
						env.{otherBindingName}  — does not exist
					</text>

					<text x="20" y="174" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="11" fill="#521000" fillOpacity="0.6">
						The Worker can only call bindings listed above.
					</text>
				</g>

				{/* Allowed: own API */}
				<g transform="translate(740, 90)" filter="url(#isolation-diagram-shadow)">
					<rect width="300" height="110" rx="14" fill="#FFFDFB" stroke="#EBD5C1" />
					<rect x="0" y="16" width="4" height="80" rx="2" fill={brand.color} />
					<text x="20" y="32" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="11" fontWeight="600" letterSpacing="0.8" fill="#521000" fillOpacity="0.5">
						{organizationName.toUpperCase()} PRIVATE API
					</text>
					<text x="20" y="56" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="16" fontWeight="500" fill="#521000">
						via env.{ownBindingName}
					</text>
					<text x="20" y="82" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="12" fill="#521000" fillOpacity="0.7">
						Answered by the tenant&rsquo;s VM behind {organizationId}-primary tunnel.
					</text>
				</g>

				{/* Blocked: other tenant's API */}
				<g transform="translate(740, 250)" filter="url(#isolation-diagram-shadow)">
					<rect width="300" height="110" rx="14" fill="#FFFDFB" stroke="#EBD5C1" />
					<rect x="0" y="16" width="4" height="80" rx="2" fill={crossTenantColor} />
					<text x="20" y="32" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="11" fontWeight="600" letterSpacing="0.8" fill="#521000" fillOpacity="0.5">
						{otherOrganizationName.toUpperCase()} PRIVATE API
					</text>
					<text x="20" y="56" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="16" fontWeight="500" fill="#521000">
						would need env.{otherBindingName}
					</text>
					<text x="20" y="82" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="12" fill="#521000" fillOpacity="0.7">
						Not in this Worker&rsquo;s env at deploy time.
					</text>
				</g>

				{/* Allowed arrow: own API */}
				<line
					x1="406"
					y1="180"
					x2="734"
					y2="145"
					stroke="#22A06B"
					strokeWidth="2"
					markerEnd="url(#isolation-diagram-arrow)"
				/>
				<text x="570" y="162" textAnchor="middle" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="11" fill="#198754" fillOpacity="0.85">
					env.{ownBindingName}.fetch() &rarr; 200
				</text>

				{/* Blocked arrow: other tenant's API */}
				<path
					d="M 406 250 C 540 260, 620 290, 734 305"
					fill="none"
					stroke="#C43B1A"
					strokeWidth="1.6"
					strokeDasharray="5 4"
					markerEnd="url(#isolation-diagram-cross)"
				/>
				<text x="570" y="294" textAnchor="middle" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="11" fill="#C43B1A" fillOpacity="0.85">
					env.{otherBindingName}.fetch() &rarr; undefined
				</text>
			</svg>
		</div>
	);
}
