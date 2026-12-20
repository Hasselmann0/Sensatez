namespace Sensatez.Application.DTOs.Responses;

public record BatchChargeActionResponse(
    int ProcessedCount,
    decimal TotalAmountProcessed,
    IReadOnlyList<Guid> ProcessedChargeIds);
