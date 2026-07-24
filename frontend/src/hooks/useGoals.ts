import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { goalsApi, type GoalInput } from '@/api/endpoints';

/** Per-subject goal targets, cached alongside the session data. */
export function useGoals(subjectId: string | null) {
  return useQuery({
    queryKey: ['goals', subjectId],
    queryFn: () => goalsApi.list(subjectId!),
    enabled: !!subjectId,
    staleTime: 60_000,
  });
}

export function useGoalMutations(subjectId: string | null) {
  const queryClient = useQueryClient();
  const invalidate = () => void queryClient.invalidateQueries({ queryKey: ['goals', subjectId] });

  const upsert = useMutation({
    mutationFn: ({ metricKey, input }: { metricKey: string; input: GoalInput }) =>
      goalsApi.upsert(subjectId!, metricKey, input),
    onSuccess: invalidate,
  });
  const remove = useMutation({
    mutationFn: (metricKey: string) => goalsApi.remove(subjectId!, metricKey),
    onSuccess: invalidate,
  });

  return { upsert, remove };
}
