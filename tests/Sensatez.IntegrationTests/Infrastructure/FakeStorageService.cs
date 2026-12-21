using System.Collections.Concurrent;
using Sensatez.Application.Storage;

namespace Sensatez.IntegrationTests.Infrastructure;

public sealed class FakeStorageService : IStorageService
{
    private readonly ConcurrentDictionary<string, StorageObjectMetadata> _objects = new(StringComparer.Ordinal);

    public bool IsConfigured { get; set; } = true;

    public void SeedObject(string objectKey, long contentLength, string contentType)
    {
        _objects[objectKey] = new StorageObjectMetadata(contentLength, contentType);
    }

    public bool ContainsObject(string objectKey) => _objects.ContainsKey(objectKey);

    public string GenerateUploadUrl(string objectKey, string contentType, long contentLength, TimeSpan expiry) =>
        $"https://fake-r2.local/upload/{Uri.EscapeDataString(objectKey)}";

    public string GenerateReadUrl(
        string objectKey,
        TimeSpan expiry,
        string? responseContentType = null,
        string? responseContentDisposition = null) =>
        $"https://fake-r2.local/read/{Uri.EscapeDataString(objectKey)}";

    public Task<bool> ExistsAsync(string objectKey, CancellationToken ct = default) =>
        Task.FromResult(_objects.ContainsKey(objectKey));

    public Task<StorageObjectMetadata?> GetMetadataAsync(string objectKey, CancellationToken ct = default) =>
        Task.FromResult(_objects.TryGetValue(objectKey, out var meta) ? meta : null);

    public Task<byte[]> DownloadBytesAsync(string objectKey, long maxBytes = 5 * 1024 * 1024, CancellationToken ct = default) =>
        Task.FromResult(Array.Empty<byte>());

    public Task DeleteAsync(string objectKey, CancellationToken ct = default)
    {
        _objects.TryRemove(objectKey, out _);
        return Task.CompletedTask;
    }
}
