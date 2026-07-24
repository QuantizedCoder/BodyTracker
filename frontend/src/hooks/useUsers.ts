import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { adminApi, type CreateUserInput, type UpdateUserInput } from '@/api/endpoints';
import { useAuth } from './useAuth';

export function useUsers() {
  const { isAdmin } = useAuth();
  return useQuery({
    queryKey: ['users'],
    queryFn: adminApi.listUsers,
    enabled: isAdmin,
    staleTime: 60_000,
  });
}

export function useUserMutations() {
  const queryClient = useQueryClient();
  const invalidate = () => void queryClient.invalidateQueries({ queryKey: ['users'] });

  const create = useMutation({
    mutationFn: (input: CreateUserInput) => adminApi.createUser(input),
    onSuccess: invalidate,
  });
  const update = useMutation({
    mutationFn: ({ id, input }: { id: string; input: UpdateUserInput }) =>
      adminApi.updateUser(id, input),
    onSuccess: invalidate,
  });
  const resetPassword = useMutation({
    mutationFn: ({ id, password }: { id: string; password: string }) =>
      adminApi.resetPassword(id, password),
  });
  const remove = useMutation({
    mutationFn: (id: string) => adminApi.deleteUser(id),
    onSuccess: invalidate,
  });

  return { create, update, resetPassword, remove };
}
