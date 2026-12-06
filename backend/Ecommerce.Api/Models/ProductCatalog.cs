namespace Ecommerce.Api.Models;

public static class ProductCatalog
{
    public static readonly Product[] Seed =
    [
        new() { Name = "Everyday Tote", Description = "A roomy, sturdy canvas carryall for wherever the day takes you.", Category = "Bags", Price = 1299, Stock = 25, ImageUrl = "https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=900&q=85" },
        new() { Name = "Ceramic Pour-over Set", Description = "A considered morning ritual, in hand-finished stoneware.", Category = "Home", Price = 1850, Stock = 18, ImageUrl = "https://images.unsplash.com/photo-1495474472287-4d71bcdd2085?auto=format&fit=crop&w=900&q=85" },
        new() { Name = "Studio Headphones", Description = "Warm, balanced sound with all-day comfort and a clean silhouette.", Category = "Tech", Price = 4299, Stock = 12, ImageUrl = "https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=900&q=85" },
        new() { Name = "Daily Journal", Description = "A linen-bound place for plans, lists, and half-formed ideas.", Category = "Stationery", Price = 780, Stock = 40, ImageUrl = "https://images.unsplash.com/photo-1531346878377-a5be20888e57?auto=format&fit=crop&w=900&q=85" },
        new() { Name = "Sculpted Glass Vase", Description = "A softly sculptural accent made to catch the afternoon light.", Category = "Home", Price = 2150, Stock = 14, ImageUrl = "https://images.unsplash.com/photo-1578500494198-246f612d3b3d?auto=format&fit=crop&w=900&q=85" },
        new() { Name = "Weekend Bottle", Description = "Double-wall stainless steel keeps your drink just right, for hours.", Category = "Accessories", Price = 1150, Stock = 30, ImageUrl = "https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=900&q=85" },
        new() { Name = "Soft Knit Throw", Description = "A generously sized, easy layer for slow evenings at home.", Category = "Home", Price = 3290, Stock = 9, ImageUrl = "https://images.unsplash.com/photo-1600369671236-e74521d4b6ad?auto=format&fit=crop&w=900&q=85" },
        new() { Name = "Classic Sunglasses", Description = "An everyday frame with lightweight construction and UV400 lenses.", Category = "Accessories", Price = 2490, Stock = 16, ImageUrl = "https://images.unsplash.com/photo-1511499767150-a48a237f0083?auto=format&fit=crop&w=900&q=85" }
    ];
}
