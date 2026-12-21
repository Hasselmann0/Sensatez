using System.Net;
using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text.Json;
using Sensatez.Application.DTOs.Requests;
using Sensatez.Application.DTOs.Responses;
using Sensatez.IntegrationTests.Infrastructure;

namespace Sensatez.IntegrationTests;

public class AuthAndSecurityIntegrationTests : IDisposable
{
    private readonly SensatezWebApplicationFactory _factory = new();

    [Fact]
    public async Task HealthEndpoint_ShouldAllowAnonymousAndIncludeSecurityHeaders()
    {
        var client = _factory.CreateClient();

        var response = await client.GetAsync("/health");

        Assert.Equal(HttpStatusCode.OK, response.StatusCode);
        Assert.Equal("nosniff", response.Headers.GetValues("X-Content-Type-Options").Single());
        Assert.Equal("DENY", response.Headers.GetValues("X-Frame-Options").Single());
        Assert.Equal("no-referrer", response.Headers.GetValues("Referrer-Policy").Single());
    }

    [Fact]
    public async Task ProtectedEndpoints_WithoutOrWithInvalidToken_ShouldReturn401()
    {
        var client = _factory.CreateClient();

        var noAuth = await client.GetAsync("/api/owners");
        Assert.Equal(HttpStatusCode.Unauthorized, noAuth.StatusCode);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", "invalid.jwt.token");
        var badAuth = await client.GetAsync("/api/inspections");
        Assert.Equal(HttpStatusCode.Unauthorized, badAuth.StatusCode);
    }

    [Fact]
    public async Task Login_WithValidAndInvalidCredentials_ShouldEnforceAuthAndReturnProblemDetails()
    {
        var client = _factory.CreateClient();

        var badLogin = await client.PostAsJsonAsync(
            "/api/auth/login",
            new LoginRequest(SensatezWebApplicationFactory.TestAdminEmail, "WrongPassword!"));

        Assert.Equal(HttpStatusCode.Unauthorized, badLogin.StatusCode);
        Assert.Equal("application/problem+json", badLogin.Content.Headers.ContentType?.MediaType);

        var okLogin = await client.PostAsJsonAsync(
            "/api/auth/login",
            new LoginRequest(
                SensatezWebApplicationFactory.TestAdminEmail,
                SensatezWebApplicationFactory.TestAdminPassword));

        Assert.Equal(HttpStatusCode.OK, okLogin.StatusCode);
        var loginPayload = await okLogin.Content.ReadFromJsonAsync<LoginResponse>();
        Assert.NotNull(loginPayload);
        Assert.False(string.IsNullOrWhiteSpace(loginPayload!.Token));

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", loginPayload.Token);
        var ownersResponse = await client.GetAsync("/api/owners");
        Assert.Equal(HttpStatusCode.OK, ownersResponse.StatusCode);
    }

    [Fact]
    public async Task CreateOwner_WithInvalidCpf_ShouldReturn400ProblemDetailsWithValidationErrors()
    {
        var client = await _factory.CreateAuthenticatedClientAsync();

        var response = await client.PostAsJsonAsync(
            "/api/owners",
            new CreateOwnerRequest("Proprietário Inválido", "11111111111", "email@invalido", "11999999999"));

        Assert.Equal(HttpStatusCode.BadRequest, response.StatusCode);
        Assert.Equal("application/problem+json", response.Content.Headers.ContentType?.MediaType);

        using var doc = await JsonDocument.ParseAsync(await response.Content.ReadAsStreamAsync());
        Assert.True(doc.RootElement.TryGetProperty("errors", out var errors));
        Assert.True(errors.GetArrayLength() >= 1);
    }

    public void Dispose() => _factory.Dispose();
}
