export type RouteStatus = 'PLANNED' | 'IN_PROGRESS' | 'COMPLETED' | 'CANCELLED';

export type BackendOrderIdResource = {
  orderId: number;
};

export type BackendRouteResource = {
  id: number;
  title: string | null;
  vehicleId: number | null;
  driverId: number | null;
  ordersIds: BackendOrderIdResource[];
  finishedOrderIds: BackendOrderIdResource[];
  routeStatus: RouteStatus;
  // Horas de planificación, instantes reales y cancelación de fleet (`RouteResource`). Son aditivos:
  // una respuesta antigua no los trae.
  scheduledStart?: string | null;
  estimatedEnd?: string | null;
  startedAt?: string | null;
  completedAt?: string | null;
  notes?: string | null;
  cancelledAt?: string | null;
  cancelReason?: string | null;
  version?: number | null;
};

export type Route = {
  id: string;
  title: string;
  vehicleId: string | null;
  driverId: string | null;
  orderIds: string[];
  finishedOrderIds: string[];
  status: RouteStatus;
  scheduledStart: string | null;
  estimatedEnd: string | null;
  startedAt: string | null;
  completedAt: string | null;
  notes: string | null;
  cancelledAt: string | null;
  cancelReason: string | null;
  version?: number | null;
};

export type CreateRoutePayload = {
  title: string;
  scheduledStart: string;
  estimatedEnd: string;
};

export type RouteOrderPayload = {
  orderId: string;
};

export type AssignDriverPayload = {
  driverId: string;
};

export type AssignVehiclePayload = {
  vehicleId: string;
};
