import { useId, type FormEvent, type InputHTMLAttributes } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { Button, Dialog, FormField, Input, useToast } from '@/components/ui';
import { apiErrorCode, apiErrorMessage } from '@/lib/errors';
import { driversService } from '../services';
import type { InviteDriverPayload } from '../types';

type InputAttributes = Pick<InputHTMLAttributes<HTMLInputElement>, 'type' | 'autoComplete' | 'minLength' | 'maxLength'>;
type InvitationField = InputAttributes & { name: keyof InviteDriverPayload; label: string; required?: boolean };

const FIELDS: InvitationField[] = [
  { name: 'email', label: 'Correo', type: 'email', autoComplete: 'off', maxLength: 255, required: true },
  { name: 'givenName', label: 'Nombres', maxLength: 60, required: true },
  { name: 'familyName', label: 'Apellidos', maxLength: 60, required: true },
  { name: 'licenceNumber', label: 'Número de licencia', minLength: 9, maxLength: 10, required: true },
  { name: 'licenceExpiresOn', label: 'Vencimiento de la licencia', type: 'date', required: true },
  { name: 'licenceCategory', label: 'Categoría de licencia (opcional)', maxLength: 10 },
];

function invitationFieldError(error: unknown) {
  const code = apiErrorCode(error);
  if (code === 'LICENCE_NUMBER_TAKEN') return { name: 'licenceNumber', message: 'Esta licencia ya está registrada.' };
  if (code === 'DRIVER_ALREADY_EXISTS' || code === 'IDENTITY_LINKED_TO_OTHER_DRIVER' || code === 'INVITATION_ALREADY_EXISTS') {
    return { name: 'email', message: apiErrorMessage(error) };
  }
  if (isAxiosError(error) && error.response?.status === 400 && typeof error.response.data?.message === 'string') {
    const [name, message] = error.response.data.message.split(/: */u, 2);
    if (message && FIELDS.some((field) => field.name === name)) return { name, message };
  }
  return null;
}

export function CreateDriverInvitationDialog({ onClose, onInvited }: {
  onClose: () => void;
  onInvited: (id: string) => void;
}) {
  const formId = useId();
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const send = useMutation({
    mutationFn: driversService.inviteDriver,
    onSuccess: (driver) => {
      queryClient.setQueryData(['drivers', driver.id], driver);
      void queryClient.invalidateQueries({ queryKey: ['drivers'] });
      const sent = driver.invitation?.status === 'SENT';
      toast({ type: sent ? 'success' : 'warning', title: sent ? 'Invitación enviada' : 'Conductor registrado. Invitación sin enviar.' });
      onInvited(driver.id);
    },
  });
  const fieldError = invitationFieldError(send.error);
  const close = () => { if (!send.isPending) onClose(); };
  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    if (send.isPending) return;
    const data = new FormData(event.currentTarget);
    const field = (name: keyof InviteDriverPayload) => String(data.get(name) ?? '').trim();
    send.mutate({
      email: field('email'),
      givenName: field('givenName'),
      familyName: field('familyName'),
      licenceNumber: field('licenceNumber'),
      licenceExpiresOn: field('licenceExpiresOn'),
      licenceCategory: field('licenceCategory') || undefined,
    });
  };

  return (
    <Dialog open size="md" title="Invitar conductor" onClose={close}
      description="El conductor recibirá un correo con el enlace para crear su contraseña y entrar a CoBox."
      footer={<>
        <Button variant="secondary" onClick={close} disabled={send.isPending}>Cancelar</Button>
        <Button type="submit" form={formId} disabled={send.isPending} aria-busy={send.isPending || undefined}>
          {send.isPending ? 'Enviando…' : 'Enviar invitación'}
        </Button>
      </>}>
      <form id={formId} onSubmit={submit} className="grid gap-4 sm:grid-cols-2">
        {FIELDS.map(({ name, label, required, ...attributes }) => (
          <FormField key={name} label={label} required={required}
            className={name === 'email' ? 'sm:col-span-2' : undefined}
            error={fieldError?.name === name ? fieldError.message : undefined}>
            {(field) => <Input {...field} {...attributes} name={name} required={required} disabled={send.isPending} />}
          </FormField>
        ))}
        {send.isError ? (
          <p role="alert" className="text-sm text-status-critical-fg sm:col-span-2">
            {fieldError ? 'Revisa el campo marcado e inténtalo de nuevo.' : apiErrorMessage(send.error, 'No se pudo invitar al conductor.')}
          </p>
        ) : null}
      </form>
    </Dialog>
  );
}
