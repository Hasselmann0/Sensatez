namespace Sensatez.Domain.Entities;

public class InspectionOccurrence
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid InspectionId { get; set; }
    public required string Location { get; set; }
    public required string Description { get; set; }
    public string? ActionPlan { get; set; }
    public int SortOrder { get; set; }

    public Inspection Inspection { get; set; } = null!;
}
