using System.Security.Claims;
using Ecommerce.Api.DTOs;
using Ecommerce.Api.Data;
using Ecommerce.Api.Models;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Ecommerce.Api.Controllers;

[ApiController]
[Authorize(Roles = UserRoles.Seller)]
[Route("api/seller")]
public sealed class SellerController(StoreDbContext db) : ControllerBase
{
    [HttpGet("products")]
    [EndpointSummary("List the signed-in seller's products")]
    [ProducesResponseType<IReadOnlyList<ProductDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<ProductDto>>> GetProducts(CancellationToken cancellationToken)
    {
        if (!TryGetSellerId(out var sellerId))
        {
            return Unauthorized();
        }

        var products = await db.Products
            .AsNoTracking()
            .Where(product => product.SellerId == sellerId)
            .OrderByDescending(product => product.Id)
            .ToListAsync(cancellationToken);
        return Ok(products.Select(ToDto).ToList());
    }

    [HttpPost("products")]
    [EndpointSummary("Publish a seller-owned product")]
    [EndpointDescription("Creates a product owned by the authenticated seller and returns its public storefront URL.")]
    [ProducesResponseType<ProductDto>(StatusCodes.Status201Created)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    public async Task<ActionResult<ProductDto>> CreateProduct(
        CreateProductRequest request,
        CancellationToken cancellationToken)
    {
        if (!TryGetSellerId(out var sellerId))
        {
            return Unauthorized();
        }

        if (!IsHttpsImageUrl(request.ImageUrl))
        {
            return BadRequest(new { message = "Product images must use an HTTPS URL." });
        }

        var product = new Product
        {
            Name = request.Name.Trim(),
            Description = request.Description.Trim(),
            Category = request.Category.Trim(),
            Price = request.Price,
            Stock = request.Stock,
            ImageUrl = request.ImageUrl.Trim(),
            SellerId = sellerId
        };
        db.Products.Add(product);
        await db.SaveChangesAsync(cancellationToken);

        var response = ToDto(product);
        return CreatedAtRoute("GetProduct", new { id = product.Id }, response);
    }

    [HttpPut("products/{id:int}")]
    [EndpointSummary("Edit an owned product")]
    [EndpointDescription("Updates a product only when it belongs to the authenticated seller.")]
    [ProducesResponseType<ProductDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<ActionResult<ProductDto>> UpdateProduct(
        int id,
        UpdateProductRequest request,
        CancellationToken cancellationToken)
    {
        if (!TryGetSellerId(out var sellerId))
        {
            return Unauthorized();
        }

        if (!IsHttpsImageUrl(request.ImageUrl))
        {
            return BadRequest(new { message = "Product images must use an HTTPS URL." });
        }

        var product = await db.Products.SingleOrDefaultAsync(
            item => item.Id == id && item.SellerId == sellerId && item.IsActive,
            cancellationToken);
        if (product is null)
        {
            return NotFound();
        }

        product.Name = request.Name.Trim();
        product.Description = request.Description.Trim();
        product.Category = request.Category.Trim();
        product.Price = request.Price;
        product.Stock = request.Stock;
        product.ImageUrl = request.ImageUrl.Trim();
        await db.SaveChangesAsync(cancellationToken);
        return Ok(ToDto(product));
    }

    [HttpDelete("products/{id:int}")]
    [EndpointSummary("Remove an owned product from the storefront")]
    [EndpointDescription("Soft-removes a product so existing order history remains intact.")]
    [ProducesResponseType(StatusCodes.Status204NoContent)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    public async Task<IActionResult> RemoveProduct(int id, CancellationToken cancellationToken)
    {
        if (!TryGetSellerId(out var sellerId))
        {
            return Unauthorized();
        }

        var product = await db.Products.SingleOrDefaultAsync(
            item => item.Id == id && item.SellerId == sellerId,
            cancellationToken);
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

    [HttpGet("orders")]
    [EndpointSummary("List paid orders containing the seller's products")]
    [EndpointDescription("Returns only this seller's order items and the shipping address needed for fulfillment.")]
    [ProducesResponseType<IReadOnlyList<SellerOrderDto>>(StatusCodes.Status200OK)]
    public async Task<ActionResult<IReadOnlyList<SellerOrderDto>>> GetOrders(CancellationToken cancellationToken)
    {
        if (!TryGetSellerId(out var sellerId))
        {
            return Unauthorized();
        }

        var orders = await db.Orders
            .AsNoTracking()
            .Where(order => order.Status == "Paid"
                && order.Items.Any(item => item.Product!.SellerId == sellerId))
            .Include(order => order.Items)
            .ThenInclude(item => item.Product)
            .OrderByDescending(order => order.CreatedAt)
            .ToListAsync(cancellationToken);

        return Ok(orders.Select(order => new SellerOrderDto(
            order.Id,
            new DateTimeOffset(DateTime.SpecifyKind(order.CreatedAt, DateTimeKind.Utc)),
            order.ShippingAddress,
            order.Items
                .Where(item => item.Product!.SellerId == sellerId)
                .Select(item => new SellerOrderItemDto(
                    item.Id,
                    item.ProductId,
                    item.ProductName,
                    item.UnitPrice,
                    item.Quantity,
                    item.FulfillmentStatus))
                .ToList())).ToList());
    }

    [HttpPatch("orders/{orderId:int}/items/{itemId:int}/status")]
    [EndpointSummary("Advance a seller-owned order item")]
    [EndpointDescription("Enforces the fulfillment sequence from Order received through Delivered.")]
    [ProducesResponseType<SellerOrderItemDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status404NotFound)]
    [ProducesResponseType(StatusCodes.Status409Conflict)]
    public async Task<ActionResult<SellerOrderItemDto>> UpdateOrderItemStatus(
        int orderId,
        int itemId,
        UpdateOrderItemStatusRequest request,
        CancellationToken cancellationToken)
    {
        if (!TryGetSellerId(out var sellerId))
        {
            return Unauthorized();
        }

        var item = await db.OrderItems
            .Include(orderItem => orderItem.Order)
            .Include(orderItem => orderItem.Product)
            .SingleOrDefaultAsync(orderItem =>
                orderItem.Id == itemId
                && orderItem.OrderId == orderId
                && orderItem.Product!.SellerId == sellerId,
                cancellationToken);
        if (item?.Order is null)
        {
            return NotFound();
        }
        if (item.Order.Status != "Paid")
        {
            return Conflict(new { message = "Only paid orders can be fulfilled." });
        }

        var nextStatus = OrderFulfillmentStatuses.Next(item.FulfillmentStatus);
        if (request.Status != nextStatus)
        {
            return Conflict(new { message = $"The next allowed status is {nextStatus ?? item.FulfillmentStatus}." });
        }

        item.FulfillmentStatus = request.Status;
        await db.SaveChangesAsync(cancellationToken);
        return Ok(ToDto(item));
    }

    [HttpGet("overview")]
    [ProducesResponseType<SellerOverviewDto>(StatusCodes.Status200OK)]
    public async Task<ActionResult<SellerOverviewDto>> GetOverview(CancellationToken cancellationToken)
    {
        if (!TryGetSellerId(out var sellerId))
        {
            return Unauthorized();
        }

        var ownProducts = db.Products.Where(product => product.SellerId == sellerId && product.IsActive);
        var total = await ownProducts.CountAsync(cancellationToken);
        var available = await ownProducts.CountAsync(product => product.Stock > 0, cancellationToken);
        var lowStock = await ownProducts.CountAsync(product => product.Stock > 0 && product.Stock < 6, cancellationToken);
        return Ok(new SellerOverviewDto(total, available, lowStock));
    }

    private bool TryGetSellerId(out int sellerId) =>
        int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out sellerId);

    private static ProductDto ToDto(Product product) =>
        new(product.Id, product.Name, product.Description, product.Category, product.Price, product.Stock, product.ImageUrl, product.IsActive);

    private static SellerOrderItemDto ToDto(OrderItem item) =>
        new(item.Id, item.ProductId, item.ProductName, item.UnitPrice, item.Quantity, item.FulfillmentStatus);

    private static bool IsHttpsImageUrl(string imageUrl) =>
        Uri.TryCreate(imageUrl, UriKind.Absolute, out var imageUri)
        && imageUri.Scheme == Uri.UriSchemeHttps;
}
