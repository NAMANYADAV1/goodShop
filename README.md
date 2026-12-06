# goodShop ecommerce

An Angular storefront backed by an ASP.NET Core API, MySQL, JWT authentication, an OpenRouter-powered store assistant, and a Razorpay test-mode checkout.

## Requirements

- .NET 10 SDK
- Node.js 22.22.3+ or 24.15.0+
- MySQL 8+
- Razorpay test-mode key ID and key secret
- OpenRouter API key for the store assistant

## Configure the API

Set `OpenRouter__ApiKey` and optionally `OpenRouter__Model` in the root `.env` file. The model defaults to `openai/gpt-4o-mini`. The key is used only by the backend and must never be added to Angular. For compatibility, the backend also accepts the existing `OpenAI__ApiKey` and `OpenAI__Model` variable names; unqualified model names are treated as OpenAI model IDs on OpenRouter. `.env` is excluded from Git; do not commit it. `.env.example` shows the required variable names. You can also override these values with process environment variables. The storefront remains available without an OpenRouter key, but assistant requests return a service-unavailable response until it is configured.

The API creates the configured database if it does not exist, applies pending EF Core migrations, and seeds the sample catalog on first startup. Existing databases created by the earlier `EnsureCreated` setup are adopted as the initial migration baseline when their expected schema is present; their data is preserved. Never use live payment keys for this test setup.

Public registration supports customer and seller accounts. Admin accounts cannot be self-registered. To provision one, set `Admin__Email` and a strong `Admin__Password` (at least 12 characters) in `.env`; the API creates/promotes that account at startup without resetting an existing password. Sellers can publish, edit, and remove their own products; removal hides a product but preserves historical order items. Admins can review and remove any catalog product, add seller accounts, and deactivate sellers. Deactivation blocks login and immediately invalidates existing tokens while preserving order history and seller records. Sellers can view paid orders containing their products and advance each item through `Order received` → `Confirmed` → `Packed` → `Out for delivery`.

The store assistant uses OpenRouter to generate conversational replies from relevant product records fetched from MySQL. For order questions, the backend fetches only the signed-in user's recent orders and sends only order IDs, statuses, totals, and item names/quantities to OpenRouter. It does not enable web search or tools and is instructed not to invent information outside the supplied store data. The assistant UI discloses that supplied records are sent to OpenRouter.

The Angular frontend is organized under `frontend/src/app/pages`, `frontend/src/app/services`, and `frontend/src/app/models`. The storefront and authenticated order history are separate routes; successful payment verification redirects to `/orders`.

## Run locally

Start the API from `backend\Ecommerce.Api`:

```powershell
dotnet run
```

Start the Angular storefront in another terminal:

```powershell
Set-Location frontend
npm install
npm start
```

Open `http://localhost:4200`. The API listens at `http://localhost:5054`. Register an account to place an order. After successful payment verification, the storefront redirects to `/orders`, where the customer can refresh and see payment and fulfillment status separately. Payment completion is validated server-side against the Razorpay signature before an order is marked paid.

## Database migrations

The repository pins `dotnet-ef` to the EF Core 9 version used by the MySQL provider. Restore the local tool once, then add a migration whenever the data model changes:

```powershell
dotnet tool restore
dotnet ef migrations add DescribeYourChange --project backend\Ecommerce.Api
dotnet ef database update --project backend\Ecommerce.Api
```

The API also applies pending migrations automatically at startup.

## Verify

```powershell
dotnet build backend\Ecommerce.Api\Ecommerce.Api.csproj
Set-Location frontend
npm run build
```
