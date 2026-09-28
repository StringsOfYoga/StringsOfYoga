using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MongoDB.Bson;
using MongoDB.Driver;
using System.Text.RegularExpressions;
using StringsOfYoga.Api.Data;
using StringsOfYoga.Api.Dtos;
using StringsOfYoga.Api.Models;
using StringsOfYoga.Api.Services;

namespace StringsOfYoga.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class MediaController : ControllerBase
{
    private readonly MongoDbContext _db;
    private readonly ICloudinaryService _cloudinary;

    public MediaController(MongoDbContext db, ICloudinaryService cloudinary)
    {
        _db = db;
        _cloudinary = cloudinary;
    }

    [HttpGet("featured")]
    public async Task<ActionResult<ApiResponse<List<GalleryMedia>>>> GetFeatured()
    {
        var filter = Builders<GalleryMedia>.Filter.Eq(m => m.IsFeatured, true);
        var list = await _db.Media.Find(filter).ToListAsync();
        return Ok(ApiResponse.Ok(list));
    }

    [HttpGet("collection/{id}")]
    public async Task<ActionResult<ApiResponse<List<GalleryMedia>>>> GetByCollection(string id)
    {
        var filter = Builders<GalleryMedia>.Filter.Eq(m => m.CollectionId, id);
        var list = await _db.Media.Find(filter).ToListAsync();
        return Ok(ApiResponse.Ok(list));
    }

    [HttpGet("search")]
    public async Task<ActionResult<ApiResponse<List<GalleryMedia>>>> Search([FromQuery] string q = "")
    {
        List<GalleryMedia> list;
        if (string.IsNullOrWhiteSpace(q))
        {
            list = await _db.Media.Find(_ => true).ToListAsync();
        }
        else
        {
            var pattern = new BsonRegularExpression(Regex.Escape(q), "i");
            var filter = Builders<GalleryMedia>.Filter.Or(
                Builders<GalleryMedia>.Filter.Regex(m => m.Title, pattern),
                Builders<GalleryMedia>.Filter.Regex(m => m.Description, pattern),
                Builders<GalleryMedia>.Filter.Regex(m => m.Category, pattern)
            );
            list = await _db.Media.Find(filter).ToListAsync();
        }
        return Ok(ApiResponse.Ok(list));
    }

    [Authorize]
    [HttpPost]
    public async Task<ActionResult<ApiResponse<GalleryMedia>>> Create([FromBody] GalleryMedia media)
    {
        media.Id = ObjectId.GenerateNewId().ToString();
        await _db.Media.InsertOneAsync(media);
        return Ok(ApiResponse.Ok(media));
    }

    [Authorize]
    [HttpPut("{id}")]
    public async Task<ActionResult<ApiResponse<GalleryMedia>>> Update(string id, [FromBody] GalleryMedia update)
    {
        var existing = await _db.Media.Find(MongoFilters.IdEquals<GalleryMedia>(id)).FirstOrDefaultAsync();
        if (existing == null) return NotFound(ApiResponse.Error("Media not found."));

        update.Id = id;
        var result = await _db.Media.ReplaceOneAsync(MongoFilters.IdEquals<GalleryMedia>(id), update);
        if (result.MatchedCount == 0) return NotFound(ApiResponse.Error("Media not found."));
        return Ok(ApiResponse.Ok(update));
    }

    [Authorize]
    [HttpDelete("{id}")]
    public async Task<ActionResult<ApiResponse>> Delete(string id)
    {
        var media = await _db.Media.Find(MongoFilters.IdEquals<GalleryMedia>(id)).FirstOrDefaultAsync();
        if (media == null) return NotFound(ApiResponse.Error("Media not found."));

        if (!string.IsNullOrWhiteSpace(media.PublicId))
            await _cloudinary.DestroyAsync(media.PublicId, media.Type);

        var result = await _db.Media.DeleteOneAsync(MongoFilters.IdEquals<GalleryMedia>(id));
        if (result.DeletedCount == 0) return NotFound(ApiResponse.Error("Media not found."));
        return Ok(ApiResponse.Ok("Media deleted."));
    }

    /// <summary>
    /// Returns a Cloudinary upload signature. When Cloudinary credentials are not
    /// configured, the response signals unsigned mode so uploads keep working.
    /// </summary>
    [HttpPost("signature")]
    public ActionResult<ApiResponse<object>> GetUploadSignature([FromBody] SignatureRequest request)
    {
        var folder = string.IsNullOrWhiteSpace(request.Folder) ? "soy" : request.Folder;

        if (_cloudinary.TryGetUploadSignature(folder, out var signature))
        {
            return Ok(ApiResponse.Ok(new
            {
                cloud_name = _cloudinary.CloudName,
                api_key = signature.ApiKey,
                timestamp = signature.Timestamp,
                signature = signature.Signature,
                folder,
                signed = true
            }));
        }

        return Ok(ApiResponse.Ok(new
        {
            signed = false,
            folder
        }));
    }

    /// <summary>Deletes an asset from Cloudinary by public id.</summary>
    [Authorize]
    [HttpPost("destroy")]
    public async Task<ActionResult<ApiResponse>> Destroy([FromBody] DestroyRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.PublicId))
            return BadRequest(ApiResponse.Error("PublicId is required."));

        var deleted = await _cloudinary.DestroyAsync(request.PublicId, request.ResourceType ?? "image");
        return Ok(ApiResponse.Ok(deleted ? "Asset deleted from Cloudinary." : "Unable to delete asset from Cloudinary."));
    }
}

public class SignatureRequest
{
    public string FileName { get; set; } = string.Empty;
    public string FileType { get; set; } = string.Empty;
    public string Folder { get; set; } = string.Empty;
}

public class DestroyRequest
{
    public string PublicId { get; set; } = string.Empty;
    public string? ResourceType { get; set; }
}