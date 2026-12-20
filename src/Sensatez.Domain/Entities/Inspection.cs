using Sensatez.Domain.Enums;

namespace Sensatez.Domain.Entities;

public class Inspection
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid PropertyId { get; set; }
    public Guid? LeaseContractId { get; set; }
    public Guid? TenantId { get; set; }
    public Guid InspectorUserId { get; set; }
    public InspectionType Type { get; set; } = InspectionType.Entry;
    public InspectionStatus Status { get; set; } = InspectionStatus.Draft;
    public DateOnly InspectionDate { get; set; }
    public string? InspectionTime { get; set; }
    public required string InspectorName { get; set; }
    public string? AccompaniedBy { get; set; }
    public string? ContractReference { get; set; }
    public decimal? ApproximateAreaSqm { get; set; }
    public bool IsFurnished { get; set; }
    public string? KeysAndControlsCount { get; set; }
    public string? AgreementsAndNotes { get; set; }
    public string? PdfObjectKey { get; set; }
    public bool IsActive { get; set; } = true;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime? CompletedAt { get; set; }

    public Property Property { get; set; } = null!;
    public LeaseContract? LeaseContract { get; set; }
    public Tenant? Tenant { get; set; }
    public User InspectorUser { get; set; } = null!;
    public ICollection<InspectionRoom> Rooms { get; set; } = [];
    public ICollection<InspectionPhoto> Photos { get; set; } = [];
    public ICollection<InspectionOccurrence> Occurrences { get; set; } = [];
}
