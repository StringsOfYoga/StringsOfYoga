using System.IdentityModel.Tokens.Jwt;
using System.Security.Claims;
using System.Security.Cryptography;
using System.Text;
using Microsoft.IdentityModel.Tokens;
using MongoDB.Driver;
using StringsOfYoga.Api.Data;
using StringsOfYoga.Api.Dtos;
using StringsOfYoga.Api.Models;

namespace StringsOfYoga.Api.Services;

public class AuthService
{
    private const int Pbkdf2Iterations = 100000;
    private const int HashSize = 32;
    private readonly IConfiguration _config;
    private readonly MongoDbContext _db;

    public AuthService(IConfiguration config, MongoDbContext db)
    {
        _config = config;
        _db = db;
    }

    public async Task<bool> ValidatePasswordAsync(string password)
    {
        if (string.IsNullOrEmpty(password)) return false;
        var setting = await _db.AdminSettings.Find(s => s.Id == "admin").FirstOrDefaultAsync();
        if (!string.IsNullOrWhiteSpace(setting?.PasswordHash))
            return VerifyHash(password, setting.PasswordHash);

        var expected = _config["Admin:Password"] ?? string.Empty;
        if (string.IsNullOrEmpty(expected) || password != expected) return false;
        await SavePasswordAsync(password);
        return true;
    }

    public async Task ChangePasswordAsync(string currentPassword, string newPassword)
    {
        var setting = await _db.AdminSettings.Find(s => s.Id == "admin").FirstOrDefaultAsync();
        var hasHash = !string.IsNullOrWhiteSpace(setting?.PasswordHash);

        if (hasHash)
        {
            if (!VerifyHash(currentPassword, setting!.PasswordHash))
                throw new InvalidOperationException("Current password is incorrect.");
        }
        else
        {
            var expected = _config["Admin:Password"] ?? string.Empty;
            if (string.IsNullOrEmpty(currentPassword) || currentPassword != expected)
                throw new InvalidOperationException("Current password is incorrect.");
        }

        await SavePasswordAsync(newPassword);
    }

    private async Task SavePasswordAsync(string password)
    {
        var hash = HashPassword(password);
        var update = Builders<AdminSetting>.Update
            .Set(s => s.PasswordHash, hash)
            .Set(s => s.UpdatedAt, DateTime.UtcNow)
            .SetOnInsert(s => s.Id, "admin");
        await _db.AdminSettings.UpdateOneAsync(s => s.Id == "admin", update, new UpdateOptions { IsUpsert = true });
    }

    private static string HashPassword(string password)
    {
        var salt = RandomNumberGenerator.GetBytes(16);
        var hash = Rfc2898DeriveBytes.Pbkdf2(password, salt, Pbkdf2Iterations, HashAlgorithmName.SHA256, HashSize);
        return $"v1.{Pbkdf2Iterations}.{Convert.ToBase64String(salt)}.{Convert.ToBase64String(hash)}";
    }

    private static bool VerifyHash(string password, string stored)
    {
        var parts = stored.Split('.', 4);
        if (parts.Length != 4 || parts[0] != "v1") return false;
        if (!int.TryParse(parts[1], out var iterations)) return false;
        var salt = Convert.FromBase64String(parts[2]);
        var expected = Convert.FromBase64String(parts[3]);
        var actual = Rfc2898DeriveBytes.Pbkdf2(password, salt, iterations, HashAlgorithmName.SHA256, expected.Length);
        return CryptographicOperations.FixedTimeEquals(actual, expected);
    }

    public LoginResponse CreateToken()
    {
        var expiresInMinutes = _config.GetValue<int?>("Jwt:ExpiresInMinutes") ?? 1440;

        var claims = new[]
        {
            new Claim(JwtRegisteredClaimNames.Sub, "admin"),
            new Claim(JwtRegisteredClaimNames.Jti, Guid.NewGuid().ToString()),
            new Claim("role", "admin")
        };

        var secret = _config["Jwt:Secret"] ?? string.Empty;
        var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret));
        var credentials = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        var token = new JwtSecurityToken(
            issuer: _config["Jwt:Issuer"],
            audience: _config["Jwt:Audience"],
            claims: claims,
            expires: DateTime.UtcNow.AddMinutes(expiresInMinutes),
            signingCredentials: credentials);

        return new LoginResponse
        {
            Token = new JwtSecurityTokenHandler().WriteToken(token),
            ExpiresIn = expiresInMinutes * 60
        };
    }
}
