using System.Security.Claims;
using System.Text;
using System.Threading.RateLimiting;
using Ecommerce.Api.Data;
using Ecommerce.Api.Models;
using Ecommerce.Api.Services;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.AspNetCore.Identity;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Infrastructure;
using Microsoft.EntityFrameworkCore.Storage;
using Microsoft.IdentityModel.Tokens;

var currentDirectory = new DirectoryInfo(Directory.GetCurrentDirectory());
while (currentDirectory is not null)
{
    var envPath = Path.Combine(currentDirectory.FullName, ".env");
    if (File.Exists(envPath))
    {
        DotNetEnv.Env.Load(envPath);
        break;
    }

    currentDirectory = currentDirectory.Parent;
}

var builder = WebApplication.CreateBuilder(args);

var connectionString = builder.Configuration.GetConnectionString("Default")
    ?? throw new InvalidOperationException("Configure ConnectionStrings:Default before starting the API.");
var jwtKey = builder.Configuration["Jwt:Key"];
if (string.IsNullOrWhiteSpace(jwtKey) || Encoding.UTF8.GetByteCount(jwtKey) < 32)
{
    throw new InvalidOperationException("Configure Jwt:Key with a secret of at least 32 bytes.");
}

builder.Services.AddDbContext<StoreDbContext>(options =>
    options.UseMySql(connectionString, ServerVersion.AutoDetect(connectionString)));
builder.Services.AddScoped<IPasswordHasher<ApplicationUser>, PasswordHasher<ApplicationUser>>();
builder.Services.AddHttpClient<IStoreAssistantService, OpenRouterStoreAssistantService>(client =>
    client.Timeout = TimeSpan.FromSeconds(30));
builder.Services.AddHttpClient<RazorpayService>();
builder.Services.AddControllers();
builder.Services.AddOpenApi();
builder.Services.AddRateLimiter(options =>
{
    options.RejectionStatusCode = StatusCodes.Status429TooManyRequests;
    options.AddPolicy("assistant", context =>
        RateLimitPartition.GetFixedWindowLimiter(
            context.Connection.RemoteIpAddress?.ToString() ?? "unknown",
            _ => new FixedWindowRateLimiterOptions
            {
                PermitLimit = 12,
                Window = TimeSpan.FromMinutes(1),
                QueueLimit = 0,
                AutoReplenishment = true
            }));
});
builder.Services.AddCors(options => options.AddPolicy("storefront", policy =>
    policy.WithOrigins("http://localhost:4200").AllowAnyHeader().AllowAnyMethod()));
builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme)
    .AddJwtBearer(options =>
    {
        options.TokenValidationParameters = new TokenValidationParameters
        {
            ValidateIssuer = true,
            ValidateAudience = true,
            ValidateLifetime = true,
            ValidateIssuerSigningKey = true,
            ValidIssuer = builder.Configuration["Jwt:Issuer"] ?? "Ecommerce.Api",
            ValidAudience = builder.Configuration["Jwt:Audience"] ?? "Ecommerce.Client",
            IssuerSigningKey = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(jwtKey)),
            ClockSkew = TimeSpan.FromSeconds(30)
        };
        options.Events = new JwtBearerEvents
        {
            OnTokenValidated = async context =>
            {
                var userIdValue = context.Principal?.FindFirstValue(ClaimTypes.NameIdentifier);
                if (!int.TryParse(userIdValue, out var userId))
                {
                    context.Fail("The account token is invalid.");
                    return;
                }

                var db = context.HttpContext.RequestServices.GetRequiredService<StoreDbContext>();
                var isActive = await db.Users.AsNoTracking()
                    .AnyAsync(user => user.Id == userId && user.IsActive, context.HttpContext.RequestAborted);
                if (!isActive)
                {
                    context.Fail("The account is inactive.");
                }
            }
        };
    });
builder.Services.AddAuthorization();

var app = builder.Build();

if (app.Environment.IsDevelopment())
{
    app.MapOpenApi();
}

app.UseRouting();
app.UseCors("storefront");
app.UseRateLimiter();
app.UseAuthentication();
app.UseAuthorization();
app.MapControllers();

await using (var scope = app.Services.CreateAsyncScope())
{
    var db = scope.ServiceProvider.GetRequiredService<StoreDbContext>();
    var databaseCreator = db.GetService<IRelationalDatabaseCreator>();
    if (!await databaseCreator.ExistsAsync())
    {
        await databaseCreator.CreateAsync();
    }

    var requiredLegacyColumns = await db.Database.SqlQueryRaw<int>(
        """
        SELECT COUNT(*) AS `Value`
        FROM information_schema.columns
        WHERE table_schema = DATABASE()
          AND (
            (table_name = 'Products' AND column_name IN ('Id', 'Name', 'Description', 'Category', 'Price', 'Stock', 'ImageUrl'))
            OR (table_name = 'Users' AND column_name IN ('Id', 'Name', 'Email', 'PasswordHash', 'CreatedAt'))
            OR (table_name = 'Orders' AND column_name IN ('Id', 'UserId', 'Total', 'Status', 'ShippingAddress', 'RazorpayOrderId', 'PaymentId', 'CreatedAt'))
            OR (table_name = 'OrderItems' AND column_name IN ('Id', 'OrderId', 'ProductId', 'ProductName', 'UnitPrice', 'Quantity'))
          )
        """)
        .SingleAsync();
    var appliedMigrations = (await db.Database.GetAppliedMigrationsAsync()).ToArray();
    var pendingMigrations = (await db.Database.GetPendingMigrationsAsync()).ToArray();
    if (requiredLegacyColumns == 26 && appliedMigrations.Length == 0 && pendingMigrations.Length > 0)
    {
        await db.Database.ExecuteSqlRawAsync(
            """
            CREATE TABLE IF NOT EXISTS `__EFMigrationsHistory` (
                `MigrationId` varchar(150) CHARACTER SET utf8mb4 NOT NULL,
                `ProductVersion` varchar(32) CHARACTER SET utf8mb4 NOT NULL,
                CONSTRAINT `PK___EFMigrationsHistory` PRIMARY KEY (`MigrationId`)
            ) CHARACTER SET=utf8mb4
            """);

        var productVersion = typeof(DbContext).Assembly.GetName().Version?.ToString(3) ?? "9.0.14";
        await db.Database.ExecuteSqlInterpolatedAsync(
            $"INSERT IGNORE INTO `__EFMigrationsHistory` (`MigrationId`, `ProductVersion`) VALUES ({pendingMigrations[0]}, {productVersion})");
    }

    await db.Database.MigrateAsync();
    if (!await db.Products.AnyAsync())
    {
        db.Products.AddRange(ProductCatalog.Seed);
        await db.SaveChangesAsync();
    }

    var adminEmail = builder.Configuration["Admin:Email"]?.Trim().ToLowerInvariant();
    var adminPassword = builder.Configuration["Admin:Password"];
    if (string.IsNullOrWhiteSpace(adminEmail) != string.IsNullOrWhiteSpace(adminPassword))
    {
        throw new InvalidOperationException("Set both Admin:Email and Admin:Password to provision an administrator.");
    }

    if (!string.IsNullOrWhiteSpace(adminEmail) && !string.IsNullOrWhiteSpace(adminPassword))
    {
        if (adminPassword.Length < 12)
        {
            throw new InvalidOperationException("Admin:Password must be at least 12 characters.");
        }

        var administrator = await db.Users.SingleOrDefaultAsync(user => user.Email == adminEmail);
        if (administrator is null)
        {
            administrator = new ApplicationUser
            {
                Name = "Administrator",
                Email = adminEmail,
                PasswordHash = string.Empty,
                Role = UserRoles.Admin
            };
            administrator.PasswordHash = scope.ServiceProvider
                .GetRequiredService<IPasswordHasher<ApplicationUser>>()
                .HashPassword(administrator, adminPassword);
            db.Users.Add(administrator);
            await db.SaveChangesAsync();
        }
        else if (administrator.Role != UserRoles.Admin)
        {
            administrator.Role = UserRoles.Admin;
            await db.SaveChangesAsync();
        }
    }
}

app.Run();
