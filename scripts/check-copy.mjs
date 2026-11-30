#!/usr/bin/env node
/**
 * Palabras sin tilde en los textos de la interfaz (ux-foundations R3.5, 05-auditoria-ux.md §5.3).
 *
 * Lee los literales de cadena y el texto JSX de los archivos, no los identificadores ni los
 * comentarios, y busca las palabras de la lista como palabra completa, sin distinguir mayúsculas.
 * Un falso positivo (por ejemplo, un valor de la API dentro de una cadena) se silencia con
 * `// copy-ok` en la misma línea.
 *
 * Uso:
 *   node scripts/check-copy.mjs              revisa MIGRATED_FILES (lo lanza `npm test`)
 *   node scripts/check-copy.mjs --all        revisa todo src/ (se activa en el PR de cierre)
 *   node scripts/check-copy.mjs a.tsx b.ts   revisa esos archivos
 * Termina en 1 si encuentra alguna.
 */
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = resolve(fileURLToPath(new URL('..', import.meta.url)));

/**
 * Pantallas ya migradas a ux-foundations, relativas a la raíz del repo. Cada PR de pantalla
 * añade las suyas; el PR 13 cambia el valor por defecto a todo `src/`.
 */
export const MIGRATED_FILES = [
  // PR 2: primitivas de presentación y de estado.
  'src/lib/queryView.ts',
  'src/components/ui/tone.ts',
  'src/components/ui/status-badge.tsx',
  'src/components/ui/page-header.tsx',
  'src/components/common/PageHeader.tsx',
  'src/components/ui/kpi-card.tsx',
  'src/components/ui/empty-state.tsx',
  'src/components/common/EmptyState.tsx',
  'src/components/ui/stale-notice.tsx',
  'src/components/ui/degraded-notice.tsx',
  'src/components/ui/data-boundary.tsx',
  'src/components/ui/toast.tsx',
  'src/components/ui/toast-context.ts',
  'src/lib/errors/catalog.ts',
  'src/lib/errors/apiError.ts',
  'src/lib/errors/toast.ts',
  'src/utils/apiError.ts',
  'src/components/ui/api-error-state.tsx',
  'src/components/shared/ApiErrorState.tsx',
  // PR 3: diálogos, panel lateral y formularios.
  'src/components/ui/dialog.tsx',
  'src/components/ui/drawer.tsx',
  'src/components/common/DetailDrawer.tsx',
  'src/components/ui/form-field.tsx',
  'src/components/ui/input.tsx',
  'src/components/ui/select.tsx',
  'src/components/ui/confirm-dialog.tsx',
  'src/components/ui/confirm-note.ts',
  'src/components/ui/detail-list.tsx',
  // PR 4: tabla y estado en la URL.
  'src/components/ui/data-table.tsx',
  'src/components/ui/data-table-layout.ts',
  'src/lib/urlState.ts',
  // PR 4: Alertas IA.
  'src/features/smartvision/pages/SmartVisionPage.tsx',
  'src/features/smartvision/components/CategoryProgress.tsx',
  'src/features/smartvision/model/inbox.ts',
  'src/features/alerts/components/AlertDetailDrawer.tsx',
  'src/features/alerts/components/ActedBy.tsx',
  'src/features/alerts/services/alertDetailState.ts',
  'src/features/evidence-analyses/components/AiAnalysisCard.tsx',
  'src/features/evidence-analyses/components/EvidenceAnalysisDetail.tsx',
  'src/features/evidence-analyses/components/EvidencePhoto.tsx',
  // PR 5: navegación y entidades.
  'src/config/navigation.ts',
  'src/components/layouts/Sidebar.tsx',
  'src/components/layouts/DashboardLayout.tsx',
  'src/lib/domain/entities.ts',
  'src/lib/domain/useEntityName.ts',
  'src/components/ui/entity-link.tsx',
  'src/components/ui/entity-select.tsx',
  'src/components/ui/entity-select-state.ts',
  // PR 6: Incidentes.
  'src/features/incidents/pages/IncidentsPage.tsx',
  'src/features/incidents/model/incidentList.ts',
  'src/features/incidents/components/IncidentDetailDrawer.tsx',
  'src/features/incidents/components/AssignResponsibleDialog.tsx',
  'src/features/incidents/components/CreateIncidentDialog.tsx',
  'src/features/incidents/components/UpdateIncidentStatusDialog.tsx',
  'src/features/incidents/components/responsible.ts',
  'src/features/incidents/labels.ts',
  'src/features/incidents/navigation.ts',
  // PR 7: Evidencias.
  'src/features/evidence-analyses/pages/EvidenceAnalysesPage.tsx',
  'src/features/evidence-analyses/model/history.ts',
  'src/features/evidence-analyses/components/EvidenceRelations.tsx',
  'src/features/evidence-analyses/components/AnalysisInsightsPanel.tsx',
  // PR 8: Mantenimiento.
  'src/features/maintenance/pages/MaintenancePage.tsx',
  'src/features/maintenance/model/workOrders.ts',
  'src/features/maintenance/components/MaintenancePlansView.tsx',
  'src/features/maintenance/components/MaintenancePlanDialog.tsx',
  'src/features/maintenance/components/WorkOrderDialog.tsx',
  'src/features/maintenance/components/WorkOrderDrawer.tsx',
  'src/features/maintenance/services/orderDialogPayloads.ts',
  'src/features/maintenance/services/ruleDrafts.ts',
  'src/features/maintenance/validations/maintenanceSchema.ts',
  'src/lib/domain/statuses.ts',
  // PR 9: Vehículos.
  'src/components/ui/url-search-input.tsx',
  'src/features/vehicles/pages/VehiclesPage.tsx',
  'src/features/vehicles/model/vehicleList.ts',
  'src/features/vehicles/components/CreateVehicleDialog.tsx',
  'src/features/vehicles/components/UpdateVehicleStatusDialog.tsx',
  'src/features/vehicles/components/VehicleDrawer.tsx',
  'src/features/vehicles/services/vehicleMapper.ts',
  'src/features/vehicles/validations/index.ts',
  // PR 9: Conductores.
  'src/features/drivers/pages/DriversPage.tsx',
  'src/features/drivers/components/DriverDrawer.tsx',
  'src/features/routes/components/AssignDriverToRouteDialog.tsx',
  // PR 10: Órdenes.
  'src/features/orders/pages/OrdersPage.tsx',
  'src/features/orders/model/orderList.ts',
  'src/features/orders/components/OrderDrawer.tsx',
  'src/features/orders/components/OrderTraceability.tsx',
  // PR 10: Rutas (la tarjeta y el diálogo de asignación los rehace el despacho, paso 3).
  'src/features/routes/pages/RoutesPage.tsx',
  'src/features/routes/components/RouteDrawer.tsx',
  // attention-dashboard W2: filtros de atención de Rutas.
  'src/features/routes/model/attentionFilters.ts',
  // PR 11: Dashboard (solo primitivas).
  'src/features/dashboard/pages/DashboardPage.tsx',
  'src/features/dashboard/components/DashboardStatusChart.tsx',
  'src/features/dashboard/components/RouteOverviewPanel.tsx',
  'src/features/dashboard/components/VehicleHealthPanel.tsx',
  'src/features/dashboard/utils/dashboardKpis.ts',
  'src/features/dashboard/utils/statusChart.ts',
  'src/features/dashboard/utils/summaryLabels.ts',
  // attention-dashboard W2: destinos de los KPI.
  'src/features/dashboard/model/targets.ts',
  // attention-dashboard W1: barra segmentada.
  'src/components/ui/status-breakdown.tsx',
  // PR 12: Reportes.
  'src/features/reports/pages/ReportsPage.tsx',
  'src/features/reports/pages/ReportRunPage.tsx',
  'src/features/reports/components/ReportHeader.tsx',
  'src/features/reports/components/ReportRunsTable.tsx',
  'src/features/reports/components/KpiGrid.tsx',
  'src/features/reports/components/TemplateViews.tsx',
  'src/features/reports/model/failure.ts',
  'src/features/reports/model/templates.ts',
  // PR 12: Soporte.
  'src/modules/support/pages/SupportPage.tsx',
  'src/modules/support/pages/TicketDetailPage.tsx',
  'src/modules/support/components/TicketRow.tsx',
  'src/modules/support/components/TicketTable.tsx',
  'src/modules/support/components/TicketTimeline.tsx',
  'src/modules/support/components/SearchBar.tsx',
  'src/modules/support/components/FilterDropdown.tsx',
  'src/modules/support/constants.ts',
  'src/modules/support/utils.ts',
  // PR 12: Perfil y Configuración.
  'src/features/profile/pages/ProfilePage.tsx',
  'src/features/profile/components/ProfileForm.tsx',
  'src/features/profile/components/ProfileAvatar.tsx',
  'src/features/settings/pages/SettingsPage.tsx',
];

/** Sin tilde → con tilde. "esta" no está: también es un demostrativo correcto. */
const WORDS = [
  'vehiculo', 'vehiculos', 'ordenes', 'programacion', 'programaciones', 'analisis', 'gestion',
  'configuracion', 'tecnico', 'tecnicos', 'odometro', 'razon', 'critica', 'criticas', 'critico',
  'criticos', 'averia', 'averias', 'inspeccion', 'dias', 'ultima', 'ultimas', 'ultimo', 'ultimos',
  'categoria', 'categorias', 'informacion', 'sesion', 'aun', 'todavia', 'numero', 'pagina',
  'codigo', 'telefono', 'descripcion', 'direccion', 'ubicacion', 'validacion', 'conexion',
  'version', 'transito', 'electronico',
];

const WORD_PATTERN = new RegExp(`(?<![\\p{L}\\p{N}_$])(${WORDS.join('|')})(?![\\p{L}\\p{N}_$])`, 'giu');

// Tras estos caracteres, una "/" abre un regex y no es una división.
const REGEX_PRECEDERS = new Set(['', '(', ',', '=', ':', '[', '!', '&', '|', '?', '{', '}', ';', '+', '-', '*', '%', '>', '~', '^']);
const REGEX_KEYWORDS = /(?:^|[^\w$])(?:return|typeof|case|do|else|in|of|void|yield|await|delete|new)$/;
const MODULE_SPECIFIER = /(?:\bfrom|\bimport\s*\(?|\brequire\s*\()\s*$/;

/**
 * Literales de cadena (con su línea) y el código sin comentarios ni cadenas, que conserva los
 * saltos de línea para ubicar el texto JSX.
 */
function scan(source) {
  const literals = [];
  let code = '';
  let line = 1;
  let i = 0;
  let braceDepth = 0;
  const templates = [];

  const blank = (text) => text.replace(/[^\n]/g, ' ');
  const lastSignificant = () => code.trimEnd().slice(-1);

  const readTemplate = () => {
    // i apunta justo después de "`" o de la "}" que cierra una interpolación.
    let text = '';
    const startLine = line;
    while (i < source.length) {
      const ch = source[i];
      if (ch === '\\') {
        text += source.slice(i, i + 2);
        i += 2;
        continue;
      }
      if (ch === '`') {
        i += 1;
        literals.push({ text, line: startLine });
        code += blank(text) + '`';
        return;
      }
      if (ch === '$' && source[i + 1] === '{') {
        i += 2;
        literals.push({ text, line: startLine });
        code += blank(text) + '${';
        templates.push(braceDepth);
        return;
      }
      if (ch === '\n') line += 1;
      text += ch;
      i += 1;
    }
    literals.push({ text, line: startLine });
  };

  while (i < source.length) {
    const ch = source[i];
    const next = source[i + 1];
    if (ch === '/' && next === '/') {
      const end = source.indexOf('\n', i);
      const stop = end === -1 ? source.length : end;
      code += blank(source.slice(i, stop));
      i = stop;
    } else if (ch === '/' && next === '*') {
      const end = source.indexOf('*/', i + 2);
      const stop = end === -1 ? source.length : end + 2;
      const comment = source.slice(i, stop);
      line += comment.split('\n').length - 1;
      code += blank(comment);
      i = stop;
    } else if (
      ch === '/' &&
      next !== '>' && // `<Tag />`
      code.slice(-1) !== '<' && // `</Tag>`
      (REGEX_PRECEDERS.has(lastSignificant()) || REGEX_KEYWORDS.test(code.trimEnd()))
    ) {
      let j = i + 1;
      let inClass = false;
      while (j < source.length && source[j] !== '\n') {
        if (source[j] === '\\') j += 1;
        else if (source[j] === '[') inClass = true;
        else if (source[j] === ']') inClass = false;
        else if (source[j] === '/' && !inClass) break;
        j += 1;
      }
      if (source[j] === '/') {
        code += blank(source.slice(i, j + 1));
        i = j + 1;
      } else {
        // Sin cierre en la línea no es un regex (por ejemplo, `{a}/{b}` en texto JSX).
        code += ch;
        i += 1;
      }
    } else if (ch === "'" || ch === '"') {
      let j = i + 1;
      let text = '';
      while (j < source.length && source[j] !== ch && source[j] !== '\n') {
        if (source[j] === '\\') {
          text += source.slice(j, j + 2);
          j += 2;
        } else {
          text += source[j];
          j += 1;
        }
      }
      if (!MODULE_SPECIFIER.test(code)) literals.push({ text, line });
      // Sin comilla de cierre en la línea (un apóstrofo en texto JSX): el salto no se consume.
      const closed = source[j] === ch;
      code += ch + blank(text) + (closed ? ch : '');
      i = closed ? j + 1 : j;
    } else if (ch === '`') {
      code += '`';
      i += 1;
      readTemplate();
    } else if (ch === '}' && templates.length && templates[templates.length - 1] === braceDepth) {
      templates.pop();
      code += '}';
      i += 1;
      readTemplate();
    } else {
      if (ch === '{') braceDepth += 1;
      if (ch === '}') braceDepth -= 1;
      if (ch === '\n') line += 1;
      code += ch;
      i += 1;
    }
  }
  return { literals, code };
}

/** Avisos de un archivo: `{ file, line, word, text }`. */
export function findCopyIssues(source, file) {
  const { literals, code } = scan(source);
  const texts = [...literals];
  if (file.endsWith('.tsx')) {
    // Texto entre etiquetas (`>texto<`, `>texto{`) o tras una expresión (`}texto<`).
    for (const match of code.matchAll(/>([^<>{}]+)[<{]|\}([^<>{}]+)</g)) {
      const text = match[1] ?? match[2];
      // `=>` y `>=` no cierran una etiqueta, y lo que parece código no es texto.
      if (code[match.index - 1] === '=' || text.startsWith('=')) continue;
      if (/[;=]|\b(?:const|let|return|if|else)\b/.test(text)) continue;
      const offset = match.index + 1;
      const firstChar = offset + text.search(/\S/);
      if (firstChar < offset) continue;
      const startLine = code.slice(0, firstChar).split('\n').length;
      text.trim().split('\n').forEach((part, index) => texts.push({ text: part, line: startLine + index }));
    }
  }
  const sourceLines = source.split('\n');
  const issues = [];
  for (const { text, line } of texts) {
    text.split('\n').forEach((part, index) => {
      const at = line + index;
      if (sourceLines[at - 1]?.includes('copy-ok')) return;
      for (const match of part.matchAll(WORD_PATTERN)) {
        issues.push({ file, line: at, word: match[1], text: part.trim() });
      }
    });
  }
  return issues.sort((a, b) => a.line - b.line);
}

function sourceFiles(dir) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sourceFiles(path);
    return /\.(ts|tsx)$/.test(name) && !name.endsWith('.d.ts') ? [path] : [];
  });
}

/** Revisa archivos (rutas relativas a la raíz del repo o absolutas). */
export function checkFiles(files) {
  return files.flatMap((file) => {
    const path = resolve(ROOT, file);
    return findCopyIssues(readFileSync(path, 'utf8'), relative(ROOT, path));
  });
}

function main(args) {
  const files = args.includes('--all') ? sourceFiles(join(ROOT, 'src')) : args.length ? args : MIGRATED_FILES;
  const issues = checkFiles(files);
  for (const issue of issues) {
    console.log(`${issue.file}:${issue.line}  «${issue.word}» en "${issue.text}"`);
  }
  if (issues.length) {
    console.log(`\n${issues.length} palabras sin tilde en ${new Set(issues.map((issue) => issue.file)).size} archivos.`);
    process.exitCode = 1;
  }
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  main(process.argv.slice(2));
}
