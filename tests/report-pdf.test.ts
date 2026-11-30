import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readPrintDocument } from '../src/features/reports/model/printDocument.ts';
import { fileNameFromDisposition, pdfPanelState, type ReportDocument } from '../src/features/reports/model/pdfPanel.ts';

const backendRun = {
  id: 42, template: 'WEEKLY_OPERATIONS', title: 'Operacion semanal', periodStart: '2026-11-23', periodEnd: '2026-11-30',
  trigger: 'SCHEDULED', status: 'COMPLETED', requestedAt: '2026-11-30T12:00:00Z', completedAt: '2026-11-30T12:00:04Z',
  dataBuiltAt: '2026-11-30T07:05:00Z', dataStaleWarning: false, valueCount: 2, supersedesRunId: 40, failureReason: null,
};

test('el documento inyectado se lee con el mismo mapeo que la API', () => {
  const doc = readPrintDocument({
    run: backendRun,
    values: [
      { periodOffset: 0, periodStart: '2026-11-23', periodEnd: '2026-11-30', metric: 'orders_delivered', dims: {}, value: '12', unit: 'count' },
      { periodOffset: 0, periodStart: '2026-11-23', periodEnd: '2026-11-30', metric: 'x', dims: null, value: null, unit: 'raro' },
    ],
    driverNames: { 7: 'Ana Rojas', 8: '  ', 9: 3 },
  });
  assert.ok(doc);
  assert.equal(doc.detail.run.id, '42');
  assert.equal(doc.detail.run.supersedesRunId, '40');
  assert.equal(doc.detail.values[0].value, 12);
  assert.deepEqual(doc.detail.values[1].dims, {});
  assert.equal(doc.detail.values[1].unit, 'count');
  assert.deepEqual([...doc.driverNames], [['7', 'Ana Rojas']]);
});

test('sin documento, sin valores o con un run no completado no se imprime nada', () => {
  assert.equal(readPrintDocument(undefined), null);
  assert.equal(readPrintDocument({ run: backendRun }), null);
  assert.equal(readPrintDocument({ run: { ...backendRun, status: 'PENDING' }, values: [] }), null);
  assert.ok(readPrintDocument({ run: backendRun, values: [] }));
});

const doc = (status: ReportDocument['status']): ReportDocument => ({
  status, requestedAt: '2026-11-30T12:00:05Z', renderedAt: null, renderMs: null, sizeBytes: null, sha256: null,
  attempts: 0, lastError: null,
});

test('el panel del PDF refleja el estado del documento y los codigos HTTP', () => {
  assert.equal(pdfPanelState({ document: doc('PENDING') }), 'pending');
  assert.equal(pdfPanelState({ document: doc('RENDERED') }), 'rendered');
  assert.equal(pdfPanelState({ document: doc('FAILED') }), 'failed');
  assert.equal(pdfPanelState({ httpStatus: 503 }), 'hidden');
  assert.equal(pdfPanelState({ httpStatus: 404 }), 'none');
  assert.equal(pdfPanelState({ httpStatus: 500 }), 'unknown');
});

test('el nombre del archivo sale de Content-Disposition', () => {
  assert.equal(fileNameFromDisposition('attachment; filename="cobox-weekly-2026-11-23-run42.pdf"', 'x.pdf'),
    'cobox-weekly-2026-11-23-run42.pdf');
  assert.equal(fileNameFromDisposition(undefined, 'x.pdf'), 'x.pdf');
});
