import { useMemo } from 'react';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { subjectsApi } from '@/api/endpoints';
import { computeDerived } from '@/lib/domain/metrics';
import type { DerivedSession, MeasurementSession } from '@/types';

/** Raw sessions for a subject, kept fresh by TanStack Query. */
export function useSessions(subjectId: string | null) {
  return useQuery({
    queryKey: ['sessions', subjectId],
    queryFn: () => subjectsApi.sessions(subjectId!),
    enabled: !!subjectId,
    staleTime: 30_000,
  });
}

/** Sessions with derived metrics, sorted by date ascending. */
export function useDerivedSessions(subjectId: string | null): {
  sessions: DerivedSession[];
  latest: DerivedSession | null;
  previous: DerivedSession | null;
  isLoading: boolean;
  isError: boolean;
  refetch: () => void;
} {
  const query = useSessions(subjectId);
  const sessions = useMemo(() => {
    const raw = query.data ?? [];
    return raw.map(computeDerived).sort((a, b) => a.date.localeCompare(b.date));
  }, [query.data]);
  const latest = sessions[sessions.length - 1] ?? null;
  // With a single session the legacy app compared it against itself (flat deltas).
  const previous = sessions.length > 1 ? sessions[sessions.length - 2]! : latest;
  return {
    sessions,
    latest,
    previous,
    isLoading: query.isLoading,
    isError: query.isError,
    refetch: () => void query.refetch(),
  };
}

export function useSessionMutations(subjectId: string | null) {
  const queryClient = useQueryClient();
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['sessions', subjectId] });
  };

  const upsert = useMutation({
    mutationFn: async ({
      session,
      previousDate,
    }: {
      session: MeasurementSession;
      previousDate?: string | null;
    }) => {
      const saved = await subjectsApi.upsertSession(subjectId!, session);
      // The date itself was edited — remove the row it used to live at, so a
      // rename doesn't leave a duplicate behind (legacy behavior).
      if (previousDate && previousDate !== session.date) {
        await subjectsApi.deleteSession(subjectId!, previousDate);
      }
      return saved;
    },
    onSuccess: invalidate,
  });

  const remove = useMutation({
    mutationFn: (date: string) => subjectsApi.deleteSession(subjectId!, date),
    onSuccess: invalidate,
  });

  return { upsert, remove };
}
