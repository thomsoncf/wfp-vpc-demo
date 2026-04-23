import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useKumoToastManager } from '@cloudflare/kumo';

import { fetchJson } from './api-client';

import type {
	CreateOrganizationInput,
	CreateTunnelInput,
	CreateVpcServiceInput,
	DashboardResponse,
	DeployUserWorkerInput,
} from '@shared/domain';

function useMutationNotifications(successTitle: string) {
	const toasts = useKumoToastManager();

	return {
		onSuccess: () => {
			toasts.add({ title: successTitle, variant: 'success' });
		},
		onError: (error: Error) => {
			toasts.add({ title: error.message, variant: 'error' });
		},
	};
}

export function useDashboardQuery(organizationId: string | undefined, initialData?: DashboardResponse) {
	return useQuery({
		queryKey: ['dashboard', organizationId],
		queryFn: async () => {
			const searchParameters = new URLSearchParams();
			if (organizationId) {
				searchParameters.set('organizationId', organizationId);
			}

			const suffix = searchParameters.size > 0 ? `?${searchParameters.toString()}` : '';
			return fetchJson<DashboardResponse>(`/api/admin/dashboard${suffix}`);
		},
		initialData,
		enabled: typeof window !== 'undefined',
	});
}

export function useCreateOrganization() {
	const queryClient = useQueryClient();
	const notifications = useMutationNotifications('Organization created');

	return useMutation({
		mutationFn: async (input: CreateOrganizationInput) => {
			return fetchJson('/api/admin/organizations', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(input),
			});
		},
		...notifications,
		onSuccess: async () => {
			notifications.onSuccess();
			await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
		},
	});
}

export function useCreateTunnel(organizationId: string | undefined) {
	const queryClient = useQueryClient();
	const notifications = useMutationNotifications('Tunnel created');

	return useMutation({
		mutationFn: async (input: CreateTunnelInput) => {
			if (!organizationId) {
				throw new Error('Select an organization first');
			}

			return fetchJson(`/api/admin/organizations/${organizationId}/tunnels`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(input),
			});
		},
		...notifications,
		onSuccess: async () => {
			notifications.onSuccess();
			await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
		},
	});
}

export function useCreateVpcService(organizationId: string | undefined) {
	const queryClient = useQueryClient();
	const notifications = useMutationNotifications('VPC service created');

	return useMutation({
		mutationFn: async (input: CreateVpcServiceInput) => {
			if (!organizationId) {
				throw new Error('Select an organization first');
			}

			return fetchJson(`/api/admin/organizations/${organizationId}/services`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(input),
			});
		},
		...notifications,
		onSuccess: async () => {
			notifications.onSuccess();
			await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
		},
	});
}

export function useDeployUserWorker(organizationId: string | undefined) {
	const queryClient = useQueryClient();
	const notifications = useMutationNotifications('User Worker deployed');

	return useMutation({
		mutationFn: async (input: DeployUserWorkerInput) => {
			if (!organizationId) {
				throw new Error('Select an organization first');
			}

			return fetchJson(`/api/admin/organizations/${organizationId}/user-workers/deploy`, {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify(input),
			});
		},
		...notifications,
		onSuccess: async () => {
			notifications.onSuccess();
			await queryClient.invalidateQueries({ queryKey: ['dashboard'] });
		},
	});
}
