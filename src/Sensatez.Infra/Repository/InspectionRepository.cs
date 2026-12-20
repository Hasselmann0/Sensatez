using Microsoft.EntityFrameworkCore;
using Sensatez.Application.Repository;
using Sensatez.Domain.Entities;
using Sensatez.Domain.Enums;
using Sensatez.Infra.Data;

namespace Sensatez.Infra.Repository;

public class InspectionRepository(SensatezDbContext context) : IInspectionRepository
{
    public async Task<IReadOnlyList<Inspection>> GetAllAsync(
        Guid? propertyId = null,
        InspectionStatus? status = null,
        InspectionType? type = null,
        string? search = null,
        CancellationToken ct = default)
    {
        var query = context.Inspections
            .AsNoTracking()
            .AsSplitQuery()
            .Include(i => i.Property)
            .Include(i => i.Rooms)
            .Include(i => i.Photos)
            .Where(i => i.IsActive);

        if (propertyId.HasValue)
            query = query.Where(i => i.PropertyId == propertyId.Value);

        if (status.HasValue)
            query = query.Where(i => i.Status == status.Value);

        if (type.HasValue)
            query = query.Where(i => i.Type == type.Value);

        if (!string.IsNullOrWhiteSpace(search))
        {
            var term = search.Trim().ToLower();
            query = query.Where(i =>
                i.InspectorName.ToLower().Contains(term) ||
                (i.ContractReference != null && i.ContractReference.ToLower().Contains(term)) ||
                i.Property.Street.ToLower().Contains(term) ||
                i.Property.Neighborhood.ToLower().Contains(term) ||
                i.Property.City.ToLower().Contains(term) ||
                (i.Property.Code != null && i.Property.Code.ToLower().Contains(term)));
        }

        return await query
            .OrderByDescending(i => i.InspectionDate)
            .ThenByDescending(i => i.CreatedAt)
            .ToListAsync(ct);
    }

    public async Task<Inspection?> GetByIdWithDetailsAsync(
        Guid id,
        bool trackChanges = false,
        CancellationToken ct = default)
    {
        IQueryable<Inspection> query = context.Inspections;

        if (!trackChanges)
            query = query.AsNoTracking();

        return await query
            .AsSplitQuery()
            .Include(i => i.Property)
                .ThenInclude(p => p.Owner)
            .Include(i => i.LeaseContract)
                .ThenInclude(c => c!.Tenant)
            .Include(i => i.LeaseContract)
                .ThenInclude(c => c!.ContractTenants)
                    .ThenInclude(ct => ct.Tenant)
            .Include(i => i.Tenant)
            .Include(i => i.Rooms)
                .ThenInclude(r => r.ChecklistItems)
            .Include(i => i.Rooms)
                .ThenInclude(r => r.Photos)
            .Include(i => i.Photos)
            .Include(i => i.Occurrences)
            .FirstOrDefaultAsync(i => i.Id == id && i.IsActive, ct);
    }

    public async Task<InspectionRoom?> GetRoomByIdAsync(
        Guid inspectionId,
        Guid roomId,
        bool trackChanges = false,
        CancellationToken ct = default)
    {
        IQueryable<InspectionRoom> query = context.InspectionRooms;

        if (!trackChanges)
            query = query.AsNoTracking();

        return await query
            .AsSplitQuery()
            .Include(r => r.Inspection)
            .Include(r => r.ChecklistItems)
            .Include(r => r.Photos)
            .Where(r => r.Inspection.IsActive)
            .FirstOrDefaultAsync(r => r.Id == roomId && r.InspectionId == inspectionId, ct);
    }

    public async Task<InspectionPhoto?> GetPhotoByIdAsync(
        Guid inspectionId,
        Guid photoId,
        bool trackChanges = false,
        CancellationToken ct = default)
    {
        IQueryable<InspectionPhoto> query = context.InspectionPhotos;

        if (!trackChanges)
            query = query.AsNoTracking();

        return await query
            .Where(p => p.Inspection.IsActive)
            .FirstOrDefaultAsync(p => p.Id == photoId && p.InspectionId == inspectionId, ct);
    }

    public async Task AddAsync(Inspection inspection, CancellationToken ct = default) =>
        await context.Inspections.AddAsync(inspection, ct);

    public async Task AddRoomAsync(InspectionRoom room, CancellationToken ct = default) =>
        await context.InspectionRooms.AddAsync(room, ct);

    public void RemoveRoom(InspectionRoom room) =>
        context.InspectionRooms.Remove(room);

    public async Task AddPhotoAsync(InspectionPhoto photo, CancellationToken ct = default) =>
        await context.InspectionPhotos.AddAsync(photo, ct);

    public void RemovePhoto(InspectionPhoto photo) =>
        context.InspectionPhotos.Remove(photo);

    public async Task ReplaceRoomChecklistItemsAsync(
        Guid roomId,
        IEnumerable<InspectionChecklistItem> items,
        CancellationToken ct = default)
    {
        var existing = await context.InspectionChecklistItems
            .Where(c => c.InspectionRoomId == roomId)
            .ToListAsync(ct);

        if (existing.Count > 0)
            context.InspectionChecklistItems.RemoveRange(existing);

        var newItems = items.ToList();
        if (newItems.Count > 0)
            await context.InspectionChecklistItems.AddRangeAsync(newItems, ct);
    }

    public async Task ReplaceOccurrencesAsync(
        Guid inspectionId,
        IEnumerable<InspectionOccurrence> occurrences,
        CancellationToken ct = default)
    {
        var existing = await context.InspectionOccurrences
            .Where(o => o.InspectionId == inspectionId)
            .ToListAsync(ct);

        if (existing.Count > 0)
            context.InspectionOccurrences.RemoveRange(existing);

        var newOccurrences = occurrences.ToList();
        if (newOccurrences.Count > 0)
            await context.InspectionOccurrences.AddRangeAsync(newOccurrences, ct);
    }

    public async Task SaveChangesAsync(CancellationToken ct = default) =>
        await context.SaveChangesAsync(ct);
}
