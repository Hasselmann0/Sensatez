using NSubstitute;
using Sensatez.Application.DTOs.Requests;
using Sensatez.Application.Exceptions;
using Sensatez.Application.Repository;
using Sensatez.Application.Services;
using Sensatez.Application.Validators;
using Sensatez.Domain.Entities;
using Sensatez.Domain.Enums;

namespace Sensatez.UnitTests.Services;

public class LeaseContractServiceTests
{
    private readonly ILeaseContractRepository _contractRepo = Substitute.For<ILeaseContractRepository>();
    private readonly IPropertyRepository _propertyRepo = Substitute.For<IPropertyRepository>();
    private readonly ITenantRepository _tenantRepo = Substitute.For<ITenantRepository>();
    private readonly LeaseContractService _sut;

    public LeaseContractServiceTests()
    {
        _sut = new LeaseContractService(
            _contractRepo,
            _propertyRepo,
            _tenantRepo,
            new CreateLeaseContractRequestValidator(),
            new ReadjustContractRequestValidator(),
            new UpdateContractTenantsRequestValidator());
    }

    [Fact]
    public async Task CreateAsync_WithValidMultiTenantRequest_ShouldGeneratePostPaidChargesAndRentProperty()
    {
        var property = TestDataBuilder.CreateProperty(status: PropertyStatus.Available);
        var tenant1 = TestDataBuilder.CreateTenant(name: "Inquilino Um", doc: "52998224725");
        var tenant2 = TestDataBuilder.CreateTenant(name: "Inquilino Dois", doc: "11144477735");

        _propertyRepo.GetByIdForUpdateAsync(property.Id).Returns(property);
        _contractRepo.HasActiveContractForPropertyAsync(property.Id).Returns(false);
        _tenantRepo.GetByIdsAsync(Arg.Any<IEnumerable<Guid>>()).Returns([tenant1, tenant2]);

        LeaseContract? persisted = null;
        _contractRepo.AddAsync(Arg.Do<LeaseContract>(c => persisted = c)).Returns(Task.CompletedTask);
        _contractRepo.GetByIdWithDetailsAsync(Arg.Any<Guid>()).Returns(_ => persisted);

        var request = new CreateLeaseContractRequest(
            PropertyId: property.Id,
            TenantIds: [tenant1.Id, tenant2.Id],
            StartDate: new DateOnly(2026, 1, 1),
            EndDate: new DateOnly(2026, 3, 31),
            DueDay: 31,
            RentAmount: 3000m,
            CommissionPercentage: 10m);

        var response = await _sut.CreateAsync(request);

        Assert.NotNull(persisted);
        Assert.Equal(PropertyStatus.Rented, property.Status);
        Assert.Equal(tenant1.Id, persisted!.TenantId);
        Assert.Equal(2, persisted.ContractTenants.Count);
        Assert.Equal(3, persisted.Charges.Count);

        var orderedCharges = persisted.Charges.OrderBy(c => c.DueDate).ToList();
        Assert.Equal(new DateOnly(2026, 2, 28), orderedCharges[0].DueDate);
        Assert.Equal(new DateOnly(2026, 3, 31), orderedCharges[1].DueDate);
        Assert.Equal(new DateOnly(2026, 4, 30), orderedCharges[2].DueDate);
        Assert.All(orderedCharges, c =>
        {
            Assert.Equal(3000m, c.TotalAmount);
            Assert.Equal(300m, c.CommissionAmount);
            Assert.Equal(2700m, c.NetOwnerAmount);
            Assert.Equal(ChargeStatus.Pending, c.Status);
        });
        Assert.Equal(3, response.TotalChargesCount);
    }

    [Fact]
    public async Task CreateAsync_WhenPropertyIsInMaintenance_ShouldThrowBusinessRuleException()
    {
        var property = TestDataBuilder.CreateProperty(status: PropertyStatus.Maintenance);
        _propertyRepo.GetByIdForUpdateAsync(property.Id).Returns(property);

        var request = new CreateLeaseContractRequest(
            PropertyId: property.Id,
            TenantId: Guid.NewGuid(),
            StartDate: new DateOnly(2026, 1, 1),
            EndDate: new DateOnly(2026, 12, 31),
            DueDay: 10,
            RentAmount: 2000m);

        await Assert.ThrowsAsync<BusinessRuleException>(() => _sut.CreateAsync(request));
    }

    [Fact]
    public async Task CreateAsync_WhenOnlyGenerateFromCurrentMonthProducesZeroCharges_ShouldThrowBusinessRuleException()
    {
        var property = TestDataBuilder.CreateProperty();
        var tenant = TestDataBuilder.CreateTenant();
        _propertyRepo.GetByIdForUpdateAsync(property.Id).Returns(property);
        _contractRepo.HasActiveContractForPropertyAsync(property.Id).Returns(false);
        _tenantRepo.GetByIdsAsync(Arg.Any<IEnumerable<Guid>>()).Returns([tenant]);

        var request = new CreateLeaseContractRequest(
            PropertyId: property.Id,
            TenantId: tenant.Id,
            StartDate: new DateOnly(2020, 1, 1),
            EndDate: new DateOnly(2020, 12, 31),
            DueDay: 10,
            RentAmount: 2000m,
            OnlyGenerateFromCurrentMonth: true);

        await Assert.ThrowsAsync<BusinessRuleException>(() => _sut.CreateAsync(request));
    }

    [Fact]
    public async Task TerminateAsync_ShouldCancelOnlyFuturePendingChargesAndMakePropertyAvailable()
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var paidCharge = new RentCharge { Status = ChargeStatus.Paid, DueDate = today.AddDays(-30) };
        var overdueCharge = new RentCharge { Status = ChargeStatus.Pending, DueDate = today.AddDays(-5) };
        var dueTodayCharge = new RentCharge { Status = ChargeStatus.Pending, DueDate = today };
        var futureCharge = new RentCharge { Status = ChargeStatus.Pending, DueDate = today.AddDays(15) };

        var contract = new LeaseContract
        {
            Status = ContractStatus.Active,
            Property = TestDataBuilder.CreateProperty(status: PropertyStatus.Rented),
            Charges = [paidCharge, overdueCharge, dueTodayCharge, futureCharge]
        };

        _contractRepo.GetByIdForUpdateAsync(contract.Id).Returns(contract);

        var result = await _sut.TerminateAsync(contract.Id, new TerminateContractRequest("Entrega de chaves"));

        Assert.Equal(ContractStatus.Terminated, contract.Status);
        Assert.NotNull(contract.TerminatedAt);
        Assert.Equal(PropertyStatus.Available, contract.Property.Status);
        Assert.Equal(ChargeStatus.Paid, paidCharge.Status);
        Assert.Equal(ChargeStatus.Pending, overdueCharge.Status);
        Assert.Equal(ChargeStatus.Pending, dueTodayCharge.Status);
        Assert.Equal(ChargeStatus.Cancelled, futureCharge.Status);
        Assert.Contains("[Rescisão]: Entrega de chaves", result.Notes);
        await _contractRepo.Received(1).SaveChangesAsync();
    }

    [Fact]
    public async Task ReadjustAsync_ShouldRecalculateOnlyPendingChargesFromEffectiveDate()
    {
        var effectiveDate = new DateOnly(2026, 6, 1);
        var paidCharge = new RentCharge
        {
            Status = ChargeStatus.Paid,
            DueDate = new DateOnly(2026, 6, 10),
            OriginalAmount = 2000m,
            TotalAmount = 2000m,
            CommissionPercentage = 10m,
            CommissionAmount = 200m,
            NetOwnerAmount = 1800m
        };
        var pendingBefore = new RentCharge
        {
            Status = ChargeStatus.Pending,
            DueDate = new DateOnly(2026, 5, 10),
            OriginalAmount = 2000m,
            TotalAmount = 2000m,
            CommissionPercentage = 10m,
            CommissionAmount = 200m,
            NetOwnerAmount = 1800m
        };
        var pendingFromEffective = new RentCharge
        {
            Status = ChargeStatus.Pending,
            DueDate = new DateOnly(2026, 6, 10),
            OriginalAmount = 2000m,
            TotalAmount = 2000m,
            CommissionPercentage = 10m,
            CommissionAmount = 200m,
            NetOwnerAmount = 1800m
        };

        var contract = new LeaseContract
        {
            Status = ContractStatus.Active,
            RentAmount = 2000m,
            Charges = [paidCharge, pendingBefore, pendingFromEffective]
        };

        _contractRepo.GetByIdForUpdateAsync(contract.Id).Returns(contract);

        var result = await _sut.ReadjustAsync(contract.Id, new ReadjustContractRequest(10m, effectiveDate, "IGP-M"));

        Assert.Equal(2200m, result.RentAmount);
        Assert.Equal(2000m, paidCharge.OriginalAmount);
        Assert.Equal(2000m, pendingBefore.OriginalAmount);
        Assert.Equal(2200m, pendingFromEffective.OriginalAmount);
        Assert.Equal(2200m, pendingFromEffective.TotalAmount);
        Assert.Equal(220m, pendingFromEffective.CommissionAmount);
        Assert.Equal(1980m, pendingFromEffective.NetOwnerAmount);
        await _contractRepo.Received(1).SaveChangesAsync();
    }

    [Fact]
    public async Task UpdateTenantsAsync_ShouldSetFirstTenantAsPrimaryAndReplaceTenants()
    {
        var t1 = TestDataBuilder.CreateTenant(name: "Co-inquilino");
        var t2 = TestDataBuilder.CreateTenant(name: "Novo Titular");
        var contract = new LeaseContract { Status = ContractStatus.Active, TenantId = t1.Id };

        _contractRepo.GetByIdForUpdateAsync(contract.Id).Returns(contract);
        _tenantRepo.GetByIdsAsync(Arg.Any<IEnumerable<Guid>>()).Returns([t2, t1]);
        _contractRepo.GetByIdWithDetailsAsync(contract.Id).Returns(contract);

        await _sut.UpdateTenantsAsync(contract.Id, new UpdateContractTenantsRequest([t2.Id, t1.Id]));

        Assert.Equal(t2.Id, contract.TenantId);
        await _contractRepo.Received(1).ReplaceContractTenantsAsync(
            contract.Id,
            Arg.Is<IEnumerable<LeaseContractTenant>>(items =>
                items.Count() == 2 &&
                items.First().TenantId == t2.Id && items.First().IsPrimary && items.First().SortOrder == 0 &&
                items.Last().TenantId == t1.Id && !items.Last().IsPrimary && items.Last().SortOrder == 1));
        await _contractRepo.Received(1).SaveChangesAsync();
    }
}
