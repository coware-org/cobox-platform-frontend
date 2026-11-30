import { useState } from 'react';
import { OctagonAlert } from 'lucide-react';
import { Button, Card, FormField, Input } from '@/components/ui';
import { TONE_CLASSES } from '@/components/ui/tone';
import { cn } from '@/utils';
import { toProfilePayload } from '../services/profileMappers';
import type { AccountProfile, ProfileValues, UpdateProfilePayload } from '../types';

type ProfileFormProps = {
  profile: AccountProfile;
  isSubmitting: boolean;
  disabled?: boolean;
  onSubmit: (payload: UpdateProfilePayload) => Promise<boolean>;
};

function FormAlert({ children }: { children: string }) {
  return (
    <p role="alert" className={cn('flex items-start gap-1 text-sm', TONE_CLASSES.critical.fg)}>
      <OctagonAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <span>{children}</span>
    </p>
  );
}

export function ProfileForm({ profile, isSubmitting, disabled = false, onSubmit }: ProfileFormProps) {
  const [draft, setDraft] = useState<ProfileValues | null>(null);
  const [error, setError] = useState<string | null>(null);
  const values = draft ?? { firstName: profile.firstName, lastName: profile.lastName, phone: profile.phone };

  const edit = (field: keyof ProfileValues, value: string) => {
    setDraft({ ...values, [field]: value });
    setError(null);
  };

  const handleSubmit = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (isSubmitting || disabled) return;
    setError(null);
    try {
      const payload = toProfilePayload(profile, values);
      if (await onSubmit(payload)) setDraft(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo guardar el perfil.');
    }
  };

  return (
    <Card className="p-5">
      <form className="space-y-4" onSubmit={(event) => void handleSubmit(event)}>
        <div>
          <h2 className="font-semibold text-text">Datos personales</h2>
          <p className="mt-1 text-sm text-text-muted">Estos cambios se guardan en CoBox.</p>
        </div>
        <FormField label="Correo de la cuenta">
          {(field) => <Input {...field} type="email" value={profile.email} readOnly />}
        </FormField>
        <fieldset disabled={isSubmitting || disabled} className="space-y-4">
          <FormField label="Nombres" required>
            {(field) => (
              <Input {...field} autoComplete="given-name" value={values.firstName} required maxLength={60} onChange={(event) => edit('firstName', event.target.value)} />
            )}
          </FormField>
          <FormField label="Apellidos" required>
            {(field) => (
              <Input {...field} autoComplete="family-name" value={values.lastName} required maxLength={60} onChange={(event) => edit('lastName', event.target.value)} />
            )}
          </FormField>
          <FormField label="Teléfono">
            {(field) => (
              <Input {...field} type="tel" autoComplete="tel" value={values.phone} maxLength={20} onChange={(event) => edit('phone', event.target.value)} />
            )}
          </FormField>
        </fieldset>
        {!profile.email ? <FormAlert>No hay un correo disponible para guardar el perfil.</FormAlert> : null}
        {error ? <FormAlert>{error}</FormAlert> : null}
        <div className="flex justify-end pt-2">
          <Button type="submit" disabled={isSubmitting || disabled || !profile.email}>{isSubmitting ? 'Guardando…' : 'Guardar'}</Button>
        </div>
      </form>
    </Card>
  );
}
