using System.Globalization;
using System.Net;
using Amazon.Runtime;
using Amazon.S3;
using Amazon.S3.Model;
using Microsoft.Extensions.Options;
using Sensatez.Application.Exceptions;
using Sensatez.Application.Storage;

namespace Sensatez.Infra.Storage;

public sealed class R2StorageService : IStorageService, IDisposable
{
    private const string AllowedKeyPrefix = "inspections/";
    private const int DownloadChunkSizeBytes = 81920;

    private readonly R2StorageOptions _options;
    private readonly Lazy<AmazonS3Client>? _s3Client;
    private bool _disposed;

    public R2StorageService(IOptions<R2StorageOptions> options)
    {
        ArgumentNullException.ThrowIfNull(options);
        _options = options.Value ?? new R2StorageOptions();

        if (_options.IsConfigured)
        {
            _s3Client = new Lazy<AmazonS3Client>(CreateClient, LazyThreadSafetyMode.ExecutionAndPublication);
        }
    }

    public bool IsConfigured => _options.IsConfigured;

    public string GenerateUploadUrl(string objectKey, string contentType, long contentLength, TimeSpan expiry)
    {
        ValidateObjectKey(objectKey);

        if (string.IsNullOrWhiteSpace(contentType))
        {
            throw new BusinessRuleException("O Content-Type é obrigatório para gerar a URL de upload.");
        }

        if (contentLength <= 0)
        {
            throw new ArgumentOutOfRangeException(nameof(contentLength), "O tamanho do arquivo deve ser maior que zero.");
        }

        if (expiry <= TimeSpan.Zero)
        {
            throw new ArgumentOutOfRangeException(nameof(expiry), "O tempo de expiração deve ser maior que zero.");
        }

        var client = GetClient();
        var request = new GetPreSignedUrlRequest
        {
            BucketName = _options.BucketName,
            Key = objectKey,
            Verb = HttpVerb.PUT,
            ContentType = contentType,
            Expires = DateTime.UtcNow.Add(expiry),
            Protocol = ResolveProtocol()
        };
        request.Headers["Content-Length"] = contentLength.ToString(CultureInfo.InvariantCulture);

        return client.GetPreSignedURL(request);
    }

    public string GenerateReadUrl(
        string objectKey,
        TimeSpan expiry,
        string? responseContentType = null,
        string? responseContentDisposition = null)
    {
        ValidateObjectKey(objectKey);

        if (expiry <= TimeSpan.Zero)
        {
            throw new ArgumentOutOfRangeException(nameof(expiry), "O tempo de expiração deve ser maior que zero.");
        }

        var client = GetClient();
        var request = new GetPreSignedUrlRequest
        {
            BucketName = _options.BucketName,
            Key = objectKey,
            Verb = HttpVerb.GET,
            Expires = DateTime.UtcNow.Add(expiry),
            Protocol = ResolveProtocol()
        };

        if (!string.IsNullOrWhiteSpace(responseContentType))
        {
            request.ResponseHeaderOverrides.ContentType = responseContentType.Trim();
        }

        if (!string.IsNullOrWhiteSpace(responseContentDisposition))
        {
            request.ResponseHeaderOverrides.ContentDisposition = responseContentDisposition.Trim();
        }

        return client.GetPreSignedURL(request);
    }

    public async Task<bool> ExistsAsync(string objectKey, CancellationToken ct = default)
    {
        return await GetMetadataAsync(objectKey, ct) is not null;
    }

    public async Task<StorageObjectMetadata?> GetMetadataAsync(string objectKey, CancellationToken ct = default)
    {
        ValidateObjectKey(objectKey);

        var client = GetClient();
        try
        {
            var response = await client.GetObjectMetadataAsync(new GetObjectMetadataRequest
            {
                BucketName = _options.BucketName,
                Key = objectKey
            }, ct);

            return new StorageObjectMetadata(response.ContentLength, response.Headers.ContentType);
        }
        catch (AmazonS3Exception ex) when (ex.StatusCode == HttpStatusCode.NotFound)
        {
            return null;
        }
    }

    public async Task<byte[]> DownloadBytesAsync(string objectKey, long maxBytes = 5 * 1024 * 1024, CancellationToken ct = default)
    {
        ValidateObjectKey(objectKey);

        if (maxBytes <= 0)
        {
            throw new ArgumentOutOfRangeException(nameof(maxBytes), "O limite máximo de bytes deve ser maior que zero.");
        }

        var client = GetClient();
        using var response = await client.GetObjectAsync(new GetObjectRequest
        {
            BucketName = _options.BucketName,
            Key = objectKey
        }, ct);

        if (response.ContentLength > maxBytes)
        {
            throw new BusinessRuleException($"O arquivo excede o tamanho máximo permitido de {maxBytes} bytes.");
        }

        using var memoryStream = new MemoryStream();
        var buffer = new byte[DownloadChunkSizeBytes];
        long totalRead = 0;

        while (true)
        {
            var bytesRead = await response.ResponseStream.ReadAsync(buffer, ct);
            if (bytesRead == 0)
            {
                break;
            }

            totalRead += bytesRead;
            if (totalRead > maxBytes)
            {
                throw new BusinessRuleException($"O arquivo excede o tamanho máximo permitido de {maxBytes} bytes.");
            }

            memoryStream.Write(buffer, 0, bytesRead);
        }

        return memoryStream.ToArray();
    }

    public async Task DeleteAsync(string objectKey, CancellationToken ct = default)
    {
        ValidateObjectKey(objectKey);

        var client = GetClient();
        try
        {
            await client.DeleteObjectAsync(new DeleteObjectRequest
            {
                BucketName = _options.BucketName,
                Key = objectKey
            }, ct);
        }
        catch (AmazonS3Exception ex) when (ex.StatusCode == HttpStatusCode.NotFound)
        {
            // Operação idempotente: ignora se o objeto já não existir.
        }
    }

    public void Dispose()
    {
        if (_disposed)
        {
            return;
        }

        if (_s3Client is { IsValueCreated: true })
        {
            _s3Client.Value.Dispose();
        }

        _disposed = true;
    }

    private AmazonS3Client GetClient()
    {
        ObjectDisposedException.ThrowIf(_disposed, this);

        if (!_options.IsConfigured || _s3Client is null)
        {
            throw new InvalidOperationException(
                "Cloudflare R2 storage is not configured. Set Storage__Endpoint, Storage__BucketName, Storage__AccessKeyId and Storage__SecretAccessKey.");
        }

        return _s3Client.Value;
    }

    private AmazonS3Client CreateClient()
    {
        var credentials = new BasicAWSCredentials(_options.AccessKeyId, _options.SecretAccessKey);
        var config = new AmazonS3Config
        {
            ServiceURL = _options.Endpoint,
            ForcePathStyle = true,
            AuthenticationRegion = string.IsNullOrWhiteSpace(_options.Region) ? "auto" : _options.Region,
            RequestChecksumCalculation = RequestChecksumCalculation.WHEN_REQUIRED,
            ResponseChecksumValidation = ResponseChecksumValidation.WHEN_REQUIRED
        };

        return new AmazonS3Client(credentials, config);
    }

    private Protocol ResolveProtocol()
    {
        return _options.Endpoint.StartsWith("http://", StringComparison.OrdinalIgnoreCase)
            ? Protocol.HTTP
            : Protocol.HTTPS;
    }

    private static void ValidateObjectKey(string objectKey)
    {
        if (string.IsNullOrWhiteSpace(objectKey))
        {
            throw new BusinessRuleException("A chave do objeto de armazenamento não pode ser vazia.");
        }

        if (objectKey.StartsWith('/') ||
            objectKey.EndsWith('/') ||
            objectKey.Contains('\\') ||
            objectKey.Contains("..", StringComparison.Ordinal) ||
            objectKey.Contains("//", StringComparison.Ordinal) ||
            objectKey.Any(char.IsControl))
        {
            throw new BusinessRuleException("A chave do objeto de armazenamento contém caracteres ou segmentos inválidos.");
        }

        if (!objectKey.StartsWith(AllowedKeyPrefix, StringComparison.Ordinal) ||
            objectKey.Length <= AllowedKeyPrefix.Length)
        {
            throw new BusinessRuleException($"A chave do objeto de armazenamento deve iniciar com '{AllowedKeyPrefix}'.");
        }
    }
}
