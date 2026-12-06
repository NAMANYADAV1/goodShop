using System.ComponentModel.DataAnnotations;
using Ecommerce.Api.Models;

namespace Ecommerce.Api.DTOs;

public sealed record RegisterRequest
{
    [Required, StringLength(80, MinimumLength = 2)]
    public required string Name { get; init; }

    [Required, EmailAddress, StringLength(254)]
    public required string Email { get; init; }

    [Required, MinLength(8), StringLength(128)]
    public required string Password { get; init; }

    [RegularExpression("^(customer|seller)$")]
    public string Role { get; init; } = UserRoles.Customer;
}

public sealed record LoginRequest
{
    [Required, EmailAddress]
    public required string Email { get; init; }

    [Required]
    public required string Password { get; init; }
}

public sealed record AuthResponse(string Token, string Name, string Email, string Role);
