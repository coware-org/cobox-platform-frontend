import { useState } from 'react';
import { Button, Dialog } from '@/components/ui';
import { ALERT_NOTE_MAX, validateAlertNote } from '../services/alertDetailState';

type ReopenAlertDialogProps = {
  open: boolean;
  isSubmitting: boolean;
  onClose: () => void;
  onSubmit: (notes: string) => void;
};

/** Reabrir una alerta resuelta (R8.2): la nota es obligatoria, de 5 a 2000 caracteres. */
export function ReopenAlertDialog({
  open,
  isSubmitting,
  onClose,
  onSubmit,
}: ReopenAlertDialogProps) {
  const [notes, setNotes] = useState('');
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = (event: React.FormEvent) => {
    event.preventDefault();
    const result = validateAlertNote(notes);
    if (!result.ok) {
      setError(result.error);
      return;
    }
    setError(null);
    onSubmit(result.notes);
  };

  const handleClose = () => {
    setNotes('');
    setError(null);
    onClose();
  };

  return (
    <Dialog open={open} title="Reabrir alerta" onClose={handleClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="text-sm text-slate-700">
          La alerta vuelve a quedar abierta y se borra su resolución anterior.
          Explica por qué se reabre.
        </p>
        {error && (
          <p className="text-sm font-medium text-[#DC2626] bg-red-50 p-2.5 rounded-lg">
            {error}
          </p>
        )}

        <div>
          <label
            htmlFor="reopen-notes"
            className="block text-sm font-medium text-gray-700 mb-1"
          >
            Motivo de la reapertura
          </label>
          <textarea
            id="reopen-notes"
            placeholder="Por ejemplo: el conductor envió una foto nueva..."
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            maxLength={ALERT_NOTE_MAX}
            disabled={isSubmitting}
            rows={5}
            className="w-full px-3 py-2 border border-gray-300 rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-[#0F766E]"
          />
          <p className="text-xs text-gray-500 mt-1">
            {notes.length}/{ALERT_NOTE_MAX}
          </p>
        </div>

        <div className="flex justify-end gap-2 pt-4 border-t border-[#E2E8F0]">
          <Button
            type="button"
            variant="secondary"
            onClick={handleClose}
            disabled={isSubmitting}
          >
            Cancelar
          </Button>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Reabriendo...' : 'Confirmar reapertura'}
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
