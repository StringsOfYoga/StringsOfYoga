using System.Net;
using SendGrid;
using SendGrid.Helpers.Mail;
using StringsOfYoga.Api.Models;

namespace StringsOfYoga.Api.Services;

public interface IEmailService
{
    Task<bool> SendContactNotificationAsync(ContactMessage message);
    bool IsConfigured { get; }
}

/// <summary>
/// Sends email via the SendGrid free tier (100 emails/day).
/// Best-effort: callers must never rely on this to succeed — the Mongo insert
/// is the source of truth for contact messages.
/// </summary>
public class EmailService : IEmailService
{
    private readonly IConfiguration _config;
    private readonly ILogger<EmailService> _logger;

    public EmailService(IConfiguration config, ILogger<EmailService> logger)
    {
        _config = config;
        _logger = logger;
    }

    public bool IsConfigured =>
        !string.IsNullOrWhiteSpace(_config["SendGrid:ApiKey"]) &&
        !string.IsNullOrWhiteSpace(_config["SendGrid:FromEmail"]) &&
        !string.IsNullOrWhiteSpace(_config["SendGrid:ToEmail"]);

    public async Task<bool> SendContactNotificationAsync(ContactMessage message)
    {
        if (!IsConfigured)
        {
            _logger.LogWarning("SendGrid is not configured; skipping contact notification email.");
            return false;
        }

        try
        {
            var client = new SendGridClient(_config["SendGrid:ApiKey"]);
            var from = new EmailAddress(_config["SendGrid:FromEmail"], _config["SendGrid:FromName"]);
            var to = new EmailAddress(_config["SendGrid:ToEmail"]);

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

            var msg = MailHelper.CreateSingleEmail(from, to, subject, plainText, html);
            var response = await client.SendEmailAsync(msg);

            if (!response.IsSuccessStatusCode)
            {
                var body = await response.Body.ReadAsStringAsync();
                _logger.LogError("SendGrid returned {StatusCode}: {Body}", response.StatusCode, body);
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
}