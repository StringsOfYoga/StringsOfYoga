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
public class CoursesController : ControllerBase
{
    private readonly MongoDbContext _db;
    private readonly ICloudinaryService _cloudinary;

    public CoursesController(MongoDbContext db, ICloudinaryService cloudinary)
    {
        _db = db;
        _cloudinary = cloudinary;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<Course>>>> GetAll()
    {
        var list = await _db.Courses.Find(_ => true).ToListAsync();
        return Ok(ApiResponse.Ok(list));
    }

    [HttpGet("{slug}")]
    public async Task<ActionResult<ApiResponse<Course>>> GetBySlug(string slug)
    {
        var course = await _db.Courses.Find(c => c.Slug == slug).FirstOrDefaultAsync();
        if (course == null) return NotFound(ApiResponse.Error("Course not found."));
        return Ok(ApiResponse.Ok(course));
    }

    [Authorize]
    [HttpPost]
    public async Task<ActionResult<ApiResponse<Course>>> Create([FromBody] Course course)
    {
        if (string.IsNullOrWhiteSpace(course.Title))
            return BadRequest(ApiResponse.Error("A title is required."));

        course.Id = ObjectId.GenerateNewId().ToString();
        course.Slug = string.IsNullOrWhiteSpace(course.Slug)
            ? CourseHelpers.Slugify(course.Title)
            : CourseHelpers.NormalizeSlug(course.Slug);
        course.CreatedAt = DateTime.UtcNow;

        await _db.Courses.InsertOneAsync(course);
        return Ok(ApiResponse.Ok(course));
    }

    [Authorize]
    [HttpPut("{id}")]
    public async Task<ActionResult<ApiResponse<Course>>> Update(string id, [FromBody] Course update)
    {
        if (string.IsNullOrWhiteSpace(update.Title))
            return BadRequest(ApiResponse.Error("A title is required."));

        var existing = await _db.Courses.Find(MongoFilters.IdEquals<Course>(id)).FirstOrDefaultAsync();
        if (existing == null) return NotFound(ApiResponse.Error("Course not found."));

        update.Id = id;
        update.Slug = string.IsNullOrWhiteSpace(update.Slug)
            ? CourseHelpers.Slugify(update.Title)
            : CourseHelpers.NormalizeSlug(update.Slug);
        update.CreatedAt = existing.CreatedAt;

        var result = await _db.Courses.ReplaceOneAsync(MongoFilters.IdEquals<Course>(id), update);
        if (result.MatchedCount == 0) return NotFound(ApiResponse.Error("Course not found."));
        return Ok(ApiResponse.Ok(update));
    }

    [Authorize]
    [HttpPatch("{id}")]
    public async Task<ActionResult<ApiResponse<Course>>> Patch(string id, [FromBody] Dictionary<string, object> updates)
    {
        var course = await _db.Courses.Find(MongoFilters.IdEquals<Course>(id)).FirstOrDefaultAsync();
        if (course == null) return NotFound(ApiResponse.Error("Course not found."));

        if (updates.ContainsKey("featured"))
            course.Featured = Convert.ToBoolean(updates["featured"]);

        await _db.Courses.ReplaceOneAsync(MongoFilters.IdEquals<Course>(id), course);
        return Ok(ApiResponse.Ok(course));
    }

    [Authorize]
    [HttpDelete("{id}")]
    public async Task<ActionResult<ApiResponse>> Delete(string id)
    {
        var course = await _db.Courses.Find(MongoFilters.IdEquals<Course>(id)).FirstOrDefaultAsync();
        if (course == null) return NotFound(ApiResponse.Error("Course not found."));

        if (!string.IsNullOrWhiteSpace(course.ImagePublicId))
            await _cloudinary.DestroyAsync(course.ImagePublicId);

        await _db.Courses.DeleteOneAsync(MongoFilters.IdEquals<Course>(id));
        return Ok(ApiResponse.Ok("Course deleted."));
    }
}

file static class CourseHelpers
{
    public static string Slugify(string text) =>
        string.Join("-", text.ToLower().Trim().Split(new[] { ' ', '\t', '_' }, StringSplitOptions.RemoveEmptyEntries)
            .Select(w => new string(w.Where(char.IsLetterOrDigit).ToArray()))
            .Where(w => w.Length > 0));

    public static string NormalizeSlug(string slug) =>
        string.Join("-", slug.ToLower().Trim().Split(new[] { ' ', '\t', '_' }, StringSplitOptions.RemoveEmptyEntries)
            .Select(w => new string(w.Where(char.IsLetterOrDigit).ToArray()))
            .Where(w => w.Length > 0));
}