using NSubstitute;
using Sensatez.Application.DTOs.Requests;
using Sensatez.Application.Exceptions;
using Sensatez.Application.Repository;
using Sensatez.Application.Security;
using Sensatez.Application.Services;
using Sensatez.Application.Validators;
using Sensatez.Domain.Enums;

namespace Sensatez.UnitTests.Services;

public class CoreServicesTests
{
    [Fact]
    public async Task AuthService_LoginAsync_WithInvalidPasswordOrInactiveUser_ShouldThrowUnauthorized()
    {
        var userRepo = Substitute.For<IUserRepository>();
        var hasher = Substitute.For<IPasswordHasher>();
        var jwt = Substitute.For<IJwtTokenService>();
        var sut = new AuthService(userRepo, hasher, jwt, new LoginRequestValidator());

        var inactiveUser = TestDataBuilder.CreateUser(isActive: false);
        userRepo.GetByEmailAsync(inactiveUser.Email).Returns(inactiveUser);
        hasher.Verify("Secret123!", inactiveUser.PasswordHash).Returns(true);

        await Assert.ThrowsAsync<UnauthorizedAccessException>(
            () => sut.LoginAsync(new LoginRequest(inactiveUser.Email, "Secret123!")));
    }

    [Fact]
    public async Task OwnerService_DeactivateAsync_WhenOwnerHasActiveProperties_ShouldThrowBusinessRuleException()
    {
        var ownerRepo = Substitute.For<IOwnerRepository>();
        var sut = new OwnerService(ownerRepo, new CreateOwnerRequestValidator(), new UpdateOwnerRequestValidator());

        var owner = TestDataBuilder.CreateOwner();
        ownerRepo.GetByIdForUpdateAsync(owner.Id).Returns(owner);
        ownerRepo.HasActivePropertiesOrContractsAsync(owner.Id).Returns(true);

        await Assert.ThrowsAsync<BusinessRuleException>(() => sut.DeactivateAsync(owner.Id));
        Assert.True(owner.IsActive);
    }

    [Fact]
    public async Task TenantService_CreateAsync_WithDuplicateDocument_ShouldThrowBusinessRuleException()
    {
        var tenantRepo = Substitute.For<ITenantRepository>();
        var sut = new TenantService(tenantRepo, new CreateTenantRequestValidator(), new UpdateTenantRequestValidator());

        tenantRepo.ExistsByDocumentAsync("52998224725").Returns(true);

        var request = new CreateTenantRequest("Maria Silva", "52998224725", "maria@test.com", "11999999999");

        await Assert.ThrowsAsync<BusinessRuleException>(() => sut.CreateAsync(request));
    }

    [Fact]
    public async Task PropertyService_UpdateStatusAsync_ShouldBlockManualRentedTransitions()
    {
        var propertyRepo = Substitute.For<IPropertyRepository>();
        var ownerRepo = Substitute.For<IOwnerRepository>();
        var sut = new PropertyService(
            propertyRepo,
            ownerRepo,
            new CreatePropertyRequestValidator(),
            new UpdatePropertyRequestValidator());

        var available = TestDataBuilder.CreateProperty(status: PropertyStatus.Available);
        propertyRepo.GetByIdForUpdateAsync(available.Id).Returns(available);

        await Assert.ThrowsAsync<BusinessRuleException>(
            () => sut.UpdateStatusAsync(available.Id, new UpdatePropertyStatusRequest(PropertyStatus.Rented)));

        var rented = TestDataBuilder.CreateProperty(status: PropertyStatus.Rented);
        propertyRepo.GetByIdForUpdateAsync(rented.Id).Returns(rented);

        await Assert.ThrowsAsync<BusinessRuleException>(
            () => sut.UpdateStatusAsync(rented.Id, new UpdatePropertyStatusRequest(PropertyStatus.Available)));
    }
}
