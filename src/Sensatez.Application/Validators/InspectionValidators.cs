using FluentValidation;
using Sensatez.Application.DTOs.Requests;

namespace Sensatez.Application.Validators;

internal static class InspectionValidationRules
{
    public const long MaxPhotoSizeBytes = 3L * 1024 * 1024;
    public const long MaxPdfSizeBytes = 25L * 1024 * 1024;
    public const string TimePattern = @"^([01]\d|2[0-3]):[0-5]\d$";

    private static readonly HashSet<string> AllowedPhotoContentTypes = new(StringComparer.OrdinalIgnoreCase)
    {
        "image/jpeg",
        "image/webp",
        "image/png"
    };

    public static bool IsAllowedPhotoContentType(string? contentType) =>
        !string.IsNullOrWhiteSpace(contentType) && AllowedPhotoContentTypes.Contains(contentType.Trim());

    public static bool HasValidRoomAssociation(bool isComplementary, Guid? inspectionRoomId) =>
        isComplementary
            ? inspectionRoomId is null
            : inspectionRoomId.HasValue && inspectionRoomId.Value != Guid.Empty;
}

public class CreateInspectionRequestValidator : AbstractValidator<CreateInspectionRequest>
{
    public CreateInspectionRequestValidator()
    {
        RuleFor(x => x.PropertyId)
            .NotEmpty().WithMessage("O imóvel da vistoria é obrigatório.");

        RuleFor(x => x.LeaseContractId)
            .Must(id => id != Guid.Empty)
            .When(x => x.LeaseContractId.HasValue)
            .WithMessage("O contrato de locação informado é inválido.");

        RuleFor(x => x.TenantId)
            .Must(id => id != Guid.Empty)
            .When(x => x.TenantId.HasValue)
            .WithMessage("O locatário informado é inválido.");

        RuleFor(x => x.Type)
            .IsInEnum().WithMessage("O tipo de vistoria informado é inválido.");

        RuleFor(x => x.InspectionDate)
            .NotEmpty().WithMessage("A data da vistoria é obrigatória.");

        RuleFor(x => x.InspectionTime)
            .Matches(InspectionValidationRules.TimePattern)
            .When(x => !string.IsNullOrWhiteSpace(x.InspectionTime))
            .WithMessage("O horário da vistoria deve estar no formato HH:mm.");

        RuleFor(x => x.InspectorName)
            .NotEmpty().WithMessage("O nome do vistoriador é obrigatório.")
            .MaximumLength(150).WithMessage("O nome do vistoriador deve ter no máximo 150 caracteres.");

        RuleFor(x => x.AccompaniedBy)
            .MaximumLength(150).WithMessage("O campo acompanhado por deve ter no máximo 150 caracteres.");

        RuleFor(x => x.ContractReference)
            .MaximumLength(100).WithMessage("A referência do contrato deve ter no máximo 100 caracteres.");

        RuleFor(x => x.ApproximateAreaSqm)
            .GreaterThan(0)
            .When(x => x.ApproximateAreaSqm.HasValue)
            .WithMessage("A área aproximada deve ser maior que zero.");

        RuleFor(x => x.KeysAndControlsCount)
            .MaximumLength(100).WithMessage("A descrição de chaves e controles deve ter no máximo 100 caracteres.");
    }
}

public class UpdateInspectionRequestValidator : AbstractValidator<UpdateInspectionRequest>
{
    public UpdateInspectionRequestValidator()
    {
        RuleFor(x => x.Type)
            .IsInEnum().WithMessage("O tipo de vistoria informado é inválido.");

        RuleFor(x => x.InspectionDate)
            .NotEmpty().WithMessage("A data da vistoria é obrigatória.");

        RuleFor(x => x.InspectionTime)
            .Matches(InspectionValidationRules.TimePattern)
            .When(x => !string.IsNullOrWhiteSpace(x.InspectionTime))
            .WithMessage("O horário da vistoria deve estar no formato HH:mm.");

        RuleFor(x => x.InspectorName)
            .NotEmpty().WithMessage("O nome do vistoriador é obrigatório.")
            .MaximumLength(150).WithMessage("O nome do vistoriador deve ter no máximo 150 caracteres.");

        RuleFor(x => x.AccompaniedBy)
            .MaximumLength(150).WithMessage("O campo acompanhado por deve ter no máximo 150 caracteres.");

        RuleFor(x => x.ContractReference)
            .MaximumLength(100).WithMessage("A referência do contrato deve ter no máximo 100 caracteres.");

        RuleFor(x => x.ApproximateAreaSqm)
            .GreaterThan(0)
            .When(x => x.ApproximateAreaSqm.HasValue)
            .WithMessage("A área aproximada deve ser maior que zero.");

        RuleFor(x => x.KeysAndControlsCount)
            .MaximumLength(100).WithMessage("A descrição de chaves e controles deve ter no máximo 100 caracteres.");

        RuleFor(x => x.AgreementsAndNotes)
            .MaximumLength(4000).WithMessage("Os acordos e observações devem ter no máximo 4000 caracteres.");

        RuleFor(x => x.LeaseContractId)
            .Must(id => id != Guid.Empty)
            .When(x => x.LeaseContractId.HasValue)
            .WithMessage("O contrato de locação informado é inválido.");

        RuleFor(x => x.TenantId)
            .Must(id => id != Guid.Empty)
            .When(x => x.TenantId.HasValue)
            .WithMessage("O locatário informado é inválido.");
    }
}

public class UpdateInspectionStatusRequestValidator : AbstractValidator<UpdateInspectionStatusRequest>
{
    public UpdateInspectionStatusRequestValidator()
    {
        RuleFor(x => x.Status)
            .IsInEnum().WithMessage("O status da vistoria informado é inválido.");
    }
}

public class CreateInspectionRoomRequestValidator : AbstractValidator<CreateInspectionRoomRequest>
{
    public CreateInspectionRoomRequestValidator()
    {
        RuleFor(x => x.Name)
            .NotEmpty().WithMessage("O nome do ambiente é obrigatório.")
            .MaximumLength(120).WithMessage("O nome do ambiente deve ter no máximo 120 caracteres.");

        RuleFor(x => x.RoomTemplateKey)
            .MaximumLength(60).WithMessage("A chave do template deve ter no máximo 60 caracteres.");

        RuleFor(x => x.SortOrder)
            .GreaterThanOrEqualTo(0)
            .When(x => x.SortOrder.HasValue)
            .WithMessage("A ordem de exibição não pode ser negativa.");
    }
}

public class ChecklistItemUpsertRequestValidator : AbstractValidator<ChecklistItemUpsertRequest>
{
    public ChecklistItemUpsertRequestValidator()
    {
        RuleFor(x => x.Category)
            .NotEmpty().WithMessage("A categoria do item do checklist é obrigatória.")
            .MaximumLength(150).WithMessage("A categoria do item deve ter no máximo 150 caracteres.");

        RuleFor(x => x.Condition)
            .IsInEnum().WithMessage("A condição do item informada é inválida.");

        RuleFor(x => x.Observations)
            .MaximumLength(2000).WithMessage("As observações do item devem ter no máximo 2000 caracteres.");

        RuleFor(x => x.SortOrder)
            .GreaterThanOrEqualTo(0).WithMessage("A ordem do item não pode ser negativa.");
    }
}

public class UpdateInspectionRoomRequestValidator : AbstractValidator<UpdateInspectionRoomRequest>
{
    public UpdateInspectionRoomRequestValidator()
    {
        RuleFor(x => x.Name)
            .NotEmpty().WithMessage("O nome do ambiente é obrigatório.")
            .MaximumLength(120).WithMessage("O nome do ambiente deve ter no máximo 120 caracteres.");

        RuleFor(x => x.SortOrder)
            .GreaterThanOrEqualTo(0).WithMessage("A ordem de exibição não pode ser negativa.");

        RuleFor(x => x.InspectorQuickNotes)
            .MaximumLength(2000).WithMessage("As anotações rápidas devem ter no máximo 2000 caracteres.");

        RuleFor(x => x.ChecklistItems)
            .NotNull().WithMessage("A lista de itens do checklist é obrigatória.")
            .Must(list => list is null || list.Count <= 100)
            .WithMessage("Um ambiente pode ter no máximo 100 itens no checklist.");

        RuleForEach(x => x.ChecklistItems)
            .SetValidator(new ChecklistItemUpsertRequestValidator());
    }
}

public class RequestPhotoUploadUrlRequestValidator : AbstractValidator<RequestPhotoUploadUrlRequest>
{
    public RequestPhotoUploadUrlRequestValidator()
    {
        RuleFor(x => x.ContentType)
            .NotEmpty().WithMessage("O tipo de conteúdo da foto é obrigatório.")
            .Must(InspectionValidationRules.IsAllowedPhotoContentType)
            .WithMessage("Tipo de imagem não permitido. Utilize image/jpeg, image/webp ou image/png.");

        RuleFor(x => x.FileSizeBytes)
            .GreaterThan(0).WithMessage("O tamanho da foto deve ser maior que zero.")
            .LessThanOrEqualTo(InspectionValidationRules.MaxPhotoSizeBytes)
            .WithMessage("A foto deve ter no máximo 3 MB.");

        RuleFor(x => x)
            .Must(x => InspectionValidationRules.HasValidRoomAssociation(x.IsComplementary, x.InspectionRoomId))
            .WithMessage("Fotos de ambiente exigem InspectionRoomId; fotos complementares não devem informar InspectionRoomId.");
    }
}

public class ConfirmPhotoUploadRequestValidator : AbstractValidator<ConfirmPhotoUploadRequest>
{
    public ConfirmPhotoUploadRequestValidator()
    {
        RuleFor(x => x.ObjectKey)
            .NotEmpty().WithMessage("A chave do objeto da foto é obrigatória.")
            .MaximumLength(500).WithMessage("A chave do objeto deve ter no máximo 500 caracteres.");

        RuleFor(x => x.LocalDetail)
            .NotEmpty().WithMessage("O detalhe local da foto é obrigatório.")
            .MaximumLength(200).WithMessage("O detalhe local da foto deve ter no máximo 200 caracteres.");

        RuleFor(x => x.ContentType)
            .NotEmpty().WithMessage("O tipo de conteúdo da foto é obrigatório.")
            .Must(InspectionValidationRules.IsAllowedPhotoContentType)
            .WithMessage("Tipo de imagem não permitido. Utilize image/jpeg, image/webp ou image/png.");

        RuleFor(x => x.FileSizeBytes)
            .GreaterThan(0).WithMessage("O tamanho da foto deve ser maior que zero.")
            .LessThanOrEqualTo(InspectionValidationRules.MaxPhotoSizeBytes)
            .WithMessage("A foto deve ter no máximo 3 MB.");

        RuleFor(x => x)
            .Must(x => InspectionValidationRules.HasValidRoomAssociation(x.IsComplementary, x.InspectionRoomId))
            .WithMessage("Fotos de ambiente exigem InspectionRoomId; fotos complementares não devem informar InspectionRoomId.");

        RuleFor(x => x.SortOrder)
            .GreaterThanOrEqualTo(0)
            .When(x => x.SortOrder.HasValue)
            .WithMessage("A ordem da foto não pode ser negativa.");
    }
}

public class UpdatePhotoRequestValidator : AbstractValidator<UpdatePhotoRequest>
{
    public UpdatePhotoRequestValidator()
    {
        RuleFor(x => x.LocalDetail)
            .NotEmpty().WithMessage("O detalhe local da foto é obrigatório.")
            .MaximumLength(200).WithMessage("O detalhe local da foto deve ter no máximo 200 caracteres.");

        RuleFor(x => x.SortOrder)
            .GreaterThanOrEqualTo(0)
            .When(x => x.SortOrder.HasValue)
            .WithMessage("A ordem da foto não pode ser negativa.");
    }
}

public class OccurrenceItemRequestValidator : AbstractValidator<OccurrenceItemRequest>
{
    public OccurrenceItemRequestValidator()
    {
        RuleFor(x => x.Location)
            .NotEmpty().WithMessage("O local da ocorrência é obrigatório.")
            .MaximumLength(150).WithMessage("O local da ocorrência deve ter no máximo 150 caracteres.");

        RuleFor(x => x.Description)
            .NotEmpty().WithMessage("A descrição da ocorrência é obrigatória.")
            .MaximumLength(2000).WithMessage("A descrição da ocorrência deve ter no máximo 2000 caracteres.");

        RuleFor(x => x.ActionPlan)
            .MaximumLength(1000).WithMessage("O plano de ação deve ter no máximo 1000 caracteres.");

        RuleFor(x => x.SortOrder)
            .GreaterThanOrEqualTo(0).WithMessage("A ordem da ocorrência não pode ser negativa.");
    }
}

public class UpdateOccurrencesRequestValidator : AbstractValidator<UpdateOccurrencesRequest>
{
    public UpdateOccurrencesRequestValidator()
    {
        RuleFor(x => x.Occurrences)
            .NotNull().WithMessage("A lista de ocorrências é obrigatória.")
            .Must(list => list is null || list.Count <= 100)
            .WithMessage("Uma vistoria pode ter no máximo 100 ocorrências.");

        RuleForEach(x => x.Occurrences)
            .SetValidator(new OccurrenceItemRequestValidator());
    }
}

public class RequestPdfUploadUrlRequestValidator : AbstractValidator<RequestPdfUploadUrlRequest>
{
    public RequestPdfUploadUrlRequestValidator()
    {
        RuleFor(x => x.FileSizeBytes)
            .GreaterThan(0).WithMessage("O tamanho do PDF deve ser maior que zero.")
            .LessThanOrEqualTo(InspectionValidationRules.MaxPdfSizeBytes)
            .WithMessage("O PDF deve ter no máximo 25 MB.");
    }
}

public class ConfirmPdfUploadRequestValidator : AbstractValidator<ConfirmPdfUploadRequest>
{
    public ConfirmPdfUploadRequestValidator()
    {
        RuleFor(x => x.ObjectKey)
            .NotEmpty().WithMessage("A chave do objeto do PDF é obrigatória.")
            .MaximumLength(500).WithMessage("A chave do objeto do PDF deve ter no máximo 500 caracteres.");
    }
}
