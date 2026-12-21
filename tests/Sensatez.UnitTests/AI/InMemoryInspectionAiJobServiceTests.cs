using Microsoft.Extensions.DependencyInjection;
using Microsoft.Extensions.Logging.Abstractions;
using Microsoft.Extensions.Options;
using NSubstitute;
using Sensatez.Application.Exceptions;
using Sensatez.Application.Repository;
using Sensatez.Application.Storage;
using Sensatez.Domain.Enums;
using Sensatez.Infra.AI;

namespace Sensatez.UnitTests.AI;

public class InMemoryInspectionAiJobServiceTests
{
    private static (InMemoryInspectionAiJobService Sut, IInspectionRepository Repo, IStorageService Storage) CreateSut(
        string? apiKey = "fake-gemini-key",
        bool storageConfigured = true,
        int batchSize = 4,
        int maxTotalPhotos = 10)
    {
        var repo = Substitute.For<IInspectionRepository>();
        var storage = Substitute.For<IStorageService>();
        storage.IsConfigured.Returns(storageConfigured);

        var services = new ServiceCollection();
        services.AddScoped(_ => repo);
        var provider = services.BuildServiceProvider();

        var options = Options.Create(new GeminiOptions
        {
            ApiKey = apiKey ?? string.Empty,
            BatchSize = batchSize,
            MaxTotalPhotosPerAnalysis = maxTotalPhotos,
            JobTtlMinutes = 15
        });

        var sut = new InMemoryInspectionAiJobService(
            provider.GetRequiredService<IServiceScopeFactory>(),
            options,
            storage,
            NullLogger<InMemoryInspectionAiJobService>.Instance);

        return (sut, repo, storage);
    }

    [Fact]
    public async Task EnqueueRoomAnalysisAsync_WhenGeminiNotConfigured_ShouldThrow503Exception()
    {
        var (sut, _, _) = CreateSut(apiKey: "");

        await Assert.ThrowsAsync<ExternalServiceUnavailableException>(
            () => sut.EnqueueRoomAnalysisAsync(Guid.NewGuid(), Guid.NewGuid(), Guid.NewGuid()));
    }

    [Fact]
    public async Task EnqueueRoomAnalysisAsync_WhenRoomHasNoPhotos_ShouldThrowBusinessRuleException()
    {
        var (sut, repo, _) = CreateSut();
        var inspection = TestDataBuilder.CreateInspection(status: InspectionStatus.Draft);
        var room = TestDataBuilder.CreateRoom(inspection.Id);
        room.Inspection = inspection;

        repo.GetRoomByIdAsync(inspection.Id, room.Id, false, Arg.Any<CancellationToken>())
            .Returns(room);

        await Assert.ThrowsAsync<BusinessRuleException>(
            () => sut.EnqueueRoomAnalysisAsync(inspection.Id, room.Id, Guid.NewGuid()));
    }

    [Fact]
    public async Task EnqueueRoomAnalysisAsync_ShouldCalculateBatchesAndBeIdempotentForSameUser()
    {
        var (sut, repo, _) = CreateSut(batchSize: 4, maxTotalPhotos: 10);
        var inspection = TestDataBuilder.CreateInspection(status: InspectionStatus.Draft);
        var room = TestDataBuilder.CreateRoom(inspection.Id);
        room.Inspection = inspection;
        room.Photos = Enumerable.Range(0, 9)
            .Select(i => TestDataBuilder.CreatePhoto(inspection.Id, $"inspections/{inspection.Id:N}/photos/{i}.jpg"))
            .ToList();

        var userId = Guid.NewGuid();
        var otherUserId = Guid.NewGuid();

        repo.GetRoomByIdAsync(inspection.Id, room.Id, false, Arg.Any<CancellationToken>())
            .Returns(room);

        var firstJob = await sut.EnqueueRoomAnalysisAsync(inspection.Id, room.Id, userId);
        var secondJob = await sut.EnqueueRoomAnalysisAsync(inspection.Id, room.Id, userId);

        Assert.Equal("Queued", firstJob.Status);
        Assert.Equal(9, firstJob.TotalPhotos);
        Assert.Equal(3, firstJob.TotalBatches);
        Assert.Equal(firstJob.JobId, secondJob.JobId);

        var status = sut.GetJobStatus(inspection.Id, room.Id, firstJob.JobId, userId);
        Assert.Equal(firstJob.JobId, status.JobId);

        Assert.Throws<NotFoundException>(() => sut.GetJobStatus(inspection.Id, room.Id, firstJob.JobId, otherUserId));
    }
}
