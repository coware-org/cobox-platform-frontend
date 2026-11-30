import { useEffect, useMemo } from 'react';
import { COLOR_TOKENS } from '@/lib/tokens';
import { MonthlyServiceView, NarrativePanel, ReportHeader, SystemAiView, WeeklyOperationsView } from '../components';
import { PrintModeContext } from '../components/printMode';
import { PRINT_DATA_GLOBAL, PRINT_READY_GLOBAL, readPrintDocument } from '../model/printDocument';

declare global {
  interface Window {
    [PRINT_DATA_GLOBAL]?: unknown;
    [PRINT_READY_GLOBAL]?: boolean;
  }
}

/** Espera a fuentes, a dos frames y a que ResponsiveContainer mida antes de declararse lista. */
function signalReadyWhenPainted(): () => void {
  let cancelled = false;
  void document.fonts.ready.then(() => {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      window.setTimeout(() => {
        if (!cancelled) window[PRINT_READY_GLOBAL] = true;
      }, 300);
    }));
  });
  return () => { cancelled = true; };
}

/**
 * Ruta de impresion del renderer de PDF (spec report-pdf-web). Fuera de la autenticacion y sin red:
 * dibuja solo el documento inyectado en window.__COBOX_REPORT__ con los mismos componentes de la app.
 */
export function PrintReportPage() {
  const printDocument = useMemo(() => readPrintDocument(window[PRINT_DATA_GLOBAL]), []);

  useEffect(() => {
    // El fondo de la app es gris: en el PDF la pagina entera debe ser blanca.
    document.documentElement.style.background = COLOR_TOKENS.surface;
    document.body.style.background = COLOR_TOKENS.surface;
    return printDocument ? signalReadyWhenPainted() : undefined;
  }, [printDocument]);

  if (!printDocument) {
    return <main className="p-8 text-sm text-text-muted">Sin datos de reporte.</main>;
  }

  const { detail, driverNames } = printDocument;
  return (
    <PrintModeContext.Provider value={true}>
      <main className="report-print w-full space-y-6 bg-surface py-2 text-text">
        <ReportHeader run={detail.run} version={{ isCurrent: true, newerRunId: null }} />
        <NarrativePanel narrative={detail.narrative} pending={false} />
        {detail.run.template === 'WEEKLY_OPERATIONS' ? (
          <WeeklyOperationsView values={detail.values} driverNames={driverNames} />
        ) : detail.run.template === 'MONTHLY_SERVICE' ? (
          <MonthlyServiceView values={detail.values} />
        ) : (
          <SystemAiView values={detail.values} />
        )}
      </main>
    </PrintModeContext.Provider>
  );
}
