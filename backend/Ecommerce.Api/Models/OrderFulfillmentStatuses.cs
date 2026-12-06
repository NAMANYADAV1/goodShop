namespace Ecommerce.Api.Models;

public static class OrderFulfillmentStatuses
{
    public const string OrderReceived = "Order received";
    public const string Confirmed = "Confirmed";
    public const string Packed = "Packed";
    public const string OutForDelivery = "Out for delivery";
    public const string Delivered = "Delivered";

    public static string? Next(string currentStatus) => currentStatus switch
    {
        OrderReceived => Confirmed,
        Confirmed => Packed,
        Packed => OutForDelivery,
        OutForDelivery => Delivered,
        _ => null
    };

    public static string Aggregate(IEnumerable<string> statuses) =>
        statuses.OrderBy(GetRank).FirstOrDefault() ?? OrderReceived;

    private static int GetRank(string status) => status switch
    {
        OrderReceived => 0,
        Confirmed => 1,
        Packed => 2,
        OutForDelivery => 3,
        Delivered => 4,
        _ => 0
    };
}
