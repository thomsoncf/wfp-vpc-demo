import { useCallback } from 'react';
import { useSearchParams } from 'react-router';

export function useOrganizationSelection() {
	const [searchParameters, setSearchParameters] = useSearchParams();
	const selectedOrganizationId = searchParameters.get('org') ?? undefined;

	const setSelectedOrganizationId = useCallback((organizationId: string) => {
		const next = new URLSearchParams(searchParameters);
		next.set('org', organizationId);
		setSearchParameters(next, { replace: true });
	}, [searchParameters, setSearchParameters]);

	function withOrganization(pathname: string, organizationId: string | undefined): string {
		if (!organizationId) {
			return pathname;
		}

		return `${pathname}?org=${organizationId}`;
	}

	return {
		selectedOrganizationId,
		setSelectedOrganizationId,
		withOrganization,
	};
}
