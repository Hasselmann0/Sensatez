// ============================================================================
// Enums (espelham Sensatez.Domain.Enums.InspectionEnums)
// ============================================================================

export enum InspectionType {
  Entry = 1,
  Exit = 2,
  ComplementaryCheck = 3
}

export enum InspectionStatus {
  Draft = 1,
  Completed = 2,
  Cancelled = 3
}

export enum InspectionItemCondition {
  Good = 1,
  Regular = 2,
  Poor = 3,
  NotApplicable = 4,
  NotTested = 5
}

export interface InspectionEnumMeta<T extends number = number> {
  value: T;
  label: string;
  shortLabel?: string;
  badgeClass: string;
  dotColor: string;
}

export const INSPECTION_TYPE_META: Record<InspectionType, InspectionEnumMeta<InspectionType>> = {
  [InspectionType.Entry]: {
    value: InspectionType.Entry,
    label: 'Vistoria de Entrada',
    shortLabel: 'Entrada',
    badgeClass: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
    dotColor: '#10B981'
  },
  [InspectionType.Exit]: {
    value: InspectionType.Exit,
    label: 'Vistoria de Saída',
    shortLabel: 'Saída',
    badgeClass: 'bg-amber-500/15 text-amber-400 border border-amber-500/30',
    dotColor: '#F59E0B'
  },
  [InspectionType.ComplementaryCheck]: {
    value: InspectionType.ComplementaryCheck,
    label: 'Conferência Complementar',
    shortLabel: 'Complementar',
    badgeClass: 'bg-sky-500/15 text-sky-400 border border-sky-500/30',
    dotColor: '#0EA5E9'
  }
};

export const INSPECTION_STATUS_META: Record<InspectionStatus, InspectionEnumMeta<InspectionStatus>> = {
  [InspectionStatus.Draft]: {
    value: InspectionStatus.Draft,
    label: 'Em Rascunho',
    shortLabel: 'Rascunho',
    badgeClass: 'bg-zinc-500/15 text-zinc-300 border border-zinc-500/30',
    dotColor: '#A1A1AA'
  },
  [InspectionStatus.Completed]: {
    value: InspectionStatus.Completed,
    label: 'Concluída',
    shortLabel: 'Concluída',
    badgeClass: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
    dotColor: '#10B981'
  },
  [InspectionStatus.Cancelled]: {
    value: InspectionStatus.Cancelled,
    label: 'Cancelada',
    shortLabel: 'Cancelada',
    badgeClass: 'bg-rose-500/15 text-rose-400 border border-rose-500/30',
    dotColor: '#EF4444'
  }
};

/**
 * Rótulos PT-BR oficiais dos 5 critérios de avaliação do checklist de vistoria.
 */
export const INSPECTION_ITEM_CONDITION_META: Record<
  InspectionItemCondition,
  InspectionEnumMeta<InspectionItemCondition>
> = {
  [InspectionItemCondition.Good]: {
    value: InspectionItemCondition.Good,
    label: 'Bom',
    shortLabel: 'Bom',
    badgeClass: 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30',
    dotColor: '#10B981'
  },
  [InspectionItemCondition.Regular]: {
    value: InspectionItemCondition.Regular,
    label: 'Regular',
    shortLabel: 'Regular',
    badgeClass: 'bg-amber-500/15 text-amber-400 border border-amber-500/30',
    dotColor: '#F59E0B'
  },
  [InspectionItemCondition.Poor]: {
    value: InspectionItemCondition.Poor,
    label: 'Ruim',
    shortLabel: 'Ruim',
    badgeClass: 'bg-rose-500/15 text-rose-400 border border-rose-500/30',
    dotColor: '#EF4444'
  },
  [InspectionItemCondition.NotApplicable]: {
    value: InspectionItemCondition.NotApplicable,
    label: 'Não se aplica',
    shortLabel: 'N/A',
    badgeClass: 'bg-zinc-500/15 text-zinc-400 border border-zinc-500/30',
    dotColor: '#71717A'
  },
  [InspectionItemCondition.NotTested]: {
    value: InspectionItemCondition.NotTested,
    label: 'Não testado',
    shortLabel: 'Não testado',
    badgeClass: 'bg-sky-500/15 text-sky-400 border border-sky-500/30',
    dotColor: '#0EA5E9'
  }
};

export const INSPECTION_CONDITION_OPTIONS: ReadonlyArray<
  InspectionEnumMeta<InspectionItemCondition>
> = [
  INSPECTION_ITEM_CONDITION_META[InspectionItemCondition.Good],
  INSPECTION_ITEM_CONDITION_META[InspectionItemCondition.Regular],
  INSPECTION_ITEM_CONDITION_META[InspectionItemCondition.Poor],
  INSPECTION_ITEM_CONDITION_META[InspectionItemCondition.NotApplicable],
  INSPECTION_ITEM_CONDITION_META[InspectionItemCondition.NotTested]
];

// ============================================================================
// Request DTOs (espelham Sensatez.Application.DTOs.Requests.InspectionRequests)
// ============================================================================

export interface CreateInspectionRequest {
  propertyId: string;
  leaseContractId?: string | null;
  tenantId?: string | null;
  type: InspectionType;
  inspectionDate: string; // YYYY-MM-DD (DateOnly)
  inspectionTime?: string | null;
  inspectorName: string;
  accompaniedBy?: string | null;
  contractReference?: string | null;
  approximateAreaSqm?: number | null;
  isFurnished: boolean;
  keysAndControlsCount?: string | null;
}

export interface UpdateInspectionRequest {
  type: InspectionType;
  inspectionDate: string; // YYYY-MM-DD (DateOnly)
  inspectionTime?: string | null;
  inspectorName: string;
  accompaniedBy?: string | null;
  contractReference?: string | null;
  approximateAreaSqm?: number | null;
  isFurnished: boolean;
  keysAndControlsCount?: string | null;
  agreementsAndNotes?: string | null;
  leaseContractId?: string | null;
  tenantId?: string | null;
  updateLeaseAndTenant?: boolean;
}

export interface UpdateInspectionStatusRequest {
  status: InspectionStatus;
}

export interface CreateInspectionRoomRequest {
  name: string;
  roomTemplateKey?: string | null;
  sortOrder?: number | null;
}

export interface ChecklistItemUpsertRequest {
  id?: string | null;
  category: string;
  condition: InspectionItemCondition;
  observations?: string | null;
  isAiSuggested: boolean;
  sortOrder: number;
}

export interface UpdateInspectionRoomRequest {
  name: string;
  sortOrder: number;
  inspectorQuickNotes?: string | null;
  checklistItems: ChecklistItemUpsertRequest[];
}

export interface RequestPhotoUploadUrlRequest {
  inspectionRoomId?: string | null;
  contentType: string;
  fileSizeBytes: number;
  isComplementary: boolean;
}

export interface ConfirmPhotoUploadRequest {
  inspectionRoomId?: string | null;
  objectKey: string;
  localDetail: string;
  contentType: string;
  fileSizeBytes: number;
  isComplementary: boolean;
  sortOrder?: number | null;
}

export interface UpdatePhotoRequest {
  localDetail: string;
  sortOrder?: number | null;
}

export interface OccurrenceItemRequest {
  location: string;
  description: string;
  actionPlan?: string | null;
  sortOrder: number;
}

export interface UpdateOccurrencesRequest {
  occurrences: OccurrenceItemRequest[];
}

export interface RequestPdfUploadUrlRequest {
  fileSizeBytes: number;
}

export interface ConfirmPdfUploadRequest {
  objectKey: string;
}

export interface InspectionListFilter {
  propertyId?: string;
  status?: InspectionStatus;
  type?: InspectionType;
  search?: string;
}

// ============================================================================
// Response DTOs (espelham Sensatez.Application.DTOs.Responses.InspectionResponses)
// ============================================================================

export interface InspectionPropertySnapshotResponse {
  propertyId: string;
  code: string | null;
  street: string;
  number: string;
  complement: string | null;
  neighborhood: string;
  city: string;
  state: string;
  zipCode: string;
  propertyType: string;
  ownerName: string;
  ownerDocument: string;
  leaseContractId: string | null;
  tenantId?: string | null;
  tenantName: string | null;
  tenantDocument: string | null;
  leaseStartDate: string | null;
  leaseEndDate: string | null;
}

export interface InspectionSummaryResponse {
  id: string;
  propertyId: string;
  propertyAddress: string;
  propertyCode: string | null;
  leaseContractId: string | null;
  type: InspectionType;
  status: InspectionStatus;
  inspectionDate: string;
  inspectorName: string;
  roomsCount: number;
  photosCount: number;
  hasPdf: boolean;
  createdAt: string;
  completedAt: string | null;
}

export interface InspectionChecklistItemResponse {
  id: string;
  category: string;
  condition: InspectionItemCondition;
  observations: string | null;
  isAiSuggested: boolean;
  sortOrder: number;
}

export interface InspectionPhotoResponse {
  id: string;
  inspectionRoomId: string | null;
  objectKey: string;
  readUrl: string | null;
  localDetail: string;
  contentType: string;
  fileSizeBytes: number;
  isComplementary: boolean;
  sortOrder: number;
  takenAt: string;
}

export type PhotoUploadStage = 'queued' | 'compressing' | 'uploading' | 'confirming' | 'error';

export interface PendingPhotoUpload {
  localId: string;
  inspectionId: string;
  roomId: string | null;
  isComplementary: boolean;
  localDetail: string;
  sortOrder: number;
  file: File;
  previewUrl: string;
  progress: number; // 0..100
  stage: PhotoUploadStage;
  errorMessage: string | null;
}

export interface InspectionRoomResponse {
  id: string;
  name: string;
  roomTemplateKey: string | null;
  sortOrder: number;
  inspectorQuickNotes: string | null;
  checklistItems: InspectionChecklistItemResponse[];
  photos: InspectionPhotoResponse[];
}

export interface InspectionOccurrenceResponse {
  id: string;
  location: string;
  description: string;
  actionPlan: string | null;
  sortOrder: number;
}

export interface InspectionDetailResponse {
  id: string;
  propertySnapshot: InspectionPropertySnapshotResponse;
  inspectorUserId: string;
  type: InspectionType;
  status: InspectionStatus;
  inspectionDate: string;
  inspectionTime: string | null;
  inspectorName: string;
  accompaniedBy: string | null;
  contractReference: string | null;
  approximateAreaSqm: number | null;
  isFurnished: boolean;
  keysAndControlsCount: string | null;
  agreementsAndNotes: string | null;
  pdfObjectKey: string | null;
  pdfDownloadUrl: string | null;
  createdAt: string;
  completedAt: string | null;
  rooms: InspectionRoomResponse[];
  complementaryPhotos: InspectionPhotoResponse[];
  occurrences: InspectionOccurrenceResponse[];
}

export interface PresignedUrlResponse {
  uploadUrl: string;
  objectKey: string;
  expiresAtUtc: string;
}

export interface DownloadUrlResponse {
  downloadUrl: string;
  expiresAtUtc: string;
}

export interface RoomTemplateResponse {
  key: string;
  defaultName: string;
  defaultCategories: string[];
}

export interface AiPhotoCaptionSuggestionResponse {
  photoId: string;
  suggestedLocalDetail: string;
}

export interface AiChecklistSuggestionResponse {
  category: string;
  suggestedCondition: InspectionItemCondition;
  suggestedObservations: string;
}

export interface AiRoomAnalysisResponse {
  roomId: string;
  modelUsed: string;
  checklistSuggestions: AiChecklistSuggestionResponse[];
  photoCaptionSuggestions: AiPhotoCaptionSuggestionResponse[];
  analyzedPhotosCount?: number;
  totalPhotosInRoom?: number;
  batchesProcessed?: number;
}

export type AiRoomAnalysisJobStatus =
  | 'Queued'
  | 'ProcessingBatches'
  | 'Consolidating'
  | 'Completed'
  | 'Failed';

export interface AiRoomAnalysisJobResponse {
  jobId: string;
  inspectionId: string;
  roomId: string;
  status: AiRoomAnalysisJobStatus;
  totalPhotos: number;
  processedPhotos: number;
  currentBatch: number;
  totalBatches: number;
  stageMessage: string | null;
  errorMessage: string | null;
  result: AiRoomAnalysisResponse | null;
  createdAtUtc: string;
  updatedAtUtc: string;
}

// ============================================================================
// DTOs de apoio para Capa (/api/properties e /api/contracts)
// ============================================================================

export interface InspectionPropertyOption {
  id: string;
  ownerId: string;
  ownerName: string;
  code: string;
  street: string;
  number: string;
  complement: string | null;
  neighborhood: string;
  city: string;
  state: string;
  zipCode: string;
  fullAddress: string;
  type: number;
  status: number;
  isActive: boolean;
}

export interface InspectionTenantOption {
  id: string;
  fullName: string;
  document: string;
  phone?: string | null;
  isActive: boolean;
}

export interface InspectionContractOption {
  id: string;
  propertyId: string;
  propertyCode?: string;
  propertyAddress: string;
  ownerId?: string;
  ownerName: string;
  tenantId: string;
  tenantName: string;
  startDate: string;
  endDate: string;
  status: number;
  isActive: boolean;
}
