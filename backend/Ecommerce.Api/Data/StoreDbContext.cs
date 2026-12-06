using Ecommerce.Api.Models;
using Microsoft.EntityFrameworkCore;

namespace Ecommerce.Api.Data;

public sealed class StoreDbContext(DbContextOptions<StoreDbContext> options) : DbContext(options)
{
    public DbSet<ApplicationUser> Users => Set<ApplicationUser>();
    public DbSet<Product> Products => Set<Product>();
    public DbSet<StoreOrder> Orders => Set<StoreOrder>();
    public DbSet<OrderItem> OrderItems => Set<OrderItem>();

    protected override void OnModelCreating(ModelBuilder modelBuilder)
    {
        modelBuilder.Entity<ApplicationUser>().HasIndex(user => user.Email).IsUnique();
        modelBuilder.Entity<ApplicationUser>().Property(user => user.Role)
            .HasMaxLength(32)
            .HasDefaultValue(UserRoles.Customer);
        modelBuilder.Entity<ApplicationUser>().Property(user => user.IsActive)
            .HasDefaultValue(true);
        modelBuilder.Entity<Product>().Property(product => product.Price).HasPrecision(10, 2);
        modelBuilder.Entity<Product>().Property(product => product.IsActive)
            .HasDefaultValue(true);
        modelBuilder.Entity<Product>()
            .HasOne(product => product.Seller)
            .WithMany()
            .HasForeignKey(product => product.SellerId)
            .OnDelete(DeleteBehavior.SetNull);
        modelBuilder.Entity<StoreOrder>().Property(order => order.Total).HasPrecision(10, 2);
        modelBuilder.Entity<StoreOrder>()
            .HasOne(order => order.User)
            .WithMany()
            .HasForeignKey(order => order.UserId);
        modelBuilder.Entity<OrderItem>().Property(item => item.UnitPrice).HasPrecision(10, 2);
        modelBuilder.Entity<OrderItem>().Property(item => item.FulfillmentStatus)
            .HasMaxLength(32)
            .HasDefaultValue(OrderFulfillmentStatuses.OrderReceived);
        modelBuilder.Entity<OrderItem>()
            .HasOne(item => item.Product)
            .WithMany()
            .HasForeignKey(item => item.ProductId);
    }
}
