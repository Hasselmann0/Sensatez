import { Observable } from 'rxjs';
import {
  AiRoomAnalysisJobResponse,
  AiRoomAnalysisResponse,
  ConfirmPdfUploadRequest,
  ConfirmPhotoUploadRequest,
  CreateInspectionRequest,
  CreateInspectionRoomRequest,
  DownloadUrlResponse,
  InspectionContractOption,
  InspectionDetailResponse,
  InspectionListFilter,
  InspectionOccurrenceResponse,
  InspectionPhotoResponse,
  InspectionPropertyOption,
  InspectionRoomResponse,
  InspectionSummaryResponse,
  InspectionTenantOption,
  PresignedUrlResponse,
  RequestPdfUploadUrlRequest,
  RequestPhotoUploadUrlRequest,
  RoomTemplateResponse,
  UpdateInspectionRequest,
  UpdateInspectionRoomRequest,
  UpdateInspectionStatusRequest,
  UpdateOccurrencesRequest,
  UpdatePhotoRequest
} from '../models/inspection.model';

export abstract class InspectionPort {
  abstract getRoomTemplates(): Observable<RoomTemplateResponse[]>;

  abstract getAll(filters?: InspectionListFilter): Observable<InspectionSummaryResponse[]>;
  abstract getById(id: string): Observable<InspectionDetailResponse>;
  abstract create(request: CreateInspectionRequest): Observable<InspectionDetailResponse>;
  abstract update(id: string, request: UpdateInspectionRequest): Observable<InspectionDetailResponse>;
  abstract updateStatus(
    id: string,
    request: UpdateInspectionStatusRequest
  ): Observable<InspectionDetailResponse>;

  abstract addRoom(
    inspectionId: string,
    request: CreateInspectionRoomRequest
  ): Observable<InspectionRoomResponse>;
  abstract updateRoom(
    inspectionId: string,
    roomId: string,
    request: UpdateInspectionRoomRequest
  ): Observable<InspectionRoomResponse>;
  abstract deleteRoom(inspectionId: string, roomId: string): Observable<void>;

  abstract analyzeRoomWithAi(
    inspectionId: string,
    roomId: string
  ): Observable<AiRoomAnalysisResponse>;

  abstract startRoomAiAnalysisJob(
    inspectionId: string,
    roomId: string
  ): Observable<AiRoomAnalysisJobResponse>;

  abstract getRoomAiAnalysisJob(
    inspectionId: string,
    roomId: string,
    jobId: string
  ): Observable<AiRoomAnalysisJobResponse>;

  abstract requestPhotoUploadUrl(
    inspectionId: string,
    request: RequestPhotoUploadUrlRequest
  ): Observable<PresignedUrlResponse>;
  abstract uploadToPresignedUrl(
    uploadUrl: string,
    file: Blob,
    contentType: string
  ): Observable<void>;
  abstract uploadToPresignedUrlWithProgress(
    uploadUrl: string,
    file: Blob,
    contentType: string
  ): Observable<number>;
  abstract confirmPhotoUpload(
    inspectionId: string,
    request: ConfirmPhotoUploadRequest
  ): Observable<InspectionPhotoResponse>;
  abstract updatePhoto(
    inspectionId: string,
    photoId: string,
    request: UpdatePhotoRequest
  ): Observable<InspectionPhotoResponse>;
  abstract deletePhoto(inspectionId: string, photoId: string): Observable<void>;

  abstract updateOccurrences(
    inspectionId: string,
    request: UpdateOccurrencesRequest
  ): Observable<InspectionOccurrenceResponse[]>;

  abstract requestPdfUploadUrl(
    inspectionId: string,
    request: RequestPdfUploadUrlRequest
  ): Observable<PresignedUrlResponse>;
  abstract confirmPdfUpload(
    inspectionId: string,
    request: ConfirmPdfUploadRequest
  ): Observable<DownloadUrlResponse>;
  abstract getPdfDownloadUrl(inspectionId: string): Observable<DownloadUrlResponse>;

  abstract getProperties(params?: {
    status?: number;
    ownerId?: string;
    search?: string;
  }): Observable<InspectionPropertyOption[]>;
  abstract getPropertyById(id: string): Observable<InspectionPropertyOption>;
  abstract getContracts(params?: {
    status?: number;
    propertyId?: string;
    tenantId?: string;
  }): Observable<InspectionContractOption[]>;
  abstract getTenants(params?: {
    search?: string;
    onlyActive?: boolean;
  }): Observable<InspectionTenantOption[]>;
}
