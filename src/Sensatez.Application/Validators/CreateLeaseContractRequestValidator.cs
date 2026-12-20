using FluentValidation;
using Sensatez.Application.DTOs.Requests;
using Sensatez.Application.Services;

namespace Sensatez.Application.Validators;

public class CreateLeaseContractRequestValidator : AbstractValidator<CreateLeaseContractRequest>
{
    public CreateLeaseContractRequestValidator()
    {
        RuleFor(x => x.PropertyId)
            .NotEmpty().WithMessage("O imóvel é obrigatório.");

        RuleFor(x => x.ResolveTenantIds())
            .Cascade(CascadeMode.Stop)
            .Must(ids => ids.Count >= 1)
                .WithMessage("Informe pelo menos um inquilino para o contrato.")
            .Must(ids => ids.Count <= 20)
                .WithMessage("Um contrato pode ter no máximo 20 inquilinos.")
            .Must(ids => ids.All(id => id != Guid.Empty))
                .WithMessage("Todos os inquilinos informados devem ser válidos.")
            .Must(ids => ids.Distinct().Count() == ids.Count)
                .WithMessage("Não é permitido informar o mesmo inquilino mais de uma vez no contrato.")
            .OverridePropertyName("TenantIds");

        var minDate = new DateOnly(1900, 1, 1);
        var maxDate = new DateOnly(2100, 12, 31);

        RuleFor(x => x.StartDate)
            .InclusiveBetween(minDate, maxDate)
            .WithMessage("A data de início deve estar entre 1900 e 2100.");

        RuleFor(x => x.EndDate)
            .Cascade(CascadeMode.Stop)
            .InclusiveBetween(minDate, maxDate)
            .WithMessage("A data de término deve estar entre 1900 e 2100.")
            .GreaterThan(x => x.StartDate).WithMessage("A data de término deve ser posterior à data de início do contrato.")
            .Must((req, endDate) => RentCalculator.CalculateInstallmentCount(req.StartDate, endDate) is >= 1 and <= 120)
            .WithMessage("A duração do contrato deve ser entre 1 e 120 meses.");

        RuleFor(x => x.DueDay)
            .InclusiveBetween(1, 31).WithMessage("O dia de vencimento deve estar entre 1 e 31.");

        RuleFor(x => x.RentAmount)
            .GreaterThan(0).WithMessage("O valor do aluguel deve ser maior que zero.");

        RuleFor(x => x.CommissionPercentage)
            .InclusiveBetween(0, 100).WithMessage("O percentual de comissão deve estar entre 0% e 100%.");

        RuleFor(x => x.SecurityDepositAmount)
            .GreaterThanOrEqualTo(0).WithMessage("O valor da caução não pode ser negativo.");

        RuleFor(x => x.PenaltyPercentage)
            .InclusiveBetween(0, 100).WithMessage("O percentual de multa deve estar entre 0% e 100%.");

        RuleFor(x => x.MonthlyInterestPercentage)
            .InclusiveBetween(0, 100).WithMessage("O percentual de juros mensais deve estar entre 0% e 100%.");

        RuleFor(x => x.ReadjustmentIndex)
            .IsInEnum().WithMessage("O índice de reajuste informado é inválido.");

        RuleFor(x => x.Notes)
            .MaximumLength(1000).WithMessage("As observações devem ter no máximo 1000 caracteres.");
    }
}

