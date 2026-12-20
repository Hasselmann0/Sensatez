using Sensatez.Domain.Enums;

namespace Sensatez.Application.DTOs.Requests;

public record CreateInspectionRequest(
    Guid PropertyId,
    Guid? LeaseContractId,
    InspectionType Type,
    DateOnly InspectionDate,
    string? InspectionTime,
    string InspectorName,
    string? AccompaniedBy,
    string? ContractReference,
    decimal? ApproximateAreaSqm,
    bool IsFurnished,
    string? KeysAndControlsCount,
    Guid? TenantId = null);

public record UpdateInspectionRequest(
    InspectionType Type,
    DateOnly InspectionDate,
    string? InspectionTime,
    string InspectorName,
    string? AccompaniedBy,
    string? ContractReference,
    decimal? ApproximateAreaSqm,
    bool IsFurnished,
    string? KeysAndControlsCount,
    string? AgreementsAndNotes,
    Guid? LeaseContractId = null,
    Guid? TenantId = null,
    bool UpdateLeaseAndTenant = false);

public record UpdateInspectionStatusRequest(
    InspectionStatus Status);

public record CreateInspectionRoomRequest(
    string Name,
    string? RoomTemplateKey,
    int? SortOrder);

public record ChecklistItemUpsertRequest(
    Guid? Id,
    string Category,
    InspectionItemCondition Condition,
    string? Observations,
    bool IsAiSuggested,
    int SortOrder);

public record UpdateInspectionRoomRequest(
    string Name,
    int SortOrder,
    string? InspectorQuickNotes,
    IReadOnlyList<ChecklistItemUpsertRequest> ChecklistItems);

public record RequestPhotoUploadUrlRequest(
    Guid? InspectionRoomId,
    string ContentType,
    long FileSizeBytes,
    bool IsComplementary);

public record ConfirmPhotoUploadRequest(
    Guid? InspectionRoomId,
    string ObjectKey,
    string LocalDetail,
    string ContentType,
    long FileSizeBytes,
    bool IsComplementary,
    int? SortOrder);

public record UpdatePhotoRequest(
    string LocalDetail,
    int? SortOrder);

public record OccurrenceItemRequest(
    string Location,
    string Description,
    string? ActionPlan,
    int SortOrder);

public record UpdateOccurrencesRequest(
    IReadOnlyList<OccurrenceItemRequest> Occurrences);

public record RequestPdfUploadUrlRequest(
    long FileSizeBytes);

public record ConfirmPdfUploadRequest(
    string ObjectKey);
