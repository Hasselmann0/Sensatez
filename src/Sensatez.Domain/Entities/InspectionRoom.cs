namespace Sensatez.Domain.Entities;

public class InspectionRoom
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid InspectionId { get; set; }
    public required string Name { get; set; }
    public string? RoomTemplateKey { get; set; }
    public int SortOrder { get; set; }
    public string? InspectorQuickNotes { get; set; }

    public Inspection Inspection { get; set; } = null!;
    public ICollection<InspectionChecklistItem> ChecklistItems { get; set; } = [];
    public ICollection<InspectionPhoto> Photos { get; set; } = [];
}
