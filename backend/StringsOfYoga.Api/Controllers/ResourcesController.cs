using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MongoDB.Driver;
using StringsOfYoga.Api.Data;
using StringsOfYoga.Api.Dtos;
using StringsOfYoga.Api.Models;
using StringsOfYoga.Api.Services;

namespace StringsOfYoga.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class ResourcesController : ControllerBase
{
    private readonly MongoDbContext _db;
    private readonly ICloudinaryService _cloudinary;

    public ResourcesController(MongoDbContext db, ICloudinaryService cloudinary)
    {
        _db = db;
        _cloudinary = cloudinary;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<Resource>>>> GetAll()
    {
        var list = await _db.Resources.Find(_ => true)
            .SortByDescending(r => r.CreatedAt)
            .ToListAsync();
        return Ok(ApiResponse.Ok(list));
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<ApiResponse<Resource>>> GetById(string id)
    {
        var resource = await _db.Resources.Find(MongoFilters.IdEquals<Resource>(id)).FirstOrDefaultAsync();
        if (resource == null) return NotFound(ApiResponse.Error("Resource not found."));
        return Ok(ApiResponse.Ok(resource));
    }

    [Authorize]
    [HttpPost]
    public async Task<ActionResult<ApiResponse<Resource>>> Create([FromBody] Resource resource)
    {
        resource.Id = MongoDB.Bson.ObjectId.GenerateNewId().ToString();
        resource.CreatedAt = DateTime.UtcNow;
        resource.UpdatedAt = DateTime.UtcNow;
        await _db.Resources.InsertOneAsync(resource);
        return Ok(ApiResponse.Ok(resource));
    }

    [Authorize]
    [HttpPut("{id}")]
    public async Task<ActionResult<ApiResponse<Resource>>> Update(string id, [FromBody] Resource update)
    {
        var existing = await _db.Resources.Find(MongoFilters.IdEquals<Resource>(id)).FirstOrDefaultAsync();
        if (existing == null) return NotFound(ApiResponse.Error("Resource not found."));

        update.Id = id;
        update.UpdatedAt = DateTime.UtcNow;
        var result = await _db.Resources.ReplaceOneAsync(MongoFilters.IdEquals<Resource>(id), update);
        if (result.MatchedCount == 0) return NotFound(ApiResponse.Error("Resource not found."));

        // Clean up Cloudinary assets that are no longer referenced by the record.
        await CleanupReplacedAssets(existing, update);
        return Ok(ApiResponse.Ok(update));
    }

    /// <summary>
    /// Destroys the previous file/thumbnail assets when an update swaps them for
    /// different public ids. Assets shared with the new values are kept.
    /// </summary>
    private async Task CleanupReplacedAssets(Resource previous, Resource updated)
    {
        if (!string.IsNullOrWhiteSpace(previous.PublicId) &&
            !string.Equals(previous.PublicId, updated.PublicId, StringComparison.Ordinal))
        {
            await _cloudinary.DestroyAsync(previous.PublicId, CloudinaryResourceType(updated.Type));
        }

        if (!string.IsNullOrWhiteSpace(previous.ThumbnailPublicId) &&
            !string.Equals(previous.ThumbnailPublicId, updated.ThumbnailPublicId, StringComparison.Ordinal))
        {
            await _cloudinary.DestroyAsync(previous.ThumbnailPublicId, "image");
        }
    }

    /// <summary>Maps a resource type to the Cloudinary resource type used for deletes.</summary>
    private static string CloudinaryResourceType(string? type) => type?.ToLowerInvariant() switch
    {
        "video" or "youtube" or "vimeo" => "video",
        "audio" => "video",
        "pdf" or "document" or "external" => "raw",
        _ => "image"
    };

    [Authorize]
    [HttpPatch("{id}")]
    public async Task<ActionResult<ApiResponse<Resource>>> Patch(string id, [FromBody] Dictionary<string, object> updates)
    {
        var resource = await _db.Resources.Find(MongoFilters.IdEquals<Resource>(id)).FirstOrDefaultAsync();
        if (resource == null) return NotFound(ApiResponse.Error("Resource not found."));

        if (updates.ContainsKey("featured"))
            resource.Featured = Convert.ToBoolean(updates["featured"]);

        resource.UpdatedAt = DateTime.UtcNow;
        await _db.Resources.ReplaceOneAsync(MongoFilters.IdEquals<Resource>(id), resource);
        return Ok(ApiResponse.Ok(resource));
    }

    [Authorize]
    [HttpDelete("{id}")]
    public async Task<ActionResult<ApiResponse>> Delete(string id)
    {
        var resource = await _db.Resources.Find(MongoFilters.IdEquals<Resource>(id)).FirstOrDefaultAsync();
        if (resource == null) return NotFound(ApiResponse.Error("Resource not found."));

        if (!string.IsNullOrWhiteSpace(resource.PublicId))
        {
            await _cloudinary.DestroyAsync(resource.PublicId, CloudinaryResourceType(resource.Type));
        }

        if (!string.IsNullOrWhiteSpace(resource.ThumbnailPublicId))
        {
            await _cloudinary.DestroyAsync(resource.ThumbnailPublicId, "image");
        }

        var result = await _db.Resources.DeleteOneAsync(MongoFilters.IdEquals<Resource>(id));
        if (result.DeletedCount == 0) return NotFound(ApiResponse.Error("Resource not found."));
        return Ok(ApiResponse.Ok("Resource deleted."));
    }
}