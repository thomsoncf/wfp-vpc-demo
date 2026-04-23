interface StatCardProperties {
	label: string;
	value: number | string;
	helpText: string;
}

export function StatCard({ label, value, helpText }: StatCardProperties) {
	return (
		<div className="rounded-2xl border border-kumo-fill bg-kumo-base p-4">
			<p className="text-sm text-kumo-subtle">{label}</p>
			<p className="mt-2 text-3xl font-semibold text-kumo-default">{value}</p>
			<p className="mt-1 text-xs text-kumo-subtle">{helpText}</p>
		</div>
	);
}
