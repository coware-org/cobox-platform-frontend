import { useMutation, useQueryClient } from '@tanstack/react-query';
import { ConfirmDialog, useToast } from '@/components/ui';
import { dispatchAvailabilityKey } from '@/features/dispatch/availability';
import { apiErrorMessage } from '@/lib/errors';
import { ordersService } from '../services/ordersService';

export function AdministrativeCloseDialog({ orderId, onClose, onAccepted }: {
  orderId: string;
  onClose: () => void;
  onAccepted: (orderId: string) => void;
}) {
  const queryClient = useQueryClient();
  const { toast } = useToast();
  const close = useMutation({
    mutationFn: (reason: string) => ordersService.closeAdministratively(orderId, reason),
    onSuccess: () => {
      onAccepted(orderId);
      toast({ title: 'Entrega registrada', details: ['La ruta se actualizará al sincronizarse.'], type: 'success' });
      void queryClient.invalidateQueries({ queryKey: ['orders'] });
      void queryClient.invalidateQueries({ queryKey: ['routes', 'fleet'] });
      void queryClient.invalidateQueries({ queryKey: dispatchAvailabilityKey });
    },
    onError: (error) => toast({ title: apiErrorMessage(error, 'No se pudo registrar la entrega'), type: 'error' }),
  });

  return (
    <ConfirmDialog
      open
      title={`Marcar entregada la orden ${orderId}`}
      body="El cierre administrativo dejará constancia del motivo y de quién lo confirmó."
      confirmLabel="Registrar entrega"
      tone="danger"
      note={{ label: 'Motivo del cierre', required: true, maxLength: 500 }}
      pending={close.isPending}
      onClose={() => { if (!close.isPending) onClose(); }}
      onConfirm={(reason) => { if (reason) close.mutate(reason); }}
    />
  );
}
