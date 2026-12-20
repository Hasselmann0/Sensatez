using Sensatez.Application.DTOs.Responses;
using Sensatez.Domain.Entities;

namespace Sensatez.Application.Mappers;

public static class InspectionMapper
{
    public static InspectionSummaryResponse ToSummaryResponse(this Inspection inspection)
    {
        var property = inspection.Property;
        var propertyAddress = property is null
            ? string.Empty
            : $"{property.Street}, {property.Number} - {property.Neighborhood}, {property.City}/{property.State}";

        return new InspectionSummaryResponse(
            inspection.Id,
            inspection.PropertyId,
            propertyAddress,
            property?.Code,
            inspection.LeaseContractId,
            inspection.Type,
            inspection.Status,
            inspection.InspectionDate,
            inspection.InspectorName,
            inspection.Rooms.Count,
            inspection.Photos.Count,
            !string.IsNullOrWhiteSpace(inspection.PdfObjectKey),
            inspection.CreatedAt,
            inspection.CompletedAt);
    }

    public static InspectionDetailResponse ToDetailResponse(
        this Inspection inspection,
        Func<string, string?>? readUrlResolver = null,
        Func<string, string?>? pdfReadUrlResolver = null)
    {
        var property = inspection.Property;
        var lease = inspection.LeaseContract;
        Guid? tenantId;
        string? tenantName;
        string? tenantDocument;

        if (lease is not null)
        {
            var leaseTenants = LeaseContractMapper.GetOrderedTenants(lease);
            tenantName = LeaseContractMapper.FormatTenantsDisplayName(lease);
            tenantDocument = leaseTenants.Count > 0
                ? string.Join(", ", leaseTenants.Select(t => t.Document))
                : lease.Tenant?.Document;
            tenantId = inspection.TenantId ?? lease.TenantId;
        }
        else if (inspection.Tenant is not null)
        {
            tenantName = inspection.Tenant.FullName;
            tenantDocument = inspection.Tenant.Document;
            tenantId = inspection.TenantId;
        }
        else
        {
            tenantId = null;
            tenantName = null;
            tenantDocument = null;
        }

        var propertySnapshot = new InspectionPropertySnapshotResponse(
            inspection.PropertyId,
            property?.Code,
            property?.Street ?? string.Empty,
            property?.Number ?? string.Empty,
            property?.Complement,
            property?.Neighborhood ?? string.Empty,
            property?.City ?? string.Empty,
            property?.State ?? string.Empty,
            property?.ZipCode ?? string.Empty,
            property?.Type.ToString() ?? string.Empty,
            property?.Owner?.FullName ?? string.Empty,
            property?.Owner?.Document ?? string.Empty,
            inspection.LeaseContractId,
            string.IsNullOrWhiteSpace(tenantName) ? null : tenantName,
            string.IsNullOrWhiteSpace(tenantDocument) ? null : tenantDocument,
            lease?.StartDate,
            lease?.EndDate,
            tenantId);

        var rooms = inspection.Rooms
            .OrderBy(r => r.SortOrder)
            .Select(r => r.ToResponse(inspection.Photos, readUrlResolver))
            .ToList();

        var complementaryPhotos = inspection.Photos
            .Where(p => p.IsComplementary)
            .OrderBy(p => p.SortOrder)
            .ThenBy(p => p.TakenAt)
            .Select(p => p.ToResponse(readUrlResolver))
            .ToList();

        var occurrences = inspection.Occurrences
            .OrderBy(o => o.SortOrder)
            .Select(o => o.ToResponse())
            .ToList();

        var effectivePdfResolver = pdfReadUrlResolver ?? readUrlResolver;
        var pdfDownloadUrl = !string.IsNullOrWhiteSpace(inspection.PdfObjectKey) && effectivePdfResolver is not null
            ? effectivePdfResolver(inspection.PdfObjectKey)
            : null;

        return new InspectionDetailResponse(
            inspection.Id,
            propertySnapshot,
            inspection.InspectorUserId,
            inspection.Type,
            inspection.Status,
            inspection.InspectionDate,
            inspection.InspectionTime,
            inspection.InspectorName,
            inspection.AccompaniedBy,
            inspection.ContractReference,
            inspection.ApproximateAreaSqm,
            inspection.IsFurnished,
            inspection.KeysAndControlsCount,
            inspection.AgreementsAndNotes,
            inspection.PdfObjectKey,
            pdfDownloadUrl,
            inspection.CreatedAt,
            inspection.CompletedAt,
            rooms,
            complementaryPhotos,
            occurrences);
    }

    public static InspectionRoomResponse ToResponse(
        this InspectionRoom room,
        Func<string, string?>? readUrlResolver = null) =>
        room.ToResponse(room.Photos, readUrlResolver);

    private static InspectionRoomResponse ToResponse(
        this InspectionRoom room,
        ICollection<InspectionPhoto> fallbackPhotos,
        Func<string, string?>? readUrlResolver)
    {
        var sourcePhotos = room.Photos.Count > 0
            ? room.Photos
            : fallbackPhotos.Where(p => p.InspectionRoomId == room.Id);

        var checklistItems = room.ChecklistItems
            .OrderBy(c => c.SortOrder)
            .Select(c => c.ToResponse())
            .ToList();

        var photos = sourcePhotos
            .Where(p => !p.IsComplementary)
            .OrderBy(p => p.SortOrder)
            .ThenBy(p => p.TakenAt)
            .Select(p => p.ToResponse(readUrlResolver))
            .ToList();

        return new InspectionRoomResponse(
            room.Id,
            room.Name,
            room.RoomTemplateKey,
            room.SortOrder,
            room.InspectorQuickNotes,
            checklistItems,
            photos);
    }

    public static InspectionChecklistItemResponse ToResponse(this InspectionChecklistItem item) => new(
        item.Id,
        item.Category,
        item.Condition,
        item.Observations,
        item.IsAiSuggested,
        item.SortOrder);

    public static InspectionPhotoResponse ToResponse(
        this InspectionPhoto photo,
        Func<string, string?>? readUrlResolver = null) => new(
        photo.Id,
        photo.InspectionRoomId,
        photo.ObjectKey,
        !string.IsNullOrWhiteSpace(photo.ObjectKey) && readUrlResolver is not null
            ? readUrlResolver(photo.ObjectKey)
            : null,
        photo.LocalDetail,
        photo.ContentType,
        photo.FileSizeBytes,
        photo.IsComplementary,
        photo.SortOrder,
        photo.TakenAt);

    public static InspectionOccurrenceResponse ToResponse(this InspectionOccurrence occurrence) => new(
        occurrence.Id,
        occurrence.Location,
        occurrence.Description,
        occurrence.ActionPlan,
        occurrence.SortOrder);
}
