import type { OrgBrand } from '@/lib/org-branding';

interface VpcServiceDiagramProperties {
	brand: OrgBrand;
	organizationName: string;
}

/**
 * Shows how a Workers VPC Service sits between the User Worker binding and
 * the private backend behind a tunnel. Emphasizes that the VPC service is not
 * publicly reachable — only a Worker with a matching vpc_service binding can
 * talk to it.
 */
export function VpcServiceDiagram({ brand, organizationName }: VpcServiceDiagramProperties) {
	return (
		<div className="overflow-x-auto rounded-xl border border-kumo-fill bg-[#FFFBF5]">
			<svg
				viewBox="0 0 1080 310"
				width="100%"
				className="block"
				role="img"
				aria-label={`Workers VPC Service path for ${organizationName}`}
			>
				<defs>
					<pattern id="vpc-diagram-dots" x="0" y="0" width="16" height="16" patternUnits="userSpaceOnUse">
						<circle cx="2" cy="2" r="0.75" fill="#EBD5C1" />
					</pattern>
					<filter id="vpc-diagram-shadow" x="-5%" y="-5%" width="110%" height="115%">
						<feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#521000" floodOpacity="0.04" />
						<feDropShadow dx="0" dy="6" stdDeviation="10" floodColor="#521000" floodOpacity="0.025" />
					</filter>
					<marker id="vpc-diagram-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
						<path d="M0,0 L10,5 L0,10 Z" fill="#FF4801" />
					</marker>
					<marker id="vpc-diagram-block" viewBox="0 0 12 12" refX="6" refY="6" markerWidth="12" markerHeight="12" orient="auto">
						<circle cx="6" cy="6" r="5" fill="#FFFBF5" stroke="#C43B1A" strokeWidth="1.5" />
						<line x1="3" y1="3" x2="9" y2="9" stroke="#C43B1A" strokeWidth="1.5" />
					</marker>
				</defs>

				<rect width="1080" height="310" fill="#FFFBF5" />
				<rect width="1080" height="310" fill="url(#vpc-diagram-dots)" opacity="0.7" />

				<text x="40" y="36" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="11" fontWeight="600" letterSpacing="0.8" fill="#521000" fillOpacity="0.5">
					WHAT A VPC SERVICE IS
				</text>
				<text x="40" y="58" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="14" fill="#521000" fillOpacity="0.75">
					A pinned host:port + tunnel reference. Not publicly reachable. Only a User Worker with the matching
				</text>
				<text x="40" y="76" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="14" fill="#521000" fillOpacity="0.75">
					vpc_service binding can call it.
				</text>

				{/* User Worker */}
				<g transform="translate(40, 140)" filter="url(#vpc-diagram-shadow)">
					<rect width="220" height="150" rx="14" fill="#FFFDFB" stroke="#EBD5C1" />
					<rect x="0" y="16" width="4" height="120" rx="2" fill={brand.color} />
					<text x="20" y="32" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="11" fontWeight="600" letterSpacing="0.8" fill="#521000" fillOpacity="0.5">
						USER WORKER
					</text>
					<text x="20" y="56" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="16" fontWeight="500" fill="#521000">
						{organizationName}
					</text>
					<rect x="20" y="78" width="180" height="26" rx="5" fill="#FFE8DC" stroke="#F5D3BE" />
					<text x="32" y="96" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="12" fill="#521000">
						env.SAMPLE_API.fetch()
					</text>
					<text x="20" y="124" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="11" fill="#521000" fillOpacity="0.7">
						Uses the binding — the only
					</text>
					<text x="20" y="140" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="11" fill="#521000" fillOpacity="0.7">
						way in to the private API.
					</text>
				</g>

				{/* VPC Service box */}
				<g transform="translate(310, 140)" filter="url(#vpc-diagram-shadow)">
					<rect width="220" height="150" rx="14" fill="#FFFDFB" stroke="#EBD5C1" />
					<rect x="0" y="16" width="4" height="120" rx="2" fill="#FF4801" />
					<text x="20" y="32" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="11" fontWeight="600" letterSpacing="0.8" fill="#521000" fillOpacity="0.5">
						WORKERS VPC SERVICE
					</text>
					<text x="20" y="56" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="16" fontWeight="500" fill="#521000">
						name + host:port
					</text>
					<rect x="20" y="78" width="180" height="26" rx="5" fill="#FFFBF5" stroke="#EBD5C1" />
					<text x="32" y="96" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="12" fill="#521000">
						via cfd_tunnel &lt;id&gt;
					</text>
					<text x="20" y="124" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="11" fill="#521000" fillOpacity="0.7">
						Cloudflare-managed. No
					</text>
					<text x="20" y="140" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="11" fill="#521000" fillOpacity="0.7">
						public route to this service.
					</text>
				</g>

				{/* Cloudflare Tunnel */}
				<g transform="translate(580, 140)" filter="url(#vpc-diagram-shadow)">
					<rect width="220" height="150" rx="14" fill="#FFFDFB" stroke="#EBD5C1" />
					<rect x="0" y="16" width="4" height="120" rx="2" fill="#FF4801" />
					<text x="20" y="32" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="11" fontWeight="600" letterSpacing="0.8" fill="#521000" fillOpacity="0.5">
						CLOUDFLARE TUNNEL
					</text>
					<text x="20" y="56" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="16" fontWeight="500" fill="#521000">
						cfd_tunnel
					</text>
					<text x="20" y="82" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="12" fill="#521000" fillOpacity="0.7">
						cloudflared on the origin dials
					</text>
					<text x="20" y="100" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="12" fill="#521000" fillOpacity="0.7">
						out; no inbound ports.
					</text>
				</g>

				{/* Private API */}
				<g transform="translate(850, 140)" filter="url(#vpc-diagram-shadow)">
					<rect width="200" height="150" rx="14" fill="#FFFDFB" stroke="#EBD5C1" />
					<rect x="0" y="16" width="4" height="120" rx="2" fill={brand.color} />
					<text x="20" y="32" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="11" fontWeight="600" letterSpacing="0.8" fill="#521000" fillOpacity="0.5">
						PRIVATE API
					</text>
					<text x="20" y="56" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="16" fontWeight="500" fill="#521000">
						your backend
					</text>
					<rect x="20" y="78" width="160" height="26" rx="5" fill="#FFE8DC" stroke="#F5D3BE" />
					<text x="32" y="96" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="12" fill="#521000">
						127.0.0.1:8080
					</text>
					<text x="20" y="124" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="11" fill="#521000" fillOpacity="0.7">
						Listens only on localhost.
					</text>
				</g>

				{/* Arrows */}
				<line x1="264" y1="215" x2="306" y2="215" stroke="#FF4801" strokeWidth="2" markerEnd="url(#vpc-diagram-arrow)" />
				<line x1="534" y1="215" x2="576" y2="215" stroke="#FF4801" strokeWidth="2" markerEnd="url(#vpc-diagram-arrow)" />
				<line x1="804" y1="215" x2="846" y2="215" stroke="#FF4801" strokeWidth="2" markerEnd="url(#vpc-diagram-arrow)" />
			</svg>
		</div>
	);
}
