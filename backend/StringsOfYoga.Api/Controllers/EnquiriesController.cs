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
public class EnquiriesController : ControllerBase
{
    private readonly MongoDbContext _db;
    private readonly IEmailService _email;
    private readonly IConfiguration _config;

    public EnquiriesController(MongoDbContext db, IEmailService email, IConfiguration config)
    {
        _db = db;
        _email = email;
        _config = config;
    }

    [HttpPost]
    public async Task<ActionResult<ApiResponse<RegistrationEnquiry>>> Submit([FromBody] RegistrationEnquiryCreateRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Name) || request.Name.Trim().Length > 200)
            return BadRequest(ApiResponse.Error("A valid name is required."));
        if (string.IsNullOrWhiteSpace(request.Email) || !request.Email.Contains('@') || request.Email.Trim().Length > 320)
            return BadRequest(ApiResponse.Error("A valid email address is required."));
        if (string.IsNullOrWhiteSpace(request.Message))
            return BadRequest(ApiResponse.Error("A message is required."));
        if (string.IsNullOrWhiteSpace(request.EventType) || string.IsNullOrWhiteSpace(request.EventId))
            return BadRequest(ApiResponse.Error("Event details are required."));

        var customerKey = string.IsNullOrWhiteSpace(request.CustomerKey)
            ? $"anon:{request.Email.Trim().ToLowerInvariant()}"
            : request.CustomerKey.Trim();

        var enquiry = new RegistrationEnquiry
        {
            Id = ObjectId.GenerateNewId().ToString(),
            Reference = "ENQ-" + DateTime.UtcNow.ToString("yyyyMMddHHmmss") + "-" + Random.Shared.Next(100, 999),
            CustomerKey = customerKey,
            Name = request.Name.Trim(),
            Email = request.Email.Trim(),
            Phone = (request.Phone ?? string.Empty).Trim(),
            Category = string.IsNullOrWhiteSpace(request.Category) ? "Registration Assistance" : request.Category.Trim(),
            Message = request.Message.Trim(),
            EventType = request.EventType.Trim(),
            EventId = request.EventId.Trim(),
            EventTitle = (request.EventTitle ?? string.Empty).Trim(),
            Status = "PENDING",
            AdminResponse = string.Empty,
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };

        await _db.RegistrationEnquiries.InsertOneAsync(enquiry);

        try
        {
            var adminTo = _config["Brevo:ToEmail"] ?? _config["SendGrid:ToEmail"];
            if (!string.IsNullOrWhiteSpace(adminTo))
            {
                await _email.SendEmailAsync(
                    adminTo,
                    "Strings of Yoga Admin",
                    $"New registration enquiry {enquiry.Reference}",
                    $"Enquiry {enquiry.Reference}\nName: {enquiry.Name}\nEmail: {enquiry.Email}\nPhone: {enquiry.Phone}\nCategory: {enquiry.Category}\nEvent: {enquiry.EventTitle} ({enquiry.EventType}/{enquiry.EventId})\n\n{enquiry.Message}",
                    $"<p><strong>New registration enquiry {System.Net.WebUtility.HtmlEncode(enquiry.Reference)}</strong></p><p>Name: {System.Net.WebUtility.HtmlEncode(enquiry.Name)}<br/>Email: {System.Net.WebUtility.HtmlEncode(enquiry.Email)}<br/>Phone: {System.Net.WebUtility.HtmlEncode(enquiry.Phone)}<br/>Category: {System.Net.WebUtility.HtmlEncode(enquiry.Category)}</p><p>Event: {System.Net.WebUtility.HtmlEncode(enquiry.EventTitle)} ({System.Net.WebUtility.HtmlEncode(enquiry.EventType)}/{System.Net.WebUtility.HtmlEncode(enquiry.EventId)})</p><p>{System.Net.WebUtility.HtmlEncode(enquiry.Message).Replace("\n", "<br/>")}</p>",
                    enquiry.Email,
                    enquiry.Name);
            }
        }
        catch
        {
            // best effort
        }

        return Ok(ApiResponse.Ok(enquiry, "Thank you for contacting us! Our team will review your enquiry and get back to you."));
    }

    [Authorize]
    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<RegistrationEnquiry>>>> GetAll([FromQuery] string? status)
    {
        var filter = Builders<RegistrationEnquiry>.Filter.Empty;
        if (!string.IsNullOrWhiteSpace(status) && status != "all")
            filter = Builders<RegistrationEnquiry>.Filter.Eq(e => e.Status, status);
        var list = await _db.RegistrationEnquiries.Find(filter).SortByDescending(e => e.CreatedAt).ToListAsync();
        return Ok(ApiResponse.Ok(list));
    }

    [Authorize]
    [HttpGet("{id}")]
    public async Task<ActionResult<ApiResponse<RegistrationEnquiry>>> GetById(string id)
    {
        var item = await _db.RegistrationEnquiries.Find(MongoFilters.IdEquals<RegistrationEnquiry>(id)).FirstOrDefaultAsync();
        if (item == null) return NotFound(ApiResponse.Error("Enquiry not found."));
        return Ok(ApiResponse.Ok(item));
    }

    [Authorize]
    [HttpPatch("{id}")]
    public async Task<ActionResult<ApiResponse<RegistrationEnquiry>>> Update(string id, [FromBody] AdminEnquiryUpdateRequest request)
    {
        var item = await _db.RegistrationEnquiries.Find(MongoFilters.IdEquals<RegistrationEnquiry>(id)).FirstOrDefaultAsync();
        if (item == null) return NotFound(ApiResponse.Error("Enquiry not found."));

        if (!string.IsNullOrWhiteSpace(request.Status))
            item.Status = request.Status.Trim().ToUpperInvariant();
        if (request.AdminResponse != null)
            item.AdminResponse = request.AdminResponse.Trim();
        item.UpdatedAt = DateTime.UtcNow;
        await _db.RegistrationEnquiries.ReplaceOneAsync(MongoFilters.IdEquals<RegistrationEnquiry>(id), item);
        await _db.AdminAuditLogs.InsertOneAsync(new AdminAuditLog
        {
            Action = "UPDATE_ENQUIRY",
            EntityType = "RegistrationEnquiry",
            EntityId = id,
            Details = $"status={item.Status}"
        });
        return Ok(ApiResponse.Ok(item));
    }
}
