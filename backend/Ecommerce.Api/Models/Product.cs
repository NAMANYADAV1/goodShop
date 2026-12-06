namespace Ecommerce.Api.Models;

public sealed class Product
{
    public int Id { get; set; }
    public required string Name { get; set; }
    public required string Description { get; set; }
    public required string Category { get; set; }
    public decimal Price { get; set; }
    public int Stock { get; set; }
    public required string ImageUrl { get; set; }
    public bool IsActive { get; set; } = true;
    public int? SellerId { get; set; }
    public ApplicationUser? Seller { get; set; }
}
