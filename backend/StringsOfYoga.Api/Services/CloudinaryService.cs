using System.Security.Cryptography;
using System.Text;
using CloudinaryDotNet;

namespace StringsOfYoga.Api.Services;

public interface ICloudinaryService
{
    bool IsConfigured { get; }
    string CloudName { get; }
    bool TryGetUploadSignature(string folder, out UploadSignature signature);
    Task<bool> DestroyAsync(string publicId, string resourceType = "image");
}

public class UploadSignature
{
    public string ApiKey { get; set; } = string.Empty;
    public long Timestamp { get; set; }
    public string Signature { get; set; } = string.Empty;
}

/// <summary>
/// Produces Cloudinary upload signatures and deletes assets.
/// Unused (or unconfigured) this class is harmless — uploads fall back to the
/// unsigned preset and deletes are skipped with a log warning.
/// </summary>
public class CloudinaryService : ICloudinaryService
{
    private readonly IConfiguration _config;
    private readonly ILogger<CloudinaryService> _logger;
    private readonly Cloudinary? _cloudinary;

    public CloudinaryService(IConfiguration config, ILogger<CloudinaryService> logger)
    {
        _config = config;
        _logger = logger;

        var cloud = config["Cloudinary:CloudName"];
        var key = config["Cloudinary:ApiKey"];
        var secret = config["Cloudinary:ApiSecret"];

        if (!string.IsNullOrWhiteSpace(cloud) && !string.IsNullOrWhiteSpace(key) && !string.IsNullOrWhiteSpace(secret))
        {
            _cloudinary = new Cloudinary(new Account(cloud, key, secret));
        }
    }

    public bool IsConfigured => _cloudinary != null;

    public string CloudName => string.IsNullOrWhiteSpace(_config["Cloudinary:CloudName"])
        ? string.Empty
        : _config["Cloudinary:CloudName"]!;

    public bool TryGetUploadSignature(string folder, out UploadSignature signature)
    {
        signature = new UploadSignature();
        if (_cloudinary == null)
        {
            _logger.LogWarning("Cloudinary not configured; unsigned upload will be used.");
            return false;
        }

        var cloud = _config["Cloudinary:CloudName"]!;
        var key = _config["Cloudinary:ApiKey"]!;
        var secret = _config["Cloudinary:ApiSecret"]!;
        var timestamp = DateTimeOffset.UtcNow.ToUnixTimeSeconds();

        var parameters = new Dictionary<string, string>
        {
            ["timestamp"] = timestamp.ToString(),
            ["folder"] = folder ?? "soy"
        };

        var toSign = string.Join("&", parameters.OrderBy(p => p.Key, StringComparer.Ordinal)
            .Select(p => $"{p.Key}={p.Value}"));
        var signatureString = ComputeSha1($"{toSign}{secret}");

        signature = new UploadSignature
        {
            ApiKey = key,
            Timestamp = timestamp,
            Signature = signatureString
        };
        return true;
    }

    public async Task<bool> DestroyAsync(string publicId, string resourceType = "image")
    {
        if (_cloudinary == null)
        {
            _logger.LogWarning("Cloudinary not configured; skipping destroy for {PublicId}.", publicId);
            return false;
        }

        try
        {
            var result = await _cloudinary.DeleteResourcesAsync(new CloudinaryDotNet.Actions.DelResParams
            {
                PublicIds = new List<string> { publicId },
                ResourceType = resourceType switch
                {
                    "video" => CloudinaryDotNet.Actions.ResourceType.Video,
                    "raw" => CloudinaryDotNet.Actions.ResourceType.Raw,
                    "audio" => CloudinaryDotNet.Actions.ResourceType.Video,
                    _ => CloudinaryDotNet.Actions.ResourceType.Image
                }
            });

            var status = result.Deleted?.GetValueOrDefault(publicId) is { Length: > 0 }
                ? result.Deleted[publicId]
                : "not-found";
            _logger.LogInformation("Cloudinary delete for {PublicId} → {Status}", publicId, status);
            return status is "deleted" or "not-found";
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Cloudinary destroy failed for {PublicId}", publicId);
            return false;
        }
    }

    private static string ComputeSha1(string input)
    {
        var bytes = SHA1.HashData(Encoding.UTF8.GetBytes(input));
        return Convert.ToHexStringLower(bytes);
    }
}