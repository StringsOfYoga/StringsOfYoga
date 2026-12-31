using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using StringsOfYoga.Api.Dtos;
using StringsOfYoga.Api.Services;

namespace StringsOfYoga.Api.Controllers;

[ApiController]
[Route("api/[controller]")]
public class AuthController : ControllerBase
{
    private readonly AuthService _auth;

    public AuthController(AuthService auth)
    {
        _auth = auth;
    }

    [HttpPost("login")]
    public async Task<ActionResult<ApiResponse<LoginResponse>>> Login([FromBody] AuthLoginRequest request)
    {
        if (!await _auth.ValidatePasswordAsync(request.Password))
            return Unauthorized(ApiResponse.Error("Invalid password."));

        var response = _auth.CreateToken();
        return Ok(ApiResponse.Ok(response));
    }

    [Authorize]
    [HttpPost("change-password")]
    public async Task<ActionResult<ApiResponse<object>>> ChangePassword([FromBody] ChangePasswordRequest request)
    {
        if (string.IsNullOrWhiteSpace(request.CurrentPassword) || string.IsNullOrWhiteSpace(request.NewPassword))
            return BadRequest(ApiResponse.Error("Current and new password are required."));

        if (request.NewPassword.Trim().Length < 8)
            return BadRequest(ApiResponse.Error("New password must be at least 8 characters."));

        if (request.NewPassword == request.CurrentPassword)
            return BadRequest(ApiResponse.Error("New password must be different from the current password."));

        try
        {
            await _auth.ChangePasswordAsync(request.CurrentPassword, request.NewPassword);
            return Ok(ApiResponse.Ok<object>(new { changed = true }, "Password updated."));
        }
        catch (InvalidOperationException ex)
        {
            return BadRequest(ApiResponse.Error(ex.Message));
        }
    }
}
