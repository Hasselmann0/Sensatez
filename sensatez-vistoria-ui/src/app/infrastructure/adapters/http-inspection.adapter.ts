import {
  HttpClient,
  HttpContext,
  HttpEventType,
  HttpHeaders,
  HttpParams,
  HttpProgressEvent,
  HttpResponse
} from '@angular/common/http';
import { Injectable, inject } from '@angular/core';
import { Observable, filter, map } from 'rxjs';
import { environment } from '../../../environments/environment';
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
} from '../../domain/models/inspection.model';
import { InspectionPort } from '../../domain/ports/inspection.port';
import { SKIP_ERROR_TOAST } from '../http/problem-details.interceptor';

@Injectable({ providedIn: 'root' })
export class HttpInspectionAdapter extends InspectionPort {
  private readonly http = inject(HttpClient);
  private readonly inspectionsUrl = `${environment.apiUrl}/inspections`;
  private readonly propertiesUrl = `${environment.apiUrl}/properties`;
  private readonly contractsUrl = `${environment.apiUrl}/contracts`;
  private readonly tenantsUrl = `${environment.apiUrl}/tenants`;

  override getRoomTemplates(): Observable<RoomTemplateResponse[]> {
    return this.http.get<RoomTemplateResponse[]>(`${this.inspectionsUrl}/room-templates`);
  }

  override getAll(filters?: InspectionListFilter): Observable<InspectionSummaryResponse[]> {
    let params = new HttpParams();
    if (filters?.propertyId) params = params.set('propertyId', filters.propertyId);
    if (filters?.status !== undefined) params = params.set('status', filters.status);
    if (filters?.type !== undefined) params = params.set('type', filters.type);
    if (filters?.search?.trim()) params = params.set('search', filters.search.trim());
    return this.http.get<InspectionSummaryResponse[]>(this.inspectionsUrl, { params });
  }

  override getById(id: string): Observable<InspectionDetailResponse> {
    return this.http.get<InspectionDetailResponse>(
      `${this.inspectionsUrl}/${encodeURIComponent(id)}`
    );
  }

  override create(request: CreateInspectionRequest): Observable<InspectionDetailResponse> {
    return this.http.post<InspectionDetailResponse>(this.inspectionsUrl, request);
  }

  override update(
    id: string,
    request: UpdateInspectionRequest
  ): Observable<InspectionDetailResponse> {
    return this.http.put<InspectionDetailResponse>(
      `${this.inspectionsUrl}/${encodeURIComponent(id)}`,
      request
    );
  }

  override updateStatus(
    id: string,
    request: UpdateInspectionStatusRequest
  ): Observable<InspectionDetailResponse> {
    return this.http.patch<InspectionDetailResponse>(
      `${this.inspectionsUrl}/${encodeURIComponent(id)}/status`,
      request
    );
  }

  override addRoom(
    inspectionId: string,
    request: CreateInspectionRoomRequest
  ): Observable<InspectionRoomResponse> {
    return this.http.post<InspectionRoomResponse>(
      `${this.inspectionsUrl}/${encodeURIComponent(inspectionId)}/rooms`,
      request
    );
  }

  override updateRoom(
    inspectionId: string,
    roomId: string,
    request: UpdateInspectionRoomRequest
  ): Observable<InspectionRoomResponse> {
    return this.http.put<InspectionRoomResponse>(
      `${this.inspectionsUrl}/${encodeURIComponent(inspectionId)}/rooms/${encodeURIComponent(roomId)}`,
      request
    );
  }

  override deleteRoom(inspectionId: string, roomId: string): Observable<void> {
    return this.http.delete<void>(
      `${this.inspectionsUrl}/${encodeURIComponent(inspectionId)}/rooms/${encodeURIComponent(roomId)}`
    );
  }

  override analyzeRoomWithAi(
    inspectionId: string,
    roomId: string
  ): Observable<AiRoomAnalysisResponse> {
    return this.http.post<AiRoomAnalysisResponse>(
      `${this.inspectionsUrl}/${encodeURIComponent(inspectionId)}/rooms/${encodeURIComponent(roomId)}/analyze-ai`,
      {}
    );
  }

  override startRoomAiAnalysisJob(
    inspectionId: string,
    roomId: string
  ): Observable<AiRoomAnalysisJobResponse> {
    return this.http.post<AiRoomAnalysisJobResponse>(
      `${this.inspectionsUrl}/${encodeURIComponent(inspectionId)}/rooms/${encodeURIComponent(roomId)}/analyze-ai/jobs`,
      {}
    );
  }

  override getRoomAiAnalysisJob(
    inspectionId: string,
    roomId: string,
    jobId: string
  ): Observable<AiRoomAnalysisJobResponse> {
    return this.http.get<AiRoomAnalysisJobResponse>(
      `${this.inspectionsUrl}/${encodeURIComponent(inspectionId)}/rooms/${encodeURIComponent(roomId)}/analyze-ai/jobs/${encodeURIComponent(jobId)}`,
      { context: new HttpContext().set(SKIP_ERROR_TOAST, true) }
    );
  }

  override requestPhotoUploadUrl(
    inspectionId: string,
    request: RequestPhotoUploadUrlRequest
  ): Observable<PresignedUrlResponse> {
    return this.http.post<PresignedUrlResponse>(
      `${this.inspectionsUrl}/${encodeURIComponent(inspectionId)}/photos/upload-url`,
      request
    );
  }

  override uploadToPresignedUrl(
    uploadUrl: string,
    file: Blob,
    contentType: string
  ): Observable<void> {
    const headers = new HttpHeaders({ 'Content-Type': contentType });
    return this.http.put<void>(uploadUrl, file, { headers });
  }

  override uploadToPresignedUrlWithProgress(
    uploadUrl: string,
    file: Blob,
    contentType: string
  ): Observable<number> {
    const headers = new HttpHeaders({ 'Content-Type': contentType });
    return this.http
      .put<void>(uploadUrl, file, {
        headers,
        reportProgress: true,
        observe: 'events'
      })
      .pipe(
        filter(
          (event): event is HttpProgressEvent | HttpResponse<void> =>
            event.type === HttpEventType.UploadProgress || event.type === HttpEventType.Response
        ),
        map(event => {
          if (event.type === HttpEventType.Response) {
            return 1;
          }
          return event.total && event.total > 0 ? Math.min(1, event.loaded / event.total) : 0.5;
        })
      );
  }

  override confirmPhotoUpload(
    inspectionId: string,
    request: ConfirmPhotoUploadRequest
  ): Observable<InspectionPhotoResponse> {
    return this.http.post<InspectionPhotoResponse>(
      `${this.inspectionsUrl}/${encodeURIComponent(inspectionId)}/photos/confirm`,
      request
    );
  }

  override updatePhoto(
    inspectionId: string,
    photoId: string,
    request: UpdatePhotoRequest
  ): Observable<InspectionPhotoResponse> {
    return this.http.patch<InspectionPhotoResponse>(
      `${this.inspectionsUrl}/${encodeURIComponent(inspectionId)}/photos/${encodeURIComponent(photoId)}`,
      request
    );
  }

  override deletePhoto(inspectionId: string, photoId: string): Observable<void> {
    return this.http.delete<void>(
      `${this.inspectionsUrl}/${encodeURIComponent(inspectionId)}/photos/${encodeURIComponent(photoId)}`
    );
  }

  override updateOccurrences(
    inspectionId: string,
    request: UpdateOccurrencesRequest
  ): Observable<InspectionOccurrenceResponse[]> {
    return this.http.put<InspectionOccurrenceResponse[]>(
      `${this.inspectionsUrl}/${encodeURIComponent(inspectionId)}/occurrences`,
      request
    );
  }

  override requestPdfUploadUrl(
    inspectionId: string,
    request: RequestPdfUploadUrlRequest
  ): Observable<PresignedUrlResponse> {
    return this.http.post<PresignedUrlResponse>(
      `${this.inspectionsUrl}/${encodeURIComponent(inspectionId)}/pdf/upload-url`,
      request
    );
  }

  override confirmPdfUpload(
    inspectionId: string,
    request: ConfirmPdfUploadRequest
  ): Observable<DownloadUrlResponse> {
    return this.http.post<DownloadUrlResponse>(
      `${this.inspectionsUrl}/${encodeURIComponent(inspectionId)}/pdf/confirm`,
      request
    );
  }

  override getPdfDownloadUrl(inspectionId: string): Observable<DownloadUrlResponse> {
    return this.http.get<DownloadUrlResponse>(
      `${this.inspectionsUrl}/${encodeURIComponent(inspectionId)}/pdf/download-url`
    );
  }

  override getProperties(params?: {
    status?: number;
    ownerId?: string;
    search?: string;
  }): Observable<InspectionPropertyOption[]> {
    let httpParams = new HttpParams();
    if (params?.status !== undefined) httpParams = httpParams.set('status', params.status);
    if (params?.ownerId) httpParams = httpParams.set('ownerId', params.ownerId);
    if (params?.search?.trim()) httpParams = httpParams.set('search', params.search.trim());
    return this.http.get<InspectionPropertyOption[]>(this.propertiesUrl, { params: httpParams });
  }

  override getPropertyById(id: string): Observable<InspectionPropertyOption> {
    return this.http.get<InspectionPropertyOption>(
      `${this.propertiesUrl}/${encodeURIComponent(id)}`
    );
  }

  override getContracts(params?: {
    status?: number;
    propertyId?: string;
    tenantId?: string;
  }): Observable<InspectionContractOption[]> {
    let httpParams = new HttpParams();
    if (params?.status !== undefined) httpParams = httpParams.set('status', params.status);
    if (params?.propertyId) httpParams = httpParams.set('propertyId', params.propertyId);
    if (params?.tenantId) httpParams = httpParams.set('tenantId', params.tenantId);
    return this.http.get<InspectionContractOption[]>(this.contractsUrl, { params: httpParams });
  }

  override getTenants(params?: {
    search?: string;
    onlyActive?: boolean;
  }): Observable<InspectionTenantOption[]> {
    let httpParams = new HttpParams().set('onlyActive', params?.onlyActive ?? true);
    if (params?.search?.trim()) httpParams = httpParams.set('search', params.search.trim());
    return this.http.get<InspectionTenantOption[]>(this.tenantsUrl, { params: httpParams });
  }
}
