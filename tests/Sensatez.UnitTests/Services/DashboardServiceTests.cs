using NSubstitute;
using Sensatez.Application.Exceptions;
using Sensatez.Application.Repository;
using Sensatez.Application.Services;
using Sensatez.Domain.Entities;
using Sensatez.Domain.Enums;

namespace Sensatez.UnitTests.Services;

public class DashboardServiceTests
{
    private readonly IRentChargeRepository _chargeRepo = Substitute.For<IRentChargeRepository>();
    private readonly IPropertyRepository _propertyRepo = Substitute.For<IPropertyRepository>();
    private readonly IOwnerRepository _ownerRepo = Substitute.For<IOwnerRepository>();
    private readonly ILeaseContractRepository _contractRepo = Substitute.For<ILeaseContractRepository>();
    private readonly DashboardService _sut;

    public DashboardServiceTests()
    {
        _sut = new DashboardService(_chargeRepo, _propertyRepo, _ownerRepo, _contractRepo);
    }

    [Theory]
    [InlineData(0)]
    [InlineData(13)]
    public async Task GetMonthlySummaryAsync_WithInvalidMonth_ShouldThrowBusinessRuleException(int month)
    {
        await Assert.ThrowsAsync<BusinessRuleException>(() => _sut.GetMonthlySummaryAsync(2026, month));
    }

    [Fact]
    public async Task GetMonthlySummaryAsync_ShouldAggregateFinancialAndPropertyMetrics()
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var paidTransferred = new RentCharge
        {
            Status = ChargeStatus.Paid,
            DueDate = today.AddDays(-2),
            OriginalAmount = 2000m,
            TotalAmount = 2000m,
            CommissionPercentage = 10m,
            CommissionAmount = 200m,
            NetOwnerAmount = 1800m,
            IsTransferredToOwner = true
        };
        var paidPendingTransfer = new RentCharge
        {
            Status = ChargeStatus.Paid,
            DueDate = today.AddDays(-1),
            OriginalAmount = 3000m,
            TotalAmount = 3000m,
            CommissionPercentage = 10m,
            CommissionAmount = 300m,
            NetOwnerAmount = 2700m,
            IsTransferredToOwner = false
        };
        var upcoming = new RentCharge
        {
            Status = ChargeStatus.Pending,
            DueDate = today.AddDays(10),
            OriginalAmount = 1000m,
            TotalAmount = 1000m,
            CommissionPercentage = 10m,
            CommissionAmount = 100m,
            NetOwnerAmount = 900m
        };

        _chargeRepo.GetByMonthAsync(today.Year, today.Month).Returns([paidTransferred, paidPendingTransfer, upcoming]);
        _chargeRepo.GetOverdueAsync(Arg.Any<DateOnly>()).Returns([]);
        _propertyRepo.GetAllAsync().Returns([
            TestDataBuilder.CreateProperty(status: PropertyStatus.Rented),
            TestDataBuilder.CreateProperty(status: PropertyStatus.Rented),
            TestDataBuilder.CreateProperty(status: PropertyStatus.Available),
            TestDataBuilder.CreateProperty(status: PropertyStatus.Maintenance)
        ]);

        var summary = await _sut.GetMonthlySummaryAsync(today.Year, today.Month);

        Assert.Equal(6000m, summary.TotalExpectedRent);
        Assert.Equal(5000m, summary.TotalReceivedRent);
        Assert.Equal(1000m, summary.TotalPendingRent);
        Assert.Equal(600m, summary.ExpectedCommission);
        Assert.Equal(500m, summary.RealizedCommission);
        Assert.Equal(2700m, summary.NetOwnerPendingTransfer);
        Assert.Equal(1800m, summary.NetOwnerTransferred);
        Assert.Equal(4, summary.TotalProperties);
        Assert.Equal(2, summary.RentedProperties);
        Assert.Equal(1, summary.AvailableProperties);
        Assert.Equal(1, summary.MaintenanceProperties);
    }

    [Fact]
    public async Task GetAlertsAsync_ShouldIdentifyExpiringAndReadjustmentEligibleContracts()
    {
        var today = DateOnly.FromDateTime(DateTime.UtcNow);
        var monthStart = new DateOnly(today.Year, today.Month, 1);

        var expiringContract = new LeaseContract
        {
            Status = ContractStatus.Active,
            StartDate = monthStart.AddMonths(-11),
            EndDate = today.AddDays(20),
            RentAmount = 3000m,
            Property = TestDataBuilder.CreateProperty()
        };
        var anniversaryContract = new LeaseContract
        {
            Status = ContractStatus.Active,
            StartDate = monthStart.AddMonths(-12),
            EndDate = today.AddDays(180),
            RentAmount = 4000m,
            Property = TestDataBuilder.CreateProperty()
        };

        _chargeRepo.GetDueSoonAsync(Arg.Any<DateOnly>(), Arg.Any<DateOnly>()).Returns([]);
        _chargeRepo.GetOverdueAsync(Arg.Any<DateOnly>()).Returns([]);
        _chargeRepo.GetPendingOwnerTransfersAsync().Returns([]);
        _contractRepo.GetAllAsync(status: ContractStatus.Active).Returns([expiringContract, anniversaryContract]);

        var alerts = await _sut.GetAlertsAsync();

        Assert.Single(alerts.ExpiringContracts);
        Assert.Equal(expiringContract.Id, alerts.ExpiringContracts[0].LeaseContractId);

        Assert.Single(alerts.ReadjustmentEligibleContracts);
        Assert.Equal(anniversaryContract.Id, alerts.ReadjustmentEligibleContracts[0].LeaseContractId);
    }
}
