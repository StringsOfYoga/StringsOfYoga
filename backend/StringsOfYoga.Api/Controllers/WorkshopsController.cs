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
public class WorkshopsController : ControllerBase
{
    private readonly MongoDbContext _db;
    private readonly ICloudinaryService _cloudinary;

    public WorkshopsController(MongoDbContext db, ICloudinaryService cloudinary)
    {
        _db = db;
        _cloudinary = cloudinary;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<Workshop>>>> GetAll()
    {
        var list = await _db.Workshops.Find(_ => true)
            .SortBy(w => w.Date)
            .ToListAsync();
        return Ok(ApiResponse.Ok(list));
    }

    [HttpGet("featured")]
    public async Task<ActionResult<ApiResponse<List<Workshop>>>> GetFeatured()
    {
        var filter = Builders<Workshop>.Filter.Eq(w => w.Featured, true);
        var list = await _db.Workshops.Find(filter).SortBy(w => w.Date).ToListAsync();
        return Ok(ApiResponse.Ok(list));
    }

    [HttpGet("{id}")]
    public async Task<ActionResult<ApiResponse<Workshop>>> GetById(string id)
    {
        var workshop = await _db.Workshops.Find(MongoFilters.IdEquals<Workshop>(id)).FirstOrDefaultAsync();
        if (workshop == null) return NotFound(ApiResponse.Error("Workshop not found."));
        return Ok(ApiResponse.Ok(workshop));
    }

    [Authorize]
    [HttpPost]
    public async Task<ActionResult<ApiResponse<Workshop>>> Create([FromBody] Workshop workshop)
    {
        workshop.Id = MongoDB.Bson.ObjectId.GenerateNewId().ToString();
        workshop.CreatedAt = DateTime.UtcNow;
        if (workshop.DateTba) workshop.Date = null;
        await _db.Workshops.InsertOneAsync(workshop);
        return Ok(ApiResponse.Ok(workshop));
    }

    [Authorize]
    [HttpPut("{id}")]
    public async Task<ActionResult<ApiResponse<Workshop>>> Update(string id, [FromBody] Workshop update)
    {
        update.Id = id;
        if (update.DateTba) update.Date = null;
        var result = await _db.Workshops.ReplaceOneAsync(MongoFilters.IdEquals<Workshop>(id), update);
        if (result.MatchedCount == 0) return NotFound(ApiResponse.Error("Workshop not found."));
        return Ok(ApiResponse.Ok(update));
    }

    [Authorize]
    [HttpPatch("{id}")]
    public async Task<ActionResult<ApiResponse<Workshop>>> Patch(string id, [FromBody] Dictionary<string, object> updates)
    {
        var workshop = await _db.Workshops.Find(MongoFilters.IdEquals<Workshop>(id)).FirstOrDefaultAsync();
        if (workshop == null) return NotFound(ApiResponse.Error("Workshop not found."));

        if (updates.ContainsKey("featured"))
            workshop.Featured = Convert.ToBoolean(updates["featured"]);

        await _db.Workshops.ReplaceOneAsync(MongoFilters.IdEquals<Workshop>(id), workshop);
        return Ok(ApiResponse.Ok(workshop));
    }

    [Authorize]
    [HttpDelete("{id}")]
    public async Task<ActionResult<ApiResponse>> Delete(string id)
    {
        var workshop = await _db.Workshops.Find(MongoFilters.IdEquals<Workshop>(id)).FirstOrDefaultAsync();
        if (workshop == null) return NotFound(ApiResponse.Error("Workshop not found."));

        if (!string.IsNullOrWhiteSpace(workshop.CoverImagePublicId))
            await _cloudinary.DestroyAsync(workshop.CoverImagePublicId);

        var result = await _db.Workshops.DeleteOneAsync(MongoFilters.IdEquals<Workshop>(id));
        if (result.DeletedCount == 0) return NotFound(ApiResponse.Error("Workshop not found."));
        return Ok(ApiResponse.Ok("Workshop deleted."));
    }
}