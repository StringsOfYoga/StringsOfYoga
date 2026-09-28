using System.Text.RegularExpressions;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using MongoDB.Bson;
using MongoDB.Driver;
using StringsOfYoga.Api.Data;
using StringsOfYoga.Api.Dtos;
using StringsOfYoga.Api.Models;

namespace StringsOfYoga.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class NewsletterController : ControllerBase
{
    private readonly MongoDbContext _db;
    private readonly ILogger<NewsletterController> _logger;

    public NewsletterController(MongoDbContext db, ILogger<NewsletterController> logger)
    {
        _db = db;
        _logger = logger;
    }

    [HttpPost("subscribe")]
    public async Task<ActionResult<ApiResponse>> Subscribe([FromBody] SubscribeRequest request)
    {
        if (request == null || string.IsNullOrWhiteSpace(request.Email))
            return BadRequest(ApiResponse.Error("An email address is required."));

        var email = request.Email.Trim().ToLowerInvariant();
        if (!Regex.IsMatch(email, @"^[^@\s]+@[^@\s]+\.[^@\s]+$"))
            return BadRequest(ApiResponse.Error("Please provide a valid email address."));

        var existing = await _db.Subscribers.Find(s => s.Email == email).FirstOrDefaultAsync();
        if (existing != null)
            return Ok(ApiResponse.Ok("Already subscribed."));

        var subscriber = new NewsletterSubscriber
        {
            Id = ObjectId.GenerateNewId().ToString(),
            Email = email,
            SubscribedAt = DateTime.UtcNow
        };

        try
        {
            await _db.Subscribers.InsertOneAsync(subscriber);
        }
        catch (MongoWriteException ex) when (ex.WriteError?.Category == ServerErrorCategory.DuplicateKey)
        {
            _logger.LogInformation("Subscriber {Email} already existed.", email);
            return Ok(ApiResponse.Ok("Already subscribed."));
        }

        _logger.LogInformation("New newsletter subscriber: {Email}", email);
        return Ok(ApiResponse.Ok("Subscribed."));
    }

    [Authorize]
    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<NewsletterSubscriber>>>> GetAll()
    {
        var list = await _db.Subscribers
            .Find(_ => true)
            .SortByDescending(s => s.SubscribedAt)
            .ToListAsync();
        return Ok(ApiResponse.Ok(list));
    }

    [Authorize]
    [HttpDelete("{id}")]
    public async Task<ActionResult<ApiResponse>> Delete(string id)
    {
        var result = await _db.Subscribers.DeleteOneAsync(MongoFilters.IdEquals<NewsletterSubscriber>(id));
        if (result.DeletedCount == 0) return NotFound(ApiResponse.Error("Subscriber not found."));
        return Ok(ApiResponse.Ok("Subscriber removed."));
    }
}

public class SubscribeRequest
{
    public string Email { get; set; } = string.Empty;
}