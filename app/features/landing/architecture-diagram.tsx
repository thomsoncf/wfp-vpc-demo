import { useNavigate } from 'react-router';
import type { KeyboardEvent, ReactNode } from 'react';

import { getOrgBrand } from '@/lib/org-branding';

/**
 * Public URL of the dispatcher Worker. Used to turn the tenant-worker boxes
 * in the diagram into click-through links that open the deployed Worker in a
 * new tab. Keeping this as a module constant (rather than threading it
 * through props) because the landing page is the only place that renders
 * the diagram and the URL is stable per environment.
 */
const DISPATCHER_URL = 'https://wfp-vpc-demo-dispatcher.demoflair.workers.dev';

/**
 * Animated architecture diagram for the WFP-VPC demo landing page.
 *
 * The layout is pure SVG so arrows, boxes, and motion-paths share a
 * coordinate space. It mirrors `docs/architecture.svg` but is simplified
 * for a landing-page context: the ACME and Worldwide tenant VMs (and the
 * admin worker) are clickable entry points that log the visitor in as
 * that org.
 *
 * Animation is done with `<animateMotion>` pulses on the data-plane
 * arrows (client → dispatcher → tenant worker → tunnel → VM). The dashed
 * control-plane lines from the admin worker are intentionally static so
 * they read as "orchestration, not traffic".
 */
export function ArchitectureDiagram() {
	const navigate = useNavigate();
	const acmeBrand = getOrgBrand('acme');
	const worldwideBrand = getOrgBrand('worldwide');

	function enterOrg(organizationId: 'acme' | 'worldwide') {
		navigate(`/app?org=${organizationId}`);
	}

	return (
		<div className="relative w-full">
			<svg
				viewBox="0 0 1400 880"
				role="img"
				aria-labelledby="diagram-title diagram-desc"
				className="h-auto w-full"
				preserveAspectRatio="xMidYMid meet"
			>
				<title id="diagram-title">WFP-VPC Demo architecture</title>
				<desc id="diagram-desc">
					A public client calls the wfp-vpc-demo-dispatcher Worker, which routes
					into two isolated tenant Workers in a shared dispatch namespace. Each
					tenant Worker has a single VPC Service binding to a Cloudflare Tunnel
					that terminates at a different VM running a FastAPI backend. The
					wfp-vpc-demo-admin Worker, backed by D1, orchestrates the whole graph.
					Click the ACME Corp or Worldwide Corp VM to enter the admin UI as that
					tenant.
				</desc>

				<defs>
					{/* Dot pattern — signature motif from the CF Workers design system */}
					<pattern id="dots" x="0" y="0" width="16" height="16" patternUnits="userSpaceOnUse">
						<circle cx="2" cy="2" r="0.75" fill="var(--color-kumo-fill)" />
					</pattern>

					<filter id="card-shadow" x="-5%" y="-5%" width="110%" height="115%">
						<feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#521000" floodOpacity="0.05" />
						<feDropShadow dx="0" dy="6" stdDeviation="10" floodColor="#521000" floodOpacity="0.03" />
					</filter>

					<filter id="pulse-glow" x="-50%" y="-50%" width="200%" height="200%">
						<feGaussianBlur stdDeviation="2.5" result="blur" />
						<feMerge>
							<feMergeNode in="blur" />
							<feMergeNode in="SourceGraphic" />
						</feMerge>
					</filter>

					<marker id="arrow-solid" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
						<path d="M0,0 L10,5 L0,10 Z" fill="#FF4801" />
					</marker>
					<marker id="arrow-ctrl" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse">
						<path d="M0,0 L10,5 L0,10 Z" fill="#521000" fillOpacity="0.45" />
					</marker>

					{/* Motion-paths for the pulses. These match the visible arrows below. */}
					<path id="mp-client-dispatcher" d="M 300 150 L 500 150" />
					<path id="mp-dispatcher-acme" d="M 600 220 C 600 280, 400 320, 380 380" />
					<path id="mp-dispatcher-ww" d="M 740 220 C 740 280, 940 320, 960 380" />
					<path id="mp-acme-tunnel" d="M 380 490 L 380 600" />
					<path id="mp-ww-tunnel" d="M 960 490 L 960 600" />
					<path id="mp-acme-vm" d="M 380 680 L 380 740" />
					<path id="mp-ww-vm" d="M 960 680 L 960 740" />
				</defs>

				{/* Subtle dot texture across the canvas (Workers-ish feel). */}
				<rect width="1400" height="880" fill="url(#dots)" opacity="0.55" />

				{/* ========== CLIENT ========== */}
				<g>
					<rect
						x="100" y="120" width="200" height="64" rx="32"
						className="fill-[var(--color-kumo-elevated)]"
						stroke="var(--color-kumo-fill)" filter="url(#card-shadow)"
					/>
					<circle cx="138" cy="152" r="12" fill="var(--color-kumo-tint)" stroke="var(--color-kumo-fill)" />
					<path
						d="M132 156 a6 6 0 1 1 12 0 M133 150 a5 5 0 1 1 10 0 a5 5 0 1 1 -10 0"
						stroke="#FF4801" strokeWidth="1.3" fill="none" strokeLinecap="round"
					/>
					<text x="162" y="158" className="fill-[var(--color-kumo-default)]" fontSize="15" fontWeight="500">
						User
					</text>
				</g>

				{/* ========== DISPATCHER ========== */}
				<g>
					<rect
						x="500" y="108" width="340" height="112" rx="14"
						className="fill-[var(--color-kumo-elevated)]"
						stroke="var(--color-kumo-fill)" filter="url(#card-shadow)"
					/>
					{/* Corner tick marks, echoing the README SVG */}
					{renderCornerTicks(500, 108, 340, 112)}
					{/* Left accent stripe — Cloudflare orange, because the dispatcher
					    is tenant-agnostic. Blue belongs to ACME in this demo and
					    implies the card is ACME's, which it isn't. */}
					<rect x="500" y="124" width="4" height="80" rx="2" fill="#FF4801" />
					<text x="522" y="140" fontSize="11" fontWeight="600" letterSpacing="0.8" className="fill-[var(--color-kumo-subtle)]">
						CLOUDFLARE EDGE · WORKER
					</text>
					<text x="522" y="168" fontSize="19" fontWeight="500" className="fill-[var(--color-kumo-default)]">
						wfp-vpc-demo-dispatcher
					</text>
					<text x="522" y="192" fontSize="13" className="fill-[var(--color-kumo-subtle)]">
						splits /&lt;tenant&gt;/… then dispatches
					</text>
				</g>

				{/* client → dispatcher arrow */}
				<line x1="300" y1="152" x2="498" y2="152" stroke="#FF4801" strokeWidth="2" markerEnd="url(#arrow-solid)" />
				<text x="340" y="142" fontSize="11" className="fill-[var(--color-kumo-subtle)]">HTTPS</text>

				{/* ========== DISPATCH NAMESPACE ========== */}
				<g>
					<rect
						x="120" y="280" width="1120" height="260" rx="18"
						className="fill-[var(--color-kumo-elevated)]"
						stroke="var(--color-kumo-fill)" strokeDasharray="6 4" strokeWidth="1.5"
					/>
					<text x="144" y="310" fontSize="11" fontWeight="600" letterSpacing="0.8" className="fill-[var(--color-kumo-subtle)]">
						DISPATCH NAMESPACE · wfp-vpc-demo
					</text>
					<text x="144" y="330" fontSize="13" className="fill-[var(--color-kumo-subtle)]">
						One Worker per tenant. Bindings are wired from that tenant's records at deploy time.
					</text>

					{/* ACME tenant Worker — click through to the live deployed Worker. */}
					<TenantWorkerCard
						x={170} y={360}
						accent={acmeBrand.color}
						label="TENANT WORKER · ACME"
						scriptName="acme-default"
						href={`${DISPATCHER_URL}/acme/`}
						bindings={[
							{ kind: 'vpc_service', value: 'PRODUCTS_API', emphasize: true },
						]}
					/>

					{/* Worldwide tenant Worker — same idea. */}
					<TenantWorkerCard
						x={750} y={360}
						accent={worldwideBrand.color}
						label="TENANT WORKER · WORLDWIDE"
						scriptName="worldwide-default"
						href={`${DISPATCHER_URL}/worldwide/`}
						bindings={[
							{ kind: 'vpc_service', value: 'METRICS_API', emphasize: true },
						]}
					/>
				</g>

				{/* Dispatcher → acme-default arrow */}
				<path
					d="M 600 220 C 600 280, 400 320, 380 380"
					fill="none" stroke="#FF4801" strokeWidth="2" markerEnd="url(#arrow-solid)"
				/>
				<text x="450" y="300" fontSize="11" className="fill-[var(--color-kumo-subtle)]">/acme/*</text>

				{/* Dispatcher → worldwide-default arrow */}
				<path
					d="M 740 220 C 740 280, 940 320, 960 380"
					fill="none" stroke="#FF4801" strokeWidth="2" markerEnd="url(#arrow-solid)"
				/>
				<text x="830" y="300" fontSize="11" className="fill-[var(--color-kumo-subtle)]">/worldwide/*</text>

				{/* ========== TUNNELS ========== */}
				<TunnelCard x={180} y={600} label="acme-products" />
				<TunnelCard x={760} y={600} label="worldwide-metrics" />

				{/* Worker → tunnel arrows */}
				<line x1="380" y1="520" x2="380" y2="598" stroke="#FF4801" strokeWidth="2" markerEnd="url(#arrow-solid)" />
				<text x="392" y="564" fontSize="11" className="fill-[var(--color-kumo-subtle)]">vpc_service</text>

				<line x1="960" y1="520" x2="960" y2="598" stroke="#FF4801" strokeWidth="2" markerEnd="url(#arrow-solid)" />
				<text x="972" y="564" fontSize="11" className="fill-[var(--color-kumo-subtle)]">vpc_service</text>

				{/* Tunnel → VM arrows */}
				<line x1="380" y1="660" x2="380" y2="738" stroke="#FF4801" strokeWidth="2" markerEnd="url(#arrow-solid)" />
				<line x1="960" y1="660" x2="960" y2="738" stroke="#FF4801" strokeWidth="2" markerEnd="url(#arrow-solid)" />

				{/* ========== TENANT VMs ========== */}
				<TenantVmCard
					x={180} y={740}
					accent={acmeBrand.color}
					label="ACME Tenant VM"
					serviceName="products-api"
				/>
				<TenantVmCard
					x={760} y={740}
					accent={worldwideBrand.color}
					label="Worldwide Tenant VM"
					serviceName="metrics-api"
				/>

				{/* ========== ADMIN (right) ========== */}
				<g>
					<rect
						x="1180" y="108" width="200" height="300" rx="14"
						className="fill-[var(--color-kumo-elevated)]"
						stroke="var(--color-kumo-fill)" filter="url(#card-shadow)"
					/>
					{renderCornerTicks(1180, 108, 200, 300)}
					<rect x="1180" y="122" width="4" height="50" rx="2" fill="#FF4801" />
					<text x="1200" y="138" fontSize="11" fontWeight="600" letterSpacing="0.8" className="fill-[var(--color-kumo-subtle)]">
						CONTROL PLANE · WORKER
					</text>
					<text x="1200" y="162" fontSize="15" fontWeight="500" className="fill-[var(--color-kumo-default)]">
						wfp-vpc-demo-admin
					</text>
					<text x="1200" y="181" fontSize="11" className="fill-[var(--color-kumo-subtle)]">
						This app — React UI + Hono API
					</text>

					{/* Inline entry buttons — the user clicks here to enter an org. */}
					<text x="1200" y="215" fontSize="10" fontWeight="600" letterSpacing="0.6" className="fill-[var(--color-kumo-subtle)]">
						ENTER AS
					</text>
					<AdminEntryPill
						x={1200} y={222}
						accent={acmeBrand.color}
						label="ACME Corp"
						onClick={() => enterOrg('acme')}
					/>
					<AdminEntryPill
						x={1200} y={286}
						accent={worldwideBrand.color}
						label="Worldwide Corp"
						onClick={() => enterOrg('worldwide')}
					/>
				</g>

				{/* Admin orchestration dashed lines */}
				<path
					d="M 1180 200 C 1150 200, 1150 340, 1110 412"
					fill="none" stroke="#521000" strokeOpacity="0.42" strokeWidth="1.3" strokeDasharray="4 4"
					markerEnd="url(#arrow-ctrl)"
				/>
				<path
					d="M 1180 280 C 1160 280, 1160 580, 1082 614"
					fill="none" stroke="#521000" strokeOpacity="0.42" strokeWidth="1.3" strokeDasharray="4 4"
					markerEnd="url(#arrow-ctrl)"
				/>
				<text x="1110" y="350" fontSize="10" fontStyle="italic" className="fill-[var(--color-kumo-subtle)]">
					deploy
				</text>
				<text x="1110" y="488" fontSize="10" fontStyle="italic" className="fill-[var(--color-kumo-subtle)]">
					provision
				</text>

				{/* ========== PULSES (data-plane animation) ========== */}
				<Pulse href="#mp-client-dispatcher" duration={1.6} begin="0s" />
				<Pulse href="#mp-client-dispatcher" duration={1.6} begin="0.8s" />

				<Pulse href="#mp-dispatcher-acme" duration={2} begin="0.2s" />
				<Pulse href="#mp-dispatcher-acme" duration={2} begin="1.2s" />

				<Pulse href="#mp-dispatcher-ww" duration={2} begin="0.7s" />
				<Pulse href="#mp-dispatcher-ww" duration={2} begin="1.7s" />

				<Pulse href="#mp-acme-tunnel" duration={1} begin="1.4s" />
				<Pulse href="#mp-ww-tunnel" duration={1} begin="1.9s" />

				<Pulse href="#mp-acme-vm" duration={0.9} begin="1.9s" />
				<Pulse href="#mp-ww-vm" duration={0.9} begin="2.4s" />
			</svg>
		</div>
	);
}

function renderCornerTicks(x: number, y: number, width: number, height: number): ReactNode {
	const size = 8;
	const half = size / 2;
	return (
		<g>
			{[
				[x - half, y - half],
				[x + width - half, y - half],
				[x - half, y + height - half],
				[x + width - half, y + height - half],
			].map(([cx, cy]) => (
				<rect
					key={`${cx}-${cy}`}
					x={cx} y={cy} width={size} height={size} rx={1.5}
					className="fill-[var(--color-kumo-base)]"
					stroke="var(--color-kumo-fill)"
				/>
			))}
		</g>
	);
}

interface Binding {
	kind: 'vpc_service' | 'plain_text' | 'secret';
	value: string;
	emphasize?: boolean;
}

function TenantWorkerCard({
	x, y, accent, label, scriptName, bindings, href,
}: {
	x: number; y: number; accent: string; label: string; scriptName: string; bindings: Binding[];
	/** If set, the whole card becomes a new-tab link to this URL. */
	href?: string;
}) {
	const cardHeight = 108 + bindings.length * 22;
	const content = (
		<>
			<rect
				x={x} y={y} width={480} height={cardHeight} rx={14}
				className="fill-[var(--color-kumo-base)]"
				stroke="var(--color-kumo-fill)" filter="url(#card-shadow)"
			/>
			<rect x={x} y={y + 14} width={4} height={cardHeight - 28} rx={2} fill={accent} />

			<text x={x + 22} y={y + 30} fontSize="11" fontWeight="600" letterSpacing="0.8" className="fill-[var(--color-kumo-subtle)]">
				{label}
			</text>
			<text
				x={x + 22} y={y + 54}
				fontSize="17" fontWeight="500"
				className="fill-[var(--color-kumo-default)]"
				style={href ? { textDecoration: 'underline', textDecorationColor: 'var(--color-kumo-fill)', textUnderlineOffset: '4px' } : undefined}
			>
				{scriptName}
			</text>
			{href ? (
				<text
					x={x + 458} y={y + 54}
					fontSize="15" fontWeight="600" textAnchor="end"
					fill={accent}
				>
					→
				</text>
			) : null}

			<text x={x + 22} y={y + 80} fontSize="11" fontWeight="600" letterSpacing="0.6" className="fill-[var(--color-kumo-subtle)]">
				BINDINGS
			</text>

			{bindings.map((binding, index) => {
				const rowY = y + 88 + index * 22;
				return (
					<g key={binding.value}>
						<rect
							x={x + 22} y={rowY} width={436} height={18} rx={5}
							fill={binding.emphasize ? 'var(--color-kumo-tint)' : 'var(--color-kumo-elevated)'}
							stroke="var(--color-kumo-fill)"
						/>
						<text
							x={x + 32} y={rowY + 13}
							fontSize="11" fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
							className="fill-[var(--color-kumo-default)]"
						>
							{binding.kind.padEnd(12, ' ')}{binding.value}
						</text>
					</g>
				);
			})}
		</>
	);

	if (href) {
		return (
			<a
				href={href}
				target="_blank"
				rel="noreferrer"
				aria-label={`Open ${scriptName} at ${href} in a new tab`}
				style={{ cursor: 'pointer' }}
			>
				{content}
			</a>
		);
	}

	return <g>{content}</g>;
}

function TunnelCard({ x, y, label }: { x: number; y: number; label: string }) {
	return (
		<g>
			<rect
				x={x} y={y} width={400} height={60} rx={10}
				className="fill-[var(--color-kumo-elevated)]"
				stroke="var(--color-kumo-fill)" strokeDasharray="6 4" strokeWidth="1.3"
			/>
			<text x={x + 20} y={y + 22} fontSize="11" fontWeight="600" letterSpacing="0.8" className="fill-[var(--color-kumo-subtle)]">
				WORKERS VPC · CLOUDFLARE TUNNEL
			</text>
			<text x={x + 20} y={y + 46} fontSize="15" className="fill-[var(--color-kumo-default)]">
				{label}
			</text>
			<text
				x={x + 380} y={y + 46}
				fontSize="11" textAnchor="end"
				fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
				className="fill-[var(--color-kumo-subtle)]"
			>
				cfd_tunnel
			</text>
		</g>
	);
}

function TenantVmCard({
	x, y, accent, label, serviceName,
}: {
	x: number; y: number;
	accent: string;
	label: string; serviceName: string;
}) {
	return (
		<g>
			<rect
				x={x} y={y} width={400} height={120} rx={14}
				className="fill-[var(--color-kumo-base)]"
				stroke="var(--color-kumo-fill)"
				filter="url(#card-shadow)"
			/>
			<rect x={x} y={y + 16} width={4} height={88} rx={2} fill={accent} />

			<text x={x + 22} y={y + 36} fontSize="11" fontWeight="600" letterSpacing="0.8" className="fill-[var(--color-kumo-subtle)]">
				TENANT VM
			</text>
			<text x={x + 22} y={y + 62} fontSize="18" fontWeight="500" className="fill-[var(--color-kumo-default)]">
				{label}
			</text>
			<text x={x + 22} y={y + 86} fontSize="12" className="fill-[var(--color-kumo-subtle)]">
				{serviceName} (FastAPI) · 127.0.0.1:8080
			</text>
		</g>
	);
}

function AdminEntryPill({
	x, y, accent, label, onClick,
}: { x: number; y: number; accent: string; label: string; onClick: () => void }) {
	function handleKey(event: KeyboardEvent<SVGGElement>) {
		if (event.key === 'Enter' || event.key === ' ') {
			event.preventDefault();
			onClick();
		}
	}

	return (
		<g
			onClick={onClick}
			onKeyDown={handleKey}
			role="button"
			tabIndex={0}
			aria-label={`Enter the admin app as ${label}`}
			style={{ cursor: 'pointer' }}
			className="group outline-none"
		>
			<rect
				x={x} y={y} width={160} height={54} rx={9}
				className="fill-[var(--color-kumo-base)] transition-[stroke-width,stroke] duration-150 ease-out"
				stroke={accent}
				strokeWidth="1.5"
			/>
			<rect
				x={x + 1} y={y + 1} width={158} height={52} rx={8}
				fill={accent}
				className="opacity-0 transition-opacity duration-200 ease-out group-hover:opacity-15 group-focus-visible:opacity-15"
			/>
			<rect x={x} y={y + 10} width={3} height={34} rx={1.5} fill={accent} />

			<text
				x={x + 14} y={y + 23}
				fontSize="10" fontWeight="600" letterSpacing="0.4"
				className="fill-[var(--color-kumo-subtle)]"
			>
				CLICK TO ENTER
			</text>
			<text
				x={x + 14} y={y + 41}
				fontSize="13" fontWeight="500"
				className="fill-[var(--color-kumo-default)]"
			>
				{label}
			</text>

			<g className="translate-x-0 transition-transform duration-200 ease-out group-hover:translate-x-1 group-focus-visible:translate-x-1">
				<text
					x={x + 146} y={y + 36}
					fontSize="15" fontWeight="600" textAnchor="end"
					fill={accent}
				>
					→
				</text>
			</g>
		</g>
	);
}

/**
 * A data-plane request pulse: a small orange dot that travels along a given
 * motion-path and loops forever. Multiple pulses with staggered `begin`
 * values give the illusion of continuous traffic.
 *
 * The circle is `visibility="hidden"` by default and only becomes visible
 * when the animation's `begin` time fires — otherwise every staggered
 * pulse would be briefly rendered at (0,0) (the circle's default
 * position) until its animateMotion actually kicks in.
 */
function Pulse({ href, duration, begin }: { href: string; duration: number; begin: string }) {
	return (
		<circle r="4" fill="#FF4801" filter="url(#pulse-glow)" visibility="hidden">
			<set attributeName="visibility" to="visible" begin={begin} />
			<animateMotion dur={`${duration}s`} repeatCount="indefinite" begin={begin} rotate="auto">
				<mpath href={href} />
			</animateMotion>
		</circle>
	);
}
