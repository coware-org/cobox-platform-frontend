import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import fixtures from './fixtures/smartvision.json' with { type: 'json' };
import { vite } from './helpers/vite.mjs';

const { AiAnalysisCard } = await vite.ssrLoadModule('/src/features/evidence-analyses/components/AiAnalysisCard.tsx');
const { toAlertDetail } = await vite.ssrLoadModule('/src/features/alerts/services/alertMappers.ts');
const { toAiEvidenceAnalysisView } = await vite.ssrLoadModule('/src/features/evidence-analyses/services/evidenceMappers.ts');

// R10.1 — un unico <AiAnalysisCard> en las tres vistas; el encabezado y el enfasis dependen del contexto.
const detail = toAlertDetail(fixtures.alertDetail);
const analysis = detail.analysis;
const render = (props) => renderToStaticMarkup(createElement(AiAnalysisCard, { analysis, ...props }));
const SECTIONS = ['Conclusión', 'Por qué', 'Tres dimensiones', 'Riesgo de fraude', 'Origen de la captura', 'Detalles técnicos'];

function assertSectionOrder(html) {
  const positions = SECTIONS.map((title) => html.indexOf(`>${title}<`));
  for (const [index, position] of positions.entries()) assert.ok(position > 0, `falta la seccion ${SECTIONS[index]}`);
  assert.deepEqual([...positions].sort((a, b) => a - b), positions, 'las secciones van en el orden del diseño');
}

test('contexto evidence: ficha completa con detalles tecnicos abiertos; el contexto lo nombra el panel', () => {
  const html = render({ context: 'evidence' });
  assert.match(html, /data-context="evidence"/);
  assert.match(html, /Análisis de la evidencia · Foto de incidente/);
  assertSectionOrder(html);
  assert.doesNotMatch(html, /Contexto operativo/, 'lo pinta el panel de Evidencias con nombres y enlaces (U12, U14)');
  assert.match(html, /<details[^>]*open=""/);
  assert.match(html, /Acción recomendada/);
});

test('contexto alert: el porque es protagonista con el mensaje de la alerta y los detalles plegados', () => {
  const html = render({ context: 'alert', alert: detail });
  assert.match(html, /Por qué se generó esta alerta/);
  assertSectionOrder(html);
  assert.match(html, /La IA no tiene suficiente certeza; revisa la foto/);
  assert.match(html, /La IA no tiene suficiente certeza sobre la evidencia \(señal del proveedor 61 %\)/);
  assert.doesNotMatch(html, /Contexto operativo/, 'el contexto ya esta en la seccion de la alerta');
  assert.doesNotMatch(html, /<details[^>]*open=""/);
});

test('contexto incident: conclusion compacta sin accion y sin contexto repetido', () => {
  const html = render({ context: 'incident' });
  assert.match(html, /Evidencia de origen del incidente/);
  assertSectionOrder(html);
  assert.doesNotMatch(html, /Acción recomendada/);
  assert.doesNotMatch(html, /Contexto operativo/);
  assert.doesNotMatch(html, /<details[^>]*open=""/);
});

test('el riesgo es una categoria y los servicios se muestran tal como llegan', () => {
  const html = render({ context: 'evidence' });
  assert.match(html, />Medio</);
  assert.match(html, /hace falta que una persona revise/);
  assert.match(html, /Amazon Rekognition: detección de etiquetas/);
  assert.doesNotMatch(html, /Amazon Textract/, 'no se inventa un servicio que no se llamo');
  assert.match(html, /Road<span[^>]*>72%/);
});

test('un analisis sin ningun dato no pinta ningun 0', () => {
  const empty = toAiEvidenceAnalysisView({ clientEvidenceId: analysis.evidenceId, status: 'COMPLETED', attemptCount: 0 });
  for (const context of ['evidence', 'alert', 'incident']) {
    const html = renderToStaticMarkup(createElement(AiAnalysisCard, { context, analysis: empty }));
    assert.doesNotMatch(html, />0%<|>0<|>0 %</, context);
    assert.match(html, /No medido/);
  }
});

test('una degradacion se explica como fallo del sistema, no del conductor', () => {
  const degraded = toAiEvidenceAnalysisView({
    clientEvidenceId: analysis.evidenceId, status: 'DEGRADED', fraudRisk: 'NOT_EVALUATED',
    degradationReasons: ['TELEMETRY_UNAVAILABLE'], failureCode: null,
  });
  const html = renderToStaticMarkup(createElement(AiAnalysisCard, { context: 'alert', analysis: degraded }));
  assert.match(html, /no son culpa del conductor/);
  assert.match(html, /No se pudo consultar la telemetría de la ruta/);
  assert.match(html, /No evaluado/);
});

// ux-foundations PR 4, tarea 26 (U11): la tarjeta en el contexto de alerta, sin ruido.

const delivery = toAiEvidenceAnalysisView({
  clientEvidenceId: analysis.evidenceId, status: 'COMPLETED', evidenceType: 'DELIVERY_PHOTO', provider: 'AWS',
  verdict: 'NOT_APPLICABLE', reasonCodes: [], fraudRisk: 'LOW', ocrStatus: 'NOT_APPLICABLE',
});

test('una foto de entrega dice "No aplica" una vez para las tres dimensiones y la certeza visual', () => {
  const html = renderToStaticMarkup(createElement(AiAnalysisCard, { context: 'alert', analysis: delivery, alert: detail }));
  assert.match(html, /No aplica a las tres dimensiones ni a la certeza visual/);
  assert.equal(html.match(/Las fotos de entrega no pasan por la validación dimensional/g)?.length, 1, 'el motivo, una sola vez');
  assert.doesNotMatch(html, />Geográfica</, 'sin las tres tarjetas repetidas');
  assert.doesNotMatch(html, /Certeza visual \(validación dimensional/);
});

test('sin "Proveedor (obsoleto)" y el UUID de la evidencia solo en Detalles técnicos (R3.3)', () => {
  for (const context of ['evidence', 'alert', 'incident']) {
    const html = renderToStaticMarkup(createElement(AiAnalysisCard, { context, analysis: delivery, alert: context === 'alert' ? detail : null }));
    assert.doesNotMatch(html, /Proveedor|obsoleto/, context);
    const technical = html.indexOf('Detalles técnicos');
    assert.ok(technical > 0, context);
    assert.equal(html.indexOf(analysis.evidenceId), html.indexOf(analysis.evidenceId, technical), `${context}: el UUID no sale antes`);
  }
});
