using Ecommerce.Api.DTOs;

namespace Ecommerce.Api.Services;

public interface IStoreAssistantService
{
    Task<AssistantAnswerDto> AskAsync(
        AssistantAskRequest request,
        int? userId,
        CancellationToken cancellationToken);
}
