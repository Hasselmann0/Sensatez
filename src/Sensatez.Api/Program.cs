using System.Data.Common;
using System.Security.Claims;
using System.Text;
using System.Threading.RateLimiting;
using FluentValidation;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.HttpOverrides;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.EntityFrameworkCore.Storage;
using Scalar.AspNetCore;
using Sensatez.Api.Middlewares;
using Sensatez.Api.Security;
using Sensatez.Application.AI;
using Sensatez.Application.Exceptions;
using Sensatez.Application.Repository;
using Sensatez.Application.Security;
using Sensatez.Application.Services;
using Sensatez.Application.Storage;
using Sensatez.Domain.Entities;
using Sensatez.Infra.AI;
using Sensatez.Infra.Data;
using Sensatez.Infra.Repository;
using Sensatez.Infra.Security;
using Sensatez.Infra.Storage;
using TursoSqliteConnection = Turso.Data.Sqlite.SqliteConnection;

var builder = WebApplication.CreateBuilder(args);
builder.Configuration.AddJsonFile("appsettings.Local.json", optional: true, reloadOnChange: true);

builder.WebHost.ConfigureKestrel(options =>
{
    options.Limits.MaxRequestBodySize = 2 * 1024 * 1024;
});

const string legacyMvpJwtSecretKey = "Sensatez-MVP-SuperSecretKey-2026-Minimum32Bytes!";
if (!builder.Environment.IsDevelopment())
{
    var jwtSecretKey = builder.Configuration["Jwt:SecretKey"];
    if (string.IsNullOrWhiteSpace(jwtSecretKey) ||
        Encoding.UTF8.GetByteCount(jwtSecretKey) < 32 ||
        string.Equals(jwtSecretKey.Trim(), legacyMvpJwtSecretKey, StringComparison.Ordinal))
    {
        throw new InvalidOperationException(
            "Configuração inválida em produção: 'Jwt:SecretKey' é obrigatória, deve conter no mínimo 32 bytes (UTF-8) e não pode utilizar o segredo legado de MVP.");
    }
}

// Add services to the container.
var tursoUrl = builder.Configuration["TURSO_DATABASE_URL"]
    ?? builder.Configuration["Turso:DatabaseUrl"];
var tursoToken = builder.Configuration["TURSO_AUTH_TOKEN"]
    ?? builder.Configuration["Turso:AuthToken"];

var connectionString = !string.IsNullOrWhiteSpace(tursoUrl)
    ? $"Data Source={tursoUrl};{(string.IsNullOrWhiteSpace(tursoToken) ? string.Empty : $"Auth Token={tursoToken};")}"
    : builder.Configuration.GetConnectionString("DefaultConnection") ?? "Data Source=sensatez.db";

builder.Services.AddScoped<DbConnection>(_ => new TursoSqliteConnection(connectionString));
builder.Services.AddDbContext<SensatezDbContext>((sp, options) =>
    options.UseSqlite(
        sp.GetRequiredService<DbConnection>(),
        sqlite => sqlite.MigrationsAssembly("Sensatez.Infra"))
           .ReplaceService<IRelationalDatabaseCreator, TursoSqliteDatabaseCreator>()
           .ReplaceService<IHistoryRepository, TursoSqliteHistoryRepository>());

var allowedOrigins = builder.Configuration.GetSection("Cors:AllowedOrigins").Get<string[]>() ?? [];

builder.Services.AddCors(options =>
{
    options.AddPolicy("SensatezCorsPolicy", policy =>
    {
        if (builder.Environment.IsDevelopment() && allowedOrigins.Length == 0)
        {
            policy.AllowAnyOrigin()
                  .AllowAnyMethod()
                  .AllowAnyHeader();
        }
        else
        {
            policy.WithOrigins(allowedOrigins)
                  .AllowAnyMethod()
                  .AllowAnyHeader();
        }
    });
});

builder.Services.Configure<ForwardedHeadersOptions>(options =>
{
    options.ForwardedHeaders = ForwardedHeaders.XForwardedFor | ForwardedHeaders.XForwardedProto;
    options.KnownIPNetworks.Clear();
    options.KnownProxies.Clear();
});

builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;

    options.AddPolicy("login", httpContext =>
        RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 5,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            }));

    options.AddPolicy("ai-vision", httpContext =>
    {
        var userId = httpContext.User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? httpContext.User.FindFirstValue("sub");
        var partitionKey = !string.IsNullOrWhiteSpace(userId)
            ? $"user:{userId}"
            : $"ip:{httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown"}";

        return RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: partitionKey,
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 10,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            });
    });

    options.AddPolicy("ai-job-poll", httpContext =>
    {
        var userId = httpContext.User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? httpContext.User.FindFirstValue("sub");
        var partitionKey = !string.IsNullOrWhiteSpace(userId)
            ? $"user:{userId}"
            : $"ip:{httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown"}";

        return RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: partitionKey,
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 60,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            });
    });

    options.AddPolicy("storage-upload", httpContext =>
    {
        var userId = httpContext.User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? httpContext.User.FindFirstValue("sub");
        var partitionKey = !string.IsNullOrWhiteSpace(userId)
            ? $"user:{userId}"
            : $"ip:{httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown"}";

        return RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: partitionKey,
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 60,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            });
    });

    options.AddPolicy("storage-confirm", httpContext =>
    {
        var userId = httpContext.User.FindFirstValue(ClaimTypes.NameIdentifier)
            ?? httpContext.User.FindFirstValue("sub");
        var partitionKey = !string.IsNullOrWhiteSpace(userId)
            ? $"user:{userId}"
            : $"ip:{httpContext.Connection.RemoteIpAddress?.ToString() ?? "unknown"}";

        return RateLimitPartition.GetFixedWindowLimiter(
            partitionKey: partitionKey,
            factory: _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 120,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0
            });
    });
});

builder.Services.AddAuthentication("Bearer")
    .AddScheme<AuthenticationSchemeOptions, JwtBearerAuthenticationHandler>("Bearer", null);

builder.Services.AddAuthorization(options =>
{
    options.FallbackPolicy = new AuthorizationPolicyBuilder()
        .RequireAuthenticatedUser()
        .Build();
});

builder.Services.AddControllers();

builder.Services.Configure<R2StorageOptions>(builder.Configuration.GetSection(R2StorageOptions.SectionName));
builder.Services.AddSingleton<IStorageService, R2StorageService>();

builder.Services.Configure<GeminiOptions>(options =>
{
    var aiSection = builder.Configuration.GetSection(GeminiOptions.SectionName);
    aiSection.Bind(options);

    if (string.IsNullOrWhiteSpace(options.ApiKey))
    {
        options.ApiKey = aiSection["GeminiApiKey"] ?? string.Empty;
    }
});

builder.Services.AddHttpClient<IInspectionAiService, GeminiInspectionAiService>(client =>
{
    client.BaseAddress = new Uri("https://generativelanguage.googleapis.com/");
    client.Timeout = Timeout.InfiniteTimeSpan;
});

builder.Services.AddSingleton<InMemoryInspectionAiJobService>();
builder.Services.AddSingleton<IInspectionAiJobService>(sp =>
    sp.GetRequiredService<InMemoryInspectionAiJobService>());
builder.Services.AddHostedService<InspectionAiJobWorker>();

// Register Repositories and Services (Scoped) here:
builder.Services.AddScoped<IOwnerRepository, OwnerRepository>();
builder.Services.AddScoped<IOwnerService, OwnerService>();
builder.Services.AddScoped<ITenantRepository, TenantRepository>();
builder.Services.AddScoped<ITenantService, TenantService>();
builder.Services.AddScoped<IPropertyRepository, PropertyRepository>();
builder.Services.AddScoped<IPropertyService, PropertyService>();
builder.Services.AddScoped<ILeaseContractRepository, LeaseContractRepository>();
builder.Services.AddScoped<IRentChargeRepository, RentChargeRepository>();
builder.Services.AddScoped<ILeaseContractService, LeaseContractService>();
builder.Services.AddScoped<IRentChargeService, RentChargeService>();
builder.Services.AddScoped<IInspectionRepository, InspectionRepository>();
builder.Services.AddScoped<IInspectionService, InspectionService>();
builder.Services.AddScoped<IDashboardService, DashboardService>();
builder.Services.AddScoped<IUserRepository, UserRepository>();
builder.Services.AddScoped<IPasswordHasher, BCryptPasswordHasher>();
builder.Services.AddSingleton<IJwtTokenService, JwtTokenService>();
builder.Services.AddScoped<IAuthService, AuthService>();

builder.Services.AddValidatorsFromAssemblyContaining<NotFoundException>();

// Learn more about configuring OpenAPI at https://aka.ms/aspnet/openapi
builder.Services.AddOpenApi();

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    var dbContext = scope.ServiceProvider.GetRequiredService<SensatezDbContext>();
    var passwordHasher = scope.ServiceProvider.GetRequiredService<IPasswordHasher>();
    await DatabaseSeeder.SeedAsync(dbContext, passwordHasher, builder.Configuration, app.Environment.IsDevelopment());
}

if (args.Contains("--seed-only", StringComparer.OrdinalIgnoreCase))
{
    return;
}

// Configure the HTTP request pipeline.
app.UseForwardedHeaders();

app.Use(async (context, next) =>
{
    context.Response.OnStarting(() =>
    {
        var headers = context.Response.Headers;
        headers.TryAdd("X-Content-Type-Options", "nosniff");
        headers.TryAdd("X-Frame-Options", "DENY");
        headers.TryAdd("Referrer-Policy", "no-referrer");
        return Task.CompletedTask;
    });

    await next();
});

app.UseMiddleware<ExceptionHandlingMiddleware>();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi().AllowAnonymous();
    app.MapScalarApiReference().AllowAnonymous();
}
else
{
    app.UseHsts();
}

app.UseHttpsRedirection();

app.UseCors("SensatezCorsPolicy");

app.UseAuthentication();
app.UseAuthorization();

app.UseRateLimiter();

app.MapControllers();

app.MapGet("/health", () => Results.Ok(new { status = "healthy", timestamp = DateTime.UtcNow }))
   .AllowAnonymous();

app.Run();

public partial class Program;
