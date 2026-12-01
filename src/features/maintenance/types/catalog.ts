export type PriceStatus = 'SIMULADO' | 'PENDIENTE' | 'VERIFICADO';
export type PartCompatibility = 'COMPATIBLE' | 'INCOMPATIBLE' | 'UNKNOWN';
export type VehicleModelMatch = 'EXACT' | 'EQUIVALENT';

type CatalogVerification = { verificationStatus: PriceStatus; sourceRef: string | null };
type ModelRef = { id: number; code: string; brand: string; model: string };
type SupplierRef = { id: number; code: string; legalName: string };
type Validity = { validFrom: string; validTo: string | null; current: boolean };

export type CatalogVehicleModel = ModelRef & CatalogVerification & {
  vehicleType: string;
  engine: string | null;
  fuelType: string | null;
  capacityKgRef: number | null;
  engineHoursSource: string | null;
  kmPerDayRef: number | null;
  vehicleIds: number[];
};

export type AssignVehicleModelPayload = {
  vehicleModelId: number;
  matchType: VehicleModelMatch;
  note?: string;
};

export type CatalogVehicleAssignment = {
  vehicleId: number;
  vehicleModelId: number;
  vehicleModelCode: string;
  brand: string;
  model: string;
  matchType: VehicleModelMatch;
  note: string | null;
  assignedAt: string;
  assignedBy: string;
};

export type CatalogSupplier = SupplierRef & {
  taxId: string | null;
  country: string;
  currency: string;
  leadTimeDays: number | null;
  district: string | null;
  email: string | null;
  phone: string | null;
  active: boolean;
  sourceRef: string | null;
};

export type CatalogPrice = CatalogVerification & Validity & {
  id: number;
  supplier: SupplierRef;
  currency: string;
  unitCost: number;
  igvRate: number;
  unitPrice: number;
  preferred: boolean;
};

export type CatalogPart = {
  id: number;
  sku: string;
  description: string;
  unit: string;
  vmrsSystem: string;
  vmrsAssembly: string | null;
  vmrsComponent: string | null;
  manufacturerPartNumber: string | null;
  active: boolean;
  verificationStatus: PriceStatus;
  preferredSupplier: SupplierRef | null;
  currentPrice: CatalogPrice | null;
  onHand: number;
  reorderPoint: number;
  lowStock: boolean;
  compatibility: PartCompatibility | null;
};

export type CatalogPartFilters = {
  vehicleId?: number;
  vehicleModelId?: number;
  vmrsSystem?: string;
  q?: string;
  lowStock?: boolean;
  limit?: number;
  cursor?: string;
};

export type CatalogPartPage = {
  items: CatalogPart[];
  nextCursor: string | null;
  vehicleId: number | null;
  vehicleModelId: number | null;
  vehicleModelCode: string | null;
  warnings: string[];
};

export type CatalogStock = {
  locationId: number;
  locationCode: string;
  locationName: string;
  onHand: number;
  reorderPoint: number;
  lowStock: boolean;
};

export type CatalogStockMovement = {
  id: number;
  type: 'RECEIPT' | 'ISSUE' | 'RETURN' | 'ADJUSTMENT';
  quantity: number;
  locationCode: string;
  maintenanceOrderId: number | null;
  partLineId: number | null;
  supplierId: number | null;
  documentRef: string | null;
  note: string | null;
  createdAt: string;
  createdBy: string;
};

export type CatalogStockReceipt = { movement: CatalogStockMovement; stock: CatalogStock };
export type ReceiveCatalogStockPayload = { quantity: number; supplierId?: number; documentRef: string };

export type CatalogPartDetail = {
  part: CatalogPart;
  prices: CatalogPrice[];
  vehicleModels: ModelRef[];
  stock: CatalogStock[];
  recentMovements: CatalogStockMovement[];
};

export type CatalogLaborRate = CatalogVerification & Validity & {
  id: number;
  code: string;
  description: string;
  supplier: SupplierRef | null;
  currency: string;
  hourlyCost: number;
  igvRate: number;
  hourlyPrice: number;
};

export type CatalogPlan = CatalogVerification & {
  id: number;
  code: string;
  name: string;
  vehicleModelId: number;
  vehicleModelCode: string;
  intervalKm: number | null;
  intervalEngineHours: number | null;
  intervalDays: number | null;
  leadKm: number | null;
  leadEngineHours: number | null;
  leadDays: number | null;
  toleranceKm: number | null;
  toleranceDays: number | null;
  supersedesPlanId: number | null;
  supersedesPlanCode: string | null;
  defaultLaborRateCode: string | null;
  active: boolean;
  tasks: CatalogPlanTask[];
};

export type CatalogPlanTask = {
  id: number;
  seq: number;
  description: string;
  vmrsSystem: string | null;
  vmrsAssembly: string | null;
  vmrsComponent: string | null;
  standardLaborHours: number;
  parts: { partId: number; sku: string; description: string; unit: string; quantity: number }[];
};

type VmrsNode = { code: string; name: string; verificationStatus: PriceStatus };
export type CatalogVmrsSystem = VmrsNode & {
  sourceRef: string | null;
  assemblies: (VmrsNode & { components: VmrsNode[] })[];
};
