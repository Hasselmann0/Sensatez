using System.Security.Claims;
using Microsoft.Extensions.Configuration;
using Sensatez.Infra.Security;

namespace Sensatez.UnitTests.Security;

public class JwtTokenServiceTests
{
    private static IConfiguration BuildConfig(
        string secret = "Test-Super-Secret-Key-With-More-Than-32-Bytes!!",
        string issuer = "Sensatez.Api",
        string audience = "Sensatez.Client",
        string expirationHours = "12") =>
        new ConfigurationBuilder()
            .AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:SecretKey"] = secret,
                ["Jwt:Issuer"] = issuer,
                ["Jwt:Audience"] = audience,
                ["Jwt:ExpirationHours"] = expirationHours
            })
            .Build();

    [Fact]
    public void GenerateAndValidateToken_WithValidUser_ShouldRoundTripClaims()
    {
        var sut = new JwtTokenService(BuildConfig());
        var user = TestDataBuilder.CreateUser();

        var (token, expiresAt) = sut.GenerateToken(user);
        var principal = sut.ValidateToken(token);

        Assert.True(expiresAt > DateTime.UtcNow.AddHours(11));
        Assert.NotNull(principal);
        Assert.Equal(user.Id.ToString(), principal!.FindFirstValue(ClaimTypes.NameIdentifier));
        Assert.Equal(user.Email, principal.FindFirstValue(ClaimTypes.Email));
        Assert.Equal(user.FullName, principal.FindFirstValue(ClaimTypes.Name));
    }

    [Fact]
    public void ValidateToken_WhenSignatureIsTampered_ShouldReturnNull()
    {
        var sut = new JwtTokenService(BuildConfig());
        var (token, _) = sut.GenerateToken(TestDataBuilder.CreateUser());
        var tampered = token[..^2] + (token.EndsWith("AA") ? "BB" : "AA");

        Assert.Null(sut.ValidateToken(tampered));
    }

    [Fact]
    public void ValidateToken_WhenExpired_ShouldReturnNull()
    {
        var sut = new JwtTokenService(BuildConfig(expirationHours: "-1"));
        var (token, _) = sut.GenerateToken(TestDataBuilder.CreateUser());

        Assert.Null(sut.ValidateToken(token));
    }

    [Fact]
    public void ValidateToken_WithWrongAudience_ShouldReturnNull()
    {
        var issuerService = new JwtTokenService(BuildConfig(audience: "Other.Audience"));
        var validatorService = new JwtTokenService(BuildConfig(audience: "Sensatez.Client"));
        var (token, _) = issuerService.GenerateToken(TestDataBuilder.CreateUser());

        Assert.Null(validatorService.ValidateToken(token));
    }

    [Fact]
    public void GenerateToken_WhenSecretIsShorterThan32Bytes_ShouldThrowInvalidOperationException()
    {
        var sut = new JwtTokenService(BuildConfig(secret: "too-short-secret"));

        Assert.Throws<InvalidOperationException>(() => sut.GenerateToken(TestDataBuilder.CreateUser()));
    }
}
