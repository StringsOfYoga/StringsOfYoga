using MongoDB.Bson;
using MongoDB.Bson.Serialization.Attributes;

namespace StringsOfYoga.Api.Models;

public class BlogPost
{
    [BsonId]
    [BsonRepresentation(BsonType.ObjectId)]
    public string Id { get; set; } = string.Empty;

    public string Slug { get; set; } = string.Empty;
    public string Title { get; set; } = string.Empty;
    public string Excerpt { get; set; } = string.Empty;
    public string Category { get; set; } = string.Empty;
    public string Author { get; set; } = string.Empty;
    public DateTime Date { get; set; } = DateTime.UtcNow;
    public string CoverImage { get; set; } = string.Empty;
    public string CoverImagePublicId { get; set; } = string.Empty;

    /// <summary>Optional YouTube/video URL to embed at the top of the post body.</summary>
    public string VideoUrl { get; set; } = string.Empty;

    /// <summary>Rich text (HTML) body produced by the Quill editor.</summary>
    public string Body { get; set; } = string.Empty;

    /// <summary>Number of minutes to read, auto-computed from the plain-text length.</summary>
    public int ReadMinutes { get; set; }

    /// <summary>True when the post is hosted on an external website.</summary>
    public bool IsExternal { get; set; }

    /// <summary>Target URL when <see cref="IsExternal"/> is true.</summary>
    public string ExternalUrl { get; set; } = string.Empty;

    public bool Featured { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}

/// <summary>Shared utility for computing read time and slugging from a title.</summary>
public static class BlogHelpers
{
    public static int ComputeReadMinutes(string title, string body)
    {
        var text = $"{title} {StripHtml(body)}".Trim();
        if (string.IsNullOrWhiteSpace(text)) return 1;
        var words = text.Split(new[] { ' ', '\t', '\n', '\r' },
            StringSplitOptions.RemoveEmptyEntries | StringSplitOptions.TrimEntries);
        return Math.Max(1, (int)Math.Ceiling(words.Length / 200.0));
    }

    public static string StripHtml(string? html)
    {
        if (string.IsNullOrWhiteSpace(html)) return string.Empty;
        var text = System.Text.RegularExpressions.Regex.Replace(html, "<[^>]*>", " ");
        return System.Net.WebUtility.HtmlDecode(text);
    }

    public static string Slugify(string? title)
    {
        if (string.IsNullOrWhiteSpace(title)) return string.Empty;
        var normalized = title.Trim().ToLowerInvariant();
        var builder = new System.Text.StringBuilder();
        foreach (var ch in normalized)
        {
            if (char.IsLetterOrDigit(ch))
                builder.Append(ch);
            else if (ch is ' ' or '-' or '_')
                builder.Append('-');
        }
        var slug = builder.ToString().Trim('-');
        while (slug.Contains("--"))
            slug = slug.Replace("--", "-");
        return slug.Length == 0 ? Guid.NewGuid().ToString("N")[..8] : slug;
    }

    public static string NormalizeSlug(string? slug)
    {
        if (string.IsNullOrWhiteSpace(slug)) return string.Empty;
        var normalized = slug.Trim().ToLowerInvariant();
        var builder = new System.Text.StringBuilder();
        foreach (var ch in normalized)
        {
            if (char.IsLetterOrDigit(ch))
                builder.Append(ch);
            else if (ch is ' ' or '-' or '_')
                builder.Append('-');
        }
        var result = builder.ToString().Trim('-');
        while (result.Contains("--"))
            result = result.Replace("--", "-");
        return result.Length == 0 ? Guid.NewGuid().ToString("N")[..8] : result;
    }
}