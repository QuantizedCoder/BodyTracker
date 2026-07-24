import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminApi, subjectsApi, type SubjectInput } from '@/api/endpoints';
import { useAuth } from './useAuth';

export function useSubjects() {
  const { user } = useAuth();
  return useQuery({
    queryKey: ['subjects'],
    queryFn: subjectsApi.list,
    enabled: !!user,
    staleTime: 60_000,
  });
}

export function useSubjectMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => {
    void queryClient.invalidateQueries({ queryKey: ['subjects'] });
    void queryClient.invalidateQueries({ queryKey: ['users'] });
  };

  const create = useMutation({
    mutationFn: (input: SubjectInput) => adminApi.createSubject(input),
    onSuccess: invalidate,
  });
  const update = useMutation({
    mutationFn: ({ id, input }: { id: string; input: SubjectInput }) =>
      adminApi.updateSubject(id, input),
    onSuccess: invalidate,
  });
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.deleteSubject(id),
    onSuccess: (_result, id) => {
      queryClient.removeQueries({ queryKey: ['sessions', id] });
      invalidate();
    },
  });

  return { create, update, remove };
}
