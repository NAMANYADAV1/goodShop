namespace Ecommerce.Api.Models;

public sealed class StoreOrder
{
    public int Id { get; set; }
    public int UserId { get; set; }
    public ApplicationUser? User { get; set; }
    public decimal Total { get; set; }
    public required string Status { get; set; }
    public required string ShippingAddress { get; set; }
    public string? RazorpayOrderId { get; set; }
    public string? PaymentId { get; set; }
    public DateTime CreatedAt { get; set; } = DateTime.UtcNow;
    public List<OrderItem> Items { get; set; } = [];
}

public sealed class OrderItem
{
    public int Id { get; set; }
    public int OrderId { get; set; }
    public StoreOrder? Order { get; set; }
    public int ProductId { get; set; }
    public Product? Product { get; set; }
    public required string ProductName { get; set; }
    public decimal UnitPrice { get; set; }
    public int Quantity { get; set; }
    public string FulfillmentStatus { get; set; } = OrderFulfillmentStatuses.OrderReceived;
}
