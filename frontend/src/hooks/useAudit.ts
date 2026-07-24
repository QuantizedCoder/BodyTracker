import { keepPreviousData, useQuery } from '@tanstack/react-query';
import { auditApi, type AuditFilters } from '@/api/endpoints';
import { useAuth } from './useAuth';

/** One page of the audit log (admin only), keyed by its filters. */
export function useAudit(filters: AuditFilters) {
  const { isAdmin } = useAuth();
  return useQuery({
    queryKey: ['audit', filters],
    queryFn: () => auditApi.list(filters),
    enabled: isAdmin,
    staleTime: 15_000,
    placeholderData: keepPreviousData,
  });
}
