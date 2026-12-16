namespace Sensatez.Domain.Entities;

public class Tenant
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public required string FullName { get; set; }
    public required string Document { get; set; } // CPF (11) ou CNPJ (14) apenas dígitos
    public string Email { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string? AdditionalInfo { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;

    public ICollection<LeaseContract> Contracts { get; set; } = [];
    public ICollection<LeaseContractTenant> ContractTenants { get; set; } = [];
}

