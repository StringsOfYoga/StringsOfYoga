using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace StringsOfYoga.Api.Models;

public class RegistrationFee
{
    [BsonId]
    [BsonRepresentation(BsonType.ObjectId)]
    public string Id { get; set; } = string.Empty;

    public string EventType { get; set; } = string.Empty;
    public string EventId { get; set; } = string.Empty;
    public string EventTitle { get; set; } = string.Empty;

    [BsonRepresentation(BsonType.Decimal128)]
    public decimal Amount { get; set; }

    [BsonRepresentation(BsonType.Decimal128)]
    public decimal? DiscountAmount { get; set; }

    public string Currency { get; set; } = "GBP";
    public bool Active { get; set; } = true;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class RegistrationEnquiry
{
    [BsonId]
    [BsonRepresentation(BsonType.ObjectId)]
    public string Id { get; set; } = string.Empty;

    public string Reference { get; set; } = string.Empty;
    public string CustomerKey { get; set; } = string.Empty;
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string Category { get; set; } = "Registration Assistance";
    public string Message { get; set; } = string.Empty;
    public string EventType { get; set; } = string.Empty;
    public string EventId { get; set; } = string.Empty;
    public string EventTitle { get; set; } = string.Empty;
    public string Status { get; set; } = "PENDING";
    public string AdminResponse { get; set; } = string.Empty;
    public string RelatedRegistrationId { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class PersonalizedDiscount
{
    [BsonId]
    [BsonRepresentation(BsonType.ObjectId)]
    public string Id { get; set; } = string.Empty;

    public string EnquiryId { get; set; } = string.Empty;
    public string CustomerKey { get; set; } = string.Empty;
    public string CustomerName { get; set; } = string.Empty;
    public string CustomerEmail { get; set; } = string.Empty;
    public string CustomerEmailHash { get; set; } = string.Empty;
    public string EventType { get; set; } = string.Empty;
    public string EventId { get; set; } = string.Empty;
    public string EventTitle { get; set; } = string.Empty;
    public string DisplayCode { get; set; } = string.Empty;
    public string CodeHash { get; set; } = string.Empty;
    public string TokenHash { get; set; } = string.Empty;

    [BsonRepresentation(BsonType.Decimal128)]
    public decimal OriginalAmount { get; set; }

    public string DiscountType { get; set; } = "Fixed";

    [BsonRepresentation(BsonType.Decimal128)]
    public decimal DiscountValue { get; set; }

    [BsonRepresentation(BsonType.Decimal128)]
    public decimal DiscountAmount { get; set; }

    [BsonRepresentation(BsonType.Decimal128)]
    public decimal FinalAmount { get; set; }

    public string Currency { get; set; } = "GBP";
    public string Status { get; set; } = "ACTIVE";
    public int UsageLimit { get; set; } = 1;
    public int RedemptionCount { get; set; }
    public string CreatedBy { get; set; } = "admin";
    public string Notes { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime ExpiresAt { get; set; } = DateTime.UtcNow.AddHours(1);
    public DateTime? ReservedAt { get; set; }
    public DateTime? ReservationExpiresAt { get; set; }
    public string ReservationAttemptId { get; set; } = string.Empty;

    [MongoDB.Bson.Serialization.Attributes.BsonIgnore]
    public string? OfferLink { get; set; }

    public DateTime? RedeemedAt { get; set; }
    public DateTime? RevokedAt { get; set; }
    public string PaymentAttemptId { get; set; } = string.Empty;
    public string DeliveryStatus { get; set; } = "NOT_SENT";
    public string DeliveryError { get; set; } = string.Empty;
    public DateTime? SentAt { get; set; }
}

public class DiscountPaymentAttempt
{
    [BsonId]
    [BsonRepresentation(BsonType.ObjectId)]
    public string Id { get; set; } = string.Empty;

    public string DiscountId { get; set; } = string.Empty;
    public string CustomerKey { get; set; } = string.Empty;
    public string CustomerName { get; set; } = string.Empty;
    public string CustomerEmail { get; set; } = string.Empty;
    public string EventType { get; set; } = string.Empty;
    public string EventId { get; set; } = string.Empty;
    public string EventTitle { get; set; } = string.Empty;
    public string PayPalOrderId { get; set; } = string.Empty;
    public string PayPalCaptureId { get; set; } = string.Empty;

    [BsonRepresentation(BsonType.Decimal128)]
    public decimal Amount { get; set; }

    public string Currency { get; set; } = "GBP";
    public string Status { get; set; } = "CREATED";
    public string FailureReason { get; set; } = string.Empty;
    public DateTime? ReservationExpiresAt { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class RegistrationPaymentAttempt
{
    [BsonId]
    [BsonRepresentation(BsonType.ObjectId)]
    public string Id { get; set; } = string.Empty;

    public string EventType { get; set; } = string.Empty;
    public string EventId { get; set; } = string.Empty;
    public string EventTitle { get; set; } = string.Empty;
    public string CustomerKey { get; set; } = string.Empty;
    public string CustomerName { get; set; } = string.Empty;
    public string CustomerEmail { get; set; } = string.Empty;
    public string? PayPalOrderId { get; set; }
    public string PayPalCaptureId { get; set; } = string.Empty;

    [BsonRepresentation(BsonType.Decimal128)]
    public decimal Amount { get; set; }

    public string Currency { get; set; } = "GBP";
    public string Status { get; set; } = "CREATED";
    public string FailureReason { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

public class Registration
{
    [BsonId]
    [BsonRepresentation(BsonType.ObjectId)]
    public string Id { get; set; } = string.Empty;

    public string EventType { get; set; } = string.Empty;
    public string EventId { get; set; } = string.Empty;
    public string EventTitle { get; set; } = string.Empty;
    public string CustomerKey { get; set; } = string.Empty;
    public string CustomerName { get; set; } = string.Empty;
    public string CustomerEmail { get; set; } = string.Empty;
    public string PaymentAttemptId { get; set; } = string.Empty;
    public string DiscountId { get; set; } = string.Empty;
    public string PayPalOrderId { get; set; } = string.Empty;
    public string PayPalCaptureId { get; set; } = string.Empty;

    [BsonRepresentation(BsonType.Decimal128)]
    public decimal AmountPaid { get; set; }

    public string Currency { get; set; } = "GBP";
    public string Status { get; set; } = "CONFIRMED";
    public string ReconciliationNote { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class AdminAuditLog
{
    [BsonId]
    [BsonRepresentation(BsonType.ObjectId)]
    public string Id { get; set; } = string.Empty;

    public string Action { get; set; } = string.Empty;
    public string EntityType { get; set; } = string.Empty;
    public string EntityId { get; set; } = string.Empty;
    public string PerformedBy { get; set; } = "admin";
    public string Details { get; set; } = string.Empty;
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
}

public class ProcessedWebhookEvent
{
    [BsonId]
    [BsonRepresentation(BsonType.ObjectId)]
    public string Id { get; set; } = string.Empty;

    public string EventId { get; set; } = string.Empty;
    public string EventType { get; set; } = string.Empty;
    public DateTime ProcessedAt { get; set; } = DateTime.UtcNow;
}
