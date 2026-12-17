using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Microsoft.Extensions.Options;
using Sensatez.Application.AI;
using Sensatez.Application.Exceptions;

namespace Sensatez.Infra.AI;

public sealed class InspectionAiJobWorker(
    InMemoryInspectionAiJobService jobService,
    IServiceScopeFactory scopeFactory,
    IOptions<GeminiOptions> options,
    ILogger<InspectionAiJobWorker> logger) : BackgroundService
{
    private static readonly TimeSpan MaxJobExecutionDuration = TimeSpan.FromSeconds(180);

    protected override Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var rawConcurrentJobs = options.Value?.MaxConcurrentJobs ?? 2;
        var workerCount = Math.Clamp(rawConcurrentJobs > 0 ? rawConcurrentJobs : 2, 1, 2);

        var workers = Enumerable.Range(0, workerCount)
            .Select(_ => ProcessQueueLoopAsync(stoppingToken))
            .ToArray();

        return Task.WhenAll(workers);
    }

    private async Task ProcessQueueLoopAsync(CancellationToken stoppingToken)
    {
        try
        {
            await foreach (var jobId in jobService.Reader.ReadAllAsync(stoppingToken))
            {
                if (!jobService.TryGetJobTarget(jobId, out var inspectionId, out var roomId))
                {
                    continue;
                }

                await ProcessJobAsync(jobId, inspectionId, roomId, stoppingToken);
            }
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            // Encerramento gracioso do host.
        }
    }

    private async Task ProcessJobAsync(
        Guid jobId,
        Guid inspectionId,
        Guid roomId,
        CancellationToken stoppingToken)
    {
        using var jobCts = CancellationTokenSource.CreateLinkedTokenSource(stoppingToken);
        jobCts.CancelAfter(MaxJobExecutionDuration);

        try
        {
            using var scope = scopeFactory.CreateScope();
            var aiService = scope.ServiceProvider.GetRequiredService<IInspectionAiService>();

            // IProgress síncrono para evitar reordenação via ThreadPool entre UpdateProgress e MarkCompleted.
            var progress = new CallbackProgress<AiBatchProgressUpdate>(update =>
                jobService.UpdateProgress(jobId, update));

            var result = await aiService.AnalyzeRoomAsync(inspectionId, roomId, progress, jobCts.Token);
            jobService.MarkCompleted(jobId, result);
        }
        catch (OperationCanceledException) when (stoppingToken.IsCancellationRequested)
        {
            jobService.MarkFailed(jobId, "O servidor foi reiniciado durante a análise. Tente novamente.");
        }
        catch (OperationCanceledException)
        {
            logger.LogWarning(
                "Job de análise IA {JobId} para ambiente {RoomId} excedeu o tempo limite global de {TimeoutSeconds}s.",
                jobId,
                roomId,
                MaxJobExecutionDuration.TotalSeconds);
            jobService.MarkFailed(
                jobId,
                "A análise por IA excedeu o tempo limite. Tente novamente em instantes ou preencha manualmente.");
        }
        catch (BusinessRuleException ex)
        {
            jobService.MarkFailed(jobId, ex.Message);
        }
        catch (ExternalServiceUnavailableException ex)
        {
            jobService.MarkFailed(jobId, ex.Message);
        }
        catch (NotFoundException ex)
        {
            jobService.MarkFailed(jobId, ex.Message);
        }
        catch (Exception ex)
        {
            logger.LogError(
                ex,
                "Erro inesperado ao executar job de análise IA {JobId} para ambiente {RoomId}.",
                jobId,
                roomId);

            jobService.MarkFailed(
                jobId,
                "Ocorreu um erro interno ao concluir a análise por IA. Tente novamente em instantes.");
        }
    }

    private sealed class CallbackProgress<T>(Action<T> onReport) : IProgress<T>
    {
        public void Report(T value) => onReport(value);
    }
}
