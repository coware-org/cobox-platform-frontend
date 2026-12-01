import { useEffect, useState } from 'react';
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { Button, ConfirmDialog, DrawerSection, useToast } from '@/components/ui';
import { apiErrorMessage } from '@/lib/errors';
import { formatDateTime } from '@/lib/format';
import { driversService } from '../services';
import type { DriverInvitation } from '../types';

export function DriverInvitationActions({ driverId, invitation, onCancelled }: {
  driverId: string;
  invitation: DriverInvitation;
  onCancelled: () => void;
}) {
  const [confirming, setConfirming] = useState(false);
  const [now, setNow] = useState(Date.now);
  const resendAt = invitation.resendAvailableAt ? Date.parse(invitation.resendAvailableAt) : 0;
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const refresh = () => { void queryClient.invalidateQueries({ queryKey: ['drivers'] }); };

  useEffect(() => {
    if (!resendAt) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.max(0, resendAt - Date.now()));
    return () => clearTimeout(timer);
  }, [resendAt]);

  const resend = useMutation({
    mutationFn: () => driversService.resendInvitation(driverId),
    onSuccess: (driver) => {
      queryClient.setQueryData(['drivers', driverId], driver);
      const sent = driver.invitation?.status === 'SENT';
      toast({ type: sent ? 'success' : 'warning', title: sent ? 'Invitación reenviada' : 'Invitación sin enviar' });
    },
    onError: (error) => toast({ type: 'error', title: apiErrorMessage(error, 'No se pudo reenviar la invitación.') }),
    onSettled: refresh,
  });
  const cancel = useMutation({
    mutationFn: () => driversService.cancelInvitation(driverId),
    onSuccess: () => {
      toast({ type: 'success', title: 'Invitación cancelada' });
      onCancelled();
    },
    onError: (error) => toast({ type: 'error', title: apiErrorMessage(error, 'No se pudo cancelar la invitación.') }),
    onSettled: refresh,
  });
  const busy = resend.isPending || cancel.isPending;
  const waiting = resendAt > now;

  return (
    <DrawerSection title="Invitación">
      <p className="text-sm text-text-muted">
        {invitation.status === 'SENT'
          ? 'Correo enviado. La cuenta se activa en unos minutos después del primer inicio de sesión.'
          : 'Invitación sin enviar.'}
      </p>
      {waiting ? (
        <p className="mt-1 text-xs text-text-muted">Podrás reenviar desde {formatDateTime(invitation.resendAvailableAt)}.</p>
      ) : null}
      <div className="mt-3 flex flex-wrap gap-2">
        <Button variant="secondary" disabled={busy || waiting} onClick={() => resend.mutate()}>Reenviar invitación</Button>
        <Button variant="secondary" disabled={busy} onClick={() => setConfirming(true)}>Cancelar invitación</Button>
      </div>
      <ConfirmDialog
        open={confirming}
        title="¿Cancelar la invitación?"
        body="Se retirará la ficha pendiente. Si la cuenta se creó para esta invitación y todavía no se usó, también se eliminará."
        confirmLabel="Cancelar invitación"
        tone="danger"
        pending={cancel.isPending}
        onClose={() => { if (!cancel.isPending) setConfirming(false); }}
        onConfirm={() => cancel.mutate()}
      />
    </DrawerSection>
  );
}
