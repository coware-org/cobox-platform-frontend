import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { PageHeader } from '@/components/common';
import { Button, Card, FormField, Input, Skeleton, useToast } from '@/components/ui';
import { useProfile, useUpdateProfile } from '@/features/profile/hooks';
import { toProfileNameUpdate } from '@/features/profile/services/profileMappers';
import type { UserProfile } from '@/features/profile/types';
import { toastError } from '@/lib/errors';

const NAME_MAX_LENGTH = 60;

function nameError(value: string) {
  if (!value) return 'Completa este campo.';
  if (value.length > NAME_MAX_LENGTH) return `Ingresa hasta ${NAME_MAX_LENGTH} caracteres.`;
}

function SettingsForm({ profile }: { profile: UserProfile }) {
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
    if (updateProfile.isPending) return;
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
      <fieldset className="space-y-4" disabled={updateProfile.isPending}>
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
        <Button type="submit" disabled={updateProfile.isPending}>
          {updateProfile.isPending ? 'Guardando…' : 'Guardar'}
        </Button>
      </div>
    </form>
  );
}

export function SettingsPage() {
  const profileQuery = useProfile();
  const profile = profileQuery.data;

  return (
    <>
      <PageHeader title="Configuración" description="Datos de tu cuenta." />
      <div className="px-4 md:px-8 py-6 space-y-6">
        <Card className="p-5 space-y-4 max-w-xl">
          {profileQuery.isError ? (
            <>
              <p role="alert" className="text-sm text-status-critical-fg">No se pudo cargar la configuración.</p>
              <Button type="button" disabled={profileQuery.isFetching} onClick={() => void profileQuery.refetch()}>
                {profileQuery.isFetching ? 'Cargando…' : 'Reintentar'}
              </Button>
            </>
          ) : profile === undefined ? (
            <Skeleton className="h-8 w-full" />
          ) : profile === null ? (
            <p className="text-sm text-slate-600">
              Aún no tienes un perfil en CoBox. Completa tus datos en{' '}
              <Link to="/profile" className="font-medium text-[#0F766E] underline">
                Perfil
              </Link>{' '}
              para guardar tu configuración.
            </p>
          ) : (
            <SettingsForm key={profile.auth0Subject} profile={profile} />
          )}
        </Card>
      </div>
    </>
  );
}
