import { TestBed } from '@angular/core/testing';
import { of } from 'rxjs';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  AiRoomAnalysisJobResponse,
  InspectionDetailResponse,
  InspectionRoomResponse,
  InspectionStatus,
  InspectionType
} from '../../domain/models/inspection.model';
import { InspectionPort, NotificationPort } from '../../domain/ports/ports.tokens';
import { ImageCompressorService } from '../../infrastructure/media/image-compressor.service';
import { InspectionStore } from './inspection.store';

function makeInspectionDetail(rooms: InspectionRoomResponse[] = []): InspectionDetailResponse {
  return {
    id: 'insp-1',
    propertySnapshot: {
      propertyId: 'prop-1',
      code: 'IMO-001',
      street: 'Rua A',
      number: '10',
      complement: null,
      neighborhood: 'Centro',
      city: 'São Paulo',
      state: 'SP',
      zipCode: '01000000',
      propertyType: 'Apartment',
      ownerName: 'Carlos',
      ownerDocument: '52998224725',
      leaseContractId: null,
      tenantName: null,
      tenantDocument: null,
      leaseStartDate: null,
      leaseEndDate: null,
      tenantId: null
    },
    inspectorUserId: 'user-1',
    type: InspectionType.Entry,
    status: InspectionStatus.Draft,
    inspectionDate: '2026-06-01',
    inspectionTime: '10:00',
    inspectorName: 'Ana',
    accompaniedBy: null,
    contractReference: null,
    approximateAreaSqm: 70,
    isFurnished: false,
    keysAndControlsCount: null,
    agreementsAndNotes: null,
    pdfObjectKey: null,
    pdfDownloadUrl: null,
    createdAt: '2026-06-01T10:00:00Z',
    completedAt: null,
    rooms,
    complementaryPhotos: [],
    occurrences: []
  };
}

describe('InspectionStore', () => {
  let store: InspectionStore;
  const inspectionPortMock = {
    getById: vi.fn(),
    addRoom: vi.fn(),
    deleteRoom: vi.fn(),
    startRoomAiAnalysisJob: vi.fn(),
    getRoomAiAnalysisJob: vi.fn()
  };
  const notificationMock = {
    success: vi.fn(),
    error: vi.fn(),
    warning: vi.fn(),
    info: vi.fn()
  };
  const compressorMock = {
    compress: vi.fn()
  };

  beforeEach(() => {
    vi.clearAllMocks();
    TestBed.configureTestingModule({
      providers: [
        InspectionStore,
        { provide: InspectionPort, useValue: inspectionPortMock },
        { provide: NotificationPort, useValue: notificationMock },
        { provide: ImageCompressorService, useValue: compressorMock }
      ]
    });
    store = TestBed.inject(InspectionStore);
  });

  afterEach(() => {
    vi.useRealTimers();
  });

  it('adds rooms in sorted order and removes rooms cleanly', () => {
    const existingRoom: InspectionRoomResponse = {
      id: 'room-2',
      name: 'Quarto',
      roomTemplateKey: 'quarto',
      sortOrder: 2,
      inspectorQuickNotes: null,
      checklistItems: [],
      photos: []
    };
    inspectionPortMock.getById.mockReturnValue(of(makeInspectionDetail([existingRoom])));
    store.loadInspectionById('insp-1');

    const newRoom: InspectionRoomResponse = {
      id: 'room-1',
      name: 'Sala',
      roomTemplateKey: 'sala',
      sortOrder: 1,
      inspectorQuickNotes: null,
      checklistItems: [],
      photos: []
    };
    inspectionPortMock.addRoom.mockReturnValue(of(newRoom));

    store.addRoom('insp-1', { name: 'Sala', roomTemplateKey: 'sala', sortOrder: 1 });
    expect(store.selectedInspection()?.rooms.map(r => r.id)).toEqual(['room-1', 'room-2']);

    inspectionPortMock.deleteRoom.mockReturnValue(of(undefined));
    store.deleteRoom('insp-1', 'room-1');
    expect(store.selectedInspection()?.rooms.map(r => r.id)).toEqual(['room-2']);
  });

  it('rejects SVG, non-image, and empty files in enqueueRoomPhotos with a warning', () => {
    const svg = new File(['<svg></svg>'], 'evil.svg', { type: 'image/svg+xml' });
    const pdf = new File(['%PDF'], 'doc.pdf', { type: 'application/pdf' });
    const empty = new File([], 'empty.jpg', { type: 'image/jpeg' });

    store.enqueueRoomPhotos('insp-1', 'room-1', 'Sala', [svg, pdf, empty]);

    expect(notificationMock.warning).toHaveBeenCalledTimes(1);
    expect(store.pendingPhotoUploads()).toHaveLength(0);
  });

  it('polls AI room analysis job until Completed and clears active job state afterward', async () => {
    vi.useFakeTimers();

    const queuedJob: AiRoomAnalysisJobResponse = {
      jobId: 'job-1',
      inspectionId: 'insp-1',
      roomId: 'room-1',
      status: 'Queued',
      totalPhotos: 4,
      processedPhotos: 0,
      currentBatch: 0,
      totalBatches: 1,
      stageMessage: 'Na fila',
      errorMessage: null,
      result: null,
      createdAtUtc: '2026-06-01T10:00:00Z',
      updatedAtUtc: '2026-06-01T10:00:00Z'
    };

    const completedJob: AiRoomAnalysisJobResponse = {
      ...queuedJob,
      status: 'Completed',
      processedPhotos: 4,
      currentBatch: 1,
      result: {
        roomId: 'room-1',
        modelUsed: 'gemini-2.5-flash',
        checklistSuggestions: [],
        photoCaptionSuggestions: [],
        analyzedPhotosCount: 4,
        totalPhotosInRoom: 4,
        batchesProcessed: 1
      }
    };

    inspectionPortMock.startRoomAiAnalysisJob.mockReturnValue(of(queuedJob));
    inspectionPortMock.getRoomAiAnalysisJob.mockReturnValue(of(completedJob));

    const promise = store.analyzeRoomWithAiAsync('insp-1', 'room-1');
    await vi.advanceTimersByTimeAsync(2000);
    const result = await promise;

    expect(result).toEqual(completedJob.result);
    expect(store.analyzingAi()).toBe(false);
    expect(store.activeAiJob()).toBeNull();
    expect(store.lastAiAnalysis()).toEqual(completedJob.result);
  });

  it('notifies error and returns null when AI room analysis job finishes with Failed', async () => {
    const failedJob: AiRoomAnalysisJobResponse = {
      jobId: 'job-fail',
      inspectionId: 'insp-1',
      roomId: 'room-1',
      status: 'Failed',
      totalPhotos: 2,
      processedPhotos: 0,
      currentBatch: 0,
      totalBatches: 1,
      stageMessage: 'Falhou',
      errorMessage: 'Serviço Gemini indisponível',
      result: null,
      createdAtUtc: '2026-06-01T10:00:00Z',
      updatedAtUtc: '2026-06-01T10:00:00Z'
    };

    inspectionPortMock.startRoomAiAnalysisJob.mockReturnValue(of(failedJob));

    const result = await store.analyzeRoomWithAiAsync('insp-1', 'room-1');

    expect(result).toBeNull();
    expect(notificationMock.error).toHaveBeenCalledWith(
      'Serviço Gemini indisponível',
      'Serviço de IA indisponível'
    );
  });
});
