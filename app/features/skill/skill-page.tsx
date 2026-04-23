import { Button } from '@cloudflare/kumo';
import ReactMarkdown from 'react-markdown';

import { Panel } from '@/components/ui/panel';
import { useAdminOutletContext } from '@/lib/admin-outlet';

export function SkillPage() {
	const { dashboard, selectedOrganizationId } = useAdminOutletContext();
	const snapshot = dashboard?.selectedSnapshot;

	return (
		<div className="grid gap-6 xl:grid-cols-[1.1fr_0.9fr]">
			<Panel title="Rendered Skill" description="This is the markdown context a vibe-coding agent would receive for the selected tenant.">
				<div className="prose prose-sm max-w-none text-kumo-default prose-pre:rounded-xl prose-pre:border prose-pre:border-kumo-fill prose-pre:bg-kumo-base">
					<ReactMarkdown>{snapshot?.skillMarkdown ?? 'No skill has been generated yet.'}</ReactMarkdown>
				</div>
			</Panel>

			<Panel title="Use It" description="Serve the markdown directly, paste it into a system prompt, or turn it into an agent skill file.">
				<div className="space-y-4 text-sm text-kumo-subtle">
					<p>The admin API also exposes the same document at a tenant-specific endpoint.</p>
					<pre className="overflow-x-auto rounded-xl border border-kumo-fill bg-kumo-base p-3 text-xs">/api/admin/organizations/{selectedOrganizationId}/skill.md</pre>
					<Button
						onClick={() => {
							if (!selectedOrganizationId) {
								return;
							}

							window.open(`/api/admin/organizations/${selectedOrganizationId}/skill.md`, '_blank', 'noopener,noreferrer');
						}}
					>
						Open raw markdown
					</Button>
					<textarea readOnly value={snapshot?.skillMarkdown ?? ''} className="min-h-80 w-full rounded-xl border border-kumo-fill bg-kumo-base px-3 py-2 font-mono text-xs outline-none" />
				</div>
			</Panel>
		</div>
	);
}
