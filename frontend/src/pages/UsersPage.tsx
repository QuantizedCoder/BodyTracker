import { HelpCircle } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { ErrorState } from '@/components/ui/error-state';
import { UserList } from '@/components/users/UserList';
import { SubjectList } from '@/components/users/SubjectList';
import { CreateUserCard } from '@/components/users/CreateUserCard';
import { useUsers } from '@/hooks/useUsers';
import { useSubjects } from '@/hooks/useSubjects';
import { useLanguage } from '@/contexts/LanguageContext';

export function UsersPage() {
  const { t } = useLanguage();
  const usersQuery = useUsers();
  const subjectsQuery = useSubjects();

  if (usersQuery.isLoading || subjectsQuery.isLoading) {
    return (
      <div className="mx-auto flex max-w-3xl flex-col gap-5">
        <Skeleton className="h-44" />
        <Skeleton className="h-44" />
        <Skeleton className="h-72" />
      </div>
    );
  }
  if (usersQuery.isError || subjectsQuery.isError) {
    return (
      <ErrorState
        onRetry={() => {
          void usersQuery.refetch();
          void subjectsQuery.refetch();
        }}
      />
    );
  }

  const users = usersQuery.data ?? [];
  const subjects = subjectsQuery.data ?? [];

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-6">
      <section>
        <h2 className="mb-2 text-[12.5px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
          {t.existingUsers}
        </h2>
        <UserList users={users} subjects={subjects} />
      </section>

      <section>
        <h2 className="mb-2 text-[12.5px] font-bold uppercase tracking-[0.06em] text-muted-foreground">
          {t.people}
        </h2>
        <SubjectList subjects={subjects} users={users} />
      </section>

      <CreateUserCard subjects={subjects} />

      <Card className="border-none bg-input shadow-none">
        <CardHeader className="flex-row items-center gap-2">
          <HelpCircle className="size-4 text-muted-foreground" aria-hidden />
          <CardTitle>{t.helpTitle}</CardTitle>
        </CardHeader>
        <CardContent className="flex flex-col gap-2 text-xs leading-relaxed text-muted-foreground">
          <p>{t.helpCreate}</p>
          <p>{t.helpEdit}</p>
          <p>{t.helpUnassign}</p>
          <p>{t.helpDelete}</p>
        </CardContent>
      </Card>
    </div>
  );
}
