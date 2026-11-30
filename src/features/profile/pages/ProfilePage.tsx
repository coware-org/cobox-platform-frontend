import { Card, DataBoundary, DetailList, PageHeader, Skeleton, useToast } from '@/components/ui';
import { queryView } from '@/lib/queryView';
import { ProfileAvatar, ProfileForm } from '../components';
import { useAccountProfile, useUpdateProfile } from '../hooks';
import { roleLabel } from '../services/profileMappers';
import type { AccountProfile, UpdateProfilePayload } from '../types';

function verificationText(verified: boolean | null): string {
  if (verified === true) return 'Correo verificado';
  if (verified === false) return 'Correo no verificado';
  return 'Verificación del correo no disponible';
}

function AccountSummary({ profile }: { profile: AccountProfile }) {
  return (
    <Card className="space-y-4 p-5">
      <h2 className="font-semibold text-text">Resumen de cuenta</h2>
      <DetailList
        items={[
          {
            label: 'Roles en CoBox',
            value: profile.roles.length ? (
              <span className="flex flex-wrap gap-2">
                {profile.roles.map((role) => (
                  <span key={role} className="rounded-full bg-brand-subtle px-2 py-0.5 text-xs font-medium text-brand">{roleLabel(role)}</span>
                ))}
              </span>
            ) : 'No disponible',
          },
          { label: 'ID de CoBox', value: <span className="font-mono text-xs">{profile.id ?? 'No disponible'}</span> },
          { label: 'ID de Auth0', value: <span className="break-all font-mono text-xs">{profile.auth0Subject}</span> },
          {
            label: 'Estado de la cuenta en CoBox',
            value: profile.active ? 'Activa' : 'Inactiva',
            hidden: profile.active === null,
          },
        ]}
      />
    </Card>
  );
}

export function ProfilePage() {
  const { toast } = useToast();
  const profileQuery = useAccountProfile();
  const updateMutation = useUpdateProfile();
  const profile = profileQuery.account;

  const handleSubmit = async (payload: UpdateProfilePayload): Promise<boolean> => {
    try {
      await updateMutation.mutateAsync(payload);
      toast({ title: 'Perfil actualizado', type: 'success' });
      return true;
    } catch {
      toast({ title: 'No se pudo guardar el perfil. Inténtalo nuevamente.', type: 'error' });
      return false;
    }
  };

  const form = (account: AccountProfile, disabled: boolean) => (
    <ProfileForm key={account.auth0Subject} profile={account} isSubmitting={updateMutation.isPending} disabled={disabled} onSubmit={handleSubmit} />
  );

  return (
    <section className="flex min-w-0 flex-col gap-6">
      <PageHeader title="Perfil de usuario" description="Datos personales y resumen de tu cuenta." />
      {profileQuery.isLoading ? (
        <Card className="p-5" aria-label="Cargando perfil"><Skeleton className="h-40 w-full" /></Card>
      ) : profile ? (
        <>
          <Card className="flex items-center gap-4 p-5">
            <ProfileAvatar key={profile.auth0Subject} name={profile.name} photoUrl={profile.photoUrl} className="h-20 w-20 text-2xl" />
            <div className="min-w-0">
              <h2 className="break-words text-xl font-semibold text-text">{profile.name}</h2>
              <p className="break-all text-sm text-text-muted">{profile.email || 'Correo no disponible'}</p>
              <p className="mt-1 text-xs text-text-muted">{verificationText(profile.emailVerified)}</p>
            </div>
          </Card>
          <div className="grid gap-6 md:grid-cols-2">
            {/* La identidad viene de Auth0; el perfil de CoBox (iam) puede faltar (404) o fallar. */}
            <DataBoundary
              view={queryView(profileQuery)}
              what="el perfil de CoBox"
              skeleton={<Skeleton className="h-64 w-full" />}
              empty={(
                <>
                  <p className="text-sm text-text-muted">Completa y guarda tus datos para crear tu perfil en CoBox.</p>
                  {form(profile, false)}
                </>
              )}
              onRetry={() => void profileQuery.refetch()}
            >
              {/* Si la relectura falla sobre datos ya vistos, el formulario queda a la vista pero no se guarda. */}
              {(_data, meta) => form(profile, meta.stale)}
            </DataBoundary>
            <AccountSummary profile={profile} />
          </div>
        </>
      ) : (
        <Card className="p-5"><p className="text-sm text-text-muted">Inicia sesión para ver tu perfil.</p></Card>
      )}
    </section>
  );
}
