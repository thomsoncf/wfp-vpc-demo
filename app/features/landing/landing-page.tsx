import { LinkButton } from '@cloudflare/kumo';
import { ArrowRightIcon, LockKeyIcon } from '@phosphor-icons/react';

import { ArchitectureDiagram } from './architecture-diagram';

export function LandingPage() {
	return (
		<div className="relative min-h-screen bg-kumo-base text-kumo-default">
			{/* Dot pattern backdrop for the whole page (Workers design system motif). */}
			<div
				aria-hidden
				className="pointer-events-none absolute inset-0 opacity-40"
				style={{
					backgroundImage: 'radial-gradient(circle, var(--color-kumo-fill) 1px, transparent 1px)',
					backgroundSize: '16px 16px',
					maskImage: 'linear-gradient(to bottom, black 60%, transparent 100%)',
					WebkitMaskImage: 'linear-gradient(to bottom, black 60%, transparent 100%)',
				}}
			/>

			<div className="relative mx-auto flex max-w-[1400px] flex-col gap-10 px-6 pt-10 pb-16 lg:px-10 lg:pt-16 lg:pb-24">
				<header className="flex flex-col gap-6">
					<div className="flex items-center gap-2 text-xs font-semibold tracking-wide text-kumo-subtle uppercase">
						<span
							className="inline-block h-2 w-2 rounded-full"
							style={{ backgroundColor: '#FF4801' }}
							aria-hidden
						/>
						<span>Cloudflare · Workers for Platforms + Workers VPC</span>
					</div>

					<div className="flex flex-col gap-5 lg:max-w-3xl">
						<h1 className="text-balance text-4xl font-semibold leading-tight tracking-tight text-kumo-default lg:text-[56px] lg:leading-[1.05]">
							Multi-tenant private APIs for AI agents, isolated by the platform.
						</h1>
						<p className="text-pretty text-base leading-relaxed text-kumo-subtle lg:text-lg">
							Each tenant's agent lives in its own Worker. That Worker only holds bindings for its own
							tenant's private services — so there is literally nothing for it to call that isn't its own.
							Pick an org below to enter the admin control plane and see it live.
						</p>
					</div>

					<div className="flex flex-wrap items-center gap-3 pt-2">
						<LinkButton
							href="/app?org=acme"
							variant="primary"
							size="lg"
							icon={ArrowRightIcon}
						>
							Enter as ACME Corp
						</LinkButton>
						<LinkButton
							href="/app?org=worldwide"
							variant="secondary"
							size="lg"
							icon={ArrowRightIcon}
						>
							Enter as Worldwide Corp
						</LinkButton>
					</div>
				</header>

				<section
					aria-label="Architecture"
					className="relative overflow-hidden rounded-3xl border border-kumo-fill bg-kumo-elevated/60 p-5 lg:p-8"
					style={{
						backgroundImage: `
							linear-gradient(180deg, var(--color-kumo-elevated) 0%, var(--color-kumo-base) 100%)
						`,
					}}
				>
					<div className="mb-4 flex flex-col items-start justify-between gap-2 lg:mb-6 lg:flex-row lg:items-center">
						<div>
							<p className="text-xs font-semibold tracking-wide text-kumo-subtle uppercase">
								Architecture
							</p>
							<h2 className="text-lg font-semibold text-kumo-default lg:text-xl">
								Request path is isolated at the Worker binding layer
							</h2>
						</div>
						<div className="flex flex-wrap items-center gap-4 text-xs text-kumo-subtle">
							<div className="flex items-center gap-2">
								<span className="h-[2px] w-6" style={{ backgroundColor: '#FF4801' }} aria-hidden />
								<span>Request path · data plane</span>
							</div>
							<div className="flex items-center gap-2">
								<span
									className="h-[2px] w-6"
									style={{
										backgroundImage: 'repeating-linear-gradient(to right, rgba(82,16,0,0.5) 0 4px, transparent 4px 8px)',
										backgroundColor: 'transparent',
									}}
									aria-hidden
								/>
								<span>Admin orchestration · control plane</span>
							</div>
						</div>
					</div>

					<ArchitectureDiagram />
				</section>

				<footer className="flex flex-col items-start justify-between gap-3 pt-2 text-xs text-kumo-subtle lg:flex-row lg:items-center">
					<div className="flex items-center gap-2">
						<LockKeyIcon size={14} aria-hidden />
						<span>In production, this admin app sits behind Cloudflare Access.</span>
					</div>
					<div>
						<span className="font-mono">wfp-vpc-demo-admin</span> · powered by Workers for Platforms + Workers VPC
					</div>
				</footer>
			</div>
		</div>
	);
}
