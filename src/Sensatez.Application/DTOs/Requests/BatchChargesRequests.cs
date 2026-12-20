namespace Sensatez.Application.DTOs.Requests;

public record BatchPayChargesRequest(
    IReadOnlyList<Guid> ChargeIds,
    string PaymentMethod = "Pix",
    bool MarkAsTransferredToOwner = true,
    string? Notes = null);

public record BatchDeleteChargesRequest(
    IReadOnlyList<Guid> ChargeIds,
    string? Reason = null);
