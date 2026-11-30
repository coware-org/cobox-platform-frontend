import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { Button, Card, DataBoundary, FormField, Input, PageHeader, Skeleton, useToast } from '@/components/ui';
import { INLINE_ACTION } from '@/components/ui/tone';
import { useProfile, useUpdateProfile } from '@/features/profile/hooks';
import { toProfileNameUpdate } from '@/features/profile/services/profileMappers';
import type { UserProfile } from '@/features/profile/types';
import { toastError } from '@/lib/errors';
import { queryView } from '@/lib/queryView';

const NAME_MAX_LENGTH = 60;

function nameError(value: string) {
  if (!value) return 'Completa este campo.';
  if (value.length > NAME_MAX_LENGTH) return `Ingresa hasta ${NAME_MAX_LENGTH} caracteres.`;
}

/** `disabled`: la última lectura del perfil falló; guardar podría pisar datos que no vemos. */
function SettingsForm({ profile, disabled }: { profile: UserProfile; disabled: boolean }) {
  const { toast } = useToast();
  const updateProfile = useUpdateProfile();
  const storedNames = { firstName: profile.firstName ?? '', lastName: profile.lastName ?? '' };
  const [draft, setDraft] = useState<typeof storedNames | null>(null);
  const [showErrors, setShowErrors] = useState(false);
  const { firstName, lastName } = draft ?? storedNames;
  const payload = toProfileNameUpdate(profile, firstName, lastName);
  const firstNameError = nameError(payload.firstName);
  const lastNameError = nameError(payload.lastName);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (updateProfile.isPending || disabled) return;
    if (firstNameError || lastNameError) {
      setShowErrors(true);
      return;
    }
    setShowErrors(false);
    try {
      await updateProfile.mutateAsync(payload);
      setDraft(null);
      toast({ title: 'Configuración guardada', type: 'success' });
    } catch (error) {
      toastError(toast, error, 'No se pudo guardar la configuración.');
    }
  };

  return (
    <form className="space-y-4" noValidate onSubmit={(event) => void handleSubmit(event)}>
      <fieldset className="space-y-4" disabled={updateProfile.isPending || disabled}>
        <FormField label="Nombres" required error={showErrors ? firstNameError : undefined}>
          {(field) => (
            <Input
              {...field}
              autoComplete="given-name"
              maxLength={NAME_MAX_LENGTH}
              value={firstName}
              onChange={(event) => setDraft({ firstName: event.target.value, lastName })}
            />
          )}
        </FormField>
        <FormField label="Apellidos" required error={showErrors ? lastNameError : undefined}>
          {(field) => (
            <Input
              {...field}
              autoComplete="family-name"
              maxLength={NAME_MAX_LENGTH}
              value={lastName}
              onChange={(event) => setDraft({ firstName, lastName: event.target.value })}
            />
          )}
        </FormField>
      </fieldset>
      <p className="text-sm text-text-muted">El idioma y la región no se pueden cambiar aquí.</p>
      <div className="flex justify-end pt-2">
        <Button type="submit" disabled={updateProfile.isPending || disabled}>
          {updateProfile.isPending ? 'Guardando…' : 'Guardar'}
        </Button>
      </div>
    </form>
  );
}

function MissingProfile() {
  return (
    <p className="text-sm text-text-muted">
      Aún no tienes un perfil en CoBox. Completa tus datos en{' '}
      <Link to="/profile" className={INLINE_ACTION}>
        Perfil
      </Link>{' '}
      para guardar tu configuración.
    </p>
  );
}

export function SettingsPage() {
  const profileQuery = useProfile();

  return (
    <section className="flex min-w-0 flex-col gap-6">
      <PageHeader title="Configuración" description="Datos de tu cuenta." />
      <Card className="max-w-xl p-5">
        {/* Un 404 de /users/me es un perfil que no existe todavía (null): el vacío, no un error. */}
        <DataBoundary
          view={queryView(profileQuery)}
          what="la configuración"
          skeleton={<Skeleton className="h-40 w-full" />}
          empty={<MissingProfile />}
          onRetry={() => void profileQuery.refetch()}
        >
          {(profile, meta) => profile
            ? <SettingsForm key={profile.auth0Subject} profile={profile} disabled={meta.stale} />
            : <MissingProfile />}
        </DataBoundary>
      </Card>
    </section>
  );
}
