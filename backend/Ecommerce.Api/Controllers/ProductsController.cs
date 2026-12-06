using Ecommerce.Api.Data;
using Ecommerce.Api.DTOs;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Ecommerce.Api.Controllers;

[ApiController]
[Route("api/products")]
public sealed class ProductsController(StoreDbContext db) : ControllerBase
{
    [HttpGet]
    [EndpointSummary("List active storefront products")]
    [EndpointDescription("Returns public products and hides listings owned by deactivated sellers.")]
    public async Task<ActionResult<IReadOnlyList<ProductDto>>> GetProducts(CancellationToken cancellationToken)
    {
        var products = await db.Products
            .AsNoTracking()
            .Where(product =>
                product.IsActive
                && (product.SellerId == null || product.Seller!.IsActive))
            .OrderBy(product => product.Id)
            .Select(product => new ProductDto(
                product.Id,
                product.Name,
                product.Description,
                product.Category,
                product.Price,
                product.Stock,
                product.ImageUrl,
                product.IsActive))
            .ToListAsync(cancellationToken);
        return Ok(products);
    }

    [HttpGet("{id:int}", Name = "GetProduct")]
    [EndpointSummary("Get a storefront product")]
    public async Task<ActionResult<ProductDto>> GetProduct(int id, CancellationToken cancellationToken)
    {
        var product = await db.Products
            .AsNoTracking()
            .Where(item =>
                item.Id == id
                && item.IsActive
                && (item.SellerId == null || item.Seller!.IsActive))
            .Select(item => new ProductDto(
                item.Id,
                item.Name,
                item.Description,
                item.Category,
                item.Price,
                item.Stock,
                item.ImageUrl,
                item.IsActive))
            .SingleOrDefaultAsync(cancellationToken);
        return product is null ? NotFound() : Ok(product);
    }
}
