using MongoDB.Bson.Serialization.Attributes;

namespace StringsOfYoga.Api.Models;

public class AdminSetting
{
    [BsonId]
    public string Id { get; set; } = "admin";

    public string PasswordHash { get; set; } = string.Empty;
    public DateTime UpdatedAt { get; set; } = DateTime.UtcNow;
}
