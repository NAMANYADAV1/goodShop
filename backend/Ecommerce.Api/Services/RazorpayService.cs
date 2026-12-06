using System.Net.Http.Headers;
using System.Net.Http.Json;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;

namespace Ecommerce.Api.Services;

public sealed class RazorpayService(HttpClient httpClient, IConfiguration configuration)
{
    private readonly string _keyId = configuration["Razorpay:KeyId"] ?? string.Empty;
    private readonly string _keySecret = configuration["Razorpay:KeySecret"] ?? string.Empty;

    public string KeyId => _keyId;

    public async Task<string> CreateOrderAsync(int amountInPaise, string receipt, CancellationToken cancellationToken)
    {
        if (string.IsNullOrWhiteSpace(_keyId) || string.IsNullOrWhiteSpace(_keySecret))
        {
            throw new InvalidOperationException("Configure Razorpay:KeyId and Razorpay:KeySecret to enable test checkout.");
        }

        var credentials = Convert.ToBase64String(Encoding.UTF8.GetBytes($"{_keyId}:{_keySecret}"));
        using var request = new HttpRequestMessage(HttpMethod.Post, "https://api.razorpay.com/v1/orders")
        {
            Content = JsonContent.Create(new { amount = amountInPaise, currency = "INR", receipt })
        };
        request.Headers.Authorization = new AuthenticationHeaderValue("Basic", credentials);
        using var response = await httpClient.SendAsync(request, cancellationToken);
        if (!response.IsSuccessStatusCode)
        {
            var error = await response.Content.ReadAsStringAsync(cancellationToken);
            throw new HttpRequestException($"Razorpay order creation failed ({(int)response.StatusCode}): {error}");
        }

        var created = await response.Content.ReadFromJsonAsync<RazorpayOrder>(cancellationToken: cancellationToken)
            ?? throw new InvalidOperationException("Razorpay returned an empty order response.");
        return created.Id;
    }

    public bool VerifySignature(string orderId, string paymentId, string signature)
    {
        if (string.IsNullOrWhiteSpace(_keySecret))
        {
            return false;
        }

        using var hmac = new System.Security.Cryptography.HMACSHA256(Encoding.UTF8.GetBytes(_keySecret));
        var expected = Convert.ToHexString(hmac.ComputeHash(Encoding.UTF8.GetBytes($"{orderId}|{paymentId}"))).ToLowerInvariant();
        try
        {
            return System.Security.Cryptography.CryptographicOperations.FixedTimeEquals(
                Convert.FromHexString(expected),
                Convert.FromHexString(signature));
        }
        catch (FormatException)
        {
            return false;
        }
    }

    private sealed record RazorpayOrder([property: JsonPropertyName("id")] string Id);
}
