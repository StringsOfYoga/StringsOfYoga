using Ganss.Xss;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MongoDB.Bson;
using MongoDB.Driver;
using StringsOfYoga.Api.Data;
using StringsOfYoga.Api.Dtos;
using StringsOfYoga.Api.Models;
using StringsOfYoga.Api.Services;

namespace StringsOfYoga.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class BlogController : ControllerBase
{
    private readonly MongoDbContext _db;
    private readonly ILogger<BlogController> _logger;
    private readonly HtmlSanitizer _sanitizer;
    private readonly ICloudinaryService _cloudinary;

    public BlogController(MongoDbContext db, ILogger<BlogController> logger, ICloudinaryService cloudinary)
    {
        _db = db;
        _logger = logger;
        _cloudinary = cloudinary;
        _sanitizer = new HtmlSanitizer();
        _sanitizer.AllowedTags.Add("iframe");
        _sanitizer.AllowedTags.Add("figure");
        _sanitizer.AllowedTags.Add("figcaption");
        _sanitizer.AllowedAttributes.Add("class");
        _sanitizer.AllowedAttributes.Add("src");
        _sanitizer.AllowedAttributes.Add("frameborder");
        _sanitizer.AllowedAttributes.Add("allow");
        _sanitizer.AllowedAttributes.Add("allowfullscreen");
        _sanitizer.AllowedCssProperties.Add("text-align");
        _sanitizer.AllowedCssProperties.Add("color");
        _sanitizer.AllowedCssProperties.Add("background-color");
        _sanitizer.AllowedAttributes.Add("style");
        _sanitizer.AllowedAtRules.Clear();
        _sanitizer.RemovingTag += (_, e) =>
            _logger.LogDebug("Sanitized {Tag} out of blog body.", e.Tag.NodeName);
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<BlogPost>>>> GetAll()
    {
        var list = await _db.BlogPosts
            .Find(_ => true)
            .SortByDescending(b => b.Date)
            .ToListAsync();
        return Ok(ApiResponse.Ok(list));
    }

    [HttpGet("featured")]
    public async Task<ActionResult<ApiResponse<List<BlogPost>>>> GetFeatured()
    {
        var list = await _db.BlogPosts
            .Find(b => b.Featured && !b.IsExternal)
            .SortByDescending(b => b.Date)
            .Limit(3)
            .ToListAsync();
        return Ok(ApiResponse.Ok(list));
    }

    [HttpGet("{slug}")]
    public async Task<ActionResult<ApiResponse<BlogPost>>> GetBySlug(string slug)
    {
        var post = await _db.BlogPosts.Find(b => b.Slug == slug).FirstOrDefaultAsync();
        if (post == null) return NotFound(ApiResponse.Error("Blog post not found."));
        return Ok(ApiResponse.Ok(post));
    }

    [Authorize]
    [HttpPost]
    public async Task<ActionResult<ApiResponse<BlogPost>>> Create([FromBody] BlogPost post)
    {
        if (string.IsNullOrWhiteSpace(post.Title))
            return BadRequest(ApiResponse.Error("A title is required."));

        post.Id = ObjectId.GenerateNewId().ToString();
        post.Slug = string.IsNullOrWhiteSpace(post.Slug)
            ? BlogHelpers.Slugify(post.Title)
            : BlogHelpers.NormalizeSlug(post.Slug);
        post.Slug = await EnsureUniqueSlugAsync(post.Id, post.Slug);
        post.CreatedAt = DateTime.UtcNow;
        post.UpdatedAt = DateTime.UtcNow;
        post.Date = post.Date == default ? DateTime.UtcNow : post.Date;
        post.Body = _sanitizer.Sanitize(post.Body ?? string.Empty);
        post.ReadMinutes = BlogHelpers.ComputeReadMinutes(post.Title, post.Body);

        await _db.BlogPosts.InsertOneAsync(post);
        return Ok(ApiResponse.Ok(post));
    }

    [Authorize]
    [HttpPut("{id}")]
    public async Task<ActionResult<ApiResponse<BlogPost>>> Update(string id, [FromBody] BlogPost update)
    {
        if (string.IsNullOrWhiteSpace(update.Title))
            return BadRequest(ApiResponse.Error("A title is required."));

        var existing = await _db.BlogPosts.Find(MongoFilters.IdEquals<BlogPost>(id)).FirstOrDefaultAsync();
        if (existing == null) return NotFound(ApiResponse.Error("Blog post not found."));

        update.Id = id;
        update.Slug = string.IsNullOrWhiteSpace(update.Slug)
            ? BlogHelpers.Slugify(update.Title)
            : BlogHelpers.NormalizeSlug(update.Slug);
        update.Slug = await EnsureUniqueSlugAsync(id, update.Slug);
        update.CreatedAt = existing.CreatedAt;
        update.UpdatedAt = DateTime.UtcNow;
        update.Date = update.Date == default ? DateTime.UtcNow : update.Date;
        update.Body = _sanitizer.Sanitize(update.Body ?? string.Empty);
        update.ReadMinutes = BlogHelpers.ComputeReadMinutes(update.Title, update.Body);

        var result = await _db.BlogPosts.ReplaceOneAsync(MongoFilters.IdEquals<BlogPost>(id), update);
        if (result.MatchedCount == 0) return NotFound(ApiResponse.Error("Blog post not found."));
        return Ok(ApiResponse.Ok(update));
    }

    [Authorize]
    [HttpPatch("{id}")]
    public async Task<ActionResult<ApiResponse<BlogPost>>> Patch(string id, [FromBody] Dictionary<string, object> updates)
    {
        var post = await _db.BlogPosts.Find(MongoFilters.IdEquals<BlogPost>(id)).FirstOrDefaultAsync();
        if (post == null) return NotFound(ApiResponse.Error("Blog post not found."));

        if (updates.ContainsKey("featured"))
            post.Featured = Convert.ToBoolean(updates["featured"]);
        if (updates.ContainsKey("isExternal"))
            post.IsExternal = Convert.ToBoolean(updates["isExternal"]);

        post.UpdatedAt = DateTime.UtcNow;
        await _db.BlogPosts.ReplaceOneAsync(MongoFilters.IdEquals<BlogPost>(id), post);
        return Ok(ApiResponse.Ok(post));
    }

    [Authorize]
    [HttpDelete("{id}")]
    public async Task<ActionResult<ApiResponse>> Delete(string id)
    {
        var post = await _db.BlogPosts.Find(MongoFilters.IdEquals<BlogPost>(id)).FirstOrDefaultAsync();
        if (post == null) return NotFound(ApiResponse.Error("Blog post not found."));

        if (!string.IsNullOrWhiteSpace(post.CoverImagePublicId))
            await _cloudinary.DestroyAsync(post.CoverImagePublicId);

        var result = await _db.BlogPosts.DeleteOneAsync(MongoFilters.IdEquals<BlogPost>(id));
        if (result.DeletedCount == 0) return NotFound(ApiResponse.Error("Blog post not found."));
        return Ok(ApiResponse.Ok("Blog post deleted."));
    }

    private async Task<string> EnsureUniqueSlugAsync(string id, string slug)
    {
        var slugFilter = Builders<BlogPost>.Filter.Eq("slug", slug) & MongoFilters.IdNotEquals<BlogPost>(id);
        var existing = await _db.BlogPosts.Find(slugFilter).FirstOrDefaultAsync();
        if (existing == null) return slug;
        return $"{slug}-{Guid.NewGuid().ToString("N")[..6]}";
    }
}