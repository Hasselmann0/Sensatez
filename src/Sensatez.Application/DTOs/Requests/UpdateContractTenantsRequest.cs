namespace Sensatez.Application.DTOs.Requests;

public record UpdateContractTenantsRequest(IReadOnlyList<Guid> TenantIds);
