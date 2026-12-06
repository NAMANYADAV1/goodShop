using Ecommerce.Api.Data;
using Ecommerce.Api.DTOs;
using Ecommerce.Api.Models;
using Microsoft.AspNetCore.Identity;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;
using MySqlConnector;

namespace Ecommerce.Api.Controllers;

[ApiController]
[Authorize(Roles = UserRoles.Admin)]
[Route("api/admin")]
public sealed class AdminController(
    StoreDbContext db,
    IPasswordHasher<ApplicationUser> passwordHasher) : ControllerBase
{
    [HttpGet("overview")]
    [ProducesResponseType<AdminOverviewDto>(StatusCodes.Status200OK)]
    public async Task<ActionResult<AdminOverviewDto>> GetOverview(CancellationToken cancellationToken)
    {
        var customers = await db.Users.CountAsync(user => user.Role == UserRoles.Customer, cancellationToken);
        var sellers = await db.Users.CountAsync(
            user => user.Role == UserRoles.Seller && user.IsActive,
            cancellationToken);
        var products = await db.Products.CountAsync(cancellationToken);
        var orders = await db.Orders.CountAsync(cancellationToken);
        return Ok(new AdminOverviewDto(customers, sellers, products, orders));
    }

    [HttpGet("products")]
    [EndpointSummary("List products for administration")]
    [ProducesResponseType<IReadOnlyList<ProductDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<ProductDto>>> GetProducts(CancellationToken cancellationToken)
    {
        var products = await db.Products
            .AsNoTracking()
            .OrderBy(product => product.Name)
            .ThenBy(product => product.Id)
            .ToListAsync(cancellationToken);
        return Ok(products.Select(ToDto).ToList());
    }

    [HttpDelete("products/{id:int}")]
    [EndpointSummary("Remove a product from the storefront")]
    [EndpointDescription("Soft-removes a product so existing order history remains intact.")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> RemoveProduct(int id, CancellationToken cancellationToken)
    {
        var product = await db.Products.SingleOrDefaultAsync(item => item.Id == id, cancellationToken);
        if (product is null)
        {
            return NotFound();
        }

        if (product.IsActive)
        {
            product.IsActive = false;
            await db.SaveChangesAsync(cancellationToken);
        }

        return NoContent();
    }

    [HttpGet("sellers")]
    [EndpointSummary("List seller accounts")]
    [ProducesResponseType<IReadOnlyList<AdminSellerDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<AdminSellerDto>>> GetSellers(CancellationToken cancellationToken)
    {
        var sellers = await db.Users
            .AsNoTracking()
            .Where(user => user.Role == UserRoles.Seller)
            .OrderBy(user => user.Name)
            .Select(user => new AdminSellerDto(user.Id, user.Name, user.Email, user.IsActive))
            .ToListAsync(cancellationToken);
        return Ok(sellers);
    }

    [HttpPost("sellers")]
    [EndpointSummary("Create a seller account")]
    [ProducesResponseType<AdminSellerDto>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<AdminSellerDto>> CreateSeller(
        CreateSellerRequest request,
        CancellationToken cancellationToken)
    {
        var email = request.Email.Trim().ToLowerInvariant();
        if (await db.Users.AnyAsync(user => user.Email == email, cancellationToken))
        {
            return Conflict(new { message = "An account with this email already exists." });
        }

        var seller = new ApplicationUser
        {
            Name = request.Name.Trim(),
            Email = email,
            PasswordHash = string.Empty,
            Role = UserRoles.Seller
        };
        seller.PasswordHash = passwordHasher.HashPassword(seller, request.Password);
        db.Users.Add(seller);
        try
        {
            await db.SaveChangesAsync(cancellationToken);
        }
        catch (DbUpdateException exception) when (exception.InnerException is MySqlException { Number: 1062 })
        {
            return Conflict(new { message = "An account with this email already exists." });
        }

        var response = new AdminSellerDto(seller.Id, seller.Name, seller.Email, seller.IsActive);
        return CreatedAtAction(nameof(GetSellers), null, response);
    }

    [HttpDelete("sellers/{id:int}")]
    [EndpointSummary("Deactivate a seller account")]
    [EndpointDescription("Disables seller login and hides their products while preserving order history.")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> DeactivateSeller(int id, CancellationToken cancellationToken)
    {
        var seller = await db.Users.SingleOrDefaultAsync(
            user => user.Id == id && user.Role == UserRoles.Seller,
            cancellationToken);
        if (seller is null)
        {
            return NotFound();
        }

        if (seller.IsActive)
        {
            seller.IsActive = false;
            await db.SaveChangesAsync(cancellationToken);
        }

        return NoContent();
    }

    [HttpPost("sellers/{id:int}/reactivate")]
    [EndpointSummary("Reactivate a seller account")]
    [EndpointDescription("Enables seller login and makes their active products visible on the storefront.")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> ReactivateSeller(int id, CancellationToken cancellationToken)
    {
        var seller = await db.Users.SingleOrDefaultAsync(
            user => user.Id == id && user.Role == UserRoles.Seller,
            cancellationToken);
        if (seller is null)
        {
            return NotFound();
        }

        if (!seller.IsActive)
        {
            seller.IsActive = true;
            await db.SaveChangesAsync(cancellationToken);
        }

        return NoContent();
    }

    private static ProductDto ToDto(Product product) =>
        new(product.Id, product.Name, product.Description, product.Category, product.Price, product.Stock, product.ImageUrl, product.IsActive);
}
