import { Badge, Button } from '@cloudflare/kumo';
import { useEffect, useMemo, useState } from 'react';

import { IsolationDiagram } from '@/components/diagrams/isolation-diagram';
import { CopyButton } from '@/components/ui/copy-button';
import { Panel } from '@/components/ui/panel';
import { useAdminOutletContext } from '@/lib/admin-outlet';
import { getOrgBrand } from '@/lib/org-branding';
import { useRunIntrusionTest } from '@/lib/use-admin-api';
import type { IntrusionTestResult } from '@/lib/use-admin-api';
import { buildIntrusionTestWorkerScript, intrusionTargetBindingFor } from '@shared/user-worker-templates';

/**
 * Companion display name for the "other" tenant the selected tenant is
 * isolated from. Kept small so we don't have to round-trip to D1 for a label.
 */
function otherTenantDisplay(organizationId: string): { id: string; name: string } {
	if (organizationId === 'acme') return { id: 'worldwide', name: 'Worldwide Corp' };
	if (organizationId === 'worldwide') return { id: 'acme', name: 'ACME Corp' };
	return { id: 'other', name: 'Other tenant' };
}

function ownBindingFor(organizationId: string): string {
	if (organizationId === 'acme') return 'PRODUCTS_API';
	if (organizationId === 'worldwide') return 'METRICS_API';
	return 'YOUR_API';
}

export function IsolationPage() {
	const { selectedOrganizationId, dashboard } = useAdminOutletContext();
	const organization = dashboard?.organizations.find((org) => org.id === selectedOrganizationId);
	const brand = getOrgBrand(selectedOrganizationId);
	const intrusion = useRunIntrusionTest(selectedOrganizationId);

	const orgId = selectedOrganizationId ?? 'tenant';
	const otherTenant = otherTenantDisplay(orgId);
	const ownBinding = ownBindingFor(orgId);
	const otherBinding = intrusionTargetBindingFor(orgId);

	return (
		<div className="space-y-6">
			<Panel
				title="What this proves"
				description={
					`${organization?.name ?? 'This tenant'}\u2019s Worker cannot deploy code that reaches ` +
					`${otherTenant.name}\u2019s private APIs. The block is not a 403 from the other tenant\u2019s origin \u2014 ` +
					'it is a binding-lookup failure inside the sending tenant\u2019s Worker. The cross-tenant request never ' +
					'leaves the platform.'
				}
			>
				<IsolationDiagram
					brand={brand}
					organizationName={organization?.name ?? 'This tenant'}
					organizationId={orgId}
					ownBindingName={ownBinding}
					otherBindingName={otherBinding}
					otherOrganizationName={otherTenant.name}
				/>
			</Panel>

			<IntrusionTestPanel
				organizationName={organization?.name ?? 'this tenant'}
				organizationId={orgId}
				otherOrganizationName={otherTenant.name}
				intrusion={intrusion}
			/>
		</div>
	);
}

interface IntrusionTestPanelProps {
	organizationName: string;
	organizationId: string;
	otherOrganizationName: string;
	intrusion: {
		isPending: boolean;
		isError: boolean;
		error: Error | null;
		data: IntrusionTestResult | undefined;
		mutate: (input?: { scriptContent?: string }) => void;
	};
}

function IntrusionTestPanel({ organizationName, organizationId, otherOrganizationName, intrusion }: IntrusionTestPanelProps) {
	// Default template targets the other tenant's binding name. Recomputed
	// when the operator switches orgs so the scaffold starts from the right
	// cross-tenant binding.
	const defaultScript = useMemo(
		() => buildIntrusionTestWorkerScript(intrusionTargetBindingFor(organizationId)),
		[organizationId],
	);
	const [script, setScript] = useState(defaultScript);

	// When the operator switches tenants, reset the editor to the new
	// default — unless they've already edited it for the previous tenant.
	useEffect(() => {
		setScript(defaultScript);
	}, [defaultScript]);

	const isDirty = script !== defaultScript;
	const result = intrusion.data;

	function deploy() {
		intrusion.mutate(isDirty ? { scriptContent: script } : undefined);
	}

	return (
		<Panel
			title="Write and deploy a Worker to try it yourself"
			description={
				`The code below is a starter User Worker that tries to call ${otherOrganizationName}\u2019s VPC binding from ` +
				`inside ${organizationName}\u2019s deploy. Edit it \u2014 rename the binding, add other targets, log env keys, ` +
				'whatever you want \u2014 then click Deploy. The admin Worker uploads your edits as the ' +
				`${organizationId}-intrusion script; after deploy you open the dispatcher URL yourself to see what the Worker ` +
				'returned at runtime.'
			}
		>
			<div className="space-y-3">
				<div className="flex flex-wrap items-center justify-between gap-2">
					<p className="text-xs font-semibold tracking-wide text-kumo-subtle uppercase">Worker script</p>
					<div className="flex flex-wrap items-center gap-2">
						{isDirty ? (
							<Button type="button" variant="secondary" size="sm" onClick={() => setScript(defaultScript)}>
								Reset to default
							</Button>
						) : null}
					</div>
				</div>
				<textarea
					className="h-96 w-full rounded-lg border border-kumo-fill bg-kumo-elevated p-3 font-mono text-xs text-kumo-default focus:border-kumo-default focus:outline-none focus:ring-2 focus:ring-kumo-default/20"
					value={script}
					spellCheck={false}
					onChange={(event) => setScript(event.target.value)}
				/>
				<p className="text-xs text-kumo-subtle">
					Deployed with only this tenant&rsquo;s own VPC bindings in env. Any binding name you reference that isn&rsquo;t
					in the tenant&rsquo;s catalog will be <code className="font-mono">undefined</code> at runtime — that is the
					isolation boundary.
				</p>
			</div>

			<div className="mt-4 flex flex-wrap items-center gap-3">
				<Button type="button" variant="primary" onClick={deploy} loading={intrusion.isPending}>
					{result ? 'Re-deploy' : 'Deploy'}
				</Button>
				<span className="text-xs text-kumo-subtle">
					Uploads as <span className="font-mono">{organizationId}-intrusion</span>. After deploy, click the URL below to
					see the response.
				</span>
			</div>

			{intrusion.isError && intrusion.error ? (
				<div className="mt-4 rounded-lg border border-kumo-fill bg-kumo-base p-3 text-sm text-kumo-danger">
					<p className="font-medium">Intrusion test deploy failed</p>
					<p className="mt-1 font-mono text-xs break-words">{intrusion.error.message}</p>
				</div>
			) : null}

			{result ? (
				<div className="mt-5 space-y-3">
					<div className="flex flex-wrap items-center gap-3">
						<Badge variant="primary">DEPLOYED</Badge>
						<span className="font-mono text-xs text-kumo-subtle">attempted {result.targetBinding}</span>
					</div>
					<div>
						<p className="text-xs font-semibold tracking-wide text-kumo-subtle uppercase">
							Open the Worker to see what it returned
						</p>
						<div className="mt-2 flex flex-wrap items-center gap-3">
							<a
								href={result.testUrl}
								target="_blank"
								rel="noreferrer"
								className="inline-flex items-center gap-2 rounded-lg bg-kumo-elevated px-3 py-2 font-mono text-xs text-kumo-default underline decoration-kumo-fill underline-offset-4 hover:decoration-kumo-default"
							>
								{result.testUrl}
								<span aria-hidden>&rarr;</span>
							</a>
							<CopyButton text={`curl ${result.testUrl}`} label="Copy curl command" />
						</div>
						<p className="mt-2 text-xs text-kumo-subtle">
							The JSON response will show <span className="font-mono">availableVpcBindings</span> — the bindings this
							Worker actually has — and a <span className="font-mono">status</span> of{' '}
							<span className="font-mono">blocked</span> when the cross-tenant binding is missing (the expected case).
						</p>
					</div>
				</div>
			) : null}
		</Panel>
	);
}
