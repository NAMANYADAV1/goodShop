using System.Security.Claims;
using Ecommerce.Api.DTOs;
using Ecommerce.Api.Services;
using Microsoft.AspNetCore.Authorization;
using Microsoft.AspNetCore.Mvc;
using Microsoft.AspNetCore.RateLimiting;

namespace Ecommerce.Api.Controllers;

[ApiController]
[AllowAnonymous]
[EnableRateLimiting("assistant")]
[Route("api/assistant")]
public sealed class AssistantController(IStoreAssistantService assistant) : ControllerBase
{
    [HttpPost("ask")]
    [ProducesResponseType<AssistantAnswerDto>(StatusCodes.Status200OK)]
    [ProducesResponseType(StatusCodes.Status400BadRequest)]
    [ProducesResponseType(StatusCodes.Status503ServiceUnavailable)]
    public async Task<ActionResult<AssistantAnswerDto>> Ask(
        AssistantAskRequest request,
        CancellationToken cancellationToken)
    {
        int? userId = int.TryParse(User.FindFirstValue(ClaimTypes.NameIdentifier), out var id) ? id : null;
        try
        {
            var answer = await assistant.AskAsync(request, userId, cancellationToken);
            return Ok(answer);
        }
        catch (StoreAssistantUnavailableException exception)
        {
            return Problem(
                statusCode: StatusCodes.Status503ServiceUnavailable,
                title: "Store assistant unavailable",
                detail: exception.Message);
        }
    }
}
