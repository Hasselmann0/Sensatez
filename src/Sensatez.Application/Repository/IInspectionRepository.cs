using Sensatez.Domain.Entities;
using Sensatez.Domain.Enums;

namespace Sensatez.Application.Repository;

public interface IInspectionRepository
{
    Task<IReadOnlyList<Inspection>> GetAllAsync(
        Guid? propertyId = null,
        InspectionStatus? status = null,
        InspectionType? type = null,
        string? search = null,
        CancellationToken ct = default);

    Task<Inspection?> GetByIdWithDetailsAsync(
        Guid id,
        bool trackChanges = false,
        CancellationToken ct = default);

    Task<InspectionRoom?> GetRoomByIdAsync(
        Guid inspectionId,
        Guid roomId,
        bool trackChanges = false,
        CancellationToken ct = default);

    Task<InspectionPhoto?> GetPhotoByIdAsync(
        Guid inspectionId,
        Guid photoId,
        bool trackChanges = false,
        CancellationToken ct = default);

    Task AddAsync(Inspection inspection, CancellationToken ct = default);
    Task AddRoomAsync(InspectionRoom room, CancellationToken ct = default);
    void RemoveRoom(InspectionRoom room);
    Task AddPhotoAsync(InspectionPhoto photo, CancellationToken ct = default);
    void RemovePhoto(InspectionPhoto photo);

    Task ReplaceRoomChecklistItemsAsync(
        Guid roomId,
        IEnumerable<InspectionChecklistItem> items,
        CancellationToken ct = default);

    Task ReplaceOccurrencesAsync(
        Guid inspectionId,
        IEnumerable<InspectionOccurrence> occurrences,
        CancellationToken ct = default);

    Task SaveChangesAsync(CancellationToken ct = default);
}
