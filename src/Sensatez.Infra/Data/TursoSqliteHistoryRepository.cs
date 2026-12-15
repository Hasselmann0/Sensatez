using System.Data;
using System.Globalization;
using Microsoft.EntityFrameworkCore.Migrations;
using Microsoft.EntityFrameworkCore.Sqlite.Migrations.Internal;

namespace Sensatez.Infra.Data;

/// <summary>
/// Adapta <see cref="SqliteHistoryRepository"/> para o provider <c>Turso.Data.Sqlite</c>,
/// garantindo detecção confiável da tabela <c>__EFMigrationsHistory</c> tanto em arquivo local
/// quanto em instâncias remotas do Turso/libSQL.
/// </summary>
#pragma warning disable EF1001 // Internal EF Core API usage.
public sealed class TursoSqliteHistoryRepository : SqliteHistoryRepository
{
    public TursoSqliteHistoryRepository(HistoryRepositoryDependencies dependencies)
        : base(dependencies)
    {
    }

    public override bool Exists()
    {
        var openedHere = false;
        try
        {
            if (Dependencies.Connection.DbConnection.State != ConnectionState.Open)
            {
                Dependencies.Connection.Open();
                openedHere = true;
            }

            using var command = Dependencies.Connection.DbConnection.CreateCommand();
            command.CommandText = $"SELECT 1 FROM \"{TableName}\" LIMIT 1;";
            using var reader = command.ExecuteReader();
            return true;
        }
        catch
        {
            return false;
        }
        finally
        {
            if (openedHere)
            {
                Dependencies.Connection.Close();
            }
        }
    }

    public override async Task<bool> ExistsAsync(CancellationToken cancellationToken = default)
    {
        var openedHere = false;
        try
        {
            if (Dependencies.Connection.DbConnection.State != ConnectionState.Open)
            {
                await Dependencies.Connection.OpenAsync(cancellationToken);
                openedHere = true;
            }

            using var command = Dependencies.Connection.DbConnection.CreateCommand();
            command.CommandText = $"SELECT 1 FROM \"{TableName}\" LIMIT 1;";
            using var reader = await command.ExecuteReaderAsync(cancellationToken);
            return true;
        }
        catch
        {
            return false;
        }
        finally
        {
            if (openedHere)
            {
                await Dependencies.Connection.CloseAsync();
            }
        }
    }

    protected override bool InterpretExistsResult(object? value) => value switch
    {
        null or DBNull => false,
        bool b => b,
        sbyte or byte or short or ushort or int or uint or long or ulong => Convert.ToInt64(value, CultureInfo.InvariantCulture) != 0,
        string s when long.TryParse(s, NumberStyles.Integer, CultureInfo.InvariantCulture, out var parsed) => parsed != 0,
        _ => base.InterpretExistsResult(value)
    };
}
#pragma warning restore EF1001
