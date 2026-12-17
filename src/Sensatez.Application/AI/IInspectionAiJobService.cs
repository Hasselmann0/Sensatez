using Sensatez.Application.DTOs.Responses;

namespace Sensatez.Application.AI;

public interface IInspectionAiJobService
{
    Task<AiRoomAnalysisJobResponse> EnqueueRoomAnalysisAsync(
        Guid inspectionId,
        Guid roomId,
        Guid requestedByUserId,
        CancellationToken ct = default);

    AiRoomAnalysisJobResponse GetJobStatus(
        Guid inspectionId,
        Guid roomId,
        Guid jobId,
        Guid requestedByUserId);
}
