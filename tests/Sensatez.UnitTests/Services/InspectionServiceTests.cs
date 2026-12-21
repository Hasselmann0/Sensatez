using NSubstitute;
using Sensatez.Application.DTOs.Requests;
using Sensatez.Application.Exceptions;
using Sensatez.Application.Repository;
using Sensatez.Application.Services;
using Sensatez.Application.Storage;
using Sensatez.Application.Validators;
using Sensatez.Domain.Entities;
using Sensatez.Domain.Enums;

namespace Sensatez.UnitTests.Services;

public class InspectionServiceTests
{
    private readonly IInspectionRepository _inspectionRepo = Substitute.For<IInspectionRepository>();
    private readonly IPropertyRepository _propertyRepo = Substitute.For<IPropertyRepository>();
    private readonly ILeaseContractRepository _contractRepo = Substitute.For<ILeaseContractRepository>();
    private readonly ITenantRepository _tenantRepo = Substitute.For<ITenantRepository>();
    private readonly IStorageService _storage = Substitute.For<IStorageService>();
    private readonly InspectionService _sut;

    public InspectionServiceTests()
    {
        _storage.IsConfigured.Returns(true);
        _storage.GenerateUploadUrl(Arg.Any<string>(), Arg.Any<string>(), Arg.Any<long>(), Arg.Any<TimeSpan>())
            .Returns("https://r2.example.test/upload");
        _storage.GenerateReadUrl(Arg.Any<string>(), Arg.Any<TimeSpan>(), Arg.Any<string?>(), Arg.Any<string?>())
            .Returns("https://r2.example.test/read");

        _sut = new InspectionService(
            _inspectionRepo,
            _propertyRepo,
            _contractRepo,
            _tenantRepo,
            _storage,
            new CreateInspectionRequestValidator(),
            new UpdateInspectionRequestValidator(),
            new UpdateInspectionStatusRequestValidator(),
            new CreateInspectionRoomRequestValidator(),
            new UpdateInspectionRoomRequestValidator(),
            new RequestPhotoUploadUrlRequestValidator(),
            new ConfirmPhotoUploadRequestValidator(),
            new UpdatePhotoRequestValidator(),
            new UpdateOccurrencesRequestValidator(),
            new RequestPdfUploadUrlRequestValidator(),
            new ConfirmPdfUploadRequestValidator());
    }

    [Fact]
    public async Task CreateAsync_WhenLeaseContractBelongsToDifferentProperty_ShouldThrowBusinessRuleException()
    {
        var property = TestDataBuilder.CreateProperty();
        var otherPropertyId = Guid.NewGuid();
        var contractId = Guid.NewGuid();

        _propertyRepo.GetByIdAsync(property.Id).Returns(property);
        _contractRepo.GetByIdWithDetailsAsync(contractId).Returns(new LeaseContract
        {
            Id = contractId,
            PropertyId = otherPropertyId,
            IsActive = true
        });

        var request = new CreateInspectionRequest(
            PropertyId: property.Id,
            LeaseContractId: contractId,
            Type: InspectionType.Entry,
            InspectionDate: new DateOnly(2026, 6, 1),
            InspectionTime: "10:00",
            InspectorName: "Vistoriador",
            AccompaniedBy: null,
            ContractReference: null,
            ApproximateAreaSqm: 70m,
            IsFurnished: false,
            KeysAndControlsCount: "2 chaves");

        await Assert.ThrowsAsync<BusinessRuleException>(() => _sut.CreateAsync(request, Guid.NewGuid()));
    }

    [Fact]
    public async Task UpdateAsync_WhenCompleted_ShouldBlockCoverChangesButAllowAgreementsUpdate()
    {
        var inspection = TestDataBuilder.CreateInspection(status: InspectionStatus.Completed);
        inspection.InspectionTime = "10:00";
        inspection.InspectorName = "João";

        _inspectionRepo.GetByIdWithDetailsAsync(inspection.Id, true, Arg.Any<CancellationToken>())
            .Returns(inspection);

        var coverChange = new UpdateInspectionRequest(
            Type: InspectionType.Entry,
            InspectionDate: new DateOnly(2026, 6, 1),
            InspectionTime: "10:00",
            InspectorName: "Outro Vistoriador",
            AccompaniedBy: null,
            ContractReference: null,
            ApproximateAreaSqm: null,
            IsFurnished: false,
            KeysAndControlsCount: null,
            AgreementsAndNotes: "Acordo");

        await Assert.ThrowsAsync<BusinessRuleException>(() => _sut.UpdateAsync(inspection.Id, coverChange));

        var agreementsOnly = coverChange with { InspectorName = "João", AgreementsAndNotes = "Chaves entregues com recibo" };
        var updated = await _sut.UpdateAsync(inspection.Id, agreementsOnly);

        Assert.Equal("Chaves entregues com recibo", updated.AgreementsAndNotes);
    }

    [Fact]
    public async Task AddRoomAsync_WithValidTemplateKey_ShouldPopulateDefaultChecklistItems()
    {
        var inspection = TestDataBuilder.CreateInspection(status: InspectionStatus.Draft);
        _inspectionRepo.GetByIdWithDetailsAsync(inspection.Id, false, Arg.Any<CancellationToken>())
            .Returns(inspection);

        var template = InspectionRoomTemplates.All.First();
        var room = await _sut.AddRoomAsync(
            inspection.Id,
            new CreateInspectionRoomRequest(template.DefaultName, template.Key, null));

        Assert.Equal(template.Key, room.RoomTemplateKey);
        Assert.Equal(template.DefaultCategories.Count, room.ChecklistItems.Count);
        Assert.All(room.ChecklistItems, item => Assert.Equal(InspectionItemCondition.NotTested, item.Condition));
    }

    [Fact]
    public async Task ConfirmPhotoUploadAsync_WithObjectKeyFromAnotherInspection_ShouldReject()
    {
        var inspection = TestDataBuilder.CreateInspection();
        var otherInspectionId = Guid.NewGuid();
        var roomId = Guid.NewGuid();

        _inspectionRepo.GetByIdWithDetailsAsync(inspection.Id, false, Arg.Any<CancellationToken>())
            .Returns(inspection);

        var forgedKey = $"inspections/{otherInspectionId:N}/photos/{Guid.NewGuid():N}.jpg";
        var request = new ConfirmPhotoUploadRequest(
            InspectionRoomId: roomId,
            ObjectKey: forgedKey,
            LocalDetail: "Parede",
            ContentType: "image/jpeg",
            FileSizeBytes: 50_000,
            IsComplementary: false,
            SortOrder: 0);

        await Assert.ThrowsAsync<BusinessRuleException>(() => _sut.ConfirmPhotoUploadAsync(inspection.Id, request));
        await _storage.DidNotReceive().GetMetadataAsync(Arg.Any<string>(), Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task ConfirmPhotoUploadAsync_WhenStorageMetadataHasInvalidMime_ShouldDeleteObjectAndThrow()
    {
        var inspection = TestDataBuilder.CreateInspection();
        var room = TestDataBuilder.CreateRoom(inspection.Id);
        var objectKey = $"inspections/{inspection.Id:N}/photos/{Guid.NewGuid():N}.jpg";

        _inspectionRepo.GetByIdWithDetailsAsync(inspection.Id, false, Arg.Any<CancellationToken>())
            .Returns(inspection);
        _inspectionRepo.GetRoomByIdAsync(inspection.Id, room.Id, false, Arg.Any<CancellationToken>())
            .Returns(room);
        _storage.GetMetadataAsync(objectKey, Arg.Any<CancellationToken>())
            .Returns(new StorageObjectMetadata(100_000, "application/x-executable"));

        var request = new ConfirmPhotoUploadRequest(
            InspectionRoomId: room.Id,
            ObjectKey: objectKey,
            LocalDetail: "Piso",
            ContentType: "image/jpeg",
            FileSizeBytes: 100_000,
            IsComplementary: false,
            SortOrder: 0);

        await Assert.ThrowsAsync<BusinessRuleException>(() => _sut.ConfirmPhotoUploadAsync(inspection.Id, request));
        await _storage.Received(1).DeleteAsync(objectKey, Arg.Any<CancellationToken>());
    }

    [Fact]
    public async Task ConfirmPdfUploadAsync_WhenReplacingExistingPdf_ShouldDeletePreviousObject()
    {
        var inspection = TestDataBuilder.CreateInspection(status: InspectionStatus.Completed);
        var previousKey = $"inspections/{inspection.Id:N}/pdfs/laudo-20260101120000-{Guid.NewGuid():N}.pdf";
        var newKey = $"inspections/{inspection.Id:N}/pdfs/laudo-20260102120000-{Guid.NewGuid():N}.pdf";
        inspection.PdfObjectKey = previousKey;

        _inspectionRepo.GetByIdWithDetailsAsync(inspection.Id, true, Arg.Any<CancellationToken>())
            .Returns(inspection);
        _storage.GetMetadataAsync(newKey, Arg.Any<CancellationToken>())
            .Returns(new StorageObjectMetadata(500_000, "application/pdf"));

        var result = await _sut.ConfirmPdfUploadAsync(inspection.Id, new ConfirmPdfUploadRequest(newKey));

        Assert.Equal(newKey, inspection.PdfObjectKey);
        Assert.Equal("https://r2.example.test/read", result.DownloadUrl);
        await _storage.Received(1).DeleteAsync(previousKey, Arg.Any<CancellationToken>());
    }
}
