import { HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { firstValueFrom, forkJoin, lastValueFrom, map, switchMap, tap } from 'rxjs';
import {
  AiRoomAnalysisJobResponse,
  AiRoomAnalysisResponse,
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
  InspectionStatus,
  InspectionSummaryResponse,
  InspectionTenantOption,
  PendingPhotoUpload,
  RoomTemplateResponse,
  UpdateInspectionRequest,
  UpdateInspectionRoomRequest,
  UpdateOccurrencesRequest,
  UpdatePhotoRequest
} from '../../domain/models/inspection.model';
import { InspectionPort, NotificationPort } from '../../domain/ports/ports.tokens';
import { ImageCompressorService } from '../../infrastructure/media/image-compressor.service';

export interface UploadInspectionPhotoParams {
  inspectionRoomId?: string | null;
  file: Blob;
  contentType: string;
  localDetail: string;
  isComplementary: boolean;
  sortOrder?: number | null;
}

export interface UploadRoomPhotosOptions {
  isComplementary?: boolean;
  existingPhotoCount?: number;
}

@Injectable({ providedIn: 'root' })
export class InspectionStore {
  private readonly inspectionPort = inject(InspectionPort);
  private readonly notification = inject(NotificationPort);
  private readonly imageCompressor = inject(ImageCompressorService);

  private static readonly MAX_UPLOAD_CONCURRENCY = 2;

  private readonly _inspections = signal<InspectionSummaryResponse[]>([]);
  private readonly _selectedInspection = signal<InspectionDetailResponse | null>(null);
  private readonly _roomTemplates = signal<RoomTemplateResponse[]>([]);
  private readonly _properties = signal<InspectionPropertyOption[]>([]);
  private readonly _contracts = signal<InspectionContractOption[]>([]);
  private readonly _tenants = signal<InspectionTenantOption[]>([]);
  private readonly _loading = signal<boolean>(false);
  private readonly _saving = signal<boolean>(false);
  private readonly _savingRoom = signal<boolean>(false);
  private readonly _addingRoom = signal<boolean>(false);
  private readonly _deletingRoomId = signal<string | null>(null);
  private readonly _savingPhotoId = signal<string | null>(null);
  private readonly _deletingPhotoId = signal<string | null>(null);
  private readonly _uploading = signal<boolean>(false);
  private readonly _legacyUploadingPhotos = signal<boolean>(false);
  private readonly _pendingPhotoUploads = signal<PendingPhotoUpload[]>([]);
  private readonly _uploadProgressText = signal<string | null>(null);
  private readonly _analyzingRoomId = signal<string | null>(null);
  private readonly _activeAiJob = signal<AiRoomAnalysisJobResponse | null>(null);
  private readonly _lastAiAnalysis = signal<AiRoomAnalysisResponse | null>(null);
  private aiAnalysisRunId = 0;
  private localUploadSeq = 0;
  private uploadPumpPromise: Promise<void> | null = null;
  private isUploadLockHeld = false;
  private activeUploadWorkers = 0;
  private uploadDrainResolvers: Array<() => void> = [];
  private readonly _savingOccurrences = signal<boolean>(false);
  private readonly _savingAgreements = signal<boolean>(false);
  private readonly _generatingPdf = signal<boolean>(false);
  private readonly _archivingPdf = signal<boolean>(false);

  readonly inspections = this._inspections.asReadonly();
  readonly selectedInspection = this._selectedInspection.asReadonly();
  readonly activeInspection = this._selectedInspection.asReadonly();
  readonly roomTemplates = this._roomTemplates.asReadonly();
  readonly properties = this._properties.asReadonly();
  readonly contracts = this._contracts.asReadonly();
  readonly tenants = this._tenants.asReadonly();
  readonly loading = this._loading.asReadonly();
  readonly saving = this._saving.asReadonly();
  readonly savingRoom = this._savingRoom.asReadonly();
  readonly addingRoom = this._addingRoom.asReadonly();
  readonly deletingRoomId = this._deletingRoomId.asReadonly();
  readonly savingPhotoId = this._savingPhotoId.asReadonly();
  readonly deletingPhotoId = this._deletingPhotoId.asReadonly();
  readonly pendingPhotoUploads = this._pendingPhotoUploads.asReadonly();
  readonly uploadingPhotos = computed(
    () =>
      this._pendingPhotoUploads().some(item => item.stage !== 'error') ||
      this._legacyUploadingPhotos()
  );
  readonly uploading = computed(() => this._uploading() || this.uploadingPhotos());
  readonly uploadProgressText = computed(() => {
    const active = this._pendingPhotoUploads().filter(item => item.stage !== 'error');
    if (active.length > 0) {
      return active.length === 1
        ? 'Enviando foto...'
        : `Enviando ${active.length} fotos...`;
    }
    return this._uploadProgressText();
  });
  readonly analyzingRoomId = this._analyzingRoomId.asReadonly();
  readonly analyzingAi = computed(() => this._analyzingRoomId() !== null);
  readonly activeAiJob = this._activeAiJob.asReadonly();
  readonly lastAiAnalysis = this._lastAiAnalysis.asReadonly();
  readonly savingOccurrences = this._savingOccurrences.asReadonly();
  readonly savingAgreements = this._savingAgreements.asReadonly();
  readonly generatingPdf = this._generatingPdf.asReadonly();
  readonly archivingPdf = this._archivingPdf.asReadonly();

  readonly roomsCount = computed(() => this._selectedInspection()?.rooms.length ?? 0);
  readonly totalPhotosCount = computed(() => {
    const detail = this._selectedInspection();
    if (!detail) return 0;
    const roomPhotos = detail.rooms.reduce((acc, room) => acc + room.photos.length, 0);
    return roomPhotos + detail.complementaryPhotos.length;
  });

  async loadInspectionByIdAsync(id: string): Promise<InspectionDetailResponse | null> {
    try {
      const detail = await firstValueFrom(this.inspectionPort.getById(id));
      this._selectedInspection.set(detail);
      return detail;
    } catch {
      return null;
    }
  }

  loadRoomTemplates(force = false): void {
    if (!force && this._roomTemplates().length > 0) {
      return;
    }

    this.inspectionPort.getRoomTemplates().subscribe({
      next: templates => this._roomTemplates.set(templates)
    });
  }

  loadCoverCatalog(propertySearch?: string): void {
    this._loading.set(true);
    forkJoin({
      properties: this.inspectionPort.getProperties({ search: propertySearch }),
      contracts: this.inspectionPort.getContracts()
    }).subscribe({
      next: ({ properties, contracts }) => {
        this._properties.set(properties);
        this._contracts.set(contracts);
        this._loading.set(false);
      },
      error: () => this._loading.set(false)
    });
  }

  loadProperties(params?: { status?: number; ownerId?: string; search?: string }): void {
    this.inspectionPort.getProperties(params).subscribe({
      next: properties => this._properties.set(properties)
    });
  }

  loadContracts(params?: { status?: number; propertyId?: string; tenantId?: string }): void {
    this.inspectionPort.getContracts(params).subscribe({
      next: contracts => this._contracts.set(contracts)
    });
  }

  loadTenants(params?: { search?: string; onlyActive?: boolean }): void {
    this.inspectionPort.getTenants(params).subscribe({
      next: tenants => this._tenants.set(tenants)
    });
  }

  loadInspections(filters?: InspectionListFilter): void {
    this._loading.set(true);
    this.inspectionPort.getAll(filters).subscribe({
      next: list => {
        this._inspections.set(list);
        this._loading.set(false);
      },
      error: () => this._loading.set(false)
    });
  }

  loadInspectionById(id: string, onLoaded?: (detail: InspectionDetailResponse) => void): void {
    this._loading.set(true);
    this.inspectionPort.getById(id).subscribe({
      next: detail => {
        this._selectedInspection.set(detail);
        this._loading.set(false);
        onLoaded?.(detail);
      },
      error: () => this._loading.set(false)
    });
  }

  clearSelectedInspection(): void {
    const previousInspectionId = this._selectedInspection()?.id ?? null;
    this.aiAnalysisRunId++;
    this._selectedInspection.set(null);
    this._lastAiAnalysis.set(null);
    this._activeAiJob.set(null);
    this._analyzingRoomId.set(null);

    if (previousInspectionId) {
      const errored = this._pendingPhotoUploads().filter(
        item => item.inspectionId === previousInspectionId && item.stage === 'error'
      );
      if (errored.length > 0) {
        this._pendingPhotoUploads.update(list =>
          list.filter(
            item => !(item.inspectionId === previousInspectionId && item.stage === 'error')
          )
        );
        for (const item of errored) {
          this.revokePreviewUrl(item.previewUrl);
        }
      }
    }
  }

  createInspection(
    request: CreateInspectionRequest,
    onSuccess?: (created: InspectionDetailResponse) => void
  ): void {
    this._saving.set(true);
    this.inspectionPort.create(request).subscribe({
      next: created => {
        this._selectedInspection.set(created);
        this._saving.set(false);
        this.notification.success('Vistoria criada com sucesso!');
        onSuccess?.(created);
      },
      error: () => this._saving.set(false)
    });
  }

  updateInspection(
    id: string,
    request: UpdateInspectionRequest,
    onSuccess?: (updated: InspectionDetailResponse) => void
  ): void {
    this._saving.set(true);
    this.inspectionPort.update(id, request).subscribe({
      next: updated => {
        this._selectedInspection.set(updated);
        this._saving.set(false);
        this.notification.success('Dados da vistoria atualizados.');
        onSuccess?.(updated);
      },
      error: () => this._saving.set(false)
    });
  }

  updateInspectionStatus(
    id: string,
    status: InspectionStatus,
    onSuccess?: (updated: InspectionDetailResponse) => void
  ): void {
    this._saving.set(true);
    this.inspectionPort.updateStatus(id, { status }).subscribe({
      next: updated => {
        this._selectedInspection.set(updated);
        this._saving.set(false);
        this.notification.success('Status da vistoria atualizado.');
        onSuccess?.(updated);
      },
      error: () => this._saving.set(false)
    });
  }

  async updateStatusAsync(
    id: string,
    status: InspectionStatus,
    options?: { notifySuccess?: boolean }
  ): Promise<InspectionDetailResponse | null> {
    this._saving.set(true);

    try {
      const updated = await firstValueFrom(
        this.inspectionPort.updateStatus(id, { status })
      );
      this._selectedInspection.set(updated);
      if (options?.notifySuccess ?? true) {
        this.notification.success('Status da vistoria atualizado.');
      }
      return updated;
    } catch {
      return null;
    } finally {
      this._saving.set(false);
    }
  }

  async updateAgreementsAsync(
    inspection: InspectionDetailResponse,
    agreementsAndNotes: string | null,
    options?: { notifySuccess?: boolean }
  ): Promise<InspectionDetailResponse | null> {
    this._savingAgreements.set(true);
    this._saving.set(true);

    const request: UpdateInspectionRequest = {
      type: inspection.type,
      inspectionDate: inspection.inspectionDate,
      inspectionTime: inspection.inspectionTime,
      inspectorName: inspection.inspectorName,
      accompaniedBy: inspection.accompaniedBy,
      contractReference: inspection.contractReference,
      approximateAreaSqm: inspection.approximateAreaSqm,
      isFurnished: inspection.isFurnished,
      keysAndControlsCount: inspection.keysAndControlsCount,
      agreementsAndNotes: agreementsAndNotes?.trim() || null,
      updateLeaseAndTenant: false
    };

    try {
      const updated = await firstValueFrom(
        this.inspectionPort.update(inspection.id, request)
      );
      this._selectedInspection.set(updated);
      if (options?.notifySuccess ?? true) {
        this.notification.success('Observações e acordos salvos.');
      }
      return updated;
    } catch {
      return null;
    } finally {
      this._savingAgreements.set(false);
      this._saving.set(false);
    }
  }

  addRoom(
    inspectionId: string,
    request: CreateInspectionRoomRequest,
    onSuccess?: (room: InspectionRoomResponse) => void,
    onError?: () => void
  ): void {
    this._addingRoom.set(true);
    this._saving.set(true);
    this.inspectionPort.addRoom(inspectionId, request).subscribe({
      next: room => {
        this._selectedInspection.update(current =>
          current
            ? {
                ...current,
                rooms: [...current.rooms, room].sort((a, b) => a.sortOrder - b.sortOrder)
              }
            : current
        );
        this._addingRoom.set(false);
        this._saving.set(false);
        this.notification.success(`Ambiente "${room.name}" adicionado.`);
        onSuccess?.(room);
      },
      error: () => {
        this._addingRoom.set(false);
        this._saving.set(false);
        onError?.();
      }
    });
  }

  updateRoom(
    inspectionId: string,
    roomId: string,
    request: UpdateInspectionRoomRequest,
    onSuccess?: (room: InspectionRoomResponse) => void,
    onError?: () => void
  ): void {
    this._savingRoom.set(true);
    this._saving.set(true);
    this.inspectionPort.updateRoom(inspectionId, roomId, request).subscribe({
      next: updatedRoom => {
        this.upsertRoomInDetail(roomId, updatedRoom);
        this._savingRoom.set(false);
        this._saving.set(false);
        onSuccess?.(updatedRoom);
      },
      error: () => {
        this._savingRoom.set(false);
        this._saving.set(false);
        onError?.();
      }
    });
  }

  async updateRoomAsync(
    inspectionId: string,
    roomId: string,
    request: UpdateInspectionRoomRequest,
    options?: { notifySuccess?: boolean }
  ): Promise<InspectionRoomResponse | null> {
    this._savingRoom.set(true);
    this._saving.set(true);

    try {
      const updatedRoom = await firstValueFrom(
        this.inspectionPort.updateRoom(inspectionId, roomId, request)
      );
      this.upsertRoomInDetail(roomId, updatedRoom);
      if (options?.notifySuccess) {
        this.notification.success(`Ambiente "${updatedRoom.name}" salvo.`);
      }
      return updatedRoom;
    } catch {
      return null;
    } finally {
      this._savingRoom.set(false);
      this._saving.set(false);
    }
  }

  deleteRoom(
    inspectionId: string,
    roomId: string,
    onSuccess?: () => void,
    onError?: () => void
  ): void {
    this._deletingRoomId.set(roomId);
    this._saving.set(true);
    this.inspectionPort.deleteRoom(inspectionId, roomId).subscribe({
      next: () => {
        this._selectedInspection.update(current =>
          current
            ? { ...current, rooms: current.rooms.filter(room => room.id !== roomId) }
            : current
        );
        this._deletingRoomId.set(null);
        this._saving.set(false);
        this.notification.success('Ambiente removido da vistoria.');
        onSuccess?.();
      },
      error: () => {
        this._deletingRoomId.set(null);
        this._saving.set(false);
        onError?.();
      }
    });
  }

  analyzeRoomWithAi(
    inspectionId: string,
    roomId: string,
    onSuccess?: (analysis: AiRoomAnalysisResponse) => void,
    onError?: () => void
  ): void {
    void this.analyzeRoomWithAiAsync(inspectionId, roomId).then(analysis => {
      if (analysis) {
        this.notification.success('Sugestões de IA prontas para revisão.');
        onSuccess?.(analysis);
      } else {
        onError?.();
      }
    });
  }

  async analyzeRoomWithAiAsync(
    inspectionId: string,
    roomId: string
  ): Promise<AiRoomAnalysisResponse | null> {
    const POLL_INTERVAL_MS = 2000;
    const MAX_POLL_DURATION_MS = 180000;
    const MAX_CONSECUTIVE_TRANSIENT_ERRORS = 4;

    const runId = ++this.aiAnalysisRunId;
    const initialInspectionId = this._selectedInspection()?.id ?? null;

    this._analyzingRoomId.set(roomId);
    this._activeAiJob.set(null);

    try {
      let currentJob = await firstValueFrom(
        this.inspectionPort.startRoomAiAnalysisJob(inspectionId, roomId)
      );

      if (this.isAiAnalysisRunStale(runId, initialInspectionId)) {
        return null;
      }

      this._activeAiJob.set(currentJob);

      const initialOutcome = this.resolveTerminalAiJob(currentJob);
      if (initialOutcome.done) {
        return initialOutcome.result;
      }

      const startedAt = Date.now();
      let consecutiveErrors = 0;

      while (Date.now() - startedAt < MAX_POLL_DURATION_MS) {
        await new Promise(resolve => setTimeout(resolve, POLL_INTERVAL_MS));

        if (this.isAiAnalysisRunStale(runId, initialInspectionId)) {
          return null;
        }

        try {
          const job = await firstValueFrom(
            this.inspectionPort.getRoomAiAnalysisJob(inspectionId, roomId, currentJob.jobId)
          );

          if (this.isAiAnalysisRunStale(runId, initialInspectionId)) {
            return null;
          }

          consecutiveErrors = 0;
          currentJob = job;
          this._activeAiJob.set(job);

          const pollOutcome = this.resolveTerminalAiJob(job);
          if (pollOutcome.done) {
            return pollOutcome.result;
          }
        } catch (err) {
          if (this.isAiAnalysisRunStale(runId, initialInspectionId)) {
            return null;
          }

          const isTransient =
            err instanceof HttpErrorResponse &&
            (err.status === 0 || err.status >= 500 || err.status === 429);

          if (isTransient) {
            consecutiveErrors++;
            if (consecutiveErrors <= MAX_CONSECUTIVE_TRANSIENT_ERRORS) {
              continue;
            }
          }

          if (!(err instanceof HttpErrorResponse && err.status === 401)) {
            this.notification.error(
              'Não foi possível acompanhar o progresso da análise por IA. Tente novamente.',
              'Análise por IA'
            );
          }
          return null;
        }
      }

      this.notification.error(
        'A análise por IA demorou mais do que o esperado. Tente novamente em instantes.',
        'Tempo limite excedido'
      );
      return null;
    } catch {
      return null;
    } finally {
      if (this.aiAnalysisRunId === runId) {
        this._analyzingRoomId.set(null);
        this._activeAiJob.set(null);
      }
    }
  }

  hasPendingUploadsForRoom(
    inspectionId: string,
    roomId: string | null,
    isComplementary: boolean
  ): boolean {
    const targetRoomId = isComplementary ? null : roomId;
    return this._pendingPhotoUploads().some(
      item =>
        item.inspectionId === inspectionId &&
        item.isComplementary === isComplementary &&
        item.roomId === targetRoomId &&
        item.stage !== 'error'
    );
  }

  enqueueRoomPhotos(
    inspectionId: string,
    roomId: string | null,
    roomName: string,
    files: File[],
    options?: UploadRoomPhotosOptions
  ): void {
    if (!files.length) {
      return;
    }

    const MAX_RAW_FILE_BYTES = 25 * 1024 * 1024;
    const MAX_BATCH_FILES = 30;

    const validFiles = files.slice(0, MAX_BATCH_FILES).filter(file => {
      const mime = (file.type || '').toLowerCase();
      if (mime === 'image/svg+xml' || (mime && !mime.startsWith('image/'))) {
        return false;
      }
      return file.size > 0 && file.size <= MAX_RAW_FILE_BYTES;
    });

    if (validFiles.length < files.length) {
      this.notification.warning(
        'Alguns arquivos foram ignorados (envie apenas imagens raster de até 25 MB, máx. 30 por vez).'
      );
    }

    if (!validFiles.length) {
      return;
    }

    const isComplementary = options?.isComplementary ?? !roomId;
    const targetRoomId = isComplementary ? null : roomId;
    const cleanRoomName = roomName.trim() || 'Ambiente';
    const defaultCaption = isComplementary ? 'Registro complementar' : cleanRoomName;
    const baseSortOrder = this.getMaxSortOrder(
      inspectionId,
      targetRoomId,
      isComplementary,
      options?.existingPhotoCount
    );

    const newItems: PendingPhotoUpload[] = validFiles.map((file, index) => ({
      localId: this.generateLocalUploadId(),
      inspectionId,
      roomId: targetRoomId,
      isComplementary,
      localDetail: defaultCaption,
      sortOrder: baseSortOrder + index + 1,
      file,
      previewUrl: URL.createObjectURL(file),
      progress: 0,
      stage: 'queued',
      errorMessage: null
    }));

    this._pendingPhotoUploads.update(list => [...list, ...newItems]);
    this.pumpUploadQueue();
  }

  retryPendingUpload(localId: string): void {
    const canRetry = this._pendingPhotoUploads().some(
      item => item.localId === localId && item.stage === 'error'
    );
    if (!canRetry) {
      return;
    }

    this.updatePendingUpload(localId, {
      stage: 'queued',
      progress: 0,
      errorMessage: null
    });
    this.pumpUploadQueue();
  }

  dismissPendingUpload(localId: string): void {
    this.removePendingUpload(localId);
  }

  clearAllPendingUploads(): void {
    const current = this._pendingPhotoUploads();
    for (const item of current) {
      URL.revokeObjectURL(item.previewUrl);
    }
    this._pendingPhotoUploads.set([]);
  }

  async uploadComplementaryPhotos(
    inspectionId: string,
    files: File[]
  ): Promise<InspectionPhotoResponse[]> {
    return this.uploadRoomPhotos(inspectionId, null, 'Complementar', files, {
      isComplementary: true
    });
  }

  async uploadRoomPhotos(
    inspectionId: string,
    roomId: string | null,
    roomName: string,
    files: File[],
    options?: UploadRoomPhotosOptions
  ): Promise<InspectionPhotoResponse[]> {
    this.enqueueRoomPhotos(inspectionId, roomId, roomName, files, options);
    return [];
  }

  uploadPhoto(
    inspectionId: string,
    params: UploadInspectionPhotoParams,
    onSuccess?: (photo: InspectionPhotoResponse) => void
  ): void {
    this._uploading.set(true);
    this._legacyUploadingPhotos.set(true);
    this._uploadProgressText.set('Enviando foto...');
    this.inspectionPort
      .requestPhotoUploadUrl(inspectionId, {
        inspectionRoomId: params.inspectionRoomId ?? null,
        contentType: params.contentType,
        fileSizeBytes: params.file.size,
        isComplementary: params.isComplementary
      })
      .pipe(
        switchMap(presigned =>
          this.inspectionPort
            .uploadToPresignedUrl(presigned.uploadUrl, params.file, params.contentType)
            .pipe(map(() => presigned.objectKey))
        ),
        switchMap(objectKey =>
          this.inspectionPort.confirmPhotoUpload(inspectionId, {
            inspectionRoomId: params.inspectionRoomId ?? null,
            objectKey,
            localDetail: params.localDetail,
            contentType: params.contentType,
            fileSizeBytes: params.file.size,
            isComplementary: params.isComplementary,
            sortOrder: params.sortOrder ?? null
          })
        )
      )
      .subscribe({
        next: photo => {
          this.upsertPhotoInDetail(photo);
          this._uploading.set(false);
          this._legacyUploadingPhotos.set(false);
          this._uploadProgressText.set(null);
          onSuccess?.(photo);
        },
        error: () => {
          this._uploading.set(false);
          this._legacyUploadingPhotos.set(false);
          this._uploadProgressText.set(null);
        }
      });
  }

  updatePhoto(
    inspectionId: string,
    photoId: string,
    request: UpdatePhotoRequest,
    onSuccess?: (photo: InspectionPhotoResponse) => void,
    onError?: () => void
  ): void {
    this._savingPhotoId.set(photoId);
    this._saving.set(true);
    this.inspectionPort.updatePhoto(inspectionId, photoId, request).subscribe({
      next: photo => {
        this.upsertPhotoInDetail(photo);
        this._savingPhotoId.set(null);
        this._saving.set(false);
        onSuccess?.(photo);
      },
      error: () => {
        this._savingPhotoId.set(null);
        this._saving.set(false);
        onError?.();
      }
    });
  }

  async updatePhotoAsync(
    inspectionId: string,
    photoId: string,
    request: UpdatePhotoRequest
  ): Promise<InspectionPhotoResponse | null> {
    this._savingPhotoId.set(photoId);
    this._saving.set(true);

    try {
      const updated = await firstValueFrom(
        this.inspectionPort.updatePhoto(inspectionId, photoId, request)
      );
      this.upsertPhotoInDetail(updated);
      return updated;
    } catch {
      return null;
    } finally {
      this._savingPhotoId.set(null);
      this._saving.set(false);
    }
  }

  async updatePhotoCaptionsBatchAsync(
    inspectionId: string,
    updates: ReadonlyArray<{ photoId: string; localDetail: string; sortOrder: number }>
  ): Promise<InspectionPhotoResponse[]> {
    if (!updates.length) {
      return [];
    }

    const concurrency = Math.min(3, updates.length);
    const saved: InspectionPhotoResponse[] = [];
    let nextIndex = 0;

    this._saving.set(true);

    try {
      const worker = async (): Promise<void> => {
        while (true) {
          const index = nextIndex++;
          if (index >= updates.length) {
            return;
          }

          const item = updates[index];
          try {
            const updated = await firstValueFrom(
              this.inspectionPort.updatePhoto(inspectionId, item.photoId, {
                localDetail: item.localDetail,
                sortOrder: item.sortOrder
              })
            );
            this.upsertPhotoInDetail(updated);
            saved.push(updated);
          } catch {
            // Mantém a legenda pendente na UI para revisão manual caso uma foto falhe
          }
        }
      };

      await Promise.all(Array.from({ length: concurrency }, () => worker()));
      return saved;
    } finally {
      this._saving.set(false);
    }
  }

  deletePhoto(
    inspectionId: string,
    photoId: string,
    onSuccess?: () => void,
    onError?: () => void
  ): void {
    this._deletingPhotoId.set(photoId);
    this._saving.set(true);
    this.inspectionPort.deletePhoto(inspectionId, photoId).subscribe({
      next: () => {
        this._selectedInspection.update(current => {
          if (!current) return current;
          return {
            ...current,
            rooms: current.rooms.map(room => ({
              ...room,
              photos: room.photos.filter(photo => photo.id !== photoId)
            })),
            complementaryPhotos: current.complementaryPhotos.filter(
              photo => photo.id !== photoId
            )
          };
        });
        this._deletingPhotoId.set(null);
        this._saving.set(false);
        this.notification.success('Foto removida.');
        onSuccess?.();
      },
      error: () => {
        this._deletingPhotoId.set(null);
        this._saving.set(false);
        onError?.();
      }
    });
  }

  updateOccurrences(
    inspectionId: string,
    request: UpdateOccurrencesRequest,
    onSuccess?: (occurrences: InspectionOccurrenceResponse[]) => void
  ): void {
    this._savingOccurrences.set(true);
    this._saving.set(true);
    this.inspectionPort.updateOccurrences(inspectionId, request).subscribe({
      next: occurrences => {
        this._selectedInspection.update(current =>
          current ? { ...current, occurrences } : current
        );
        this._savingOccurrences.set(false);
        this._saving.set(false);
        this.notification.success('Quadro de ocorrências atualizado.');
        onSuccess?.(occurrences);
      },
      error: () => {
        this._savingOccurrences.set(false);
        this._saving.set(false);
      }
    });
  }

  async updateOccurrencesAsync(
    inspectionId: string,
    request: UpdateOccurrencesRequest
  ): Promise<InspectionOccurrenceResponse[] | null> {
    this._savingOccurrences.set(true);
    this._saving.set(true);

    try {
      const occurrences = await firstValueFrom(
        this.inspectionPort.updateOccurrences(inspectionId, request)
      );
      this._selectedInspection.update(current =>
        current ? { ...current, occurrences } : current
      );
      this.notification.success('Quadro de ocorrências atualizado.');
      return occurrences;
    } catch {
      return null;
    } finally {
      this._savingOccurrences.set(false);
      this._saving.set(false);
    }
  }

  setGeneratingPdf(generating: boolean): void {
    this._generatingPdf.set(generating);
  }

  async archivePdfBlobAsync(
    inspectionId: string,
    pdfBlob: Blob
  ): Promise<DownloadUrlResponse | null> {
    this._archivingPdf.set(true);
    this._uploading.set(true);

    try {
      const presigned = await firstValueFrom(
        this.inspectionPort.requestPdfUploadUrl(inspectionId, {
          fileSizeBytes: pdfBlob.size
        })
      );

      // PUT direto para Presigned URL (R2) sem header Authorization
      await firstValueFrom(
        this.inspectionPort.uploadToPresignedUrl(
          presigned.uploadUrl,
          pdfBlob,
          'application/pdf'
        )
      );

      const download = await firstValueFrom(
        this.inspectionPort.confirmPdfUpload(inspectionId, {
          objectKey: presigned.objectKey
        })
      );

      this._selectedInspection.update(current =>
        current
          ? {
              ...current,
              pdfObjectKey: presigned.objectKey,
              pdfDownloadUrl: download.downloadUrl
            }
          : current
      );
      this.notification.success('Laudo PDF arquivado na nuvem com sucesso.');
      return download;
    } catch {
      return null;
    } finally {
      this._archivingPdf.set(false);
      this._uploading.set(false);
    }
  }

  uploadPdf(
    inspectionId: string,
    pdfBlob: Blob,
    onSuccess?: (download: DownloadUrlResponse) => void
  ): void {
    this._uploading.set(true);
    this.inspectionPort
      .requestPdfUploadUrl(inspectionId, { fileSizeBytes: pdfBlob.size })
      .pipe(
        switchMap(presigned =>
          this.inspectionPort
            .uploadToPresignedUrl(presigned.uploadUrl, pdfBlob, 'application/pdf')
            .pipe(map(() => presigned.objectKey))
        ),
        switchMap(objectKey =>
          this.inspectionPort
            .confirmPdfUpload(inspectionId, { objectKey })
            .pipe(map(download => ({ objectKey, download })))
        )
      )
      .subscribe({
        next: ({ objectKey, download }) => {
          this._selectedInspection.update(current =>
            current
              ? {
                  ...current,
                  pdfObjectKey: objectKey,
                  pdfDownloadUrl: download.downloadUrl
                }
              : current
          );
          this._uploading.set(false);
          this.notification.success('Laudo PDF salvo na nuvem com sucesso.');
          onSuccess?.(download);
        },
        error: () => this._uploading.set(false)
      });
  }

  getPdfDownloadUrl(
    inspectionId: string,
    onSuccess?: (download: DownloadUrlResponse) => void
  ): void {
    this._loading.set(true);
    this.inspectionPort.getPdfDownloadUrl(inspectionId).subscribe({
      next: download => {
        this._selectedInspection.update(current =>
          current ? { ...current, pdfDownloadUrl: download.downloadUrl } : current
        );
        this._loading.set(false);
        onSuccess?.(download);
      },
      error: () => this._loading.set(false)
    });
  }

  private resolveTerminalAiJob(
    job: AiRoomAnalysisJobResponse
  ): { done: true; result: AiRoomAnalysisResponse | null } | { done: false } {
    if (job.status === 'Completed') {
      if (job.result) {
        this._lastAiAnalysis.set(job.result);
        return { done: true, result: job.result };
      }
      this.notification.error(
        'A análise por IA terminou sem sugestões disponíveis.',
        'Análise por IA'
      );
      return { done: true, result: null };
    }

    if (job.status === 'Failed') {
      this.notification.error(
        job.errorMessage ||
          'O serviço de análise por IA está temporariamente indisponível. Tente novamente em instantes ou preencha manualmente.',
        'Serviço de IA indisponível'
      );
      return { done: true, result: null };
    }

    return { done: false };
  }

  private isAiAnalysisRunStale(runId: number, initialInspectionId: string | null): boolean {
    if (this.aiAnalysisRunId !== runId) {
      return true;
    }
    if (initialInspectionId !== null && this._selectedInspection()?.id !== initialInspectionId) {
      return true;
    }
    return false;
  }

  private pumpUploadQueue(): void {
    if (this.uploadPumpPromise) {
      if (this.isUploadLockHeld) {
        this.spawnUploadWorkers();
      }
      return;
    }

    if (!this._pendingPhotoUploads().some(item => item.stage === 'queued')) {
      return;
    }

    this.uploadPumpPromise = this.runUploadPumpWithLock();
  }

  private async runUploadPumpWithLock(): Promise<void> {
    const runDrain = () =>
      new Promise<void>(resolve => {
        this.isUploadLockHeld = true;
        this.uploadDrainResolvers.push(() => {
          this.isUploadLockHeld = false;
          resolve();
        });
        this.spawnUploadWorkers();
      });

    try {
      // Mantém um Web Lock ativo enquanto a fila drena para evitar throttling da aba em segundo plano,
      // sem impedir que novas fotos sejam enfileiradas em _pendingPhotoUploads a qualquer momento.
      const navLocks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
      if (navLocks?.request) {
        await navLocks.request('sensatez-photo-upload', () => runDrain());
      } else {
        await runDrain();
      }
    } finally {
      this.uploadPumpPromise = null;
      if (this._pendingPhotoUploads().some(item => item.stage === 'queued')) {
        this.pumpUploadQueue();
      }
    }
  }

  private spawnUploadWorkers(): void {
    while (this.activeUploadWorkers < InspectionStore.MAX_UPLOAD_CONCURRENCY) {
      const nextItem = this._pendingPhotoUploads().find(item => item.stage === 'queued');
      if (!nextItem) {
        break;
      }

      this.updatePendingUpload(nextItem.localId, {
        stage: 'compressing',
        progress: 8,
        errorMessage: null
      });

      this.activeUploadWorkers++;
      void this.processPendingUpload(nextItem.localId).finally(() => {
        this.activeUploadWorkers--;
        this.spawnUploadWorkers();
      });
    }

    if (
      this.activeUploadWorkers === 0 &&
      !this._pendingPhotoUploads().some(item => item.stage === 'queued')
    ) {
      const resolvers = this.uploadDrainResolvers.splice(0);
      for (const resolve of resolvers) {
        resolve();
      }
    }
  }

  private async processPendingUpload(localId: string): Promise<void> {
    const item = this._pendingPhotoUploads().find(entry => entry.localId === localId);
    if (!item) {
      return;
    }

    try {
      this.updatePendingUpload(localId, {
        stage: 'compressing',
        progress: 8,
        errorMessage: null
      });

      const compressed = await this.imageCompressor.compress(item.file);

      this.updatePendingUpload(localId, { progress: 20 });

      const presigned = await firstValueFrom(
        this.inspectionPort.requestPhotoUploadUrl(item.inspectionId, {
          inspectionRoomId: item.isComplementary ? null : item.roomId,
          contentType: compressed.contentType,
          fileSizeBytes: compressed.fileSizeBytes,
          isComplementary: item.isComplementary
        })
      );

      this.updatePendingUpload(localId, {
        stage: 'uploading',
        progress: 25
      });

      // PUT direto para a Presigned URL (R2) sem header Authorization, reportando progresso em tempo real
      await lastValueFrom(
        this.inspectionPort
          .uploadToPresignedUrlWithProgress(
            presigned.uploadUrl,
            compressed.blob,
            compressed.contentType
          )
          .pipe(
            tap(fraction => {
              const mappedProgress = Math.round(25 + fraction * 67);
              this.updatePendingUpload(localId, {
                stage: 'uploading',
                progress: mappedProgress
              });
            })
          ),
        { defaultValue: 1 }
      );

      this.updatePendingUpload(localId, {
        stage: 'confirming',
        progress: 95
      });

      const confirmed = await firstValueFrom(
        this.inspectionPort.confirmPhotoUpload(item.inspectionId, {
          inspectionRoomId: item.isComplementary ? null : item.roomId,
          objectKey: presigned.objectKey,
          localDetail: item.localDetail,
          contentType: compressed.contentType,
          fileSizeBytes: compressed.fileSizeBytes,
          isComplementary: item.isComplementary,
          sortOrder: item.sortOrder
        })
      );

      this.updatePendingUpload(localId, { progress: 100 });

      if (this._selectedInspection()?.id === item.inspectionId) {
        this.upsertPhotoInDetail(confirmed);
      }

      this.removePendingUpload(localId);
    } catch (err) {
      const errorMessage = this.extractUploadErrorMessage(err, item.file.name);
      this.updatePendingUpload(localId, {
        stage: 'error',
        errorMessage
      });

      if (!(err instanceof HttpErrorResponse)) {
        this.notification.error(errorMessage, 'Falha no envio da foto');
      }
    }
  }

  private updatePendingUpload(
    localId: string,
    patch: Partial<Pick<PendingPhotoUpload, 'progress' | 'stage' | 'errorMessage'>>
  ): void {
    this._pendingPhotoUploads.update(list =>
      list.map(item => (item.localId === localId ? { ...item, ...patch } : item))
    );
  }

  private removePendingUpload(localId: string): void {
    const target = this._pendingPhotoUploads().find(item => item.localId === localId);
    if (!target) {
      return;
    }

    this._pendingPhotoUploads.update(list => list.filter(item => item.localId !== localId));
    this.revokePreviewUrl(target.previewUrl);
  }

  private revokePreviewUrl(url: string): void {
    if (url && typeof URL !== 'undefined' && typeof URL.revokeObjectURL === 'function') {
      URL.revokeObjectURL(url);
    }
  }

  private generateLocalUploadId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `photo-upload-${Date.now()}-${++this.localUploadSeq}`;
  }

  private extractUploadErrorMessage(err: unknown, fileName: string): string {
    if (err instanceof HttpErrorResponse) {
      if (err.status === 0) {
        return 'Sem conexão ao enviar a foto. Tente novamente.';
      }
      const body = err.error;
      if (typeof body === 'object' && body !== null) {
        const detail =
          (body as { detail?: unknown; title?: unknown }).detail ??
          (body as { title?: unknown }).title;
        if (typeof detail === 'string' && detail.trim()) {
          return detail.trim();
        }
      }
      return 'Falha ao enviar foto. Tente novamente.';
    }

    if (err instanceof Error && err.message) {
      return err.message;
    }

    return `Não foi possível processar a imagem "${fileName}".`;
  }

  private getMaxSortOrder(
    inspectionId: string,
    roomId: string | null,
    isComplementary: boolean,
    existingPhotoCount?: number
  ): number {
    let maxOrder = existingPhotoCount ?? 0;

    const current = this._selectedInspection();
    if (current && current.id === inspectionId) {
      const confirmedPhotos =
        isComplementary || !roomId
          ? current.complementaryPhotos
          : (current.rooms.find(room => room.id === roomId)?.photos ?? []);

      for (const photo of confirmedPhotos) {
        if (photo.sortOrder > maxOrder) {
          maxOrder = photo.sortOrder;
        }
      }
    }

    const targetRoomId = isComplementary ? null : roomId;
    for (const pending of this._pendingPhotoUploads()) {
      if (
        pending.inspectionId === inspectionId &&
        pending.isComplementary === isComplementary &&
        pending.roomId === targetRoomId &&
        pending.sortOrder > maxOrder
      ) {
        maxOrder = pending.sortOrder;
      }
    }

    return maxOrder;
  }

  private upsertRoomInDetail(roomId: string, updatedRoom: InspectionRoomResponse): void {
    this._selectedInspection.update(current =>
      current
        ? {
            ...current,
            rooms: current.rooms
              .map(room => (room.id === roomId ? updatedRoom : room))
              .sort((a, b) => a.sortOrder - b.sortOrder)
          }
        : current
    );
  }

  private upsertPhotoInDetail(photo: InspectionPhotoResponse): void {
    this._selectedInspection.update(current => {
      if (!current) return current;

      if (photo.isComplementary || !photo.inspectionRoomId) {
        const exists = current.complementaryPhotos.some(item => item.id === photo.id);
        const complementaryPhotos = exists
          ? current.complementaryPhotos.map(item => (item.id === photo.id ? photo : item))
          : [...current.complementaryPhotos, photo];
        return {
          ...current,
          complementaryPhotos: complementaryPhotos.sort((a, b) => a.sortOrder - b.sortOrder)
        };
      }

      return {
        ...current,
        rooms: current.rooms.map(room => {
          if (room.id !== photo.inspectionRoomId) return room;
          const exists = room.photos.some(item => item.id === photo.id);
          const photos = exists
            ? room.photos.map(item => (item.id === photo.id ? photo : item))
            : [...room.photos, photo];
          return {
            ...room,
            photos: photos.sort((a, b) => a.sortOrder - b.sortOrder)
          };
        })
      };
    });
  }
}
