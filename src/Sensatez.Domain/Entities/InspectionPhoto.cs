namespace Sensatez.Domain.Entities;

public class InspectionPhoto
{
    public Guid Id { get; set; } = Guid.NewGuid();
    public Guid InspectionId { get; set; }
    public Guid? InspectionRoomId { get; set; }
    public required string ObjectKey { get; set; }
    public required string LocalDetail { get; set; }
    public required string ContentType { get; set; }
    public long FileSizeBytes { get; set; }
    public bool IsComplementary { get; set; }
    public int SortOrder { get; set; }
    public DateTime TakenAt { get; set; } = DateTime.UtcNow;

    public Inspection Inspection { get; set; } = null!;
    public InspectionRoom? InspectionRoom { get; set; }
}
