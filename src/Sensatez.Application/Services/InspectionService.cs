using System.Text.RegularExpressions;
using FluentValidation;
using Sensatez.Application.DTOs.Requests;
using Sensatez.Application.DTOs.Responses;
using Sensatez.Application.Exceptions;
using Sensatez.Application.Mappers;
using Sensatez.Application.Repository;
using Sensatez.Application.Storage;
using Sensatez.Domain.Entities;
using Sensatez.Domain.Enums;

namespace Sensatez.Application.Services;

public class InspectionService(
    IInspectionRepository inspectionRepository,
    IPropertyRepository propertyRepository,
    ILeaseContractRepository leaseContractRepository,
    ITenantRepository tenantRepository,
    IStorageService storageService,
    IValidator<CreateInspectionRequest> createValidator,
    IValidator<UpdateInspectionRequest> updateValidator,
    IValidator<UpdateInspectionStatusRequest> updateStatusValidator,
    IValidator<CreateInspectionRoomRequest> createRoomValidator,
    IValidator<UpdateInspectionRoomRequest> updateRoomValidator,
    IValidator<RequestPhotoUploadUrlRequest> requestPhotoUploadValidator,
    IValidator<ConfirmPhotoUploadRequest> confirmPhotoUploadValidator,
    IValidator<UpdatePhotoRequest> updatePhotoValidator,
    IValidator<UpdateOccurrencesRequest> updateOccurrencesValidator,
    IValidator<RequestPdfUploadUrlRequest> requestPdfUploadValidator,
    IValidator<ConfirmPdfUploadRequest> confirmPdfUploadValidator) : IInspectionService
{
    private const long MaxPhotoSizeBytes = 3L * 1024 * 1024;
    private const long MaxPdfSizeBytes = 25L * 1024 * 1024;
    private const string PdfContentType = "application/pdf";
    private const string PdfContentDisposition = "inline; filename=\"laudo-vistoria.pdf\"";

    private static readonly TimeSpan UploadUrlExpiry = TimeSpan.FromMinutes(5);
    private static readonly TimeSpan ReadUrlExpiry = TimeSpan.FromMinutes(15);

    private static readonly HashSet<string> AllowedPhotoContentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "image/jpeg",
        "image/webp",
        "image/png"
    };

    private static readonly Regex PhotoObjectKeyRegex = new(
        @"^inspections/([0-9a-f]{32})/photos/[0-9a-f]{32}\.(jpg|webp|png)$",
        RegexOptions.Compiled | RegexOptions.CultureInvariant);

    private static readonly Regex PdfObjectKeyRegex = new(
        @"^inspections/([0-9a-f]{32})/pdfs/laudo-\d{14}-[0-9a-f]{32}\.pdf$",
        RegexOptions.Compiled | RegexOptions.CultureInvariant);

    public IReadOnlyList<RoomTemplateResponse> GetRoomTemplates() =>
        InspectionRoomTemplates.All;

    public async Task<IReadOnlyList<InspectionSummaryResponse>> GetAllAsync(
        Guid? propertyId = null,
        InspectionStatus? status = null,
        InspectionType? type = null,
        string? search = null,
        CancellationToken ct = default)
    {
        var inspections = await inspectionRepository.GetAllAsync(propertyId, status, type, search, ct);
        return inspections.Select(i => i.ToSummaryResponse()).ToList();
    }

    public async Task<InspectionDetailResponse> GetByIdAsync(Guid id, CancellationToken ct = default)
    {
        var inspection = await inspectionRepository.GetByIdWithDetailsAsync(id, trackChanges: false, ct)
            ?? throw new NotFoundException("Vistoria não encontrada.");

        return inspection.ToDetailResponse(ResolveReadUrl, ResolvePdfReadUrl);
    }

    public async Task<InspectionDetailResponse> CreateAsync(
        CreateInspectionRequest request,
        Guid inspectorUserId,
        CancellationToken ct = default)
    {
        await createValidator.ValidateAndThrowAsync(request, ct);

        if (inspectorUserId == Guid.Empty)
            throw new BusinessRuleException("Usuário vistoriador inválido.");

        var property = await propertyRepository.GetByIdAsync(request.PropertyId)
            ?? throw new NotFoundException("Imóvel não encontrado.");

        if (!property.IsActive)
            throw new BusinessRuleException("O imóvel informado está inativo.");

        var (leaseContract, resolvedTenantId, resolvedTenant) = await ResolveLeaseAndTenantAsync(
            request.PropertyId,
            request.LeaseContractId,
            request.TenantId);

        var inspection = new Inspection
        {
            PropertyId = request.PropertyId,
            LeaseContractId = leaseContract?.Id,
            TenantId = resolvedTenantId,
            InspectorUserId = inspectorUserId,
            Type = request.Type,
            Status = InspectionStatus.Draft,
            InspectionDate = request.InspectionDate,
            InspectionTime = TrimOrNull(request.InspectionTime),
            InspectorName = request.InspectorName.Trim(),
            AccompaniedBy = TrimOrNull(request.AccompaniedBy),
            ContractReference = TrimOrNull(request.ContractReference),
            ApproximateAreaSqm = request.ApproximateAreaSqm,
            IsFurnished = request.IsFurnished,
            KeysAndControlsCount = TrimOrNull(request.KeysAndControlsCount),
            IsActive = true,
            CreatedAt = DateTime.UtcNow
        };

        await inspectionRepository.AddAsync(inspection, ct);
        await inspectionRepository.SaveChangesAsync(ct);

        inspection.Property = property;
        inspection.LeaseContract = leaseContract;
        inspection.Tenant = resolvedTenant;

        return inspection.ToDetailResponse(ResolveReadUrl, ResolvePdfReadUrl);
    }

    public async Task<InspectionDetailResponse> UpdateAsync(
        Guid id,
        UpdateInspectionRequest request,
        CancellationToken ct = default)
    {
        await updateValidator.ValidateAndThrowAsync(request, ct);

        var inspection = await inspectionRepository.GetByIdWithDetailsAsync(id, trackChanges: true, ct)
            ?? throw new NotFoundException("Vistoria não encontrada.");

        EnsureNotCancelled(inspection);

        var isEditingCover =
            request.UpdateLeaseAndTenant ||
            inspection.Type != request.Type ||
            inspection.InspectionDate != request.InspectionDate ||
            !string.Equals(inspection.InspectionTime, TrimOrNull(request.InspectionTime), StringComparison.Ordinal) ||
            !string.Equals(inspection.InspectorName, request.InspectorName.Trim(), StringComparison.Ordinal) ||
            !string.Equals(inspection.AccompaniedBy, TrimOrNull(request.AccompaniedBy), StringComparison.Ordinal) ||
            !string.Equals(inspection.ContractReference, TrimOrNull(request.ContractReference), StringComparison.Ordinal) ||
            inspection.ApproximateAreaSqm != request.ApproximateAreaSqm ||
            inspection.IsFurnished != request.IsFurnished ||
            !string.Equals(inspection.KeysAndControlsCount, TrimOrNull(request.KeysAndControlsCount), StringComparison.Ordinal);

        if (isEditingCover && inspection.Status != InspectionStatus.Draft)
            throw new BusinessRuleException("A capa da vistoria só pode ser editada enquanto a vistoria estiver em rascunho.");

        LeaseContract? resolvedLeaseContract = null;
        Tenant? resolvedTenant = null;
        if (request.UpdateLeaseAndTenant)
        {
            var (leaseContract, resolvedTenantId, tenant) = await ResolveLeaseAndTenantAsync(
                inspection.PropertyId,
                request.LeaseContractId,
                request.TenantId);

            inspection.LeaseContractId = leaseContract?.Id;
            inspection.TenantId = resolvedTenantId;
            resolvedLeaseContract = leaseContract;
            resolvedTenant = tenant;
        }

        inspection.Type = request.Type;
        inspection.InspectionDate = request.InspectionDate;
        inspection.InspectionTime = TrimOrNull(request.InspectionTime);
        inspection.InspectorName = request.InspectorName.Trim();
        inspection.AccompaniedBy = TrimOrNull(request.AccompaniedBy);
        inspection.ContractReference = TrimOrNull(request.ContractReference);
        inspection.ApproximateAreaSqm = request.ApproximateAreaSqm;
        inspection.IsFurnished = request.IsFurnished;
        inspection.KeysAndControlsCount = TrimOrNull(request.KeysAndControlsCount);
        inspection.AgreementsAndNotes = TrimOrNull(request.AgreementsAndNotes);

        await inspectionRepository.SaveChangesAsync(ct);

        if (request.UpdateLeaseAndTenant)
        {
            inspection.LeaseContract = resolvedLeaseContract;
            inspection.Tenant = resolvedTenant;
        }

        return inspection.ToDetailResponse(ResolveReadUrl, ResolvePdfReadUrl);
    }

    public async Task<InspectionDetailResponse> UpdateStatusAsync(
        Guid id,
        UpdateInspectionStatusRequest request,
        CancellationToken ct = default)
    {
        await updateStatusValidator.ValidateAndThrowAsync(request, ct);

        var inspection = await inspectionRepository.GetByIdWithDetailsAsync(id, trackChanges: true, ct)
            ?? throw new NotFoundException("Vistoria não encontrada.");

        EnsureNotCancelled(inspection);

        inspection.Status = request.Status;

        if (request.Status == InspectionStatus.Completed)
            inspection.CompletedAt = DateTime.UtcNow;
        else if (request.Status == InspectionStatus.Draft)
            inspection.CompletedAt = null;

        await inspectionRepository.SaveChangesAsync(ct);

        return inspection.ToDetailResponse(ResolveReadUrl, ResolvePdfReadUrl);
    }

    public async Task<InspectionRoomResponse> AddRoomAsync(
        Guid inspectionId,
        CreateInspectionRoomRequest request,
        CancellationToken ct = default)
    {
        await createRoomValidator.ValidateAndThrowAsync(request, ct);

        var inspection = await inspectionRepository.GetByIdWithDetailsAsync(inspectionId, trackChanges: false, ct)
            ?? throw new NotFoundException("Vistoria não encontrada.");

        EnsureNotCancelled(inspection);

        var sortOrder = request.SortOrder
            ?? (inspection.Rooms.Count > 0 ? inspection.Rooms.Max(r => r.SortOrder) + 1 : 0);

        var template = InspectionRoomTemplates.GetByKey(request.RoomTemplateKey);

        var room = new InspectionRoom
        {
            InspectionId = inspectionId,
            Name = request.Name.Trim(),
            RoomTemplateKey = template?.Key ?? TrimOrNull(request.RoomTemplateKey),
            SortOrder = sortOrder
        };

        if (template is not null)
        {
            for (var i = 0; i < template.DefaultCategories.Count; i++)
            {
                room.ChecklistItems.Add(new InspectionChecklistItem
                {
                    InspectionRoomId = room.Id,
                    Category = template.DefaultCategories[i],
                    Condition = InspectionItemCondition.NotTested,
                    IsAiSuggested = false,
                    SortOrder = i
                });
            }
        }

        await inspectionRepository.AddRoomAsync(room, ct);
        await inspectionRepository.SaveChangesAsync(ct);

        return room.ToResponse(ResolveReadUrl);
    }

    public async Task<InspectionRoomResponse> UpdateRoomAsync(
        Guid inspectionId,
        Guid roomId,
        UpdateInspectionRoomRequest request,
        CancellationToken ct = default)
    {
        await updateRoomValidator.ValidateAndThrowAsync(request, ct);

        var inspection = await inspectionRepository.GetByIdWithDetailsAsync(inspectionId, trackChanges: false, ct)
            ?? throw new NotFoundException("Vistoria não encontrada.");

        EnsureNotCancelled(inspection);

        var room = await inspectionRepository.GetRoomByIdAsync(inspectionId, roomId, trackChanges: true, ct)
            ?? throw new NotFoundException("Ambiente não encontrado nesta vistoria.");

        room.Name = request.Name.Trim();
        room.SortOrder = request.SortOrder;
        room.InspectorQuickNotes = TrimOrNull(request.InspectorQuickNotes);

        var newItems = request.ChecklistItems
            .Select(item => new InspectionChecklistItem
            {
                Id = Guid.NewGuid(),
                InspectionRoomId = room.Id,
                Category = item.Category.Trim(),
                Condition = item.Condition,
                Observations = TrimOrNull(item.Observations),
                IsAiSuggested = item.IsAiSuggested,
                SortOrder = item.SortOrder
            })
            .ToList();

        await inspectionRepository.ReplaceRoomChecklistItemsAsync(room.Id, newItems, ct);
        await inspectionRepository.SaveChangesAsync(ct);

        return new InspectionRoomResponse(
            room.Id,
            room.Name,
            room.RoomTemplateKey,
            room.SortOrder,
            room.InspectorQuickNotes,
            newItems
                .OrderBy(c => c.SortOrder)
                .Select(c => c.ToResponse())
                .ToList(),
            room.Photos
                .Where(p => !p.IsComplementary)
                .OrderBy(p => p.SortOrder)
                .ThenBy(p => p.TakenAt)
                .Select(p => p.ToResponse(ResolveReadUrl))
                .ToList());
    }

    public async Task DeleteRoomAsync(Guid inspectionId, Guid roomId, CancellationToken ct = default)
    {
        var inspection = await inspectionRepository.GetByIdWithDetailsAsync(inspectionId, trackChanges: false, ct)
            ?? throw new NotFoundException("Vistoria não encontrada.");

        EnsureNotCancelled(inspection);

        var room = await inspectionRepository.GetRoomByIdAsync(inspectionId, roomId, trackChanges: true, ct)
            ?? throw new NotFoundException("Ambiente não encontrado nesta vistoria.");

        var photoKeys = room.Photos
            .Where(p => !string.IsNullOrWhiteSpace(p.ObjectKey))
            .Select(p => p.ObjectKey)
            .ToList();

        inspectionRepository.RemoveRoom(room);
        await inspectionRepository.SaveChangesAsync(ct);

        if (storageService.IsConfigured)
        {
            foreach (var key in photoKeys)
            {
                await storageService.DeleteAsync(key, ct);
            }
        }
    }

    public async Task<PresignedUrlResponse> RequestPhotoUploadUrlAsync(
        Guid inspectionId,
        RequestPhotoUploadUrlRequest request,
        CancellationToken ct = default)
    {
        await requestPhotoUploadValidator.ValidateAndThrowAsync(request, ct);
        EnsureStorageConfigured();

        var inspection = await inspectionRepository.GetByIdWithDetailsAsync(inspectionId, trackChanges: false, ct)
            ?? throw new NotFoundException("Vistoria não encontrada.");

        EnsureNotCancelled(inspection);

        if (!request.IsComplementary)
        {
            if (!request.InspectionRoomId.HasValue)
                throw new BusinessRuleException("O ambiente da foto é obrigatório quando a foto não é complementar.");

            var room = await inspectionRepository.GetRoomByIdAsync(
                inspectionId,
                request.InspectionRoomId.Value,
                trackChanges: false,
                ct);

            if (room is null)
                throw new NotFoundException("Ambiente não encontrado nesta vistoria.");
        }

        var normalizedContentType = request.ContentType.Trim().ToLowerInvariant();
        var extension = GetSafePhotoExtension(normalizedContentType);
        var objectKey = $"inspections/{inspectionId:N}/photos/{Guid.NewGuid():N}{extension}";
        var expiresAtUtc = DateTime.UtcNow.Add(UploadUrlExpiry);
        var uploadUrl = storageService.GenerateUploadUrl(
            objectKey,
            normalizedContentType,
            request.FileSizeBytes,
            UploadUrlExpiry);

        return new PresignedUrlResponse(uploadUrl, objectKey, expiresAtUtc);
    }

    public async Task<InspectionPhotoResponse> ConfirmPhotoUploadAsync(
        Guid inspectionId,
        ConfirmPhotoUploadRequest request,
        CancellationToken ct = default)
    {
        await confirmPhotoUploadValidator.ValidateAndThrowAsync(request, ct);
        EnsureStorageConfigured();

        var inspection = await inspectionRepository.GetByIdWithDetailsAsync(inspectionId, trackChanges: false, ct)
            ?? throw new NotFoundException("Vistoria não encontrada.");

        EnsureNotCancelled(inspection);

        var objectKey = request.ObjectKey.Trim();
        if (!IsValidPhotoObjectKey(inspectionId, objectKey))
        {
            throw new BusinessRuleException("A chave do arquivo não pertence a esta vistoria.");
        }

        if (!request.IsComplementary)
        {
            if (!request.InspectionRoomId.HasValue)
                throw new BusinessRuleException("O ambiente da foto é obrigatório quando a foto não é complementar.");

            var room = await inspectionRepository.GetRoomByIdAsync(
                inspectionId,
                request.InspectionRoomId.Value,
                trackChanges: false,
                ct);

            if (room is null)
                throw new NotFoundException("Ambiente não encontrado nesta vistoria.");
        }

        if (inspection.Photos.Any(p => string.Equals(p.ObjectKey, objectKey, StringComparison.Ordinal)))
            throw new BusinessRuleException("Esta foto já foi confirmada nesta vistoria.");

        var metadata = await storageService.GetMetadataAsync(objectKey, ct);
        if (metadata is null)
            throw new BusinessRuleException("Arquivo de foto não encontrado no storage. Refaça o upload.");

        var actualContentType = NormalizeMediaType(metadata.ContentType);
        if (metadata.ContentLength <= 0 ||
            metadata.ContentLength > MaxPhotoSizeBytes ||
            string.IsNullOrWhiteSpace(actualContentType) ||
            !AllowedPhotoContentTypes.Contains(actualContentType))
        {
            await storageService.DeleteAsync(objectKey, ct);
            throw new BusinessRuleException("Arquivo enviado não atende aos limites de tipo ou tamanho permitidos.");
        }

        int sortOrder;
        if (request.SortOrder.HasValue)
        {
            sortOrder = request.SortOrder.Value;
        }
        else
        {
            var siblingPhotos = request.IsComplementary
                ? inspection.Photos.Where(p => p.IsComplementary)
                : inspection.Photos.Where(p => !p.IsComplementary && p.InspectionRoomId == request.InspectionRoomId);

            sortOrder = siblingPhotos.Any() ? siblingPhotos.Max(p => p.SortOrder) + 1 : 0;
        }

        var photo = new InspectionPhoto
        {
            InspectionId = inspectionId,
            InspectionRoomId = request.IsComplementary ? null : request.InspectionRoomId,
            ObjectKey = objectKey,
            LocalDetail = request.LocalDetail.Trim(),
            ContentType = actualContentType,
            FileSizeBytes = metadata.ContentLength,
            IsComplementary = request.IsComplementary,
            SortOrder = sortOrder,
            TakenAt = DateTime.UtcNow
        };

        await inspectionRepository.AddPhotoAsync(photo, ct);
        await inspectionRepository.SaveChangesAsync(ct);

        return photo.ToResponse(ResolveReadUrl);
    }

    public async Task<InspectionPhotoResponse> UpdatePhotoAsync(
        Guid inspectionId,
        Guid photoId,
        UpdatePhotoRequest request,
        CancellationToken ct = default)
    {
        await updatePhotoValidator.ValidateAndThrowAsync(request, ct);

        var inspection = await inspectionRepository.GetByIdWithDetailsAsync(inspectionId, trackChanges: false, ct)
            ?? throw new NotFoundException("Vistoria não encontrada.");

        EnsureNotCancelled(inspection);

        var photo = await inspectionRepository.GetPhotoByIdAsync(inspectionId, photoId, trackChanges: true, ct)
            ?? throw new NotFoundException("Foto não encontrada nesta vistoria.");

        photo.LocalDetail = request.LocalDetail.Trim();
        if (request.SortOrder.HasValue)
            photo.SortOrder = request.SortOrder.Value;

        await inspectionRepository.SaveChangesAsync(ct);

        return photo.ToResponse(ResolveReadUrl);
    }

    public async Task DeletePhotoAsync(Guid inspectionId, Guid photoId, CancellationToken ct = default)
    {
        var inspection = await inspectionRepository.GetByIdWithDetailsAsync(inspectionId, trackChanges: false, ct)
            ?? throw new NotFoundException("Vistoria não encontrada.");

        EnsureNotCancelled(inspection);

        var photo = await inspectionRepository.GetPhotoByIdAsync(inspectionId, photoId, trackChanges: true, ct)
            ?? throw new NotFoundException("Foto não encontrada nesta vistoria.");

        var objectKey = photo.ObjectKey;

        inspectionRepository.RemovePhoto(photo);
        await inspectionRepository.SaveChangesAsync(ct);

        if (storageService.IsConfigured && !string.IsNullOrWhiteSpace(objectKey))
            await storageService.DeleteAsync(objectKey, ct);
    }

    public async Task<IReadOnlyList<InspectionOccurrenceResponse>> UpdateOccurrencesAsync(
        Guid inspectionId,
        UpdateOccurrencesRequest request,
        CancellationToken ct = default)
    {
        await updateOccurrencesValidator.ValidateAndThrowAsync(request, ct);

        var inspection = await inspectionRepository.GetByIdWithDetailsAsync(inspectionId, trackChanges: false, ct)
            ?? throw new NotFoundException("Vistoria não encontrada.");

        EnsureNotCancelled(inspection);

        var newOccurrences = request.Occurrences
            .Select(o => new InspectionOccurrence
            {
                Id = Guid.NewGuid(),
                InspectionId = inspectionId,
                Location = o.Location.Trim(),
                Description = o.Description.Trim(),
                ActionPlan = TrimOrNull(o.ActionPlan),
                SortOrder = o.SortOrder
            })
            .ToList();

        await inspectionRepository.ReplaceOccurrencesAsync(inspectionId, newOccurrences, ct);
        await inspectionRepository.SaveChangesAsync(ct);

        return newOccurrences
            .OrderBy(o => o.SortOrder)
            .Select(o => o.ToResponse())
            .ToList();
    }

    public async Task<PresignedUrlResponse> RequestPdfUploadUrlAsync(
        Guid inspectionId,
        RequestPdfUploadUrlRequest request,
        CancellationToken ct = default)
    {
        await requestPdfUploadValidator.ValidateAndThrowAsync(request, ct);
        EnsureStorageConfigured();

        var inspection = await inspectionRepository.GetByIdWithDetailsAsync(inspectionId, trackChanges: false, ct)
            ?? throw new NotFoundException("Vistoria não encontrada.");

        EnsureNotCancelled(inspection);

        var objectKey = $"inspections/{inspectionId:N}/pdfs/laudo-{DateTime.UtcNow:yyyyMMddHHmmss}-{Guid.NewGuid():N}.pdf";
        var expiresAtUtc = DateTime.UtcNow.Add(UploadUrlExpiry);
        var uploadUrl = storageService.GenerateUploadUrl(
            objectKey,
            PdfContentType,
            request.FileSizeBytes,
            UploadUrlExpiry);

        return new PresignedUrlResponse(uploadUrl, objectKey, expiresAtUtc);
    }

    public async Task<DownloadUrlResponse> ConfirmPdfUploadAsync(
        Guid inspectionId,
        ConfirmPdfUploadRequest request,
        CancellationToken ct = default)
    {
        await confirmPdfUploadValidator.ValidateAndThrowAsync(request, ct);
        EnsureStorageConfigured();

        var inspection = await inspectionRepository.GetByIdWithDetailsAsync(inspectionId, trackChanges: true, ct)
            ?? throw new NotFoundException("Vistoria não encontrada.");

        EnsureNotCancelled(inspection);

        var objectKey = request.ObjectKey.Trim();
        if (!IsValidPdfObjectKey(inspectionId, objectKey))
        {
            throw new BusinessRuleException("A chave do PDF não pertence a esta vistoria.");
        }

        var metadata = await storageService.GetMetadataAsync(objectKey, ct);
        if (metadata is null)
            throw new BusinessRuleException("Arquivo PDF não encontrado no storage. Refaça o upload.");

        var actualContentType = NormalizeMediaType(metadata.ContentType);
        if (metadata.ContentLength <= 0 ||
            metadata.ContentLength > MaxPdfSizeBytes ||
            !string.Equals(actualContentType, PdfContentType, StringComparison.Ordinal))
        {
            await storageService.DeleteAsync(objectKey, ct);
            throw new BusinessRuleException("Arquivo enviado não atende aos limites de tipo ou tamanho permitidos.");
        }

        var previousPdfKey = inspection.PdfObjectKey;
        inspection.PdfObjectKey = objectKey;

        await inspectionRepository.SaveChangesAsync(ct);

        if (!string.IsNullOrWhiteSpace(previousPdfKey) &&
            !string.Equals(previousPdfKey, objectKey, StringComparison.Ordinal))
        {
            await storageService.DeleteAsync(previousPdfKey, ct);
        }

        var expiresAtUtc = DateTime.UtcNow.Add(ReadUrlExpiry);
        var downloadUrl = ResolvePdfReadUrl(objectKey)!;

        return new DownloadUrlResponse(downloadUrl, expiresAtUtc);
    }

    public async Task<DownloadUrlResponse> GetPdfDownloadUrlAsync(Guid inspectionId, CancellationToken ct = default)
    {
        var inspection = await inspectionRepository.GetByIdWithDetailsAsync(inspectionId, trackChanges: false, ct)
            ?? throw new NotFoundException("Vistoria não encontrada.");

        if (string.IsNullOrWhiteSpace(inspection.PdfObjectKey))
            throw new NotFoundException("Nenhum laudo em PDF foi gerado para esta vistoria.");

        EnsureStorageConfigured();

        var expiresAtUtc = DateTime.UtcNow.Add(ReadUrlExpiry);
        var downloadUrl = ResolvePdfReadUrl(inspection.PdfObjectKey)!;

        return new DownloadUrlResponse(downloadUrl, expiresAtUtc);
    }

    private async Task<(LeaseContract? LeaseContract, Guid? TenantId, Tenant? Tenant)> ResolveLeaseAndTenantAsync(
        Guid propertyId,
        Guid? leaseContractId,
        Guid? tenantId)
    {
        if (leaseContractId.HasValue)
        {
            var leaseContract = await leaseContractRepository.GetByIdWithDetailsAsync(leaseContractId.Value)
                ?? throw new NotFoundException("Contrato de locação não encontrado.");

            if (!leaseContract.IsActive)
                throw new BusinessRuleException("O contrato de locação informado está inativo.");

            if (leaseContract.PropertyId != propertyId)
                throw new BusinessRuleException("O contrato de locação informado não pertence ao imóvel selecionado.");

            return (leaseContract, null, null);
        }

        if (tenantId.HasValue)
        {
            var tenant = await tenantRepository.GetByIdAsync(tenantId.Value)
                ?? throw new NotFoundException("Locatário não encontrado.");

            if (!tenant.IsActive)
                throw new BusinessRuleException("O locatário informado está inativo.");

            return (null, tenant.Id, tenant);
        }

        return (null, null, null);
    }

    private string? ResolveReadUrl(string objectKey) =>
        storageService.IsConfigured
            ? storageService.GenerateReadUrl(objectKey, ReadUrlExpiry)
            : null;

    private string? ResolvePdfReadUrl(string objectKey) =>
        storageService.IsConfigured
            ? storageService.GenerateReadUrl(
                objectKey,
                ReadUrlExpiry,
                responseContentType: PdfContentType,
                responseContentDisposition: PdfContentDisposition)
            : null;

    private static bool IsValidPhotoObjectKey(Guid inspectionId, string objectKey)
    {
        var match = PhotoObjectKeyRegex.Match(objectKey);
        return match.Success &&
               string.Equals(match.Groups[1].Value, inspectionId.ToString("N"), StringComparison.Ordinal);
    }

    private static bool IsValidPdfObjectKey(Guid inspectionId, string objectKey)
    {
        var match = PdfObjectKeyRegex.Match(objectKey);
        return match.Success &&
               string.Equals(match.Groups[1].Value, inspectionId.ToString("N"), StringComparison.Ordinal);
    }

    private static string? NormalizeMediaType(string? contentType)
    {
        if (string.IsNullOrWhiteSpace(contentType))
            return null;

        var semiIndex = contentType.IndexOf(';');
        var mediaType = semiIndex >= 0 ? contentType[..semiIndex] : contentType;
        var trimmed = mediaType.Trim().ToLowerInvariant();
        return string.IsNullOrEmpty(trimmed) ? null : trimmed;
    }

    private void EnsureStorageConfigured()
    {
        if (!storageService.IsConfigured)
            throw new BusinessRuleException("O serviço de armazenamento de arquivos não está configurado.");
    }

    private static void EnsureNotCancelled(Inspection inspection)
    {
        if (inspection.Status == InspectionStatus.Cancelled)
            throw new BusinessRuleException("Não é possível alterar uma vistoria cancelada.");
    }

    private static string GetSafePhotoExtension(string normalizedContentType) =>
        normalizedContentType switch
        {
            "image/jpeg" => ".jpg",
            "image/webp" => ".webp",
            "image/png" => ".png",
            _ => throw new BusinessRuleException(
                "Tipo de imagem não permitido. Utilize image/jpeg, image/webp ou image/png.")
        };

    private static string? TrimOrNull(string? value) =>
        string.IsNullOrWhiteSpace(value) ? null : value.Trim();
}
