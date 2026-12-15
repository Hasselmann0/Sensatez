using Sensatez.Application.DTOs.Requests;
using Sensatez.Application.DTOs.Responses;
using Sensatez.Domain.Enums;

namespace Sensatez.Application.Services;

public interface IInspectionService
{
    IReadOnlyList<RoomTemplateResponse> GetRoomTemplates();

    Task<IReadOnlyList<InspectionSummaryResponse>> GetAllAsync(
        Guid? propertyId = null,
        InspectionStatus? status = null,
        InspectionType? type = null,
        string? search = null,
        CancellationToken ct = default);

    Task<InspectionDetailResponse> GetByIdAsync(Guid id, CancellationToken ct = default);

    Task<InspectionDetailResponse> CreateAsync(
        CreateInspectionRequest request,
        Guid inspectorUserId,
        CancellationToken ct = default);

    Task<InspectionDetailResponse> UpdateAsync(
        Guid id,
        UpdateInspectionRequest request,
        CancellationToken ct = default);

    Task<InspectionDetailResponse> UpdateStatusAsync(
        Guid id,
        UpdateInspectionStatusRequest request,
        CancellationToken ct = default);

    Task<InspectionRoomResponse> AddRoomAsync(
        Guid inspectionId,
        CreateInspectionRoomRequest request,
        CancellationToken ct = default);

    Task<InspectionRoomResponse> UpdateRoomAsync(
        Guid inspectionId,
        Guid roomId,
        UpdateInspectionRoomRequest request,
        CancellationToken ct = default);

    Task DeleteRoomAsync(Guid inspectionId, Guid roomId, CancellationToken ct = default);

    Task<PresignedUrlResponse> RequestPhotoUploadUrlAsync(
        Guid inspectionId,
        RequestPhotoUploadUrlRequest request,
        CancellationToken ct = default);

    Task<InspectionPhotoResponse> ConfirmPhotoUploadAsync(
        Guid inspectionId,
        ConfirmPhotoUploadRequest request,
        CancellationToken ct = default);

    Task<InspectionPhotoResponse> UpdatePhotoAsync(
        Guid inspectionId,
        Guid photoId,
        UpdatePhotoRequest request,
        CancellationToken ct = default);

    Task DeletePhotoAsync(Guid inspectionId, Guid photoId, CancellationToken ct = default);

    Task<IReadOnlyList<InspectionOccurrenceResponse>> UpdateOccurrencesAsync(
        Guid inspectionId,
        UpdateOccurrencesRequest request,
        CancellationToken ct = default);

    Task<PresignedUrlResponse> RequestPdfUploadUrlAsync(
        Guid inspectionId,
        RequestPdfUploadUrlRequest request,
        CancellationToken ct = default);

    Task<DownloadUrlResponse> ConfirmPdfUploadAsync(
        Guid inspectionId,
        ConfirmPdfUploadRequest request,
        CancellationToken ct = default);

    Task<DownloadUrlResponse> GetPdfDownloadUrlAsync(Guid inspectionId, CancellationToken ct = default);
}
