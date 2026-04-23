import { useOutletContext } from 'react-router';

import type { DashboardResponse } from '@shared/domain';

export interface AdminOutletContext {
	dashboard?: DashboardResponse;
	selectedOrganizationId?: string;
	withOrganization: (pathname: string) => string;
	isLoading: boolean;
	isFetching: boolean;
}

export function useAdminOutletContext(): AdminOutletContext {
	return useOutletContext<AdminOutletContext>();
}
