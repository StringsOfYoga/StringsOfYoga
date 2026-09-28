using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MongoDB.Bson;
using MongoDB.Driver;
using StringsOfYoga.Api.Data;
using StringsOfYoga.Api.Dtos;
using StringsOfYoga.Api.Models;

namespace StringsOfYoga.Api.Controllers;

[ApiController]
[Route("api/site-content")]
public class SiteContentController : ControllerBase
{
    private readonly MongoDbContext _db;

    public SiteContentController(MongoDbContext db)
    {
        _db = db;
    }

    [HttpGet]
    public async Task<ActionResult<ApiResponse<SiteContent>>> Get()
    {
        var content = await _db.SiteContent.Find(_ => true).FirstOrDefaultAsync();
        if (content == null)
        {
            content = SiteContentDefaults.Create();
            content.Id = ObjectId.GenerateNewId().ToString();
            try
            {
                await _db.SiteContent.InsertOneAsync(content);
            }
            catch
            {
                // already created by a concurrent request—reuse the seeded default
            }
        }
        return Ok(ApiResponse.Ok(content));
    }

    [Authorize]
    [HttpPut]
    public async Task<ActionResult<ApiResponse<SiteContent>>> Update([FromBody] SiteContent content)
    {
        if (content == null)
            return BadRequest(ApiResponse.Error("Content is required."));

        var existing = await _db.SiteContent.Find(_ => true).FirstOrDefaultAsync();
        if (existing == null)
        {
            content.Id = ObjectId.GenerateNewId().ToString();
            content.UpdatedAt = DateTime.UtcNow;
            await _db.SiteContent.InsertOneAsync(content);
            return Ok(ApiResponse.Ok(content));
        }

        content.Id = existing.Id;
        content.UpdatedAt = DateTime.UtcNow;
        await _db.SiteContent.ReplaceOneAsync(c => c.Id == existing.Id, content);
        return Ok(ApiResponse.Ok(content));
    }
}