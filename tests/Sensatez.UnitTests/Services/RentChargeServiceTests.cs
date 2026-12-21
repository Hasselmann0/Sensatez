using NSubstitute;
using Sensatez.Application.DTOs.Requests;
using Sensatez.Application.Exceptions;
using Sensatez.Application.Repository;
using Sensatez.Application.Services;
using Sensatez.Application.Validators;
using Sensatez.Domain.Entities;
using Sensatez.Domain.Enums;

namespace Sensatez.UnitTests.Services;

public class RentChargeServiceTests
{
    private readonly IRentChargeRepository _chargeRepo = Substitute.For<IRentChargeRepository>();
    private readonly RentChargeService _sut;

    public RentChargeServiceTests()
    {
        _sut = new RentChargeService(
            _chargeRepo,
            new PayChargeRequestValidator(),
            new BatchPayChargesRequestValidator(),
            new BatchDeleteChargesRequestValidator());
    }

    [Fact]
    public async Task PayChargeAsync_WhenOverdueAndNoManualValues_ShouldAutoCalculatePenaltyAndInterest()
    {
        var charge = new RentCharge
        {
            Status = ChargeStatus.Pending,
            DueDate = new DateOnly(2026, 5, 10),
            OriginalAmount = 3000m,
            TotalAmount = 3000m,
            CommissionPercentage = 10m,
            CommissionAmount = 300m,
            NetOwnerAmount = 2700m,
            LeaseContract = new LeaseContract
            {
                PenaltyPercentage = 2m,
                MonthlyInterestPercentage = 1m
            }
        };

        _chargeRepo.GetByIdForUpdateAsync(charge.Id).Returns(charge);

        var request = new PayChargeRequest(
            PaidAt: new DateTime(2026, 5, 25, 12, 0, 0, DateTimeKind.Utc),
            PaymentMethod: "Pix");

        var result = await _sut.PayChargeAsync(charge.Id, request);

        Assert.Equal(ChargeStatus.Paid, result.Status);
        Assert.Equal(60.00m, charge.PenaltyAmount);
        Assert.Equal(15.00m, charge.InterestAmount);
        Assert.Equal(3075.00m, charge.TotalAmount);
        Assert.Equal(300.00m, charge.CommissionAmount);
        Assert.Equal(2775.00m, charge.NetOwnerAmount);
        Assert.Equal("Pix", charge.PaymentMethod);
        await _chargeRepo.Received(1).SaveChangesAsync();
    }

    [Fact]
    public async Task PayChargeAsync_WhenDiscountMakesTotalNegative_ShouldThrowBusinessRuleException()
    {
        var charge = new RentCharge
        {
            Status = ChargeStatus.Pending,
            DueDate = new DateOnly(2026, 5, 10),
            OriginalAmount = 1000m,
            CommissionPercentage = 10m
        };

        _chargeRepo.GetByIdForUpdateAsync(charge.Id).Returns(charge);

        var request = new PayChargeRequest(
            PaidAt: new DateTime(2026, 5, 10, 12, 0, 0, DateTimeKind.Utc),
            DiscountAmount: 1500m,
            PaymentMethod: "Pix");

        await Assert.ThrowsAsync<BusinessRuleException>(() => _sut.PayChargeAsync(charge.Id, request));
    }

    [Fact]
    public async Task MarkAsTransferredToOwnerAsync_WhenUnpaid_ShouldThrowBusinessRuleException()
    {
        var charge = new RentCharge { Status = ChargeStatus.Pending };
        _chargeRepo.GetByIdForUpdateAsync(charge.Id).Returns(charge);

        await Assert.ThrowsAsync<BusinessRuleException>(
            () => _sut.MarkAsTransferredToOwnerAsync(charge.Id, new TransferToOwnerRequest()));
    }

    [Fact]
    public async Task MarkAsTransferredToOwnerAsync_WhenAlreadyTransferred_ShouldThrowBusinessRuleException()
    {
        var charge = new RentCharge { Status = ChargeStatus.Paid, IsTransferredToOwner = true };
        _chargeRepo.GetByIdForUpdateAsync(charge.Id).Returns(charge);

        await Assert.ThrowsAsync<BusinessRuleException>(
            () => _sut.MarkAsTransferredToOwnerAsync(charge.Id, new TransferToOwnerRequest()));
    }

    [Fact]
    public async Task BatchPayChargesAsync_ShouldSettleWithoutPenaltyOrInterestAndRespectTransferFlag()
    {
        var c1 = new RentCharge
        {
            Status = ChargeStatus.Pending,
            DueDate = new DateOnly(2026, 1, 10),
            OriginalAmount = 2000m,
            CommissionPercentage = 10m
        };
        var c2 = new RentCharge
        {
            Status = ChargeStatus.Pending,
            DueDate = new DateOnly(2026, 2, 10),
            OriginalAmount = 2500m,
            CommissionPercentage = 8m
        };

        _chargeRepo.GetByIdsForUpdateAsync(Arg.Any<IReadOnlyCollection<Guid>>()).Returns([c1, c2]);

        var response = await _sut.BatchPayChargesAsync(new BatchPayChargesRequest(
            ChargeIds: [c1.Id, c2.Id],
            PaymentMethod: "Pix",
            MarkAsTransferredToOwner: true,
            Notes: "Migração"));

        Assert.Equal(2, response.ProcessedCount);
        Assert.Equal(4500m, response.TotalAmountProcessed);
        Assert.All([c1, c2], c =>
        {
            Assert.Equal(ChargeStatus.Paid, c.Status);
            Assert.Equal(0m, c.PenaltyAmount);
            Assert.Equal(0m, c.InterestAmount);
            Assert.True(c.IsTransferredToOwner);
            Assert.Equal(c.DueDate.ToDateTime(new TimeOnly(12, 0), DateTimeKind.Utc), c.PaidAt);
            Assert.Equal(c.PaidAt, c.TransferredToOwnerAt);
            Assert.Contains("[Baixa em lote]: Migração", c.Notes);
        });
        await _chargeRepo.Received(1).SaveChangesAsync();
    }

    [Fact]
    public async Task BatchPayChargesAsync_WhenAnyChargeIsAlreadyPaid_ShouldThrowBusinessRuleException()
    {
        var c1 = new RentCharge { Status = ChargeStatus.Pending };
        var c2 = new RentCharge { Status = ChargeStatus.Paid };
        _chargeRepo.GetByIdsForUpdateAsync(Arg.Any<IReadOnlyCollection<Guid>>()).Returns([c1, c2]);

        await Assert.ThrowsAsync<BusinessRuleException>(
            () => _sut.BatchPayChargesAsync(new BatchPayChargesRequest([c1.Id, c2.Id], "Pix")));
    }

    [Fact]
    public async Task BatchDeleteChargesAsync_ShouldSoftDeleteAndCancelPendingCharges()
    {
        var c1 = new RentCharge { Status = ChargeStatus.Pending, OriginalAmount = 1500m, IsActive = true };
        _chargeRepo.GetByIdsForUpdateAsync(Arg.Any<IReadOnlyCollection<Guid>>()).Returns([c1]);

        var result = await _sut.BatchDeleteChargesAsync(new BatchDeleteChargesRequest([c1.Id], "Gerada indevidamente"));

        Assert.Equal(1, result.ProcessedCount);
        Assert.Equal(1500m, result.TotalAmountProcessed);
        Assert.False(c1.IsActive);
        Assert.Equal(ChargeStatus.Cancelled, c1.Status);
        Assert.Contains("[Excluída em lote]: Gerada indevidamente", c1.Notes);
    }

    [Fact]
    public async Task BatchDeleteChargesAsync_WhenChargeIsPaid_ShouldThrowBusinessRuleException()
    {
        var paid = new RentCharge { Status = ChargeStatus.Paid, IsActive = true };
        _chargeRepo.GetByIdsForUpdateAsync(Arg.Any<IReadOnlyCollection<Guid>>()).Returns([paid]);

        await Assert.ThrowsAsync<BusinessRuleException>(
            () => _sut.BatchDeleteChargesAsync(new BatchDeleteChargesRequest([paid.Id], "Erro")));
    }

    [Theory]
    [InlineData(0)]
    [InlineData(13)]
    public async Task GetCalendarMonthAsync_WithInvalidMonth_ShouldThrowBusinessRuleException(int month)
    {
        await Assert.ThrowsAsync<BusinessRuleException>(() => _sut.GetCalendarMonthAsync(2026, month));
    }
}
