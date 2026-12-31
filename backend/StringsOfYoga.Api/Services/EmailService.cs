using System.Net;
using System.Text;
using System.Text.Json;
using StringsOfYoga.Api.Models;

namespace StringsOfYoga.Api.Services;

public interface IEmailService
{
    Task<bool> SendContactNotificationAsync(ContactMessage message);
    Task<bool> SendEmailAsync(string toEmail, string toName, string subject, string textContent, string htmlContent, string? replyToEmail = null, string? replyToName = null);
    bool IsConfigured { get; }
}

/// <summary>
/// Sends email via the Brevo transactional API.
/// Best-effort: callers must never rely on this to succeed — the Mongo insert
/// is the source of truth for contact messages.
/// Reads the "Brevo" config section (falls back to the legacy "SendGrid" keys
/// so existing deployments keep working after an env rename).
/// </summary>
public class EmailService : IEmailService
{
    private const string BrevoEndpoint = "https://api.brevo.com/v3/smtp/email";

    private static readonly HttpClient _http = new();
    private readonly IConfiguration _config;
    private readonly ILogger<EmailService> _logger;

    public EmailService(IConfiguration config, ILogger<EmailService> logger)
    {
        _config = config;
        _logger = logger;
    }

    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(Key("ApiKey")) &&
        !string.IsNullOrWhiteSpace(Key("FromEmail"));

    public async Task<bool> SendContactNotificationAsync(ContactMessage message)
    {
        if (!IsConfigured || string.IsNullOrWhiteSpace(Key("ToEmail")))
        {
            _logger.LogWarning("Brevo is not configured; skipping contact notification email.");
            return false;
        }

        try
        {
            var fromEmail = Key("FromEmail")!;
            var fromName = Key("FromName");
            var toEmail = Key("ToEmail")!;

            var subject = string.IsNullOrWhiteSpace(message.Subject)
                ? "New contact message from Strings of Yoga"
                : $"Strings of Yoga — {message.Subject}";

            var name = WebUtility.HtmlEncode(message.Name);
            var email = WebUtility.HtmlEncode(message.Email);
            var subjectEncoded = WebUtility.HtmlEncode(message.Subject);
            var bodyEncoded = WebUtility.HtmlEncode(message.Message);

            var plainText = $"""
                New contact form submission

                Name:    {message.Name}
                Email:   {message.Email}
                Subject: {message.Subject}
                Received: {message.CreatedAt.ToLocalTime():f}

                Message:
                {message.Message}
                """;

            var html = $"""
                <div style="font-family:Arial, Helvetica, sans-serif; max-width:600px; margin:0 auto; padding:24px;">
                  <h2 style="margin:0 0 4px; color:#8a5a3b;">New contact submission</h2>
                  <p style="color:#999; margin:0 0 24px;">Strings of Yoga contact form</p>
                  <table style="width:100%; border-collapse:collapse; font-size:14px;">
                    <tr><td style="padding:6px 0; color:#888;"><strong>Name</strong></td><td>{name}</td></tr>
                    <tr><td style="padding:6px 0; color:#888;"><strong>Email</strong></td><td>{email}</td></tr>
                    <tr><td style="padding:6px 0; color:#888;"><strong>Subject</strong></td><td>{subjectEncoded}</td></tr>
                    <tr><td style="padding:6px 0; color:#888;"><strong>Received</strong></td><td>{message.CreatedAt.ToLocalTime():f}</td></tr>
                  </table>
                  <div style="margin-top:20px; padding:16px; background:#f7f3ee; border-radius:8px; border-left:4px solid #a3775a;">
                    {bodyEncoded.Replace("\n", "<br/>")}
                  </div>
                </div>
                """;

            var payload = JsonSerializer.Serialize(new
            {
                sender = new { name = string.IsNullOrWhiteSpace(fromName) ? "Strings of Yoga" : fromName, email = fromEmail },
                to = new[] { new { email = toEmail } },
                replyTo = new { name = message.Name, email = message.Email },
                subject,
                htmlContent = html,
                textContent = plainText
            }, new JsonSerializerOptions { DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull });

            using var request = new HttpRequestMessage(HttpMethod.Post, BrevoEndpoint)
            {
                Content = new StringContent(payload, Encoding.UTF8, "application/json"),
                Version = HttpVersion.Version11
            };
            request.Headers.Add("api-key", Key("ApiKey"));
            request.Headers.Accept.ParseAdd("application/json");

            using var response = await _http.SendAsync(request);

            if (!response.IsSuccessStatusCode)
            {
                var body = await response.Content.ReadAsStringAsync();
                _logger.LogError("Brevo returned {StatusCode}: {Body}", response.StatusCode, body);
                return false;
            }

            _logger.LogInformation("Contact notification email sent for {Id}", message.Id);
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to send contact notification email.");
            return false;
        }
    }

    public async Task<bool> SendEmailAsync(
        string toEmail,
        string toName,
        string subject,
        string textContent,
        string htmlContent,
        string? replyToEmail = null,
        string? replyToName = null)
    {
        if (!IsConfigured)
        {
            _logger.LogWarning("Brevo is not configured; skipping email to {Email}.", toEmail);
            return false;
        }

        try
        {
            var fromEmail = Key("FromEmail")!;
            var fromName = Key("FromName");

            var payload = JsonSerializer.Serialize(new
            {
                sender = new { name = string.IsNullOrWhiteSpace(fromName) ? "Strings of Yoga" : fromName, email = fromEmail },
                to = new[] { new { email = toEmail, name = toName } },
                replyTo = string.IsNullOrWhiteSpace(replyToEmail)
                    ? null
                    : new { name = replyToName ?? replyToEmail, email = replyToEmail },
                subject,
                htmlContent,
                textContent
            }, new JsonSerializerOptions { DefaultIgnoreCondition = System.Text.Json.Serialization.JsonIgnoreCondition.WhenWritingNull });

            using var request = new HttpRequestMessage(HttpMethod.Post, BrevoEndpoint)
            {
                Content = new StringContent(payload, Encoding.UTF8, "application/json"),
                Version = HttpVersion.Version11
            };
            request.Headers.Add("api-key", Key("ApiKey"));
            request.Headers.Accept.ParseAdd("application/json");

            using var response = await _http.SendAsync(request);
            if (!response.IsSuccessStatusCode)
            {
                var body = await response.Content.ReadAsStringAsync();
                _logger.LogError("Brevo returned {StatusCode}: {Body}", response.StatusCode, body);
                return false;
            }

            _logger.LogInformation("Email sent to {Email}", toEmail);
            return true;
        }
        catch (Exception ex)
        {
            _logger.LogError(ex, "Failed to send email to {Email}", toEmail);
            return false;
        }
    }

    /// <summary>Reads from the Brevo section first, falling back to the legacy SendGrid keys.</summary>
    private string? Key(string name) =>
        _config[$"Brevo:{name}"] ?? _config[$"SendGrid:{name}"];
}