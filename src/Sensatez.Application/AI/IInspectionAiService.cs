using Sensatez.Application.DTOs.Responses;

namespace Sensatez.Application.AI;

public interface IInspectionAiService
{
    Task<AiRoomAnalysisResponse> AnalyzeRoomAsync(Guid inspectionId, Guid roomId, CancellationToken ct = default);
}
