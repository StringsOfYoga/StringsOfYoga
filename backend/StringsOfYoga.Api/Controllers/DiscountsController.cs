using System.Security.Cryptography;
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
public class DiscountsController : ControllerBase
{
    private readonly MongoDbContext _db;
    private readonly IEmailService _email;
    private readonly IConfiguration _config;

    public DiscountsController(MongoDbContext db, IEmailService email, IConfiguration config)
    {
        _db = db;
        _email = email;
        _config = config;
    }

    [Authorize]
    [HttpGet]
    public async Task<ActionResult<ApiResponse<List<PersonalizedDiscount>>>> GetAll()
    {
        var list = await _db.PersonalizedDiscounts.Find(_ => true).SortByDescending(d => d.CreatedAt).ToListAsync();
        return Ok(ApiResponse.Ok(list));
    }

    [Authorize]
    [HttpGet("{id}")]
    public async Task<ActionResult<ApiResponse<PersonalizedDiscount>>> GetById(string id)
    {
        var item = await _db.PersonalizedDiscounts.Find(MongoFilters.IdEquals<PersonalizedDiscount>(id)).FirstOrDefaultAsync();
        if (item == null) return NotFound(ApiResponse.Error("Discount not found."));
        return Ok(ApiResponse.Ok(item));
    }

    [Authorize]
    [HttpPost("generate/{enquiryId}")]
    public async Task<ActionResult<ApiResponse<object>>> Generate(string enquiryId, [FromBody] GenerateOfferRequest request)
    {
        var enquiry = await _db.RegistrationEnquiries.Find(MongoFilters.IdEquals<RegistrationEnquiry>(enquiryId)).FirstOrDefaultAsync();
        if (enquiry == null) return NotFound(ApiResponse.Error("Enquiry not found."));

        var fee = await _db.RegistrationFees.Find(f => f.EventType == enquiry.EventType && f.EventId == enquiry.EventId && f.Active).FirstOrDefaultAsync();
        if (fee == null) return BadRequest(ApiResponse.Error("No active registration fee configured for this event."));

        if (request.DiscountValue <= 0)
            return BadRequest(ApiResponse.Error("Discount value must be greater than zero."));

        var original = fee.Amount;
        decimal discountAmount;
        if (request.DiscountType == "Percentage")
        {
            if (request.DiscountValue > 100) return BadRequest(ApiResponse.Error("Percentage cannot exceed 100."));
            discountAmount = Math.Round(original * (request.DiscountValue / 100m), 2, MidpointRounding.AwayFromZero);
        }
        else
        {
            discountAmount = Math.Round(request.DiscountValue, 2, MidpointRounding.AwayFromZero);
        }

        if (discountAmount >= original)
            return BadRequest(ApiResponse.Error("Discount cannot exceed or equal the registration fee."));

        var finalAmount = original - discountAmount;
        if (finalAmount <= 0)
            return BadRequest(ApiResponse.Error("Final amount must be greater than zero."));

        var expiresAt = request.ExpiryPreset switch
        {
            "15m" => DateTime.UtcNow.AddMinutes(15),
            "30m" => DateTime.UtcNow.AddMinutes(30),
            "1h" => DateTime.UtcNow.AddHours(1),
            "24h" => DateTime.UtcNow.AddHours(24),
            "48h" => DateTime.UtcNow.AddHours(48),
            "7d" => DateTime.UtcNow.AddDays(7),
            "custom" => request.CustomExpiresAt ?? DateTime.UtcNow.AddHours(1),
            _ => DateTime.UtcNow.AddHours(1)
        };
        if (expiresAt <= DateTime.UtcNow)
            return BadRequest(ApiResponse.Error("Expiry must be in the future."));

        var existingActive = await _db.PersonalizedDiscounts.Find(d =>
            d.EnquiryId == enquiryId &&
            (d.Status == "ACTIVE" || d.Status == "RESERVED")).FirstOrDefaultAsync();
        if (existingActive != null)
            return BadRequest(ApiResponse.Error("An active or reserved offer already exists for this enquiry."));

        var token = PayPalService.GenerateSecureToken();
        var displayCode = PayPalService.GenerateDisplayCode();
        var discount = new PersonalizedDiscount
        {
            EnquiryId = enquiryId,
            CustomerKey = enquiry.CustomerKey,
            CustomerName = enquiry.Name,
            CustomerEmail = enquiry.Email,
            CustomerEmailHash = PayPalService.HashSecret(enquiry.Email.Trim().ToLowerInvariant()),
            EventType = enquiry.EventType,
            EventId = enquiry.EventId,
            EventTitle = string.IsNullOrWhiteSpace(enquiry.EventTitle) ? fee.EventTitle : enquiry.EventTitle,
            DisplayCode = displayCode,
            CodeHash = PayPalService.HashSecret(displayCode),
            TokenHash = PayPalService.HashSecret(token),
            OriginalAmount = original,
            DiscountType = request.DiscountType == "Percentage" ? "Percentage" : "Fixed",
            DiscountValue = request.DiscountValue,
            DiscountAmount = discountAmount,
            FinalAmount = finalAmount,
            Currency = fee.Currency,
            Status = "ACTIVE",
            UsageLimit = 1,
            RedemptionCount = 0,
            CreatedBy = "admin",
            Notes = (request.Notes ?? string.Empty).Trim(),
            CreatedAt = DateTime.UtcNow,
            ExpiresAt = expiresAt
        };
        await _db.PersonalizedDiscounts.InsertOneAsync(discount);
        enquiry.Status = "OFFER_SENT";
        enquiry.UpdatedAt = DateTime.UtcNow;
        await _db.RegistrationEnquiries.ReplaceOneAsync(MongoFilters.IdEquals<RegistrationEnquiry>(enquiryId), enquiry);
        await _db.AdminAuditLogs.InsertOneAsync(new AdminAuditLog
        {
            Action = "GENERATE_DISCOUNT",
            EntityType = "PersonalizedDiscount",
            EntityId = discount.Id,
            Details = $"{discount.DisplayCode} {discount.FinalAmount} {discount.Currency} for {enquiryId}"
        });

        return Ok(ApiResponse.Ok(new { discount, token }, "Offer generated."));
    }

    [Authorize]
    [HttpPost("{id}/send")]
    public async Task<ActionResult<ApiResponse<PersonalizedDiscount>>> Send(string id, [FromBody] SendOfferRequest request)
    {
        var item = await _db.PersonalizedDiscounts.Find(MongoFilters.IdEquals<PersonalizedDiscount>(id)).FirstOrDefaultAsync();
        if (item == null) return NotFound(ApiResponse.Error("Discount not found."));
        if (item.Status == "REDEEMED")
            return BadRequest(ApiResponse.Error("Redeemed offers cannot be sent again."));
        if (item.Status == "REVOKED")
            return BadRequest(ApiResponse.Error("Revoked offers cannot be sent."));

        if (request.Channel != "email")
            return BadRequest(ApiResponse.Error("Only email delivery is currently supported."));

        var token = PayPalService.GenerateSecureToken();
        item.TokenHash = PayPalService.HashSecret(token);
        item.Status = item.Status == "REDEEMED" || item.Status == "REVOKED" ? item.Status : "ACTIVE";

        var origin = Request.Headers.Origin.ToString();
        var baseUrl = string.IsNullOrWhiteSpace(origin)
            ? (_config["Site:PublicUrl"] ?? "https://soy.runasp.net")
            : origin.TrimEnd('/');
        var offerLink = $"{baseUrl}/checkout/offer?offer={token}";
        var subject = $"Your personalised registration offer for {item.EventTitle}";
        var text = $"Hi {item.CustomerName},\n\nWe've prepared a personalised offer for {item.EventTitle}.\nOriginal: {item.OriginalAmount} {item.Currency}\nDiscount: -{item.DiscountAmount} {item.Currency}\nTotal payable: {item.FinalAmount} {item.Currency}\nCode: {item.DisplayCode}\nExpires: {item.ExpiresAt:u}\n\nComplete payment here: {offerLink}\n\nThis offer is valid for one successful registration.";
        var html = $"<p>Hi {System.Net.WebUtility.HtmlEncode(item.CustomerName)},</p><p>We've prepared a personalised offer for <strong>{System.Net.WebUtility.HtmlEncode(item.EventTitle)}</strong>.</p><p>Original: <strong>{item.OriginalAmount} {item.Currency}</strong><br/>Discount: <strong>-{item.DiscountAmount} {item.Currency}</strong><br/>Total payable: <strong>{item.FinalAmount} {item.Currency}</strong></p><p>Offer code: <strong>{item.DisplayCode}</strong><br/>Expires: <strong>{item.ExpiresAt:u} UTC</strong></p><p><a href=\"{offerLink}\" style=\"display:inline-block;padding:10px 18px;background:#8a5a3b;color:#fff;text-decoration:none;border-radius:6px;\">Complete payment</a></p><p>This offer is valid for one successful registration.</p>";

        var sent = await _email.SendEmailAsync(item.CustomerEmail, item.CustomerName, subject, text, html);
        item.DeliveryStatus = sent ? "SENT" : "FAILED";
        item.DeliveryError = sent ? string.Empty : "Email provider did not confirm delivery.";
        item.SentAt = DateTime.UtcNow;
        await _db.PersonalizedDiscounts.ReplaceOneAsync(MongoFilters.IdEquals<PersonalizedDiscount>(id), item);
        item.OfferLink = offerLink;
        await _db.AdminAuditLogs.InsertOneAsync(new AdminAuditLog
        {
            Action = "SEND_DISCOUNT",
            EntityType = "PersonalizedDiscount",
            EntityId = id,
            Details = item.DeliveryStatus
        });

        return Ok(ApiResponse.Ok(item, sent ? "Offer sent." : "Offer generated, but email delivery was not confirmed."));
    }

    [Authorize]
    [HttpPost("{id}/revoke")]
    public async Task<ActionResult<ApiResponse<PersonalizedDiscount>>> Revoke(string id)
    {
        var item = await _db.PersonalizedDiscounts.Find(MongoFilters.IdEquals<PersonalizedDiscount>(id)).FirstOrDefaultAsync();
        if (item == null) return NotFound(ApiResponse.Error("Discount not found."));
        if (item.Status == "REDEEMED")
            return BadRequest(ApiResponse.Error("Redeemed offers cannot be revoked."));
        item.Status = "REVOKED";
        item.RevokedAt = DateTime.UtcNow;
        await _db.PersonalizedDiscounts.ReplaceOneAsync(MongoFilters.IdEquals<PersonalizedDiscount>(id), item);
        await _db.AdminAuditLogs.InsertOneAsync(new AdminAuditLog
        {
            Action = "REVOKE_DISCOUNT",
            EntityType = "PersonalizedDiscount",
            EntityId = id
        });
        return Ok(ApiResponse.Ok(item));
    }
}
