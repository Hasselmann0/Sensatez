using Sensatez.Application.Services;
using Sensatez.Domain.Enums;

namespace Sensatez.UnitTests.Services;

public class RentCalculatorTests
{
    [Theory]
    [InlineData(1000.00, 10.00, 100.00)]
    [InlineData(1234.55, 10.00, 123.46)] // AwayFromZero: 123.455 -> 123.46
    [InlineData(2500.00, 8.50, 212.50)]
    [InlineData(3000.00, 0.00, 0.00)]
    public void CalculateCommission_ShouldRoundAwayFromZeroToTwoDecimals(
        decimal baseAmount,
        decimal percentage,
        decimal expected)
    {
        var result = RentCalculator.CalculateCommission(baseAmount, percentage);

        Assert.Equal(expected, result);
    }

    [Fact]
    public void CalculateSplit_ShouldComputeCommissionOnlyOnOriginalAmount()
    {
        var (total, commission, netOwner) = RentCalculator.CalculateSplit(
            originalAmount: 2000m,
            penaltyAmount: 40m,
            interestAmount: 10m,
            discountAmount: 50m,
            commissionPercentage: 10m);

        Assert.Equal(2000m, total);
        Assert.Equal(200m, commission);
        Assert.Equal(1800m, netOwner);
    }

    [Theory]
    [InlineData(2026, 2, 31, 2026, 2, 28)] // Non-leap year February
    [InlineData(2024, 2, 31, 2024, 2, 29)] // Leap year February
    [InlineData(2026, 4, 31, 2026, 4, 30)] // 30-day month
    [InlineData(2026, 5, 15, 2026, 5, 15)] // Regular day
    public void CalculateDueDate_ShouldClampToLastDayOfMonth(
        int year, int month, int preferredDay,
        int expectedYear, int expectedMonth, int expectedDay)
    {
        var result = RentCalculator.CalculateDueDate(year, month, preferredDay);

        Assert.Equal(new DateOnly(expectedYear, expectedMonth, expectedDay), result);
    }

    [Theory]
    [InlineData("2026-01-01", "2026-12-31", 12)]
    [InlineData("2026-01-15", "2027-01-14", 12)]
    [InlineData("2026-01-01", "2028-06-30", 30)]
    [InlineData("2026-01-01", "2026-01-10", 1)] // Minimum of 1 installment
    public void CalculateInstallmentCount_ShouldReturnExactMonthCount(
        string startIso,
        string endIso,
        int expectedCount)
    {
        var result = RentCalculator.CalculateInstallmentCount(
            DateOnly.Parse(startIso),
            DateOnly.Parse(endIso));

        Assert.Equal(expectedCount, result);
    }

    [Fact]
    public void GenerateInstallmentMonths_ShouldStartOnNextMonthPostPaid()
    {
        var months = RentCalculator.GenerateInstallmentMonths(
            new DateOnly(2026, 1, 1),
            new DateOnly(2026, 3, 31));

        Assert.Equal(
            [new DateOnly(2026, 2, 1), new DateOnly(2026, 3, 1), new DateOnly(2026, 4, 1)],
            months);
    }

    [Fact]
    public void GenerateInstallmentMonths_WithMinReferenceMonth_ShouldFilterOlderMonths()
    {
        var months = RentCalculator.GenerateInstallmentMonths(
            new DateOnly(2026, 1, 1),
            new DateOnly(2026, 6, 30),
            minReferenceMonth: new DateOnly(2026, 5, 1));

        Assert.Equal(
            [new DateOnly(2026, 5, 1), new DateOnly(2026, 6, 1), new DateOnly(2026, 7, 1)],
            months);
    }

    [Fact]
    public void CalculateOverdueCharges_OnOrBeforeDueDate_ShouldReturnZeroPenaltyAndInterest()
    {
        var dueDate = new DateOnly(2026, 5, 10);

        var (days, penalty, interest, total) = RentCalculator.CalculateOverdueCharges(
            originalAmount: 3000m,
            dueDate: dueDate,
            referenceDate: dueDate,
            penaltyPercentage: 2m,
            monthlyInterestPercentage: 1m,
            discountAmount: 100m);

        Assert.Equal(0, days);
        Assert.Equal(0m, penalty);
        Assert.Equal(0m, interest);
        Assert.Equal(2900m, total);
    }

    [Fact]
    public void CalculateOverdueCharges_AfterDueDate_ShouldComputePenaltyAndProRataInterest()
    {
        var dueDate = new DateOnly(2026, 5, 10);
        var referenceDate = new DateOnly(2026, 5, 25); // 15 days overdue

        var (days, penalty, interest, total) = RentCalculator.CalculateOverdueCharges(
            originalAmount: 3000m,
            dueDate: dueDate,
            referenceDate: referenceDate,
            penaltyPercentage: 2m,
            monthlyInterestPercentage: 1m,
            discountAmount: 0m);

        Assert.Equal(15, days);
        Assert.Equal(60.00m, penalty); // 2% of 3000
        Assert.Equal(15.00m, interest); // (1% / 30) * 15 * 3000 = 15.00
        Assert.Equal(3075.00m, total);
    }

    [Theory]
    [InlineData(ChargeStatus.Paid, "2026-05-01", "2026-05-10", CalendarVisualStatus.Paid)]
    [InlineData(ChargeStatus.Pending, "2026-05-09", "2026-05-10", CalendarVisualStatus.Overdue)]
    [InlineData(ChargeStatus.Pending, "2026-05-10", "2026-05-10", CalendarVisualStatus.DueSoon)]
    [InlineData(ChargeStatus.Pending, "2026-05-15", "2026-05-10", CalendarVisualStatus.DueSoon)]
    [InlineData(ChargeStatus.Pending, "2026-05-16", "2026-05-10", CalendarVisualStatus.Upcoming)]
    public void GetCalendarVisualStatus_ShouldRespectSemaphoreBoundaries(
        ChargeStatus status,
        string dueDateIso,
        string todayIso,
        CalendarVisualStatus expected)
    {
        var result = RentCalculator.GetCalendarVisualStatus(
            status,
            DateOnly.Parse(dueDateIso),
            DateOnly.Parse(todayIso));

        Assert.Equal(expected, result);
    }
}
