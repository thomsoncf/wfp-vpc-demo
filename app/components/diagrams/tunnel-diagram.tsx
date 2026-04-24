import type { OrgBrand } from '@/lib/org-branding';

interface TunnelDiagramProperties {
	brand: OrgBrand;
	organizationName: string;
}

/**
 * Inline SVG that visualizes a Cloudflare Tunnel from the user's perspective:
 *   Private origin (running cloudflared)  →  Cloudflare Edge
 *
 * Same design language as docs/architecture.svg (warm cream canvas, dot
 * pattern, orange arrows, rounded cards, single brand accent stripe per card).
 */
export function TunnelDiagram({ brand, organizationName }: TunnelDiagramProperties) {
	return (
		<div className="overflow-x-auto rounded-xl border border-kumo-fill bg-[#FFFBF5]">
			<svg
				viewBox="0 0 760 340"
				width="100%"
				className="block"
				role="img"
				aria-label={`Cloudflare Tunnel data path for ${organizationName}`}
			>
				<defs>
					<pattern id="tunnel-diagram-dots" x="0" y="0" width="16" height="16" patternUnits="userSpaceOnUse">
						<circle cx="2" cy="2" r="0.75" fill="#EBD5C1" />
					</pattern>
					<filter id="tunnel-diagram-shadow" x="-5%" y="-5%" width="110%" height="115%">
						<feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#521000" floodOpacity="0.04" />
						<feDropShadow dx="0" dy="6" stdDeviation="10" floodColor="#521000" floodOpacity="0.025" />
					</filter>
					<marker id="tunnel-diagram-arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse">
						<path d="M0,0 L10,5 L0,10 Z" fill="#FF4801" />
					</marker>
				</defs>

				<rect width="760" height="340" fill="#FFFBF5" />
				<rect width="760" height="340" fill="url(#tunnel-diagram-dots)" opacity="0.7" />

				<g fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fill="#521000">
					<text x="40" y="36" fontSize="11" fontWeight="600" letterSpacing="0.8" fillOpacity="0.5">
						HOW A CLOUDFLARE TUNNEL WORKS
					</text>
					<text x="40" y="58" fontSize="14" fillOpacity="0.75">
						Outbound-only from origin to edge. No public IP on the origin. One tunnel per tenant.
					</text>
				</g>

				{/* Private origin card — now includes cloudflared inside */}
				<g transform="translate(40, 110)" filter="url(#tunnel-diagram-shadow)">
					<rect width="340" height="190" rx="14" fill="#FFFDFB" stroke="#EBD5C1" />
					<rect x="0" y="16" width="4" height="160" rx="2" fill={brand.color} />
					<text x="20" y="32" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="11" fontWeight="600" letterSpacing="0.8" fill="#521000" fillOpacity="0.5">
						PRIVATE ORIGIN
					</text>
					<text x="20" y="56" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="16" fontWeight="500" fill="#521000">
						{organizationName} VM / laptop
					</text>

					{/* Private API box */}
					<rect x="20" y="76" width="300" height="44" rx="8" fill="#FFE8DC" stroke="#F5D3BE" />
					<text x="32" y="96" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="13" fontWeight="500" fill="#521000">
						private API (no public IP)
					</text>
					<text x="32" y="112" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="11" fill="#521000" fillOpacity="0.7">
						listens on 127.0.0.1 only
					</text>

					{/* cloudflared box */}
					<rect x="20" y="130" width="300" height="44" rx="8" fill="#FFFBF5" stroke="#EBD5C1" />
					<text x="32" y="150" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="13" fontWeight="500" fill="#521000">
						cloudflared
					</text>
					<text x="32" y="166" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace" fontSize="11" fill="#521000" fillOpacity="0.7">
						dials out to Cloudflare
					</text>
				</g>

				{/* Cloudflare Edge card */}
				<g transform="translate(470, 130)" filter="url(#tunnel-diagram-shadow)">
					<rect width="250" height="150" rx="14" fill="#FFFDFB" stroke="#EBD5C1" />
					<rect x="0" y="16" width="4" height="120" rx="2" fill="#FF4801" />
					<text x="20" y="32" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="11" fontWeight="600" letterSpacing="0.8" fill="#521000" fillOpacity="0.5">
						CLOUDFLARE EDGE
					</text>
					<text x="20" y="56" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="16" fontWeight="500" fill="#521000">
						cfd_tunnel
					</text>
					<text x="20" y="82" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="12" fill="#521000" fillOpacity="0.7">
						Terminates the tunnel and
					</text>
					<text x="20" y="100" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="12" fill="#521000" fillOpacity="0.7">
						exposes it to Workers VPC.
					</text>
				</g>

				{/* cloudflared (inside origin box) → Edge arrow */}
				<line x1="384" y1="205" x2="466" y2="205" stroke="#FF4801" strokeWidth="2" markerEnd="url(#tunnel-diagram-arrow)" />

				<text x="384" y="320" fontFamily="-apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif" fontSize="12" textAnchor="middle" fill="#521000" fillOpacity="0.6">
					Traffic is outbound-only from the origin. The origin never accepts an inbound connection from the Internet.
				</text>
			</svg>
		</div>
	);
}
