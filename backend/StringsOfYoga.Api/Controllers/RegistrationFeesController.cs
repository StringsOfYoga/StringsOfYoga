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
public class RegistrationFeesController : ControllerBase
{
    private readonly MongoDbContext _db;

    public RegistrationFeesController(MongoDbContext db) => _db = db;

    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<RegistrationFee>>>> GetAll()
    {
        var list = await _db.RegistrationFees.Find(_ => true).SortByDescending(f => f.UpdatedAt).ToListAsync();
        return Ok(ApiResponse.Ok(list));
    }

    [HttpGet("{eventType}/{eventId}")]
    public async Task<ActionResult<ApiResponse<RegistrationFee>>> GetOne(string eventType, string eventId)
    {
        var fee = await _db.RegistrationFees.Find(f => f.EventType == eventType && f.EventId == eventId && f.Active).FirstOrDefaultAsync();
        if (fee == null) return NotFound(ApiResponse.Error("No active registration fee configured."));
        return Ok(ApiResponse.Ok(fee));
    }

    [Authorize]
    [HttpPut]
    public async Task<ActionResult<ApiResponse<RegistrationFee>>> Upsert([FromBody] RegistrationFeeRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.EventType) || string.IsNullOrWhiteSpace(request.EventId))
            return BadRequest(ApiResponse.Error("Event type and event id are required."));
        if (request.Amount <= 0)
            return BadRequest(ApiResponse.Error("Amount must be greater than zero."));

        var discount = request.DiscountAmount.HasValue && request.DiscountAmount.Value > 0
            ? request.DiscountAmount.Value
            : (decimal?)null;
        if (discount.HasValue && discount.Value >= request.Amount)
            return BadRequest(ApiResponse.Error("Discounted price must be less than the regular fee."));

        var existing = await _db.RegistrationFees.Find(f => f.EventType == request.EventType && f.EventId == request.EventId).FirstOrDefaultAsync();
        if (existing == null)
        {
            existing = new RegistrationFee
            {
                EventType = request.EventType.Trim(),
                EventId = request.EventId.Trim(),
                EventTitle = (request.EventTitle ?? string.Empty).Trim(),
                Amount = request.Amount,
                DiscountAmount = discount,
                Currency = string.IsNullOrWhiteSpace(request.Currency) ? "GBP" : request.Currency.Trim().ToUpperInvariant(),
                Active = request.Active,
                UpdatedAt = DateTime.UtcNow
            };
            await _db.RegistrationFees.InsertOneAsync(existing);
            await _db.AdminAuditLogs.InsertOneAsync(new AdminAuditLog
            {
                Action = "CREATE_REGISTRATION_FEE",
                EntityType = "RegistrationFee",
                EntityId = existing.Id,
                Details = $"{existing.EventType}:{existing.EventId} {existing.Amount} {existing.Currency}" + (discount.HasValue ? $" (discount {discount.Value})" : "")
            });
        }
        else
        {
            existing.EventTitle = (request.EventTitle ?? existing.EventTitle).Trim();
            existing.Amount = request.Amount;
            existing.DiscountAmount = discount;
            existing.Currency = string.IsNullOrWhiteSpace(request.Currency) ? existing.Currency : request.Currency.Trim().ToUpperInvariant();
            existing.Active = request.Active;
            existing.UpdatedAt = DateTime.UtcNow;
            await _db.RegistrationFees.ReplaceOneAsync(f => f.Id == existing.Id, existing);
            await _db.AdminAuditLogs.InsertOneAsync(new AdminAuditLog
            {
                Action = "UPDATE_REGISTRATION_FEE",
                EntityType = "RegistrationFee",
                EntityId = existing.Id,
                Details = $"{existing.EventType}:{existing.EventId} {existing.Amount} {existing.Currency}" + (discount.HasValue ? $" (discount {discount.Value})" : "")
            });
        }

        return Ok(ApiResponse.Ok(existing));
    }
}
