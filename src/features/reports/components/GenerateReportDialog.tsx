import { useMemo, useState } from 'react';
import { Button, Dialog, Select } from '@/components/ui';
import { errorMessage, useRequestReportRun } from '../hooks';
import { businessToday, closedPeriods, formatPeriod } from '../model/periods';
import type { ReportRun, ReportTemplate, ReportTemplateCode } from '../types';

type GenerateReportDialogProps = {
  open: boolean;
  templates: ReportTemplate[];
  onClose: () => void;
  onRequested: (run: ReportRun) => void;
};

const PERIODS_OFFERED = 12;

export function GenerateReportDialog({ open, templates, onClose, onRequested }: GenerateReportDialogProps) {
  const [templateCode, setTemplateCode] = useState<ReportTemplateCode | ''>('');
  const [periodStart, setPeriodStart] = useState('');
  const request = useRequestReportRun();

  const template = templates.find((item) => item.code === templateCode) ?? templates[0];
  const periods = useMemo(
    () => (template ? closedPeriods(template.periodType, businessToday(), PERIODS_OFFERED) : []),
    [template],
  );
  const selectedStart = periodStart || periods[0]?.start || '';

  const submit = () => {
    if (!template || !selectedStart) return;
    request.mutate(
      { template: template.code, periodStart: selectedStart },
      { onSuccess: (run) => { onRequested(run); setPeriodStart(''); } },
    );
  };

  const close = () => {
    request.reset();
    onClose();
  };

  return (
    <Dialog open={open} title="Generar reporte" onClose={close}>
      <div className="space-y-4">
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-text-muted">Plantilla</span>
          <Select aria-label="Plantilla"
            value={template?.code ?? ''}
            onChange={(event) => { setTemplateCode(event.target.value as ReportTemplateCode); setPeriodStart(''); }}
          >
            {templates.map((item) => <option key={item.code} value={item.code}>{item.title}</option>)}
          </Select>
        </label>
        <label className="block space-y-1 text-sm">
          <span className="font-medium text-text-muted">Periodo (solo periodos cerrados)</span>
          <Select aria-label="Periodo (solo periodos cerrados)" value={selectedStart} onChange={(event) => setPeriodStart(event.target.value)}>
            {periods.map((period) => (
              <option key={period.start} value={period.start}>{formatPeriod(period.start, period.end)}</option>
            ))}
          </Select>
        </label>
        {request.isError ? (
          <p className="rounded-lg bg-status-critical-bg p-3 text-sm text-status-critical-fg">
            {errorMessage(request.error) ?? 'No se pudo pedir el reporte. Inténtalo de nuevo.'}
          </p>
        ) : null}
        <div className="flex justify-end gap-2">
          <Button variant="secondary" onClick={close}>Cancelar</Button>
          <Button onClick={submit} disabled={request.isPending || !template || !selectedStart}>
            {request.isPending ? 'Pidiendo...' : 'Generar'}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}
