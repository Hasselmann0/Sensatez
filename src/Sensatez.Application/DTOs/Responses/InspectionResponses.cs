using Sensatez.Domain.Enums;

namespace Sensatez.Application.DTOs.Responses;

public record InspectionPropertySnapshotResponse(
    Guid PropertyId,
    string? Code,
    string Street,
    string Number,
    string? Complement,
    string Neighborhood,
    string City,
    string State,
    string ZipCode,
    string PropertyType,
    string OwnerName,
    string OwnerDocument,
    Guid? LeaseContractId,
    string? TenantName,
    string? TenantDocument,
    DateOnly? LeaseStartDate,
    DateOnly? LeaseEndDate,
    Guid? TenantId = null);

public record InspectionSummaryResponse(
    Guid Id,
    Guid PropertyId,
    string PropertyAddress,
    string? PropertyCode,
    Guid? LeaseContractId,
    InspectionType Type,
    InspectionStatus Status,
    DateOnly InspectionDate,
    string InspectorName,
    int RoomsCount,
    int PhotosCount,
    bool HasPdf,
    DateTime CreatedAt,
    DateTime? CompletedAt);

public record InspectionChecklistItemResponse(
    Guid Id,
    string Category,
    InspectionItemCondition Condition,
    string? Observations,
    bool IsAiSuggested,
    int SortOrder);

public record InspectionPhotoResponse(
    Guid Id,
    Guid? InspectionRoomId,
    string ObjectKey,
    string? ReadUrl,
    string LocalDetail,
    string ContentType,
    long FileSizeBytes,
    bool IsComplementary,
    int SortOrder,
    DateTime TakenAt);

public record InspectionRoomResponse(
    Guid Id,
    string Name,
    string? RoomTemplateKey,
    int SortOrder,
    string? InspectorQuickNotes,
    IReadOnlyList<InspectionChecklistItemResponse> ChecklistItems,
    IReadOnlyList<InspectionPhotoResponse> Photos);

public record InspectionOccurrenceResponse(
    Guid Id,
    string Location,
    string Description,
    string? ActionPlan,
    int SortOrder);

public record InspectionDetailResponse(
    Guid Id,
    InspectionPropertySnapshotResponse PropertySnapshot,
    Guid InspectorUserId,
    InspectionType Type,
    InspectionStatus Status,
    DateOnly InspectionDate,
    string? InspectionTime,
    string InspectorName,
    string? AccompaniedBy,
    string? ContractReference,
    decimal? ApproximateAreaSqm,
    bool IsFurnished,
    string? KeysAndControlsCount,
    string? AgreementsAndNotes,
    string? PdfObjectKey,
    string? PdfDownloadUrl,
    DateTime CreatedAt,
    DateTime? CompletedAt,
    IReadOnlyList<InspectionRoomResponse> Rooms,
    IReadOnlyList<InspectionPhotoResponse> ComplementaryPhotos,
    IReadOnlyList<InspectionOccurrenceResponse> Occurrences);

public record PresignedUrlResponse(
    string UploadUrl,
    string ObjectKey,
    DateTime ExpiresAtUtc);

public record DownloadUrlResponse(
    string DownloadUrl,
    DateTime ExpiresAtUtc);

public record RoomTemplateResponse(
    string Key,
    string DefaultName,
    IReadOnlyList<string> DefaultCategories);

public record AiPhotoCaptionSuggestionResponse(
    Guid PhotoId,
    string SuggestedLocalDetail);

public record AiChecklistSuggestionResponse(
    string Category,
    InspectionItemCondition SuggestedCondition,
    string SuggestedObservations);

public record AiRoomAnalysisResponse(
    Guid RoomId,
    string ModelUsed,
    IReadOnlyList<AiChecklistSuggestionResponse> ChecklistSuggestions,
    IReadOnlyList<AiPhotoCaptionSuggestionResponse> PhotoCaptionSuggestions,
    int AnalyzedPhotosCount = 0,
    int TotalPhotosInRoom = 0,
    int BatchesProcessed = 1);

public record AiRoomAnalysisJobResponse(
    Guid JobId,
    Guid InspectionId,
    Guid RoomId,
    string Status,
    int TotalPhotos,
    int ProcessedPhotos,
    int CurrentBatch,
    int TotalBatches,
    string? StageMessage,
    string? ErrorMessage,
    AiRoomAnalysisResponse? Result,
    DateTime CreatedAtUtc,
    DateTime UpdatedAtUtc);
