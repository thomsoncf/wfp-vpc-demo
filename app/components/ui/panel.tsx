import { cn } from '@/lib/utilities';

import type { PropsWithChildren } from 'react';

interface PanelProperties extends PropsWithChildren {
	title?: string;
	description?: string;
	className?: string;
}

export function Panel({ title, description, className, children }: PanelProperties) {
	return (
		<section className={cn('min-w-0 rounded-2xl border border-kumo-fill bg-kumo-elevated p-5 shadow-sm', className)}>
			{title ? <h2 className="text-lg font-semibold text-kumo-default">{title}</h2> : null}
			{description ? <p className="mt-1 text-sm text-kumo-subtle">{description}</p> : null}
			<div className={title || description ? 'mt-4 min-w-0' : 'min-w-0'}>{children}</div>
		</section>
	);
}
