using Sensatez.Application.DTOs.Requests;
using Sensatez.Application.Validators;
using Sensatez.Domain.Enums;

namespace Sensatez.UnitTests.Validators;

public class RequestValidatorsTests
{
    [Fact]
    public void CreateLeaseContractValidator_WithValidMultiTenantRequest_ShouldPass()
    {
        var validator = new CreateLeaseContractRequestValidator();
        var request = new CreateLeaseContractRequest(
            PropertyId: Guid.NewGuid(),
            TenantIds: [Guid.NewGuid(), Guid.NewGuid()],
            StartDate: new DateOnly(2026, 1, 1),
            EndDate: new DateOnly(2026, 12, 31),
            DueDay: 10,
            RentAmount: 3500m,
            CommissionPercentage: 10m,
            SecurityDepositAmount: 7000m,
            PenaltyPercentage: 2m,
            MonthlyInterestPercentage: 1m,
            ReadjustmentIndex: ReadjustmentIndex.IGPM);

        var result = validator.Validate(request);

        Assert.True(result.IsValid);
    }

    [Fact]
    public void CreateLeaseContractValidator_WithDuplicateTenants_ShouldFail()
    {
        var validator = new CreateLeaseContractRequestValidator();
        var duplicatedId = Guid.NewGuid();
        var request = new CreateLeaseContractRequest(
            PropertyId: Guid.NewGuid(),
            TenantIds: [duplicatedId, duplicatedId],
            StartDate: new DateOnly(2026, 1, 1),
            EndDate: new DateOnly(2026, 12, 31),
            DueDay: 10,
            RentAmount: 2500m);

        var result = validator.Validate(request);

        Assert.False(result.IsValid);
        Assert.Contains(result.Errors, e => e.PropertyName == "TenantIds");
    }

    [Fact]
    public void CreateLeaseContractValidator_WithMoreThan120Months_ShouldFail()
    {
        var validator = new CreateLeaseContractRequestValidator();
        var request = new CreateLeaseContractRequest(
            PropertyId: Guid.NewGuid(),
            TenantId: Guid.NewGuid(),
            StartDate: new DateOnly(2026, 1, 1),
            EndDate: new DateOnly(2036, 2, 28), // 122 months
            DueDay: 10,
            RentAmount: 2500m);

        var result = validator.Validate(request);

        Assert.False(result.IsValid);
        Assert.Contains(result.Errors, e => e.PropertyName == nameof(CreateLeaseContractRequest.EndDate));
    }

    [Fact]
    public void BatchPayChargesValidator_WithDuplicateOrEmptyChargeIds_ShouldFail()
    {
        var validator = new BatchPayChargesRequestValidator();
        var id = Guid.NewGuid();

        Assert.False(validator.Validate(new BatchPayChargesRequest([], "Pix")).IsValid);
        Assert.False(validator.Validate(new BatchPayChargesRequest([id, id], "Pix")).IsValid);
        Assert.False(validator.Validate(new BatchPayChargesRequest([Guid.Empty], "Pix")).IsValid);
        Assert.False(validator.Validate(new BatchPayChargesRequest([id], "")).IsValid);
    }

    [Fact]
    public void BatchDeleteChargesValidator_WithMoreThan100Items_ShouldFail()
    {
        var validator = new BatchDeleteChargesRequestValidator();
        var ids = Enumerable.Range(0, 101).Select(_ => Guid.NewGuid()).ToList();

        var result = validator.Validate(new BatchDeleteChargesRequest(ids, "Duplicado"));

        Assert.False(result.IsValid);
    }

    [Fact]
    public void ReadjustContractValidator_ShouldRejectOutOfRangePercentage()
    {
        var validator = new ReadjustContractRequestValidator();

        Assert.False(validator.Validate(new ReadjustContractRequest(-100m)).IsValid);
        Assert.False(validator.Validate(new ReadjustContractRequest(200.01m)).IsValid);
        Assert.True(validator.Validate(new ReadjustContractRequest(5.25m)).IsValid);
    }

    [Fact]
    public void RequestPhotoUploadUrlValidator_ShouldEnforceRoomAssociationAndLimits()
    {
        var validator = new RequestPhotoUploadUrlRequestValidator();

        // Room photo without roomId fails
        var missingRoom = new RequestPhotoUploadUrlRequest(null, "image/jpeg", 1024, IsComplementary: false);
        Assert.False(validator.Validate(missingRoom).IsValid);

        // Complementary photo with roomId fails
        var complementaryWithRoom = new RequestPhotoUploadUrlRequest(Guid.NewGuid(), "image/jpeg", 1024, IsComplementary: true);
        Assert.False(validator.Validate(complementaryWithRoom).IsValid);

        // Oversized (> 3MB) fails
        var oversized = new RequestPhotoUploadUrlRequest(Guid.NewGuid(), "image/webp", 3L * 1024 * 1024 + 1, IsComplementary: false);
        Assert.False(validator.Validate(oversized).IsValid);

        // Invalid content type fails
        var invalidMime = new RequestPhotoUploadUrlRequest(Guid.NewGuid(), "image/gif", 1024, IsComplementary: false);
        Assert.False(validator.Validate(invalidMime).IsValid);

        // Valid room photo passes
        var validRoom = new RequestPhotoUploadUrlRequest(Guid.NewGuid(), "image/png", 2048, IsComplementary: false);
        Assert.True(validator.Validate(validRoom).IsValid);

        // Valid complementary photo passes
        var validComp = new RequestPhotoUploadUrlRequest(null, "image/webp", 2048, IsComplementary: true);
        Assert.True(validator.Validate(validComp).IsValid);
    }

    [Fact]
    public void RequestPdfUploadUrlValidator_ShouldEnforce25MbLimit()
    {
        var validator = new RequestPdfUploadUrlRequestValidator();

        Assert.False(validator.Validate(new RequestPdfUploadUrlRequest(0)).IsValid);
        Assert.False(validator.Validate(new RequestPdfUploadUrlRequest(25L * 1024 * 1024 + 1)).IsValid);
        Assert.True(validator.Validate(new RequestPdfUploadUrlRequest(25L * 1024 * 1024)).IsValid);
    }
}
