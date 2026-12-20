using Sensatez.Domain.Enums;

namespace Sensatez.Application.DTOs.Requests;

public record CreateLeaseContractRequest(
    Guid PropertyId,
    Guid? TenantId = null,
    DateOnly StartDate = default,
    DateOnly EndDate = default,
    int DueDay = 10,
    decimal RentAmount = 0m,
    decimal CommissionPercentage = 10.00m,
    decimal SecurityDepositAmount = 0m,
    decimal PenaltyPercentage = 2.00m,
    decimal MonthlyInterestPercentage = 1.00m,
    ReadjustmentIndex ReadjustmentIndex = ReadjustmentIndex.IGPM,
    string? Notes = null,
    IReadOnlyList<Guid>? TenantIds = null,
    bool OnlyGenerateFromCurrentMonth = false)
{
    public IReadOnlyList<Guid> ResolveTenantIds()
    {
        if (TenantIds is { Count: > 0 })
            return TenantIds;

        if (TenantId.HasValue && TenantId.Value != Guid.Empty)
            return [TenantId.Value];

        return [];
    }
}

