using FluentValidation;
using Sensatez.Application.DTOs.Requests;

namespace Sensatez.Application.Validators;

public class UpdateContractTenantsRequestValidator : AbstractValidator<UpdateContractTenantsRequest>
{
    public UpdateContractTenantsRequestValidator()
    {
        RuleFor(x => x.TenantIds)
            .Cascade(CascadeMode.Stop)
            .NotNull()
                .WithMessage("Informe pelo menos um inquilino para o contrato.")
            .Must(ids => ids.Count >= 1)
                .WithMessage("Informe pelo menos um inquilino para o contrato.")
            .Must(ids => ids.Count <= 20)
                .WithMessage("Um contrato pode ter no máximo 20 inquilinos.")
            .Must(ids => ids.All(id => id != Guid.Empty))
                .WithMessage("Todos os inquilinos informados devem ser válidos.")
            .Must(ids => ids.Distinct().Count() == ids.Count)
                .WithMessage("Não é permitido informar o mesmo inquilino mais de uma vez no contrato.");
    }
}
