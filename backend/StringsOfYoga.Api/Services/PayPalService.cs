using System.Globalization;
using System.Net.Http.Headers;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using Microsoft.Extensions.Options;

namespace StringsOfYoga.Api.Services;

public class PayPalSettings
{
    public string ClientId { get; set; } = string.Empty;
    public string ClientSecret { get; set; } = string.Empty;
    public string Mode { get; set; } = "sandbox";
}

public class PayPalService
{
    private static readonly HttpClient Http = new();
    private readonly PayPalSettings _settings;
    private readonly ILogger<PayPalService> _logger;

    public PayPalService(IOptions<PayPalSettings> settings, ILogger<PayPalService> logger)
    {
        _settings = settings.Value;
        _logger = logger;
    }

    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(_settings.ClientId) && !string.IsNullOrWhiteSpace(_settings.ClientSecret);

    private string BaseUrl => (_settings.Mode ?? "sandbox").ToLowerInvariant() == "live"
        ? "https://api-m.paypal.com"
        : "https://api-m.sandbox.paypal.com";

    public async Task<(bool Ok, string AccessToken, string Error)> GetAccessTokenAsync()
    {
        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, $"{BaseUrl}/v1/oauth2/token");
            var auth = Convert.ToBase64String(Encoding.UTF8.GetBytes($"{_settings.ClientId}:{_settings.ClientSecret}"));
            request.Headers.Authorization = new AuthenticationHeaderValue("Basic", auth);
            request.Content = new FormUrlEncodedContent(new Dictionary<string, string>
            {
                ["grant_type"] = "client_credentials"
            });
            var response = await Http.SendAsync(request);
            var body = await response.Content.ReadAsStringAsync();
            if (!response.IsSuccessStatusCode)
            {
                _logger.LogError("PayPal token request failed: {Status} {Body}", response.StatusCode, body);
                return (false, "", "Unable to authenticate with PayPal.");
            }
            using var doc = JsonDocument.Parse(body);
            var token = doc.RootElement.GetProperty("access_token").GetString() ?? "";
            return (true, token, "");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "PayPal token request exception");
            return (false, "", "Unable to authenticate with PayPal.");
        }
    }

    public async Task<(bool Ok, string OrderId, string Error)> CreateOrderAsync(decimal amount, string currency, string reference)
    {
        var tokenResult = await GetAccessTokenAsync();
        if (!tokenResult.Ok) return (false, "", tokenResult.Error);

        var payload = new
        {
            intent = "CAPTURE",
            purchase_units = new[]
            {
                new
                {
                    reference_id = reference,
                    amount = new
                    {
                        currency_code = currency.ToUpperInvariant(),
                        value = amount.ToString("0.00", CultureInfo.InvariantCulture)
                    }
                }
            }
        };

        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, $"{BaseUrl}/v2/checkout/orders");
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", tokenResult.AccessToken);
            request.Content = new StringContent(JsonSerializer.Serialize(payload), Encoding.UTF8, "application/json");
            var response = await Http.SendAsync(request);
            var body = await response.Content.ReadAsStringAsync();
            if (!response.IsSuccessStatusCode)
            {
                _logger.LogError("PayPal create order failed: {Status} {Body}", response.StatusCode, body);
                return (false, "", "Unable to create PayPal order.");
            }
            using var doc = JsonDocument.Parse(body);
            var id = doc.RootElement.GetProperty("id").GetString() ?? "";
            return (true, id, "");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "PayPal create order exception");
            return (false, "", "Unable to create PayPal order.");
        }
    }

    public async Task<(bool Ok, string Status, string CaptureId, decimal CapturedAmount, string Currency, string PayerName, string PayerEmail, string Error)> CaptureOrderAsync(string orderId)
    {
        var tokenResult = await GetAccessTokenAsync();
        if (!tokenResult.Ok) return (false, "", "", 0m, "", "", "", tokenResult.Error);

        try
        {
            using var request = new HttpRequestMessage(HttpMethod.Post, $"{BaseUrl}/v2/checkout/orders/{orderId}/capture");
            request.Headers.Authorization = new AuthenticationHeaderValue("Bearer", tokenResult.AccessToken);
            request.Content = new StringContent("{}", Encoding.UTF8, "application/json");
            var response = await Http.SendAsync(request);
            var body = await response.Content.ReadAsStringAsync();
            if (!response.IsSuccessStatusCode)
            {
                _logger.LogError("PayPal capture failed: {Status} {Body}", response.StatusCode, body);
                return (false, "", "", 0m, "", "", "", "Unable to capture PayPal payment.");
            }
            using var doc = JsonDocument.Parse(body);
            var status = doc.RootElement.TryGetProperty("status", out var statusEl) ? statusEl.GetString() ?? "" : "";
            string captureId = "";
            decimal amount = 0m;
            string currency = "GBP";
            if (doc.RootElement.TryGetProperty("purchase_units", out var units) && units.GetArrayLength() > 0)
            {
                var unit = units[0];
                if (unit.TryGetProperty("payments", out var payments) &&
                    payments.TryGetProperty("captures", out var captures) &&
                    captures.GetArrayLength() > 0)
                {
                    var capture = captures[0];
                    captureId = capture.TryGetProperty("id", out var cid) ? cid.GetString() ?? "" : "";
                    if (capture.TryGetProperty("amount", out var amt))
                    {
                        var value = amt.TryGetProperty("value", out var v) ? v.GetString() ?? "0" : "0";
                        currency = amt.TryGetProperty("currency_code", out var c) ? c.GetString() ?? "GBP" : "GBP";
                        decimal.TryParse(value, NumberStyles.Any, CultureInfo.InvariantCulture, out amount);
                    }
                }
            }
            var payerName = "";
            var payerEmail = "";
            if (doc.RootElement.TryGetProperty("payer", out var payer))
            {
                payerEmail = payer.TryGetProperty("email_address", out var emailEl) ? emailEl.GetString() ?? "" : "";
                if (payer.TryGetProperty("name", out var nameEl))
                {
                    var given = nameEl.TryGetProperty("given_name", out var givenEl) ? givenEl.GetString() ?? "" : "";
                    var surname = nameEl.TryGetProperty("surname", out var surnameEl) ? surnameEl.GetString() ?? "" : "";
                    payerName = $"{given} {surname}".Trim();
                }
            }
            return (true, status, captureId, amount, currency, payerName, payerEmail, "");
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "PayPal capture exception");
            return (false, "", "", 0m, "", "", "", "Unable to capture PayPal payment.");
        }
    }

    public static string HashSecret(string secret)
    {
        var bytes = SHA256.HashData(Encoding.UTF8.GetBytes(secret));
        return Convert.ToHexString(bytes).ToLowerInvariant();
    }

    public static string GenerateSecureToken()
    {
        return Convert.ToHexString(RandomNumberGenerator.GetBytes(24));
    }

    public static string GenerateDisplayCode()
    {
        return "REG-" + Convert.ToHexString(RandomNumberGenerator.GetBytes(3)).ToUpperInvariant();
    }
}
