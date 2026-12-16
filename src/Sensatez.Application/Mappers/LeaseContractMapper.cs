using Sensatez.Application.DTOs.Requests;
using Sensatez.Application.DTOs.Responses;
using Sensatez.Domain.Entities;

namespace Sensatez.Application.Mappers;

public static class LeaseContractMapper
{
    public static IReadOnlyList<ContractTenantItemResponse> GetOrderedTenants(LeaseContract? contract)
    {
        if (contract is null)
            return [];

        if (contract.ContractTenants is { Count: > 0 })
        {
            var ordered = contract.ContractTenants
                .Where(ct => ct.Tenant != null)
                .OrderBy(ct => ct.SortOrder)
                .ThenByDescending(ct => ct.IsPrimary)
                .Select(ct => new ContractTenantItemResponse(
                    ct.TenantId,
                    ct.Tenant.FullName,
                    ct.Tenant.Document,
                    string.IsNullOrWhiteSpace(ct.Tenant.Phone) ? null : ct.Tenant.Phone,
                    ct.IsPrimary,
                    ct.SortOrder))
                .ToList();

            if (ordered.Count > 0)
                return ordered;
        }

        if (contract.Tenant != null)
        {
            return
            [
                new ContractTenantItemResponse(
                    contract.Tenant.Id,
                    contract.Tenant.FullName,
                    contract.Tenant.Document,
                    string.IsNullOrWhiteSpace(contract.Tenant.Phone) ? null : contract.Tenant.Phone,
                    true,
                    0)
            ];
        }

        return [];
    }

    public static string FormatTenantsDisplayName(LeaseContract? contract)
    {
        var tenants = GetOrderedTenants(contract);
        return tenants.Count > 0
            ? string.Join(", ", tenants.Select(t => t.FullName))
            : string.Empty;
    }

    public static string GetPrimaryTenantPhone(LeaseContract? contract)
    {
        var tenants = GetOrderedTenants(contract);
        var primaryPhone = tenants.FirstOrDefault(t => t.IsPrimary && !string.IsNullOrWhiteSpace(t.Phone))?.Phone;
        if (!string.IsNullOrWhiteSpace(primaryPhone))
            return primaryPhone;

        return tenants.FirstOrDefault(t => !string.IsNullOrWhiteSpace(t.Phone))?.Phone ?? string.Empty;
    }

    public static LeaseContract ToEntity(this CreateLeaseContractRequest request, IReadOnlyList<Guid> tenantIds)
    {
        var contract = new LeaseContract
        {
            PropertyId = request.PropertyId,
            TenantId = tenantIds[0],
            StartDate = request.StartDate,
            EndDate = request.EndDate,
            DueDay = request.DueDay,
            RentAmount = request.RentAmount,
            CommissionPercentage = request.CommissionPercentage,
            SecurityDepositAmount = request.SecurityDepositAmount,
            PenaltyPercentage = request.PenaltyPercentage,
            MonthlyInterestPercentage = request.MonthlyInterestPercentage,
            ReadjustmentIndex = request.ReadjustmentIndex,
            Notes = request.Notes?.Trim()
        };

        for (var i = 0; i < tenantIds.Count; i++)
        {
            contract.ContractTenants.Add(new LeaseContractTenant
            {
                LeaseContractId = contract.Id,
                TenantId = tenantIds[i],
                IsPrimary = i == 0,
                SortOrder = i
            });
        }

        return contract;
    }

    public static LeaseContractResponse ToResponse(this LeaseContract contract)
    {
        var propertyAddress = contract.Property != null
            ? $"{contract.Property.Street}, {contract.Property.Number} - {contract.Property.Neighborhood}, {contract.Property.City}/{contract.Property.State}"
            : string.Empty;

        var tenants = GetOrderedTenants(contract);
        var tenantDisplayName = FormatTenantsDisplayName(contract);

        var charges = contract.Charges?
            .OrderBy(c => c.DueDate)
            .Select(c => new ContractChargeSummaryResponse(
                c.Id,
                c.ReferenceYear,
                c.ReferenceMonth,
                c.DueDate,
                c.OriginalAmount,
                c.TotalAmount,
                c.CommissionAmount,
                c.NetOwnerAmount,
                c.Status,
                c.PaidAt,
                c.IsTransferredToOwner))
            .ToList() ?? [];

        return new LeaseContractResponse(
            contract.Id,
            contract.PropertyId,
            propertyAddress,
            contract.Property?.OwnerId ?? Guid.Empty,
            contract.Property?.Owner?.FullName ?? string.Empty,
            contract.TenantId,
            tenantDisplayName,
            contract.StartDate,
            contract.EndDate,
            contract.DueDay,
            contract.RentAmount,
            contract.CommissionPercentage,
            contract.SecurityDepositAmount,
            contract.PenaltyPercentage,
            contract.MonthlyInterestPercentage,
            contract.ReadjustmentIndex,
            contract.Status,
            contract.TerminatedAt,
            contract.Notes,
            charges.Count,
            charges,
            contract.CreatedAt,
            tenants);
    }
}

