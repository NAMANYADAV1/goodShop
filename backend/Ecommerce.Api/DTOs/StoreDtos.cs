using System.ComponentModel.DataAnnotations;

namespace Ecommerce.Api.DTOs;

/// <summary>Public product details returned to the storefront.</summary>
public sealed record ProductDto(
    int Id,
    string Name,
    string Description,
    string Category,
    decimal Price,
    int Stock,
    string ImageUrl,
    bool IsActive);

public sealed record CartLineDto([param: Range(1, int.MaxValue)] int ProductId, [param: Range(1, 20)] int Quantity);

public sealed record CreateOrderRequest(
    [param: Required, StringLength(500, MinimumLength = 10)] string ShippingAddress,
    [param: Required, MinLength(1), MaxLength(30)] List<CartLineDto> Items);

public sealed record CreateOrderResponse(int OrderId, string RazorpayOrderId, string KeyId, int Amount, string Currency);

public sealed record VerifyPaymentRequest(
    [param: Required] string RazorpayOrderId,
    [param: Required] string RazorpayPaymentId,
    [param: Required] string RazorpaySignature);

public sealed record OrderItemDto(
    int ProductId,
    string ProductName,
    decimal UnitPrice,
    int Quantity,
    string FulfillmentStatus);

public sealed record OrderDto(
    int Id,
    decimal Total,
    string Status,
    string FulfillmentStatus,
    string ShippingAddress,
    DateTime CreatedAt,
    List<OrderItemDto> Items);

/// <summary>A customer question and a bounded conversation history for the store assistant.</summary>
public sealed record AssistantAskRequest
{
    [Required, StringLength(500, MinimumLength = 2)]
    public required string Question { get; init; }

    [Required, MaxLength(10)]
    public List<AssistantChatMessage> History { get; init; } = [];
}

/// <summary>A user or assistant turn included for conversational context.</summary>
public sealed record AssistantChatMessage
{
    [Required, RegularExpression("^(user|assistant)$")]
    public required string Role { get; init; }

    [Required, StringLength(500)]
    public required string Content { get; init; }
}

/// <summary>A natural-language answer generated from current store data.</summary>
public sealed record AssistantAnswerDto(string Answer);

public sealed record SellerOverviewDto(int CatalogProducts, int AvailableProducts, int LowStockProducts);

public sealed record AdminOverviewDto(int Customers, int Sellers, int Products, int Orders);

/// <summary>Validated product details submitted by a seller.</summary>
public sealed record CreateProductRequest
{
    [Required, StringLength(120, MinimumLength = 2)]
    public required string Name { get; init; }

    [Required, StringLength(1000, MinimumLength = 2)]
    public required string Description { get; init; }

    [Required, StringLength(64, MinimumLength = 2)]
    public required string Category { get; init; }

    [Range(typeof(decimal), "0.01", "999999.99")]
    public decimal Price { get; init; }

    [Range(0, 100000)]
    public int Stock { get; init; }

    [Required, Url, StringLength(2048)]
    public required string ImageUrl { get; init; }
}

/// <summary>Seller account details created by an administrator.</summary>
public sealed record CreateSellerRequest
{
    [Required, StringLength(80, MinimumLength = 2)]
    public required string Name { get; init; }

    [Required, EmailAddress, StringLength(254)]
    public required string Email { get; init; }

    [Required, MinLength(8), StringLength(128)]
    public required string Password { get; init; }
}

/// <summary>Seller account information visible to administrators.</summary>
public sealed record AdminSellerDto(int Id, string Name, string Email, bool IsActive);

/// <summary>Replacement product details submitted by the owning seller.</summary>
public sealed record UpdateProductRequest
{
    [Required, StringLength(120, MinimumLength = 2)]
    public required string Name { get; init; }

    [Required, StringLength(1000, MinimumLength = 2)]
    public required string Description { get; init; }

    [Required, StringLength(64, MinimumLength = 2)]
    public required string Category { get; init; }

    [Range(typeof(decimal), "0.01", "999999.99")]
    public decimal Price { get; init; }

    [Range(0, 100000)]
    public int Stock { get; init; }

    [Required, Url, StringLength(2048)]
    public required string ImageUrl { get; init; }
}

/// <summary>The next permitted fulfillment state for a seller-owned order item.</summary>
public sealed record UpdateOrderItemStatusRequest
{
    [Required, RegularExpression("^(Confirmed|Packed|Out for delivery|Delivered)$")]
    public required string Status { get; init; }
}

/// <summary>An order line belonging to the signed-in seller.</summary>
public sealed record SellerOrderItemDto(
    int Id,
    int ProductId,
    string ProductName,
    decimal UnitPrice,
    int Quantity,
    string FulfillmentStatus);

/// <summary>A paid order containing one or more products owned by the seller.</summary>
public sealed record SellerOrderDto(
    int Id,
    DateTimeOffset CreatedAt,
    string ShippingAddress,
    List<SellerOrderItemDto> Items);
