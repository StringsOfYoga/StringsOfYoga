using System.Text;
using System.Text.Json;
using Microsoft.AspNetCore.Mvc;
using MongoDB.Driver;
using StringsOfYoga.Api.Data;
using StringsOfYoga.Api.Dtos;
using StringsOfYoga.Api.Models;
using StringsOfYoga.Api.Services;

namespace StringsOfYoga.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class CheckoutController : ControllerBase
{
    private readonly MongoDbContext _db;
    private readonly PayPalService _paypal;
    private readonly IConfiguration _config;
    private readonly ILogger<CheckoutController> _logger;

    public CheckoutController(MongoDbContext db, PayPalService paypal, IConfiguration config, ILogger<CheckoutController> logger)
    {
        _db = db;
        _paypal = paypal;
        _config = config;
        _logger = logger;
    }

    [HttpPost("validate-offer")]
    public async Task<ActionResult<ApiResponse<DiscountPublicDto>>> ValidateOffer([FromBody] DiscountCheckoutValidationRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Token))
            return BadRequest(ApiResponse.Error("This offer link is invalid."));

        var tokenHash = PayPalService.HashSecret(request.Token.Trim());
        var discount = await _db.PersonalizedDiscounts.Find(d => d.TokenHash == tokenHash).FirstOrDefaultAsync();
        if (discount == null)
            return NotFound(ApiResponse.Error("This offer link is invalid or no longer available."));

        if (discount.Status == "REDEEMED")
            return BadRequest(ApiResponse.Error("This offer has already been used."));
        if (discount.Status == "REVOKED")
            return BadRequest(ApiResponse.Error("This offer has been revoked."));
        if (discount.Status != "ACTIVE" && discount.Status != "RESERVED")
            return BadRequest(ApiResponse.Error("This offer is not currently available."));
        if (discount.ExpiresAt <= DateTime.UtcNow)
        {
            discount.Status = "EXPIRED";
            await _db.PersonalizedDiscounts.ReplaceOneAsync(d => d.Id == discount.Id, discount);
            return BadRequest(ApiResponse.Error("This offer has expired."));
        }

        var existingRegistration = await _db.Registrations.Find(r =>
            r.EventType == discount.EventType &&
            r.EventId == discount.EventId &&
            r.DiscountId == discount.Id &&
            r.Status == "CONFIRMED").FirstOrDefaultAsync();
        if (existingRegistration != null)
            return BadRequest(ApiResponse.Error("This registration has already been paid."));

        return Ok(ApiResponse.Ok(new DiscountPublicDto
        {
            DisplayCode = discount.DisplayCode,
            EventTitle = discount.EventTitle,
            EventType = discount.EventType,
            EventId = discount.EventId,
            OriginalAmount = discount.OriginalAmount,
            DiscountAmount = discount.DiscountAmount,
            FinalAmount = discount.FinalAmount,
            Currency = discount.Currency,
            ExpiresAt = discount.ExpiresAt,
            Status = discount.Status
        }, "Special offer applied successfully."));
    }

    [HttpPost("paypal/create-order")]
    public async Task<ActionResult<ApiResponse<object>>> CreateOrder([FromBody] CreatePaypalOrderRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Token) || string.IsNullOrWhiteSpace(request.CustomerKey))
            return BadRequest(ApiResponse.Error("Missing required checkout details."));

        if (!_paypal.IsConfigured)
            return BadRequest(ApiResponse.Error("PayPal is not configured on the server."));

        var tokenHash = PayPalService.HashSecret(request.Token.Trim());
        var discount = await _db.PersonalizedDiscounts.Find(d => d.TokenHash == tokenHash).FirstOrDefaultAsync();
        if (discount == null)
            return NotFound(ApiResponse.Error("This offer link is invalid or no longer available."));

        if (discount.Status == "REDEEMED")
            return BadRequest(ApiResponse.Error("This offer has already been used."));
        if (discount.Status == "REVOKED")
            return BadRequest(ApiResponse.Error("This offer has been revoked."));
        if (discount.ExpiresAt <= DateTime.UtcNow)
        {
            discount.Status = "EXPIRED";
            await _db.PersonalizedDiscounts.ReplaceOneAsync(d => d.Id == discount.Id, discount);
            return BadRequest(ApiResponse.Error("This offer has expired."));
        }
        if (discount.Status == "RESERVED" &&
            discount.ReservationExpiresAt.HasValue &&
            discount.ReservationExpiresAt.Value > DateTime.UtcNow &&
            !string.IsNullOrWhiteSpace(discount.ReservationAttemptId))
        {
            var existingAttempt = await _db.DiscountPaymentAttempts.Find(a => a.Id == discount.ReservationAttemptId).FirstOrDefaultAsync();
            if (existingAttempt != null && existingAttempt.Status == "CREATED" && !string.IsNullOrWhiteSpace(existingAttempt.PayPalOrderId))
                return Ok(ApiResponse.Ok(new { orderId = existingAttempt.PayPalOrderId, amount = discount.FinalAmount, currency = discount.Currency }));
        }

        var attempt = new DiscountPaymentAttempt
        {
            DiscountId = discount.Id,
            CustomerKey = string.IsNullOrWhiteSpace(request.CustomerKey) ? discount.CustomerKey : request.CustomerKey.Trim(),
            CustomerName = string.IsNullOrWhiteSpace(request.CustomerName) ? discount.CustomerName : request.CustomerName.Trim(),
            CustomerEmail = string.IsNullOrWhiteSpace(request.CustomerEmail) ? discount.CustomerEmail : request.CustomerEmail.Trim(),
            EventType = discount.EventType,
            EventId = discount.EventId,
            EventTitle = discount.EventTitle,
            Amount = discount.FinalAmount,
            Currency = discount.Currency,
            Status = "CREATED",
            ReservationExpiresAt = DateTime.UtcNow.AddMinutes(20),
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };
        await _db.DiscountPaymentAttempts.InsertOneAsync(attempt);

        var orderResult = await _paypal.CreateOrderAsync(discount.FinalAmount, discount.Currency, $"discount:{discount.Id}");
        if (!orderResult.Ok)
        {
            attempt.Status = "FAILED";
            attempt.FailureReason = orderResult.Error;
            attempt.UpdatedAt = DateTime.UtcNow;
            await _db.DiscountPaymentAttempts.ReplaceOneAsync(a => a.Id == attempt.Id, attempt);
            return BadRequest(ApiResponse.Error(orderResult.Error));
        }

        attempt.PayPalOrderId = orderResult.OrderId;
        attempt.UpdatedAt = DateTime.UtcNow;
        await _db.DiscountPaymentAttempts.ReplaceOneAsync(a => a.Id == attempt.Id, attempt);

        discount.Status = "RESERVED";
        discount.ReservedAt = DateTime.UtcNow;
        discount.ReservationExpiresAt = attempt.ReservationExpiresAt;
        discount.ReservationAttemptId = attempt.Id;
        await _db.PersonalizedDiscounts.ReplaceOneAsync(d => d.Id == discount.Id, discount);

        return Ok(ApiResponse.Ok(new { orderId = orderResult.OrderId, amount = discount.FinalAmount, currency = discount.Currency }));
    }

    [HttpPost("paypal/capture-order")]
    public async Task<ActionResult<ApiResponse<object>>> CaptureOrder([FromBody] CapturePaypalOrderRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.Token) || string.IsNullOrWhiteSpace(request.PaypalOrderId))
            return BadRequest(ApiResponse.Error("Missing checkout capture details."));

        var tokenHash = PayPalService.HashSecret(request.Token.Trim());
        var discount = await _db.PersonalizedDiscounts.Find(d => d.TokenHash == tokenHash).FirstOrDefaultAsync();
        if (discount == null)
            return NotFound(ApiResponse.Error("This offer link is invalid or no longer available."));

        var attempt = await _db.DiscountPaymentAttempts.Find(a => a.PayPalOrderId == request.PaypalOrderId).FirstOrDefaultAsync();
        if (attempt == null || attempt.DiscountId != discount.Id)
            return BadRequest(ApiResponse.Error("Payment attempt does not match this offer."));

        if (attempt.Status == "CAPTURED")
        {
            var existingRegistration = await _db.Registrations.Find(r => r.PaymentAttemptId == attempt.Id && r.Status == "CONFIRMED").FirstOrDefaultAsync();
            return Ok(ApiResponse.Ok(new
            {
                registrationId = existingRegistration?.Id ?? "",
                status = "COMPLETED",
                amount = attempt.Amount,
                currency = attempt.Currency
            }, "Payment already confirmed."));
        }

        var captureResult = await _paypal.CaptureOrderAsync(request.PaypalOrderId);
        if (!captureResult.Ok || captureResult.Status != "COMPLETED")
        {
            attempt.Status = "FAILED";
            attempt.FailureReason = string.IsNullOrWhiteSpace(captureResult.Error) ? captureResult.Status : captureResult.Error;
            attempt.UpdatedAt = DateTime.UtcNow;
            await _db.DiscountPaymentAttempts.ReplaceOneAsync(a => a.Id == attempt.Id, attempt);

            discount.Status = discount.ExpiresAt <= DateTime.UtcNow ? "EXPIRED" : "ACTIVE";
            discount.ReservedAt = null;
            discount.ReservationExpiresAt = null;
            discount.ReservationAttemptId = string.Empty;
            await _db.PersonalizedDiscounts.ReplaceOneAsync(d => d.Id == discount.Id, discount);
            return BadRequest(ApiResponse.Error("Payment was not completed."));
        }

        if (!string.Equals(captureResult.Currency?.ToUpperInvariant(), discount.Currency.ToUpperInvariant(), StringComparison.OrdinalIgnoreCase) ||
            Math.Abs(captureResult.CapturedAmount - discount.FinalAmount) > 0.01m)
        {
            _logger.LogWarning("PayPal capture mismatch for order {OrderId}: capture={CaptureAmount} {CaptureCurrency}, expected={ExpectedAmount} {ExpectedCurrency}", request.PaypalOrderId, captureResult.CapturedAmount, captureResult.Currency, discount.FinalAmount, discount.Currency);
            attempt.Status = "REQUIRES_RECONCILIATION";
            attempt.FailureReason = "Amount or currency mismatch";
            attempt.PayPalCaptureId = captureResult.CaptureId;
            attempt.UpdatedAt = DateTime.UtcNow;
            await _db.DiscountPaymentAttempts.ReplaceOneAsync(a => a.Id == attempt.Id, attempt);
            return BadRequest(ApiResponse.Error("Payment captured but could not be verified. Please contact support."));
        }

        attempt.Status = "CAPTURED";
        attempt.PayPalCaptureId = captureResult.CaptureId;
        if (string.IsNullOrWhiteSpace(attempt.CustomerName)) attempt.CustomerName = captureResult.PayerName;
        if (string.IsNullOrWhiteSpace(attempt.CustomerEmail)) attempt.CustomerEmail = captureResult.PayerEmail;
        attempt.UpdatedAt = DateTime.UtcNow;
        await _db.DiscountPaymentAttempts.ReplaceOneAsync(a => a.Id == attempt.Id, attempt);

        discount.Status = "REDEEMED";
        discount.RedemptionCount = 1;
        discount.RedeemedAt = DateTime.UtcNow;
        discount.PaymentAttemptId = attempt.Id;
        await _db.PersonalizedDiscounts.ReplaceOneAsync(d => d.Id == discount.Id, discount);

        var existingRegistration2 = await _db.Registrations.Find(r =>
            r.EventType == discount.EventType &&
            r.EventId == discount.EventId &&
            r.CustomerKey == discount.CustomerKey).FirstOrDefaultAsync();
        if (existingRegistration2 == null)
        {
            var registration = new Registration
            {
                EventType = discount.EventType,
                EventId = discount.EventId,
                EventTitle = discount.EventTitle,
                CustomerKey = discount.CustomerKey,
                CustomerName = attempt.CustomerName,
                CustomerEmail = attempt.CustomerEmail,
                PaymentAttemptId = attempt.Id,
                DiscountId = discount.Id,
                PayPalOrderId = request.PaypalOrderId,
                PayPalCaptureId = captureResult.CaptureId,
                AmountPaid = discount.FinalAmount,
                Currency = discount.Currency,
                Status = "CONFIRMED",
                CreatedAt = DateTime.UtcNow
            };
            await _db.Registrations.InsertOneAsync(registration);
            existingRegistration2 = registration;
        }

        return Ok(ApiResponse.Ok(new
        {
            registrationId = existingRegistration2.Id,
            status = "COMPLETED",
            amount = discount.FinalAmount,
            currency = discount.Currency
        }, "Registration confirmed."));
    }

    [HttpPost("event/validate")]
    public async Task<ActionResult<ApiResponse<EventCheckoutValidationResult>>> ValidateEvent([FromBody] EventCheckoutValidationRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.EventType) || string.IsNullOrWhiteSpace(request.EventId))
            return BadRequest(ApiResponse.Error("Event details are missing."));

        var fee = await _db.RegistrationFees.Find(f =>
            f.EventType == request.EventType.Trim() &&
            f.EventId == request.EventId.Trim() &&
            f.Active).FirstOrDefaultAsync();
        if (fee == null)
            return NotFound(ApiResponse.Error("Online registration is not available for this event yet."));

        if (!string.IsNullOrWhiteSpace(request.CustomerKey))
        {
            var paid = await _db.Registrations.Find(r =>
                r.EventType == fee.EventType &&
                r.EventId == fee.EventId &&
                r.CustomerKey == request.CustomerKey.Trim() &&
                r.Status == "CONFIRMED").FirstOrDefaultAsync();
            if (paid != null)
                return BadRequest(ApiResponse.Error("You have already registered for this event."));
        }

        var effectiveAmount = EffectiveAmount(fee);
        return Ok(ApiResponse.Ok(new EventCheckoutValidationResult
        {
            EventType = fee.EventType,
            EventId = fee.EventId,
            EventTitle = string.IsNullOrWhiteSpace(fee.EventTitle) ? fee.EventId : fee.EventTitle,
            Amount = effectiveAmount,
            OriginalAmount = fee.Amount,
            DiscountAmount = effectiveAmount < fee.Amount ? fee.Amount - effectiveAmount : 0m,
            Currency = fee.Currency
        }));
    }

    [HttpPost("event/paypal/create-order")]
    public async Task<ActionResult<ApiResponse<object>>> CreateEventOrder([FromBody] CreateEventPaypalOrderRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.EventType) || string.IsNullOrWhiteSpace(request.EventId) ||
            string.IsNullOrWhiteSpace(request.CustomerKey))
            return BadRequest(ApiResponse.Error("Missing required checkout details."));

        if (!_paypal.IsConfigured)
            return BadRequest(ApiResponse.Error("PayPal is not configured on the server."));

        var eventType = request.EventType.Trim();
        var eventId = request.EventId.Trim();
        var customerKey = request.CustomerKey.Trim();

        var fee = await _db.RegistrationFees.Find(f =>
            f.EventType == eventType && f.EventId == eventId && f.Active).FirstOrDefaultAsync();
        if (fee == null)
            return NotFound(ApiResponse.Error("Online registration is not available for this event yet."));

        var alreadyRegistered = await _db.Registrations.Find(r =>
            r.EventType == eventType &&
            r.EventId == eventId &&
            r.CustomerKey == customerKey &&
            r.Status == "CONFIRMED").FirstOrDefaultAsync();
        if (alreadyRegistered != null)
            return BadRequest(ApiResponse.Error("You have already registered for this event."));

        var existingAttempt = await _db.RegistrationPaymentAttempts.Find(a =>
            a.EventType == eventType &&
            a.EventId == eventId &&
            a.CustomerKey == customerKey &&
            a.Status == "CREATED" &&
            a.PayPalOrderId != null &&
            a.PayPalOrderId != "").SortByDescending(a => a.CreatedAt).FirstOrDefaultAsync();
        var effectiveAmount = EffectiveAmount(fee);
        if (existingAttempt != null && !string.IsNullOrWhiteSpace(existingAttempt.PayPalOrderId))
            return Ok(ApiResponse.Ok(new { orderId = existingAttempt.PayPalOrderId, amount = effectiveAmount, currency = fee.Currency }));

        var currency = string.IsNullOrWhiteSpace(fee.Currency) ? "GBP" : fee.Currency.Trim().ToUpperInvariant();
        var orderResult = await _paypal.CreateOrderAsync(effectiveAmount, currency, $"event:{eventType}:{eventId}");
        if (!orderResult.Ok)
            return BadRequest(ApiResponse.Error(orderResult.Error));

        var attempt = new RegistrationPaymentAttempt
        {
            EventType = eventType,
            EventId = eventId,
            EventTitle = string.IsNullOrWhiteSpace(fee.EventTitle) ? eventId : fee.EventTitle,
            CustomerKey = customerKey,
            CustomerName = string.IsNullOrWhiteSpace(request.CustomerName) ? "" : request.CustomerName.Trim(),
            CustomerEmail = string.IsNullOrWhiteSpace(request.CustomerEmail) ? "" : request.CustomerEmail.Trim(),
            PayPalOrderId = orderResult.OrderId,
            Amount = effectiveAmount,
            Currency = currency,
            Status = "CREATED",
            CreatedAt = DateTime.UtcNow,
            UpdatedAt = DateTime.UtcNow
        };
        await _db.RegistrationPaymentAttempts.InsertOneAsync(attempt);

        return Ok(ApiResponse.Ok(new { orderId = orderResult.OrderId, amount = effectiveAmount, currency = currency }));
    }

    [HttpPost("event/paypal/capture-order")]
    public async Task<ActionResult<ApiResponse<object>>> CaptureEventOrder([FromBody] CaptureEventPaypalOrderRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.PaypalOrderId))
            return BadRequest(ApiResponse.Error("Missing checkout capture details."));

        var attempt = await _db.RegistrationPaymentAttempts.Find(a => a.PayPalOrderId == request.PaypalOrderId).FirstOrDefaultAsync();
        if (attempt == null)
            return NotFound(ApiResponse.Error("Payment attempt not found."));

        if (attempt.Status == "CAPTURED")
        {
            var confirmed = await _db.Registrations.Find(r => r.PaymentAttemptId == attempt.Id).FirstOrDefaultAsync();
            return Ok(ApiResponse.Ok(new
            {
                registrationId = confirmed?.Id ?? "",
                status = "COMPLETED",
                amount = attempt.Amount,
                currency = attempt.Currency
            }, "Payment already confirmed."));
        }

        var captureResult = await _paypal.CaptureOrderAsync(request.PaypalOrderId);
        if (!captureResult.Ok || captureResult.Status != "COMPLETED")
        {
            attempt.Status = "FAILED";
            attempt.FailureReason = string.IsNullOrWhiteSpace(captureResult.Error) ? captureResult.Status : captureResult.Error;
            attempt.UpdatedAt = DateTime.UtcNow;
            await _db.RegistrationPaymentAttempts.ReplaceOneAsync(a => a.Id == attempt.Id, attempt);
            return BadRequest(ApiResponse.Error("Payment was not completed."));
        }

        if (!string.Equals(captureResult.Currency?.ToUpperInvariant(), attempt.Currency.ToUpperInvariant(), StringComparison.OrdinalIgnoreCase) ||
            Math.Abs(captureResult.CapturedAmount - attempt.Amount) > 0.01m)
        {
            _logger.LogWarning("PayPal event capture mismatch for order {OrderId}: capture={CaptureAmount} {CaptureCurrency}, expected={ExpectedAmount} {ExpectedCurrency}", request.PaypalOrderId, captureResult.CapturedAmount, captureResult.Currency, attempt.Amount, attempt.Currency);
            attempt.Status = "REQUIRES_RECONCILIATION";
            attempt.FailureReason = "Amount or currency mismatch";
            attempt.PayPalCaptureId = captureResult.CaptureId;
            attempt.UpdatedAt = DateTime.UtcNow;
            await _db.RegistrationPaymentAttempts.ReplaceOneAsync(a => a.Id == attempt.Id, attempt);
            return BadRequest(ApiResponse.Error("Payment captured but could not be verified. Please contact support."));
        }

        attempt.Status = "CAPTURED";
        attempt.PayPalCaptureId = captureResult.CaptureId;
        if (string.IsNullOrWhiteSpace(attempt.CustomerName)) attempt.CustomerName = captureResult.PayerName;
        if (string.IsNullOrWhiteSpace(attempt.CustomerEmail)) attempt.CustomerEmail = captureResult.PayerEmail;
        attempt.UpdatedAt = DateTime.UtcNow;
        await _db.RegistrationPaymentAttempts.ReplaceOneAsync(a => a.Id == attempt.Id, attempt);

        var registration = await _db.Registrations.Find(r =>
            r.PaymentAttemptId == attempt.Id ||
            (r.EventType == attempt.EventType && r.EventId == attempt.EventId && r.CustomerKey == attempt.CustomerKey)).FirstOrDefaultAsync();
        if (registration == null)
        {
            registration = new Registration
            {
                EventType = attempt.EventType,
                EventId = attempt.EventId,
                EventTitle = attempt.EventTitle,
                CustomerKey = attempt.CustomerKey,
                CustomerName = attempt.CustomerName,
                CustomerEmail = attempt.CustomerEmail,
                PaymentAttemptId = attempt.Id,
                PayPalOrderId = request.PaypalOrderId,
                PayPalCaptureId = captureResult.CaptureId,
                AmountPaid = attempt.Amount,
                Currency = attempt.Currency,
                Status = "CONFIRMED",
                CreatedAt = DateTime.UtcNow
            };
            await _db.Registrations.InsertOneAsync(registration);
        }

        return Ok(ApiResponse.Ok(new
        {
            registrationId = registration.Id,
            status = "COMPLETED",
            amount = attempt.Amount,
            currency = attempt.Currency
        }, "Registration confirmed."));
    }

    [HttpPost("paypal/webhook")]
    public async Task<IActionResult> PaypalWebhook()
    {
        using var reader = new StreamReader(Request.Body);
        var body = await reader.ReadToEndAsync();
        try
        {
            using var doc = JsonDocument.Parse(body);
            var eventId = doc.RootElement.TryGetProperty("id", out var idEl) ? idEl.GetString() ?? "" : "";
            var eventType = doc.RootElement.TryGetProperty("event_type", out var typeEl) ? typeEl.GetString() ?? "" : "";
            if (string.IsNullOrWhiteSpace(eventId))
                return Ok();

            var already = await _db.ProcessedWebhookEvents.Find(e => e.EventId == eventId).FirstOrDefaultAsync();
            if (already != null)
                return Ok();

            await _db.ProcessedWebhookEvents.InsertOneAsync(new ProcessedWebhookEvent
            {
                EventId = eventId,
                EventType = eventType,
                ProcessedAt = DateTime.UtcNow
            });

            _logger.LogInformation("Received PayPal webhook {EventId} {EventType}", eventId, eventType);
            return Ok();
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to process PayPal webhook");
            return Ok();
        }
    }

    private static decimal EffectiveAmount(RegistrationFee fee) =>
        fee.DiscountAmount.HasValue && fee.DiscountAmount.Value > 0 ? fee.DiscountAmount.Value : fee.Amount;
}
