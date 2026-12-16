namespace Sensatez.Domain.Entities;

public class LeaseContractTenant
{
    public Guid LeaseContractId { get; set; }
    public Guid TenantId { get; set; }
    public bool IsPrimary { get; set; }
    public int SortOrder { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public LeaseContract LeaseContract { get; set; } = null!;
    public Tenant Tenant { get; set; } = null!;
}
