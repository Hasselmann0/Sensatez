using System.Text.Json;
using FluentValidation;
using FluentValidation.Results;
using Microsoft.AspNetCore.Http;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Logging.Abstractions;
using Sensatez.Api.Middlewares;
using Sensatez.Application.Exceptions;

namespace Sensatez.UnitTests.Api;

public class ExceptionHandlingMiddlewareTests
{
    private static async Task<(int StatusCode, string ContentType, JsonDocument Body)> InvokeWithExceptionAsync(Exception ex)
    {
        var middleware = new ExceptionHandlingMiddleware(
            _ => throw ex,
            NullLogger<ExceptionHandlingMiddleware>.Instance);

        var context = new DefaultHttpContext();
        context.Request.Path = "/api/test";
        context.Response.Body = new MemoryStream();

        await middleware.InvokeAsync(context);

        context.Response.Body.Position = 0;
        var doc = await JsonDocument.ParseAsync(context.Response.Body);
        return (context.Response.StatusCode, context.Response.ContentType ?? string.Empty, doc);
    }

    [Fact]
    public async Task InvokeAsync_OnValidationException_ShouldReturn400WithFieldErrors()
    {
        var ex = new ValidationException([new ValidationFailure("RentAmount", "Valor inválido")]);
        var (status, contentType, body) = await InvokeWithExceptionAsync(ex);

        Assert.Equal(StatusCodes.Status400BadRequest, status);
        Assert.StartsWith("application/problem+json", contentType);
        Assert.True(body.RootElement.TryGetProperty("errors", out var errors));
        Assert.Equal(1, errors.GetArrayLength());
    }

    [Fact]
    public async Task InvokeAsync_OnNotFoundException_ShouldReturn404()
    {
        var (status, _, body) = await InvokeWithExceptionAsync(new NotFoundException("Não encontrado"));

        Assert.Equal(StatusCodes.Status404NotFound, status);
        Assert.Equal("Não encontrado", body.RootElement.GetProperty("detail").GetString());
    }

    [Fact]
    public async Task InvokeAsync_OnBusinessRuleException_ShouldReturn409()
    {
        var (status, _, body) = await InvokeWithExceptionAsync(new BusinessRuleException("Regra violada"));

        Assert.Equal(StatusCodes.Status409Conflict, status);
        Assert.Equal("Regra violada", body.RootElement.GetProperty("detail").GetString());
    }

    [Fact]
    public async Task InvokeAsync_OnDbUpdateException_ShouldReturn409WithSafeGenericMessage()
    {
        var (status, _, body) = await InvokeWithExceptionAsync(new DbUpdateException("SQLITE_CONSTRAINT secret details"));

        Assert.Equal(StatusCodes.Status409Conflict, status);
        Assert.DoesNotContain("SQLITE_CONSTRAINT", body.RootElement.GetProperty("detail").GetString());
    }

    [Fact]
    public async Task InvokeAsync_OnExternalServiceUnavailableException_ShouldReturn503()
    {
        var (status, _, _) = await InvokeWithExceptionAsync(new ExternalServiceUnavailableException("IA fora"));

        Assert.Equal(StatusCodes.Status503ServiceUnavailable, status);
    }

    [Fact]
    public async Task InvokeAsync_OnUnhandledException_ShouldReturn500WithoutLeakingInternalMessage()
    {
        var (status, _, body) = await InvokeWithExceptionAsync(new InvalidOperationException("Sensitive connection string"));

        Assert.Equal(StatusCodes.Status500InternalServerError, status);
        Assert.False(body.RootElement.TryGetProperty("detail", out var detail) && detail.ValueKind == JsonValueKind.String);
    }
}
