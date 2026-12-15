using Sensatez.Domain.Enums;

namespace Sensatez.Domain.Entities;

public class InspectionChecklistItem
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid InspectionRoomId { get; set; }
    public required string Category { get; set; }
    public InspectionItemCondition Condition { get; set; } = InspectionItemCondition.NotTested;
    public string? Observations { get; set; }
    public bool IsAiSuggested { get; set; }
    public int SortOrder { get; set; }

    public InspectionRoom InspectionRoom { get; set; } = null!;
}
