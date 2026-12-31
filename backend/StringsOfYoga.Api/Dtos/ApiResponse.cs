namespace StringsOfYoga.Api.Dtos;

public class ApiResponse
{
    public bool Success { get; set; }
    public string Message { get; set; } = string.Empty;

    public static ApiResponse Ok(string message = "") =>
        new() { Success = true, Message = message };

    public static ApiResponse<T> Ok<T>(T data, string message = "") =>
        new() { Success = true, Data = data, Message = message };

    public static ApiResponse Error(string message) =>
        new() { Success = false, Message = message };
}

public class ApiResponse<T> : ApiResponse
{
    public T? Data { get; set; }
}

public class AuthLoginRequest
{
    public string Password { get; set; } = string.Empty;
}

public class ChangePasswordRequest
{
    public string CurrentPassword { get; set; } = string.Empty;
    public string NewPassword { get; set; } = string.Empty;
}

public class LoginResponse
{
    public string Token { get; set; } = string.Empty;
    public int ExpiresIn { get; set; }
}

public class ContactRequest
{
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string? Subject { get; set; }
    public string Message { get; set; } = string.Empty;
}

public class RegistrationFeeRequest
{
    public string EventType { get; set; } = string.Empty;
    public string EventId { get; set; } = string.Empty;
    public string EventTitle { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public decimal? DiscountAmount { get; set; }
    public string Currency { get; set; } = "GBP";
    public bool Active { get; set; } = true;
}

public class RegistrationEnquiryCreateRequest
{
    public string Name { get; set; } = string.Empty;
    public string Email { get; set; } = string.Empty;
    public string Phone { get; set; } = string.Empty;
    public string Category { get; set; } = "Registration Assistance";
    public string Message { get; set; } = string.Empty;
    public string EventType { get; set; } = string.Empty;
    public string EventId { get; set; } = string.Empty;
    public string EventTitle { get; set; } = string.Empty;
    public string CustomerKey { get; set; } = string.Empty;
}

public class AdminEnquiryUpdateRequest
{
    public string? Status { get; set; }
    public string? AdminResponse { get; set; }
}

public class GenerateOfferRequest
{
    public string DiscountType { get; set; } = "Fixed";
    public decimal DiscountValue { get; set; }
    public string ExpiryPreset { get; set; } = "1h";
    public DateTime? CustomExpiresAt { get; set; }
    public string Notes { get; set; } = string.Empty;
}

public class SendOfferRequest
{
    public string Channel { get; set; } = "email";
}

public class DiscountCheckoutValidationRequest
{
    public string Token { get; set; } = string.Empty;
    public string CustomerKey { get; set; } = string.Empty;
}

public class CreatePaypalOrderRequest
{
    public string Token { get; set; } = string.Empty;
    public string CustomerKey { get; set; } = string.Empty;
    public string CustomerName { get; set; } = string.Empty;
    public string CustomerEmail { get; set; } = string.Empty;
}

public class CapturePaypalOrderRequest
{
    public string Token { get; set; } = string.Empty;
    public string PaypalOrderId { get; set; } = string.Empty;
}

public class DiscountPublicDto
{
    public string DisplayCode { get; set; } = string.Empty;
    public string EventTitle { get; set; } = string.Empty;
    public string EventType { get; set; } = string.Empty;
    public string EventId { get; set; } = string.Empty;
    public decimal OriginalAmount { get; set; }
    public decimal DiscountAmount { get; set; }
    public decimal FinalAmount { get; set; }
    public string Currency { get; set; } = "GBP";
    public DateTime ExpiresAt { get; set; }
    public string Status { get; set; } = string.Empty;
}

public class EventCheckoutValidationRequest
{
    public string EventType { get; set; } = string.Empty;
    public string EventId { get; set; } = string.Empty;
    public string CustomerKey { get; set; } = string.Empty;
}

public class EventCheckoutValidationResult
{
    public string EventType { get; set; } = string.Empty;
    public string EventId { get; set; } = string.Empty;
    public string EventTitle { get; set; } = string.Empty;
    public decimal Amount { get; set; }
    public decimal OriginalAmount { get; set; }
    public decimal DiscountAmount { get; set; }
    public string Currency { get; set; } = "GBP";
}

public class CreateEventPaypalOrderRequest
{
    public string EventType { get; set; } = string.Empty;
    public string EventId { get; set; } = string.Empty;
    public string CustomerKey { get; set; } = string.Empty;
    public string CustomerName { get; set; } = string.Empty;
    public string CustomerEmail { get; set; } = string.Empty;
}

public class CaptureEventPaypalOrderRequest
{
    public string PaypalOrderId { get; set; } = string.Empty;
}
