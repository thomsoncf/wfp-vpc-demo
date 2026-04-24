import type { InputHTMLAttributes, SelectHTMLAttributes, ReactNode } from 'react';

import { cn } from '@/lib/utilities';

interface FieldWrapperProps {
	label: string;
	htmlFor: string;
	hint?: ReactNode;
	className?: string;
	children: ReactNode;
}

export function FieldWrapper({ label, htmlFor, hint, className, children }: FieldWrapperProps) {
	return (
		<div className={cn('space-y-1', className)}>
			<label htmlFor={htmlFor} className="block text-sm font-medium text-kumo-default">
				{label}
			</label>
			{children}
			{hint ? <p className="text-xs text-kumo-subtle">{hint}</p> : null}
		</div>
	);
}

const FIELD_CLASSES =
	'w-full rounded-lg border border-kumo-fill bg-kumo-base px-3 py-2 text-sm text-kumo-default shadow-sm focus:border-kumo-default focus:outline-none focus:ring-2 focus:ring-kumo-default/20 disabled:opacity-60 disabled:cursor-not-allowed';

export function TextField(props: InputHTMLAttributes<HTMLInputElement>) {
	return <input {...props} className={cn(FIELD_CLASSES, 'font-mono', props.className)} />;
}

export function SelectField(props: SelectHTMLAttributes<HTMLSelectElement>) {
	return <select {...props} className={cn(FIELD_CLASSES, props.className)} />;
}
