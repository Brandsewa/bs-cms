import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../lib/api';

export interface UpdateStatus {
  current_version: string;
  update_available: boolean;
  check_failed: boolean;
  checked_at: string | null;
  latest: {
    version: string;
    name: string;
    notes: string;
    url: string;
    download_url: string | null;
    published_at: string | null;
  } | null;
}

export const UPDATE_QUERY_KEY = ['system-updates'];

/** Shared by the sidebar badge and the Updates page. */
export function useUpdateStatus(enabled = true) {
  return useQuery({
    enabled,
    queryKey: UPDATE_QUERY_KEY,
    queryFn: async () => {
      const res = await apiClient.request<UpdateStatus>('GET', '/system/updates');
      return res.ok ? res.data : null;
    },
    staleTime: 60 * 60_000,
    retry: false,
  });
}
