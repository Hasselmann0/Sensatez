using System.Data.Common;
using System.Net.Http.Headers;
using Microsoft.AspNetCore.DataProtection;
using Microsoft.AspNetCore.Hosting;
using Microsoft.AspNetCore.Mvc.Testing;
using Microsoft.Data.Sqlite;
using Microsoft.EntityFrameworkCore;
using Microsoft.Extensions.Configuration;
using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.DependencyInjection.Extensions;
using Microsoft.Extensions.Logging;
using Sensatez.Application.Security;
using Sensatez.Application.Storage;
using Sensatez.Infra.Data;

namespace Sensatez.IntegrationTests.Infrastructure;

public sealed class SensatezWebApplicationFactory : WebApplicationFactory<Program>
{
    public const string TestAdminEmail = "admin@sensatez.test";
    public const string TestAdminPassword = "TestAdmin@2026!";

    private readonly SqliteConnection _connection;

    public FakeStorageService FakeStorage { get; } = new();

    public SensatezWebApplicationFactory()
    {
        _connection = new SqliteConnection("Data Source=:memory:");
        _connection.Open();
    }

    protected override void ConfigureWebHost(IWebHostBuilder builder)
    {
        builder.UseEnvironment("Testing");

        // UseSetting feeds host configuration BEFORE Program.cs validates builder.Configuration
        builder.UseSetting("Jwt:SecretKey", "IntegrationTest-SuperSecretKey-AtLeast32Bytes!!");
        builder.UseSetting("Jwt:Issuer", "Sensatez.Api");
        builder.UseSetting("Jwt:Audience", "Sensatez.Client");
        builder.UseSetting("Jwt:ExpirationHours", "2");
        builder.UseSetting("AdminSeed:FullName", "Admin Integracao");
        builder.UseSetting("AdminSeed:Email", TestAdminEmail);
        builder.UseSetting("AdminSeed:Password", TestAdminPassword);
        builder.UseSetting("SeedDemoData", "false");
        builder.UseSetting("TURSO_DATABASE_URL", "");
        builder.UseSetting("TURSO_AUTH_TOKEN", "");
        builder.UseSetting("Turso:DatabaseUrl", "");
        builder.UseSetting("Turso:AuthToken", "");
        builder.UseSetting("Cors:AllowedOrigins:0", "http://localhost:4200");

        builder.ConfigureAppConfiguration((_, configBuilder) =>
        {
            configBuilder.AddInMemoryCollection(new Dictionary<string, string?>
            {
                ["Jwt:SecretKey"] = "IntegrationTest-SuperSecretKey-AtLeast32Bytes!!",
                ["Jwt:Issuer"] = "Sensatez.Api",
                ["Jwt:Audience"] = "Sensatez.Client",
                ["Jwt:ExpirationHours"] = "2",
                ["AdminSeed:FullName"] = "Admin Integracao",
                ["AdminSeed:Email"] = TestAdminEmail,
                ["AdminSeed:Password"] = TestAdminPassword,
                ["SeedDemoData"] = "false",
                ["TURSO_DATABASE_URL"] = "",
                ["TURSO_AUTH_TOKEN"] = "",
                ["Turso:DatabaseUrl"] = "",
                ["Turso:AuthToken"] = "",
                ["Cors:AllowedOrigins:0"] = "http://localhost:4200"
            });
        });

        builder.ConfigureLogging(logging =>
        {
            logging.ClearProviders();
            logging.SetMinimumLevel(LogLevel.Warning);
        });

        builder.ConfigureServices(services =>
        {
            services.AddDataProtection().UseEphemeralDataProtectionProvider();
            services.RemoveAll<DbConnection>();
            services.RemoveAll<DbContextOptions<SensatezDbContext>>();
            services.RemoveAll<SensatezDbContext>();
            services.RemoveAll<IStorageService>();

            services.AddSingleton<DbConnection>(_connection);
            services.AddDbContext<SensatezDbContext>(options =>
                options.UseSqlite(
                    _connection,
                    sqlite => sqlite.MigrationsAssembly("Sensatez.Infra")));

            services.AddSingleton<IStorageService>(FakeStorage);
        });
    }

    public async Task<HttpClient> CreateAuthenticatedClientAsync()
    {
        var client = CreateClient();

        using var scope = Services.CreateScope();
        var db = scope.ServiceProvider.GetRequiredService<SensatezDbContext>();
        var jwt = scope.ServiceProvider.GetRequiredService<IJwtTokenService>();

        var admin = await db.Users.FirstAsync(u => u.Email == TestAdminEmail);
        var (token, _) = jwt.GenerateToken(admin);

        client.DefaultRequestHeaders.Authorization = new AuthenticationHeaderValue("Bearer", token);
        return client;
    }

    protected override void Dispose(bool disposing)
    {
        base.Dispose(disposing);
        if (disposing)
        {
            _connection.Dispose();
        }
    }
}
