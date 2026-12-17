using System.Collections.Concurrent;
using System.Threading.Channels;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Sensatez.Application.AI;
using Sensatez.Application.DTOs.Responses;
using Sensatez.Application.Exceptions;
using Sensatez.Application.Repository;
using Sensatez.Application.Storage;
using Sensatez.Domain.Enums;

namespace Sensatez.Infra.AI;

public sealed class InMemoryInspectionAiJobService(
    IServiceScopeFactory scopeFactory,
    IOptions<GeminiOptions> options,
    IStorageService storageService,
    ILogger<InMemoryInspectionAiJobService> logger) : IInspectionAiJobService
{
    private const int MaxStoredJobs = 200;
    private const int MaxQueueCapacity = 50;
    private const int DefaultTtlMinutes = 15;

    private const string StatusQueued = "Queued";
    private const string StatusProcessingBatches = "ProcessingBatches";
    private const string StatusConsolidating = "Consolidating";
    private const string StatusCompleted = "Completed";
    private const string StatusFailed = "Failed";

    private readonly ConcurrentDictionary<Guid, AiJobState> _jobs = new();
    private readonly object _enqueueLock = new();

    // FullMode = Wait garante que ChannelWriter.TryWrite retorne false imediatamente sem bloquear
    // quando a fila atinge MaxQueueCapacity (em DropWrite, TryWrite descartaria silenciosamente e retornaria true).
    private readonly Channel<Guid> _channel = Channel.CreateBounded<Guid>(
        new BoundedChannelOptions(MaxQueueCapacity)
        {
            FullMode = BoundedChannelFullMode.Wait,
            SingleReader = false,
            SingleWriter = false
        });

    internal ChannelReader<Guid> Reader => _channel.Reader;

    public async Task<AiRoomAnalysisJobResponse> EnqueueRoomAnalysisAsync(
        Guid inspectionId,
        Guid roomId,
        Guid requestedByUserId,
        CancellationToken ct = default)
    {
        var geminiOptions = options.Value ?? new GeminiOptions();

        if (!geminiOptions.IsConfigured)
        {
            logger.LogError(
                "Serviço de análise por IA não está configurado (Ai__GeminiApiKey / Ai__ApiKey ausente).");
            throw new ExternalServiceUnavailableException(
                "O serviço de análise por IA está temporariamente indisponível. Preencha o checklist manualmente.");
        }

        if (!storageService.IsConfigured)
        {
            throw new BusinessRuleException(
                "Serviço de armazenamento de fotos não está configurado para executar a análise por IA.");
        }

        var now = DateTime.UtcNow;
        PruneExpiredAndOverflowJobs(now, MaxStoredJobs);

        // Fast-path de idempotência antes da consulta ao banco
        lock (_enqueueLock)
        {
            if (TryFindActiveJobSnapshot(inspectionId, roomId, requestedByUserId, now, out var existingSnapshot))
            {
                return existingSnapshot;
            }
        }

        int roomPhotosCount;
        using (var scope = scopeFactory.CreateScope())
        {
            var inspectionRepository = scope.ServiceProvider.GetRequiredService<IInspectionRepository>();

            var room = await inspectionRepository.GetRoomByIdAsync(inspectionId, roomId, trackChanges: false, ct)
                ?? throw new NotFoundException($"Ambiente '{roomId}' não encontrado na vistoria '{inspectionId}'.");

            if (room.Inspection is null || !room.Inspection.IsActive)
            {
                throw new NotFoundException($"Vistoria '{inspectionId}' não encontrada.");
            }

            if (room.Inspection.Status == InspectionStatus.Cancelled)
            {
                throw new BusinessRuleException(
                    "Não é possível executar análise por IA em uma vistoria cancelada.");
            }

            if (room.Photos.Count == 0)
            {
                throw new BusinessRuleException(
                    "Adicione pelo menos uma foto no ambiente antes de solicitar a análise por IA.");
            }

            roomPhotosCount = room.Photos.Count;
        }

        var rawBatchSize = geminiOptions.BatchSize > 0
            ? geminiOptions.BatchSize
            : (geminiOptions.MaxPhotosPerRequest > 0 ? geminiOptions.MaxPhotosPerRequest : 6);
        var batchSize = Math.Clamp(rawBatchSize, 1, 6);

        var rawMaxTotal = geminiOptions.MaxTotalPhotosPerAnalysis > 0
            ? geminiOptions.MaxTotalPhotosPerAnalysis
            : 30;
        var maxTotalPhotos = Math.Clamp(rawMaxTotal, batchSize, 48);

        var plannedPhotos = Math.Min(roomPhotosCount, maxTotalPhotos);
        var totalBatches = Math.Max(1, (int)Math.Ceiling((double)plannedPhotos / batchSize));
        var ttlMinutes = GetTtlMinutes(geminiOptions);

        lock (_enqueueLock)
        {
            var enqueueTime = DateTime.UtcNow;

            // Double-check após o await de banco para evitar duplicação concorrente
            if (TryFindActiveJobSnapshot(inspectionId, roomId, requestedByUserId, enqueueTime, out var existingSnapshot))
            {
                return existingSnapshot;
            }

            PruneExpiredAndOverflowJobs(enqueueTime, MaxStoredJobs - 1);

            if (_jobs.Count >= MaxStoredJobs)
            {
                throw new ExternalServiceUnavailableException(
                    "A fila de análise por IA está temporariamente cheia. Aguarde alguns instantes e tente novamente.");
            }

            var jobId = Guid.NewGuid();
            var state = new AiJobState(
                jobId: jobId,
                inspectionId: inspectionId,
                roomId: roomId,
                requestedByUserId: requestedByUserId,
                status: StatusQueued,
                totalPhotos: plannedPhotos,
                totalBatches: totalBatches,
                stageMessage: "Análise na fila para processamento...",
                createdAtUtc: enqueueTime,
                expiresAtUtc: enqueueTime.AddMinutes(ttlMinutes));

            var initialSnapshot = state.ToSnapshot();
            _jobs[jobId] = state;

            if (!_channel.Writer.TryWrite(jobId))
            {
                _jobs.TryRemove(jobId, out _);
                logger.LogWarning(
                    "Fila de análise por IA saturada (capacidade {Capacity}). Rejeitando job para ambiente {RoomId}.",
                    MaxQueueCapacity,
                    roomId);
                throw new ExternalServiceUnavailableException(
                    "A fila de análise por IA está temporariamente cheia. Aguarde alguns instantes e tente novamente.");
            }

            return initialSnapshot;
        }
    }

    public AiRoomAnalysisJobResponse GetJobStatus(
        Guid inspectionId,
        Guid roomId,
        Guid jobId,
        Guid requestedByUserId)
    {
        var now = DateTime.UtcNow;
        PruneExpiredAndOverflowJobs(now, MaxStoredJobs);

        if (!_jobs.TryGetValue(jobId, out var state))
        {
            throw new NotFoundException($"Análise '{jobId}' não encontrada ou expirada.");
        }

        lock (state.SyncRoot)
        {
            if (state.ExpiresAtUtc <= now)
            {
                _jobs.TryRemove(jobId, out _);
                throw new NotFoundException($"Análise '{jobId}' não encontrada ou expirada.");
            }

            if (state.InspectionId != inspectionId ||
                state.RoomId != roomId ||
                state.RequestedByUserId != requestedByUserId)
            {
                throw new NotFoundException($"Análise '{jobId}' não encontrada ou expirada.");
            }

            return state.ToSnapshot();
        }
    }

    internal bool TryGetJobTarget(Guid jobId, out Guid inspectionId, out Guid roomId)
    {
        if (_jobs.TryGetValue(jobId, out var state))
        {
            lock (state.SyncRoot)
            {
                if (state.ExpiresAtUtc > DateTime.UtcNow && state.IsActive)
                {
                    inspectionId = state.InspectionId;
                    roomId = state.RoomId;
                    return true;
                }
            }
        }

        inspectionId = Guid.Empty;
        roomId = Guid.Empty;
        return false;
    }

    internal void UpdateProgress(Guid jobId, AiBatchProgressUpdate update)
    {
        if (!_jobs.TryGetValue(jobId, out var state))
        {
            return;
        }

        var ttlMinutes = GetTtlMinutes(options.Value);

        lock (state.SyncRoot)
        {
            if (!state.IsActive)
            {
                return;
            }

            var now = DateTime.UtcNow;
            state.Status = string.IsNullOrWhiteSpace(update.Status) ? state.Status : update.Status;
            state.CurrentBatch = update.CurrentBatch;
            state.TotalBatches = update.TotalBatches;
            state.ProcessedPhotos = update.ProcessedPhotos;
            state.TotalPhotos = update.TotalPhotos;
            state.StageMessage = update.StageMessage;
            state.UpdatedAtUtc = now;
            state.ExpiresAtUtc = now.AddMinutes(ttlMinutes);
        }
    }

    internal void MarkCompleted(Guid jobId, AiRoomAnalysisResponse result)
    {
        if (!_jobs.TryGetValue(jobId, out var state))
        {
            return;
        }

        var ttlMinutes = GetTtlMinutes(options.Value);

        lock (state.SyncRoot)
        {
            var now = DateTime.UtcNow;
            var totalPhotos = result.AnalyzedPhotosCount > 0 ? result.AnalyzedPhotosCount : state.TotalPhotos;
            var totalBatches = result.BatchesProcessed > 0 ? result.BatchesProcessed : state.TotalBatches;

            state.Status = StatusCompleted;
            state.TotalPhotos = totalPhotos;
            state.ProcessedPhotos = totalPhotos;
            state.TotalBatches = totalBatches;
            state.CurrentBatch = totalBatches;
            state.StageMessage = "Análise concluída.";
            state.ErrorMessage = null;
            state.Result = result;
            state.UpdatedAtUtc = now;
            state.ExpiresAtUtc = now.AddMinutes(ttlMinutes);
        }
    }

    internal void MarkFailed(Guid jobId, string errorMessage)
    {
        if (!_jobs.TryGetValue(jobId, out var state))
        {
            return;
        }

        var ttlMinutes = GetTtlMinutes(options.Value);

        lock (state.SyncRoot)
        {
            var now = DateTime.UtcNow;
            state.Status = StatusFailed;
            state.StageMessage = "Não foi possível concluir a análise.";
            state.ErrorMessage = string.IsNullOrWhiteSpace(errorMessage)
                ? "Ocorreu um erro ao concluir a análise por IA. Tente novamente em instantes."
                : errorMessage;
            state.Result = null;
            state.UpdatedAtUtc = now;
            state.ExpiresAtUtc = now.AddMinutes(ttlMinutes);
        }
    }

    private bool TryFindActiveJobSnapshot(
        Guid inspectionId,
        Guid roomId,
        Guid requestedByUserId,
        DateTime now,
        out AiRoomAnalysisJobResponse snapshot)
    {
        foreach (var pair in _jobs)
        {
            var state = pair.Value;
            lock (state.SyncRoot)
            {
                if (state.ExpiresAtUtc > now &&
                    state.IsActive &&
                    state.InspectionId == inspectionId &&
                    state.RoomId == roomId &&
                    state.RequestedByUserId == requestedByUserId)
                {
                    snapshot = state.ToSnapshot();
                    return true;
                }
            }
        }

        snapshot = null!;
        return false;
    }

    private void PruneExpiredAndOverflowJobs(DateTime now, int maxAllowed)
    {
        var expiredIds = new List<Guid>();

        foreach (var pair in _jobs)
        {
            lock (pair.Value.SyncRoot)
            {
                if (pair.Value.ExpiresAtUtc <= now)
                {
                    expiredIds.Add(pair.Key);
                }
            }
        }

        foreach (var expiredId in expiredIds)
        {
            _jobs.TryRemove(expiredId, out _);
        }

        var overflow = _jobs.Count - maxAllowed;
        if (overflow <= 0)
        {
            return;
        }

        var finishedCandidates = new List<(Guid JobId, DateTime UpdatedAtUtc)>();
        foreach (var pair in _jobs)
        {
            lock (pair.Value.SyncRoot)
            {
                if (!pair.Value.IsActive)
                {
                    finishedCandidates.Add((pair.Key, pair.Value.UpdatedAtUtc));
                }
            }
        }

        finishedCandidates.Sort(static (a, b) => a.UpdatedAtUtc.CompareTo(b.UpdatedAtUtc));

        var removed = 0;
        foreach (var candidate in finishedCandidates)
        {
            if (removed >= overflow)
            {
                break;
            }

            if (_jobs.TryRemove(candidate.JobId, out _))
            {
                removed++;
            }
        }
    }

    private static int GetTtlMinutes(GeminiOptions? geminiOptions)
    {
        var rawTtl = geminiOptions is { JobTtlMinutes: > 0 }
            ? geminiOptions.JobTtlMinutes
            : DefaultTtlMinutes;

        return Math.Clamp(rawTtl, 5, 60);
    }

    private sealed class AiJobState(
        Guid jobId,
        Guid inspectionId,
        Guid roomId,
        Guid requestedByUserId,
        string status,
        int totalPhotos,
        int totalBatches,
        string stageMessage,
        DateTime createdAtUtc,
        DateTime expiresAtUtc)
    {
        public object SyncRoot { get; } = new();
        public Guid JobId { get; } = jobId;
        public Guid InspectionId { get; } = inspectionId;
        public Guid RoomId { get; } = roomId;
        public Guid RequestedByUserId { get; } = requestedByUserId;
        public string Status { get; set; } = status;
        public int TotalPhotos { get; set; } = totalPhotos;
        public int ProcessedPhotos { get; set; }
        public int CurrentBatch { get; set; }
        public int TotalBatches { get; set; } = totalBatches;
        public string? StageMessage { get; set; } = stageMessage;
        public string? ErrorMessage { get; set; }
        public AiRoomAnalysisResponse? Result { get; set; }
        public DateTime CreatedAtUtc { get; } = createdAtUtc;
        public DateTime UpdatedAtUtc { get; set; } = createdAtUtc;
        public DateTime ExpiresAtUtc { get; set; } = expiresAtUtc;

        public bool IsActive =>
            Status is StatusQueued or StatusProcessingBatches or StatusConsolidating;

        public AiRoomAnalysisJobResponse ToSnapshot() =>
            new(
                JobId,
                InspectionId,
                RoomId,
                Status,
                TotalPhotos,
                ProcessedPhotos,
                CurrentBatch,
                TotalBatches,
                StageMessage,
                ErrorMessage,
                Result,
                CreatedAtUtc,
                UpdatedAtUtc);
    }
}
