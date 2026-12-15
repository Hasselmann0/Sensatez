namespace Sensatez.Application.Storage;

public sealed record StorageObjectMetadata(long ContentLength, string? ContentType);

public interface IStorageService
{
    bool IsConfigured { get; }
    string GenerateUploadUrl(string objectKey, string contentType, long contentLength, TimeSpan expiry);
    string GenerateReadUrl(
        string objectKey,
        TimeSpan expiry,
        string? responseContentType = null,
        string? responseContentDisposition = null);
    Task<bool> ExistsAsync(string objectKey, CancellationToken ct = default);
    Task<StorageObjectMetadata?> GetMetadataAsync(string objectKey, CancellationToken ct = default);
    Task<byte[]> DownloadBytesAsync(string objectKey, long maxBytes = 5 * 1024 * 1024, CancellationToken ct = default);
    Task DeleteAsync(string objectKey, CancellationToken ct = default);
}
