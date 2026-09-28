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
public class ContactController : ControllerBase
{
    private readonly MongoDbContext _db;
    private readonly IEmailService _email;

    public ContactController(MongoDbContext db, IEmailService email)
    {
        _db = db;
        _email = email;
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse>> Submit([FromBody] ContactRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Name) ||
            request.Name.Length > 200)
            return BadRequest(ApiResponse.Error("A valid name is required."));

        if (string.IsNullOrWhiteSpace(request.Email) ||
            !request.Email.Contains('@') ||
            !request.Email.Contains('.') ||
            request.Email.Length > 320)
            return BadRequest(ApiResponse.Error("A valid email address is required."));

        if (string.IsNullOrWhiteSpace(request.Message))
            return BadRequest(ApiResponse.Error("A message is required."));

        var message = new ContactMessage
        {
            Name = request.Name.Trim(),
            Email = request.Email.Trim(),
            Subject = (request.Subject ?? string.Empty).Trim(),
            Message = request.Message.Trim(),
            IsRead = false,
            CreatedAt = DateTime.UtcNow
        };

        await _db.ContactMessages.InsertOneAsync(message);
        await _email.SendContactNotificationAsync(message);

        return Ok(ApiResponse.Ok("Message received."));
    }

    [Authorize]
    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<ContactMessage>>>> GetAll()
    {
        var list = await _db.ContactMessages
            .Find(_ => true)
            .SortByDescending(m => m.CreatedAt)
            .ToListAsync();
        return Ok(ApiResponse.Ok(list));
    }

    [Authorize]
    [HttpGet("{id}")]
    public async Task<ActionResult<ApiResponse<ContactMessage>>> GetById(string id)
    {
        var message = await _db.ContactMessages.Find(MongoFilters.IdEquals<ContactMessage>(id)).FirstOrDefaultAsync();
        if (message == null) return NotFound(ApiResponse.Error("Message not found."));
        return Ok(ApiResponse.Ok(message));
    }

    [Authorize]
    [HttpPatch("{id}/read")]
    public async Task<ActionResult<ApiResponse<ContactMessage>>> MarkRead(string id, [FromBody] ReadRequest request)
    {
        var message = await _db.ContactMessages.Find(MongoFilters.IdEquals<ContactMessage>(id)).FirstOrDefaultAsync();
        if (message == null) return NotFound(ApiResponse.Error("Message not found."));

        message.IsRead = request.IsRead;
        var result = await _db.ContactMessages.ReplaceOneAsync(MongoFilters.IdEquals<ContactMessage>(id), message);
        if (result.MatchedCount == 0) return NotFound(ApiResponse.Error("Message not found."));
        return Ok(ApiResponse.Ok(message));
    }

    [Authorize]
    [HttpDelete("{id}")]
    public async Task<ActionResult<ApiResponse>> Delete(string id)
    {
        var result = await _db.ContactMessages.DeleteOneAsync(MongoFilters.IdEquals<ContactMessage>(id));
        if (result.DeletedCount == 0) return NotFound(ApiResponse.Error("Message not found."));
        return Ok(ApiResponse.Ok("Message deleted."));
    }
}

public class ReadRequest
{
    public bool IsRead { get; set; }
}