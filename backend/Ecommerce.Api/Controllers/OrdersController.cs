using System.Security.Claims;
using Ecommerce.Api.Data;
using Ecommerce.Api.DTOs;
using Ecommerce.Api.Models;
using Ecommerce.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.EntityFrameworkCore;

namespace Ecommerce.Api.Controllers;

[ApiController]
[Authorize]
[Route("api/orders")]
public sealed class OrdersController(StoreDbContext db, RazorpayService razorpay) : ControllerBase
{
    [HttpGet]
    public async Task<ActionResult<IReadOnlyList<OrderDto>>> GetOrders(CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
        {
            return Unauthorized();
        }

        var orders = await db.Orders
            .AsNoTracking()
            .Where(order => order.UserId == userId)
            .Include(order => order.Items)
            .OrderByDescending(order => order.CreatedAt)
            .ToListAsync(cancellationToken);
        return Ok(orders.Select(ToDto).ToList());
    }

    [HttpPost]
    public async Task<ActionResult<CreateOrderResponse>> CreateOrder(CreateOrderRequest request, CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
        {
            return Unauthorized();
        }

        var requestedItems = request.Items
            .GroupBy(item => item.ProductId)
            .Select(group => new { ProductId = group.Key, Quantity = group.Sum(item => item.Quantity) })
            .ToList();
        if (requestedItems.Any(item => item.Quantity > 20))
        {
            return BadRequest(new { message = "The maximum quantity per product is 20." });
        }

        var products = await db.Products
            .Where(product =>
                requestedItems.Select(item => item.ProductId).Contains(product.Id)
                && product.IsActive
                && (product.SellerId == null || product.Seller!.IsActive))
            .ToDictionaryAsync(product => product.Id, cancellationToken);
        if (products.Count != requestedItems.Count)
        {
            return BadRequest(new { message = "One or more products are no longer available." });
        }

        foreach (var item in requestedItems)
        {
            if (products[item.ProductId].Stock < item.Quantity)
            {
                return Conflict(new { message = $"{products[item.ProductId].Name} does not have enough stock." });
            }
        }

        var orderItems = requestedItems.Select(item =>
        {
            var product = products[item.ProductId];
            return new OrderItem
            {
                ProductId = product.Id,
                ProductName = product.Name,
                UnitPrice = product.Price,
                Quantity = item.Quantity
            };
        }).ToList();
        var total = orderItems.Sum(item => item.UnitPrice * item.Quantity);
        var order = new StoreOrder
        {
            UserId = userId,
            Total = total,
            Status = "Pending payment",
            ShippingAddress = request.ShippingAddress.Trim(),
            Items = orderItems
        };

        string razorpayOrderId;
        try
        {
            var amountInPaise = decimal.ToInt32(decimal.Round(total * 100, 0, MidpointRounding.AwayFromZero));
            razorpayOrderId = await razorpay.CreateOrderAsync(amountInPaise, $"store-{Guid.NewGuid():N}", cancellationToken);
        }
        catch (InvalidOperationException exception)
        {
            return StatusCode(StatusCodes.Status503ServiceUnavailable, new { message = exception.Message });
        }
        catch (HttpRequestException)
        {
            return StatusCode(StatusCodes.Status502BadGateway, new { message = "Could not create a payment order. Please try again." });
        }

        order.RazorpayOrderId = razorpayOrderId;
        db.Orders.Add(order);
        await db.SaveChangesAsync(cancellationToken);

        return Ok(new CreateOrderResponse(
            order.Id,
            razorpayOrderId,
            razorpay.KeyId,
            decimal.ToInt32(decimal.Round(total * 100, 0, MidpointRounding.AwayFromZero)),
            "INR"));
    }

    [HttpPost("verify-payment")]
    public async Task<ActionResult<OrderDto>> VerifyPayment(VerifyPaymentRequest request, CancellationToken cancellationToken)
    {
        if (!TryGetUserId(out var userId))
        {
            return Unauthorized();
        }

        var order = await db.Orders
            .Include(existing => existing.Items)
            .SingleOrDefaultAsync(existing =>
                existing.UserId == userId && existing.RazorpayOrderId == request.RazorpayOrderId, cancellationToken);
        if (order is null)
        {
            return NotFound(new { message = "Payment order was not found." });
        }
        if (order.Status == "Paid")
        {
            return order.PaymentId == request.RazorpayPaymentId ? Ok(ToDto(order)) : Conflict();
        }
        if (!razorpay.VerifySignature(request.RazorpayOrderId, request.RazorpayPaymentId, request.RazorpaySignature))
        {
            return BadRequest(new { message = "Payment signature is invalid." });
        }

        await using var transaction = await db.Database.BeginTransactionAsync(cancellationToken);
        var changedOrder = await db.Orders
            .Where(existing => existing.Id == order.Id && existing.Status == "Pending payment")
            .ExecuteUpdateAsync(update => update
                .SetProperty(existing => existing.Status, "Paid")
                .SetProperty(existing => existing.PaymentId, request.RazorpayPaymentId), cancellationToken);
        if (changedOrder == 0)
        {
            await transaction.RollbackAsync(cancellationToken);
            var current = await db.Orders.AsNoTracking().SingleAsync(existing => existing.Id == order.Id, cancellationToken);
            if (current.Status == "Paid" && current.PaymentId == request.RazorpayPaymentId)
            {
                order.Status = current.Status;
                order.PaymentId = current.PaymentId;
                return Ok(ToDto(order));
            }
            return Conflict(new { message = "This payment order has already been processed." });
        }

        foreach (var item in order.Items.GroupBy(item => item.ProductId))
        {
            var quantity = item.Sum(line => line.Quantity);
            var changedStock = await db.Products
                .Where(product => product.Id == item.Key && product.Stock >= quantity)
                .ExecuteUpdateAsync(update => update.SetProperty(product => product.Stock, product => product.Stock - quantity), cancellationToken);
            if (changedStock == 0)
            {
                await transaction.RollbackAsync(cancellationToken);
                return Conflict(new { message = "Stock changed while payment was processing. Contact support with your order number." });
            }
        }

        await transaction.CommitAsync(cancellationToken);
        order.PaymentId = request.RazorpayPaymentId;
        order.Status = "Paid";
        return Ok(ToDto(order));
    }

    private bool TryGetUserId(out int userId) =>
        int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out userId);

    private static OrderDto ToDto(StoreOrder order) =>
        new(
            order.Id,
            order.Total,
            order.Status,
            OrderFulfillmentStatuses.Aggregate(order.Items.Select(item => item.FulfillmentStatus)),
            order.ShippingAddress,
            order.CreatedAt,
            order.Items.Select(item => new OrderItemDto(
                item.ProductId,
                item.ProductName,
                item.UnitPrice,
                item.Quantity,
                item.FulfillmentStatus)).ToList());
}
