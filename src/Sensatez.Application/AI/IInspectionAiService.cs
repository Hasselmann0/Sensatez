using Sensatez.Application.DTOs.Responses;

namespace Sensatez.Application.AI;

public record AiBatchProgressUpdate(
    string Status,
    int CurrentBatch,
    int TotalBatches,
    int ProcessedPhotos,
    int TotalPhotos,
    string StageMessage);

public interface IInspectionAiService
{
    Task<AiRoomAnalysisResponse> AnalyzeRoomAsync(Guid inspectionId, Guid roomId, CancellationToken ct = default);

    Task<AiRoomAnalysisResponse> AnalyzeRoomAsync(
        Guid inspectionId,
        Guid roomId,
        IProgress<AiBatchProgressUpdate>? progress,
        CancellationToken ct = default) => AnalyzeRoomAsync(inspectionId, roomId, ct);
}
