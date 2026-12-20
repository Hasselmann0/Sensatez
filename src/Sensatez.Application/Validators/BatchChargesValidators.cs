using FluentValidation;
using Sensatez.Application.DTOs.Requests;

namespace Sensatez.Application.Validators;

public class BatchPayChargesRequestValidator : AbstractValidator<BatchPayChargesRequest>
{
    public BatchPayChargesRequestValidator()
    {
        RuleFor(x => x.ChargeIds)
            .Cascade(CascadeMode.Stop)
            .NotNull().WithMessage("A lista de cobranças é obrigatória.")
            .Must(ids => ids.Count >= 1 && ids.Count <= 100)
                .WithMessage("Selecione entre 1 e 100 cobranças por lote.")
            .Must(ids => ids.All(id => id != Guid.Empty))
                .WithMessage("A lista contém identificadores de cobrança inválidos.")
            .Must(ids => ids.Distinct().Count() == ids.Count)
                .WithMessage("A lista não pode conter cobranças duplicadas.");

        RuleFor(x => x.PaymentMethod)
            .NotEmpty().WithMessage("O método de pagamento é obrigatório.")
            .MaximumLength(30).WithMessage("O método de pagamento deve ter no máximo 30 caracteres.");

        RuleFor(x => x.Notes)
            .MaximumLength(500).WithMessage("As observações devem ter no máximo 500 caracteres.");
    }
}

public class BatchDeleteChargesRequestValidator : AbstractValidator<BatchDeleteChargesRequest>
{
    public BatchDeleteChargesRequestValidator()
    {
        RuleFor(x => x.ChargeIds)
            .Cascade(CascadeMode.Stop)
            .NotNull().WithMessage("A lista de cobranças é obrigatória.")
            .Must(ids => ids.Count >= 1 && ids.Count <= 100)
                .WithMessage("Selecione entre 1 e 100 cobranças por lote.")
            .Must(ids => ids.All(id => id != Guid.Empty))
                .WithMessage("A lista contém identificadores de cobrança inválidos.")
            .Must(ids => ids.Distinct().Count() == ids.Count)
                .WithMessage("A lista não pode conter cobranças duplicadas.");

        RuleFor(x => x.Reason)
            .MaximumLength(500).WithMessage("O motivo da exclusão deve ter no máximo 500 caracteres.");
    }
}
