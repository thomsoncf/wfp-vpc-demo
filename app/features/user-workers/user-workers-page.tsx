import { Badge, Button } from '@cloudflare/kumo';
import { useMemo, useState } from 'react';
import { Link } from 'react-router';

import { NextStep } from '@/components/ui/next-step';
import { Panel } from '@/components/ui/panel';
import { useAdminOutletContext } from '@/lib/admin-outlet';
import { getOrgBrand } from '@/lib/org-branding';
import { useDeleteUserWorker, useDeployUserWorker, useDeployUuidUserWorker } from '@/lib/use-admin-api';
import { formatDate } from '@/lib/utilities';
import {
	buildCustomWorkerStarterScript,
	buildUserWorkerScript,
	buildUuidWebpageUserWorkerScript,
} from '@shared/user-worker-templates';

import type { VpcServiceRecord } from '@shared/domain';

type TemplateKey = 'default' | 'uuid' | 'custom';

interface TemplateDefinition {
	key: TemplateKey;
	title: string;
	tagline: string;
	scriptSuffix: string;
	script: (services: VpcServiceRecord[]) => string;
	requires?: (services: VpcServiceRecord[]) => { ok: true } | { ok: false; reason: string };
	runHint?: (tenantId: string) => { path: string };
}

const TEMPLATES: TemplateDefinition[] = [
	{
		key: 'default',
		title: 'VPC forwarder (default)',
		tagline:
			'Matches the request path against this tenant\u2019s VPC services and forwards via the correct vpc_service binding. This is what every /<tenant>/<route> call on the dispatcher hits by default.',
		scriptSuffix: 'default',
		script: () => buildUserWorkerScript(),
		requires: (services) =>
			services.length > 0
				? { ok: true }
				: { ok: false, reason: 'Register at least one VPC service on the VPC Services page first.' },
		runHint: (tenantId) => ({ path: `/${tenantId}/health` }),
	},
	{
		key: 'uuid',
		title: 'UUID webpage',
		tagline:
			'A tiny User Worker that fetches the static UUID from this tenant\u2019s SAMPLE_API binding and renders it on an HTML page. ' +
			'You can deploy it even before a SAMPLE_API VPC service exists \u2014 the Worker will render its missing-binding error ' +
			'page until you create one. Plugs straight into the sample API running behind the tunnel.',
		scriptSuffix: 'uuid',
		script: () => buildUuidWebpageUserWorkerScript('SAMPLE_API'),
		// No pre-deploy requirement. The Worker script itself captures the
		// "binding is undefined" case at runtime and renders a readable page.
		runHint: (tenantId) => ({ path: `/${tenantId}/uuid` }),
	},
	{
		key: 'custom',
		title: 'Custom Worker',
		tagline:
			'Empty starter. Write whatever Worker you want in the editor \u2014 env exposes WFP_DEMO_ORG_SLUG and every VPC service ' +
			'binding this tenant has. Deploys as <tenant>-custom and is reached at /<tenant>/custom.',
		scriptSuffix: 'custom',
		script: () => buildCustomWorkerStarterScript(),
		runHint: (tenantId) => ({ path: `/${tenantId}/custom` }),
	},
];

export function UserWorkersPage() {
	const { dashboard, selectedOrganizationId, withOrganization } = useAdminOutletContext();
	const snapshot = dashboard?.selectedSnapshot;
	const organization = dashboard?.organizations.find((org) => org.id === selectedOrganizationId);
	const brand = getOrgBrand(selectedOrganizationId);
	const deployDefault = useDeployUserWorker(selectedOrganizationId);
	const deployUuidTemplate = useDeployUuidUserWorker(selectedOrganizationId);
	const deleteWorker = useDeleteUserWorker(selectedOrganizationId);
	const [pendingDeleteScript, setPendingDeleteScript] = useState<string | null>(null);

	const services = useMemo<VpcServiceRecord[]>(() => snapshot?.services ?? [], [snapshot?.services]);
	const vpcBindingServices = useMemo(() => services.filter((service) => service.bindingName.length > 0), [services]);

	const dispatcherBase = (dashboard?.dispatcherUrl ?? 'https://wfp-vpc-demo-dispatcher.<your-account>.workers.dev').replace(/\/$/, '');

	function onDeleteWorker(scriptName: string) {
		setPendingDeleteScript(scriptName);
		deleteWorker.mutate(scriptName, {
			onSettled: () => {
				setPendingDeleteScript((current) => (current === scriptName ? null : current));
			},
		});
	}

	return (
		<div className="space-y-6">
			<Panel
				title={`User Workers deployed for ${organization?.name ?? 'this tenant'}`}
				description={
					'Each row is an isolated User Worker living in the shared wfp-vpc-demo dispatch namespace. Its bindings are wired ' +
					'from this tenant\u2019s records at deploy time and are the only way the Worker can reach any private backend.'
				}
			>
				{snapshot?.userWorkers.length ? (
					<div className="space-y-3">
						{snapshot.userWorkers.map((worker) => {
							const isDefault = worker.scriptName.endsWith('-default');
							const isDeleting = pendingDeleteScript === worker.scriptName && deleteWorker.isPending;
							const tenantId = selectedOrganizationId ?? '';
							const href = workerHref(worker.scriptName, tenantId, dispatcherBase);
							return (
								<div
									key={worker.id}
									className="rounded-xl border border-kumo-fill bg-kumo-base p-4"
									style={{ borderLeft: `3px solid ${brand.color}` }}
								>
									<div className="flex flex-wrap items-start justify-between gap-3">
										<div className="min-w-0">
											<a
												href={href}
												target="_blank"
												rel="noreferrer"
												className="font-mono font-medium text-kumo-default underline decoration-kumo-fill underline-offset-4 hover:decoration-kumo-default"
												title={`Open ${href} in a new tab`}
											>
												{worker.scriptName}
												<span aria-hidden className="ml-1">&rarr;</span>
											</a>
											<p className="text-sm text-kumo-subtle">Dispatch namespace: {worker.dispatchNamespace}</p>
											<p className="mt-1 font-mono text-xs text-kumo-subtle break-all">{href}</p>
										</div>
										<div className="flex items-center gap-2">
											<Badge variant="primary">{worker.lastDeploymentStatus}</Badge>
											<Button
												type="button"
												variant="destructive"
												size="sm"
												loading={isDeleting}
												onClick={() => onDeleteWorker(worker.scriptName)}
											>
												Delete
											</Button>
										</div>
									</div>
									<p className="mt-3 text-xs text-kumo-subtle">
										Deployed {formatDate(worker.deployedAt)}
										{isDefault ? ' · auto-seeded on dashboard load (will re-deploy after deletion)' : ''}
									</p>
								</div>
							);
						})}
					</div>
				) : (
					<p className="text-sm text-kumo-subtle">
						No User Worker deployed for {organization?.name ?? 'this tenant'} yet. The <span className="font-mono">-default</span>
						{' '}
						forwarder is auto-seeded on dashboard load once the tenant has at least one VPC service; refresh in a moment.
					</p>
				)}

				{deleteWorker.isError && deleteWorker.error ? (
					<div className="mt-4 rounded-lg border border-kumo-fill bg-kumo-base p-3 text-sm text-kumo-danger">
						<p className="font-medium">User Worker deletion failed</p>
						<p className="mt-1 font-mono text-xs break-words">{(deleteWorker.error as Error).message}</p>
					</div>
				) : null}
			</Panel>

			<Panel
				title="Templates — see and edit the Worker script before deploying"
				description={
					'Each template below is the exact module source the admin Worker will upload into the dispatch namespace. Edit it ' +
					'if you want to see a different behaviour \u2014 for example, renaming a binding or short-circuiting a route \u2014 ' +
					'then click Deploy. The dispatcher routes /<tenant>/<rest> to <tenant>-default and /<tenant>/uuid to <tenant>-uuid.'
				}
			>
				<div className="space-y-6">
					{TEMPLATES.map((template) => {
						// UUID has a dedicated endpoint because its bindings differ
						// (only SAMPLE_API). Everything else (default forwarder and
						// custom) goes through /user-workers/deploy which accepts
						// an arbitrary scriptName + scriptContent.
						const source = template.key === 'uuid' ? deployUuidTemplate : deployDefault;
						const mutation: TemplateMutation = {
							isPending: source.isPending,
							isError: source.isError,
							error: source.error,
							deploy:
								template.key === 'uuid'
									? (input) => deployUuidTemplate.mutate({ scriptContent: input.scriptContent })
									: (input) => deployDefault.mutate({ scriptName: input.scriptName, scriptContent: input.scriptContent }),
						};

						return (
							<TemplateCard
								key={template.key}
								template={template}
								services={services}
								tenantId={selectedOrganizationId ?? 'tenant'}
								brandColor={brand.color}
								dispatcherBase={dispatcherBase}
								deployedWorker={snapshot?.userWorkers.find((worker) => worker.scriptName.endsWith(`-${template.scriptSuffix}`))}
								mutation={mutation}
							/>
						);
					})}
				</div>
			</Panel>

			<Panel
				title="VPC service bindings on this tenant's Workers"
				description="The vpc_service bindings your Workers can use. These are wired in at upload time and are the only way into the tenant's private APIs."
			>
				{vpcBindingServices.length === 0 ? (
					<p className="text-sm text-kumo-subtle">No VPC service bindings yet. Create one on the VPC Services page.</p>
				) : (
					<div className="space-y-2 text-sm">
						{vpcBindingServices.map((service) => (
							<BindingRow
								key={service.id}
								name={service.bindingName}
								type="vpc_service"
								value={`\u2192 ${service.name} (${service.cfVpcServiceId.slice(0, 12)}\u2026)`}
								brandColor={brand.color}
								brandTint={brand.tint}
							/>
						))}
					</div>
				)}
			</Panel>

			<Panel title="How isolation is enforced">
				<ul className="space-y-2 text-sm text-kumo-subtle">
					<li>
						The default Worker iterates {renderPairCount(snapshot?.services.length ?? 0)} on each request. A cross-tenant
						path matches no route and returns 404 without ever touching a binding.
					</li>
					<li>
						A call to the other tenant&rsquo;s binding name (e.g. from a prompt injection attempt) resolves to
						{' '}<code className="font-mono">undefined</code> because the binding is not in <code className="font-mono">env</code>.
						The Worker returns <code className="font-mono">Binding is not available</code> without making a network call.
					</li>
					<li>
						Open the{' '}
						<Link className="underline" to={withOrganization('/app/isolation')}>
							<strong>Isolation</strong>
						</Link>{' '}
						page to deploy a Worker that hardcodes <code className="font-mono">env.&lt;cross-tenant binding&gt;.fetch()</code>,
						then click the returned URL to see the runtime response: <code className="font-mono">availableVpcBindings</code>{' '}
						will list only this tenant&rsquo;s bindings and the attempted binding will be missing.
					</li>
				</ul>
			</Panel>

			<NextStep
				to="/app/isolation"
				label="Isolation"
				hint="Now deploy your own Worker that tries a cross-tenant binding and watch Cloudflare refuse to inject it."
			/>
		</div>
	);
}

interface TemplateMutation {
	isPending: boolean;
	isError: boolean;
	error: Error | null;
	deploy: (input: { scriptName: string; scriptContent: string }) => void;
}

interface TemplateCardProps {
	template: TemplateDefinition;
	services: VpcServiceRecord[];
	tenantId: string;
	brandColor: string;
	dispatcherBase: string;
	deployedWorker?: { scriptName: string; deployedAt: number };
	mutation: TemplateMutation;
}

function TemplateCard({ template, services, tenantId, brandColor, dispatcherBase, deployedWorker, mutation }: TemplateCardProps) {
	const baselineScript = template.script(services);
	const [edited, setEdited] = useState<string | null>(null);
	const [preview, setPreview] = useState(false);

	// Services-derived script can change (e.g. new VPC service added) — when
	// the user hasn't touched the editor, keep following the fresh baseline.
	const currentScript = edited ?? baselineScript;
	const isDirty = edited !== null && edited !== baselineScript;

	const requirement = template.requires ? template.requires(services) : { ok: true as const };
	const ready = requirement.ok;
	const scriptName = `${tenantId}-${template.scriptSuffix}`;
	const runPath = template.runHint?.(tenantId).path;

	function onDeploy() {
		mutation.deploy({ scriptName, scriptContent: currentScript });
	}

	return (
		<div
			className="rounded-xl border border-kumo-fill bg-kumo-base p-4"
			style={{ borderLeft: `3px solid ${brandColor}` }}
		>
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div className="min-w-0">
					<p className="font-medium text-kumo-default">{template.title}</p>
					<p className="mt-1 text-sm text-kumo-subtle">{template.tagline}</p>
					<p className="mt-1 font-mono text-xs text-kumo-subtle">script: {scriptName}</p>
				</div>
				<Badge variant={deployedWorker ? 'primary' : 'outline'}>{deployedWorker ? 'deployed' : 'not deployed'}</Badge>
			</div>

			<div className="mt-4">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<p className="text-xs font-semibold tracking-wide text-kumo-subtle uppercase">Worker script</p>
					<div className="flex flex-wrap items-center gap-2">
						{isDirty ? (
							<Button type="button" variant="secondary" size="sm" onClick={() => setEdited(null)}>
								Reset
							</Button>
						) : null}
						<Button type="button" variant="secondary" size="sm" onClick={() => setPreview((value) => !value)}>
							{preview ? 'Hide' : 'Show & edit'}
						</Button>
					</div>
				</div>
				{preview ? (
					<>
						<textarea
							className="mt-2 h-80 w-full rounded-lg border border-kumo-fill bg-kumo-elevated p-3 font-mono text-xs text-kumo-default focus:border-kumo-default focus:outline-none focus:ring-2 focus:ring-kumo-default/20"
							value={currentScript}
							spellCheck={false}
							onChange={(event) => setEdited(event.target.value)}
						/>
						<p className="mt-1 text-xs text-kumo-subtle">
							Edits are uploaded verbatim when you Deploy. Reset returns to the canonical template generated from this
							tenant&rsquo;s records.
						</p>
					</>
				) : null}
			</div>

			<div className="mt-4 flex flex-wrap items-center gap-3">
				<Button
					type="button"
					variant="primary"
					loading={mutation.isPending}
					disabled={!ready}
					onClick={onDeploy}
				>
					{deployedWorker ? 'Redeploy' : 'Deploy'} {template.title}
				</Button>
				{!ready ? <p className="text-xs text-kumo-subtle">{requirement.reason}</p> : null}
			</div>

			{mutation.isError && mutation.error ? (
				<div className="mt-3 rounded-lg border border-kumo-fill bg-kumo-base p-3 text-sm text-kumo-danger">
					<p className="font-medium">Deployment failed</p>
					<p className="mt-1 font-mono text-xs break-words">{mutation.error.message}</p>
				</div>
			) : null}

			{deployedWorker && runPath ? (
				<div className="mt-3 rounded-lg border border-kumo-fill bg-kumo-elevated p-3 text-xs text-kumo-subtle">
					<p className="font-semibold tracking-wide uppercase">Try it</p>
					<pre className="mt-1 overflow-x-auto"><code>curl {dispatcherBase}{runPath}</code></pre>
				</div>
			) : null}
		</div>
	);
}

interface BindingRowProps {
	name: string;
	type: string;
	value: string;
	brandColor?: string;
	brandTint?: string;
}

function renderPairCount(count: number): string {
	if (count === 1) {
		return '1 route-entry/binding pair';
	}
	return `${String(count)} route-entry/binding pairs`;
}

/**
 * Build the public dispatcher URL for a deployed User Worker.
 *
 * The dispatcher routes:
 *   /<tenant>/                 -> <tenant>-default
 *   /<tenant>/<suffix>/<rest>  -> <tenant>-<suffix>   (for KNOWN_APP_SUFFIXES)
 *
 * So given a script named "<tenant>-<suffix>" we return the right URL.
 */
function workerHref(scriptName: string, tenantId: string, dispatcherBase: string): string {
	if (!tenantId) return dispatcherBase;
	const prefix = `${tenantId}-`;
	const suffix = scriptName.startsWith(prefix) ? scriptName.slice(prefix.length) : '';
	if (!suffix || suffix === 'default') {
		return `${dispatcherBase}/${tenantId}/`;
	}
	return `${dispatcherBase}/${tenantId}/${suffix}`;
}

function BindingRow({ name, type, value, brandColor, brandTint }: BindingRowProps) {
	return (
		<div
			className="grid grid-cols-[1fr_auto] items-center gap-3 rounded-lg border border-kumo-fill bg-kumo-base px-3 py-2"
			style={brandTint ? { backgroundColor: brandTint } : undefined}
		>
			<div>
				<span className="font-mono text-sm font-medium text-kumo-default">{name}</span>
				<span className="ml-2 text-xs text-kumo-subtle">{type}</span>
			</div>
			<span
				className="font-mono text-xs text-kumo-subtle"
				style={brandColor ? { color: brandColor } : undefined}
			>
				{value}
			</span>
		</div>
	);
}


