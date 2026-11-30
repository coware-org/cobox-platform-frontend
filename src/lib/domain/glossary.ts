/**
 * Glosario del gestor (ux-foundations R3, `05-auditoria-ux.md` §5.1): un término por concepto,
 * con el género del objeto, y los diccionarios de códigos que no son estados (tipos de
 * incidente, tipos de OT, etiquetas de Rekognition). Los textos de los estados están en
 * `statuses.ts`. Si una pantalla necesita un término que no está, se añade aquí.
 */
import { statusSpec } from './statuses.ts';

const EMPTY = '—';

type Term = { one: string; many: string; gender: 'f' | 'm'; short?: string; none?: string };

export const TERMS = {
  incident: { one: 'Incidente', many: 'Incidentes', gender: 'm' },
  alert: { one: 'Alerta', many: 'Alertas', gender: 'f' },
  evidence: { one: 'Evidencia', many: 'Evidencias', gender: 'f' },
  /** La orden de entrega. Nunca "pedido" ni "servicio". */
  order: { one: 'Orden', many: 'Órdenes', gender: 'f' },
  /** La orden de mantenimiento; "OT" no choca con la orden de entrega. */
  workOrder: { one: 'Orden de trabajo', many: 'Órdenes de trabajo', gender: 'f', short: 'OT' },
  /** Antes "programación". */
  maintenancePlan: { one: 'Plan de mantenimiento', many: 'Planes de mantenimiento', gender: 'm' },
  route: { one: 'Ruta', many: 'Rutas', gender: 'f' },
  vehicle: { one: 'Vehículo', many: 'Vehículos', gender: 'm' },
  driver: { one: 'Conductor', many: 'Conductores', gender: 'm' },
  /** Siempre con su nombre; nunca "Responsable #id". */
  responsible: { one: 'Responsable', many: 'Responsables', gender: 'm', none: 'Sin responsable' },
} as const satisfies Record<string, Term>;

/** `NEW_BACKEND_RULE` → `New Backend Rule`: último recurso para un código sin etiqueta. */
export function humanizeCode(value: string | null | undefined, empty = EMPTY): string {
  if (!value || !value.trim()) return empty;
  return value
    .trim()
    .toLowerCase()
    .split(/[_\s]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}

/** Tipos de `ai_alerts.type` emitidos por `AiValidationRuleEvaluator`. */
export const ALERT_TYPE_LABELS: Record<string, string> = {
  EVIDENCE_CONTEXT_MISMATCH: 'Los datos de la evidencia no coinciden con los registrados en el dispositivo',
  EVIDENCE_REVIEW_REQUIRED: 'La IA no tiene suficiente certeza; revisa la foto',
  EVIDENCE_CONTENT_UNRELATED: 'La imagen no parece relacionada con una entrega o incidente',
  EVIDENCE_RECAPTURE_REQUIRED: 'La foto es borrosa, oscura o ilegible',
  TELEMETRY_MISSING: 'Sin datos de recorrido de la ruta: validación incompleta',
};

/** Tipo de alerta sin el matiz del mensaje (ese lo añade `alertTypeLabel` de SmartVision). */
export function alertTypeName(type: string | null | undefined): string {
  if (!type || !type.trim()) return 'Sin categoría';
  return Object.hasOwn(ALERT_TYPE_LABELS, type) ? ALERT_TYPE_LABELS[type] : humanizeCode(type, 'Sin categoría');
}

/**
 * Tipos de incidente que fija la app (`cobox-platform-mobile/lib/app/constants.dart` y
 * `lib/shared/enums/incident_type.dart`, que también envía `mechanical_failure`).
 */
export const INCIDENT_TYPE_LABELS: Record<string, string> = {
  ACCIDENT: 'Accidente',
  DELAY: 'Retraso',
  DAMAGE: 'Daño',
  LOSS: 'Pérdida',
  THEFT: 'Robo',
  TRAFFIC: 'Tráfico',
  WEATHER: 'Clima',
  MECHANICAL: 'Falla mecánica',
  MECHANICAL_FAILURE: 'Falla mecánica',
  OTHER: 'Otro',
};

const SMARTVISION_PREFIX = 'SMARTVISION_';

/**
 * Tipo de incidente para el gestor. Los creados desde una alerta llevan `SMARTVISION_`; un
 * texto libre que no es un código conocido se muestra tal cual.
 */
export function incidentTypeLabel(type: string | null | undefined): string {
  if (!type || !type.trim()) return EMPTY;
  if (type.startsWith(SMARTVISION_PREFIX)) {
    return `SmartVision: ${alertTypeName(type.slice(SMARTVISION_PREFIX.length))}`;
  }
  const code = type.trim().toUpperCase();
  return Object.hasOwn(INCIDENT_TYPE_LABELS, code) ? INCIDENT_TYPE_LABELS[code] : type;
}

/** Tipo de la orden de trabajo (el mantenimiento: masculino). */
export function maintenanceTypeLabel(type: string | null | undefined): string {
  return statusSpec('maintenance.type', type).label;
}

/**
 * Etiquetas de Amazon Rekognition más frecuentes en el seed y en el dominio (entregas e
 * incidentes de ruta). Una que no esté sale como "Etiqueta: X", nunca sin marcar.
 */
export const VISION_LABELS: Record<string, string> = {
  Accident: 'Accidente',
  Animal: 'Animal',
  Appliance: 'Electrodoméstico',
  Asphalt: 'Asfalto',
  Automobile: 'Automóvil',
  Bag: 'Bolsa',
  Beverage: 'Bebida',
  Blur: 'Foto movida',
  Bottle: 'Botella',
  Box: 'Caja',
  Building: 'Edificio',
  Car: 'Auto',
  Cardboard: 'Cartón',
  Carton: 'Cartón',
  Container: 'Contenedor',
  Cooler: 'Caja térmica',
  Crate: 'Cajón',
  Document: 'Documento',
  Door: 'Puerta',
  Envelope: 'Sobre',
  Fire: 'Fuego',
  Floor: 'Piso',
  Flood: 'Inundación',
  Flower: 'Flor',
  Furniture: 'Mueble',
  Garden: 'Jardín',
  Hand: 'Mano',
  House: 'Casa',
  Human: 'Persona',
  Indoors: 'Interior',
  'License Plate': 'Placa',
  Machine: 'Máquina',
  Outdoors: 'Exterior',
  Package: 'Paquete',
  Pallet: 'Parihuela',
  Paper: 'Papel',
  Person: 'Persona',
  Plant: 'Planta',
  Receipt: 'Comprobante',
  Refrigerator: 'Refrigeradora',
  Road: 'Pista',
  Sack: 'Saco',
  Shelf: 'Estante',
  Smoke: 'Humo',
  Street: 'Calle',
  Tarmac: 'Asfalto',
  Text: 'Texto',
  Tire: 'Llanta',
  Transportation: 'Transporte',
  Truck: 'Camión',
  Van: 'Furgoneta',
  Vehicle: 'Vehículo',
  Wall: 'Pared',
  Warehouse: 'Almacén',
  Water: 'Agua',
  Wheel: 'Rueda',
  Window: 'Ventana',
};

export function visionLabel(name: string | null | undefined): string {
  if (!name || !name.trim()) return EMPTY;
  const label = name.trim();
  return Object.hasOwn(VISION_LABELS, label) ? VISION_LABELS[label] : `Etiqueta: ${label}`;
}
