using System.Net;
using System.Net.Http.Json;
using Sensatez.Application.DTOs.Requests;
using Sensatez.Application.DTOs.Responses;
using Sensatez.Domain.Enums;
using Sensatez.IntegrationTests.Infrastructure;

namespace Sensatez.IntegrationTests;

public class InspectionFlowIntegrationTests : IDisposable
{
    private readonly SensatezWebApplicationFactory _factory = new();

    [Fact]
    public async Task InspectionLifecycle_RoomsPhotosOccurrencesAndPdf_ShouldPersistAndEnforceLocks()
    {
        var client = await _factory.CreateAuthenticatedClientAsync();

        // Setup Owner, Property, and standalone Tenant
        var owner = (await (await client.PostAsJsonAsync(
            "/api/owners",
            new CreateOwnerRequest("Owner Vistoria", "52998224725", "o@test.com", "11999990000")))
            .Content.ReadFromJsonAsync<OwnerResponse>())!;

        var property = (await (await client.PostAsJsonAsync(
            "/api/properties",
            new CreatePropertyRequest(
                owner.Id, "VST-01", "Rua Vergueiro", "1000", null,
                "Paraíso", "São Paulo", "SP", "04101000",
                PropertyType.Apartment, 4000m)))
            .Content.ReadFromJsonAsync<PropertyResponse>())!;

        var tenant = (await (await client.PostAsJsonAsync(
            "/api/tenants",
            new CreateTenantRequest("Locatário Avulso", "11144477735", "t@test.com", "11988880000")))
            .Content.ReadFromJsonAsync<TenantResponse>())!;

        // 1. Create Draft Inspection linked directly to Tenant (without LeaseContract)
        var createResp = await client.PostAsJsonAsync(
            "/api/inspections",
            new CreateInspectionRequest(
                PropertyId: property.Id,
                LeaseContractId: null,
                Type: InspectionType.Entry,
                InspectionDate: new DateOnly(2026, 7, 15),
                InspectionTime: "14:30",
                InspectorName: "Ana Vistoriadora",
                AccompaniedBy: "Locatário Avulso",
                ContractReference: "REF-2026",
                ApproximateAreaSqm: 85m,
                IsFurnished: true,
                KeysAndControlsCount: "3 chaves e 1 controle",
                TenantId: tenant.Id));
        Assert.Equal(HttpStatusCode.Created, createResp.StatusCode);
        var inspection = (await createResp.Content.ReadFromJsonAsync<InspectionDetailResponse>())!;
        Assert.Equal(InspectionStatus.Draft, inspection.Status);
        Assert.Equal(tenant.Id, inspection.PropertySnapshot.TenantId);

        // 2. Add Room using template and update checklist twice (verifies ReplaceRoomChecklistItemsAsync in SQLite)
        var templates = await client.GetFromJsonAsync<List<RoomTemplateResponse>>("/api/inspections/room-templates");
        Assert.NotEmpty(templates!);

        var roomResp = await client.PostAsJsonAsync(
            $"/api/inspections/{inspection.Id}/rooms",
            new CreateInspectionRoomRequest("Sala de Estar", templates![0].Key, null));
        Assert.Equal(HttpStatusCode.Created, roomResp.StatusCode);
        var room = (await roomResp.Content.ReadFromJsonAsync<InspectionRoomResponse>())!;
        Assert.NotEmpty(room.ChecklistItems);

        var updateRoomResp = await client.PutAsJsonAsync(
            $"/api/inspections/{inspection.Id}/rooms/{room.Id}",
            new UpdateInspectionRoomRequest(
                Name: "Sala de Estar Principal",
                SortOrder: 0,
                InspectorQuickNotes: "Pintura nova",
                ChecklistItems:
                [
                    new ChecklistItemUpsertRequest(null, "Piso", InspectionItemCondition.Good, "Sem riscos", false, 0),
                    new ChecklistItemUpsertRequest(null, "Paredes", InspectionItemCondition.Regular, "Marca leve", true, 1)
                ]));
        Assert.Equal(HttpStatusCode.OK, updateRoomResp.StatusCode);
        var updatedRoom = (await updateRoomResp.Content.ReadFromJsonAsync<InspectionRoomResponse>())!;
        Assert.Equal(2, updatedRoom.ChecklistItems.Count);

        // 3. Request Photo Upload URL -> Seed fake R2 object -> Confirm -> Delete
        var uploadUrlResp = await client.PostAsJsonAsync(
            $"/api/inspections/{inspection.Id}/photos/upload-url",
            new RequestPhotoUploadUrlRequest(room.Id, "image/webp", 250_000, IsComplementary: false));
        Assert.Equal(HttpStatusCode.OK, uploadUrlResp.StatusCode);
        var uploadUrl = (await uploadUrlResp.Content.ReadFromJsonAsync<PresignedUrlResponse>())!;

        _factory.FakeStorage.SeedObject(uploadUrl.ObjectKey, 250_000, "image/webp");

        var confirmPhotoResp = await client.PostAsJsonAsync(
            $"/api/inspections/{inspection.Id}/photos/confirm",
            new ConfirmPhotoUploadRequest(room.Id, uploadUrl.ObjectKey, "Parede norte", "image/webp", 250_000, false, 0));
        Assert.Equal(HttpStatusCode.Created, confirmPhotoResp.StatusCode);
        var photo = (await confirmPhotoResp.Content.ReadFromJsonAsync<InspectionPhotoResponse>())!;
        Assert.NotNull(photo.ReadUrl);

        var deletePhotoResp = await client.DeleteAsync($"/api/inspections/{inspection.Id}/photos/{photo.Id}");
        Assert.Equal(HttpStatusCode.NoContent, deletePhotoResp.StatusCode);
        Assert.False(_factory.FakeStorage.ContainsObject(uploadUrl.ObjectKey));

        // 4. Update Occurrences twice (verifies ReplaceOccurrencesAsync)
        var occResp1 = await client.PutAsJsonAsync(
            $"/api/inspections/{inspection.Id}/occurrences",
            new UpdateOccurrencesRequest([
                new OccurrenceItemRequest("Sala", "Tomada solta", "Fixar espelho", 0)
            ]));
        Assert.Equal(HttpStatusCode.OK, occResp1.StatusCode);

        var occResp2 = await client.PutAsJsonAsync(
            $"/api/inspections/{inspection.Id}/occurrences",
            new UpdateOccurrencesRequest([
                new OccurrenceItemRequest("Cozinha", "Torneira pingando", "Trocar reparo", 0),
                new OccurrenceItemRequest("Banheiro", "Box desregulado", null, 1)
            ]));
        Assert.Equal(HttpStatusCode.OK, occResp2.StatusCode);
        var occList = (await occResp2.Content.ReadFromJsonAsync<List<InspectionOccurrenceResponse>>())!;
        Assert.Equal(2, occList.Count);

        // 5. Upload & Replace PDF laudo -> verifies previous PDF is deleted from storage
        var pdfUrl1 = (await (await client.PostAsJsonAsync(
            $"/api/inspections/{inspection.Id}/pdf/upload-url",
            new RequestPdfUploadUrlRequest(1_000_000)))
            .Content.ReadFromJsonAsync<PresignedUrlResponse>())!;
        _factory.FakeStorage.SeedObject(pdfUrl1.ObjectKey, 1_000_000, "application/pdf");

        var confirmPdf1 = await client.PostAsJsonAsync(
            $"/api/inspections/{inspection.Id}/pdf/confirm",
            new ConfirmPdfUploadRequest(pdfUrl1.ObjectKey));
        Assert.Equal(HttpStatusCode.OK, confirmPdf1.StatusCode);

        var pdfUrl2 = (await (await client.PostAsJsonAsync(
            $"/api/inspections/{inspection.Id}/pdf/upload-url",
            new RequestPdfUploadUrlRequest(1_200_000)))
            .Content.ReadFromJsonAsync<PresignedUrlResponse>())!;
        _factory.FakeStorage.SeedObject(pdfUrl2.ObjectKey, 1_200_000, "application/pdf");

        var confirmPdf2 = await client.PostAsJsonAsync(
            $"/api/inspections/{inspection.Id}/pdf/confirm",
            new ConfirmPdfUploadRequest(pdfUrl2.ObjectKey));
        Assert.Equal(HttpStatusCode.OK, confirmPdf2.StatusCode);
        Assert.False(_factory.FakeStorage.ContainsObject(pdfUrl1.ObjectKey));
        Assert.True(_factory.FakeStorage.ContainsObject(pdfUrl2.ObjectKey));

        var downloadResp = await client.GetAsync($"/api/inspections/{inspection.Id}/pdf/download-url");
        Assert.Equal(HttpStatusCode.OK, downloadResp.StatusCode);

        // 6. Complete inspection -> cover becomes locked (409) while AgreementsAndNotes remains editable (200)
        var statusResp = await client.PatchAsJsonAsync(
            $"/api/inspections/{inspection.Id}/status",
            new UpdateInspectionStatusRequest(InspectionStatus.Completed));
        Assert.Equal(HttpStatusCode.OK, statusResp.StatusCode);

        var lockedCoverResp = await client.PutAsJsonAsync(
            $"/api/inspections/{inspection.Id}",
            new UpdateInspectionRequest(
                Type: InspectionType.Exit, // Cover change while Completed -> must fail 409
                InspectionDate: new DateOnly(2026, 7, 15),
                InspectionTime: "14:30",
                InspectorName: "Ana Vistoriadora",
                AccompaniedBy: "Locatário Avulso",
                ContractReference: "REF-2026",
                ApproximateAreaSqm: 85m,
                IsFurnished: true,
                KeysAndControlsCount: "3 chaves e 1 controle",
                AgreementsAndNotes: "Acordo final"));
        Assert.Equal(HttpStatusCode.Conflict, lockedCoverResp.StatusCode);

        var agreementsOkResp = await client.PutAsJsonAsync(
            $"/api/inspections/{inspection.Id}",
            new UpdateInspectionRequest(
                Type: InspectionType.Entry,
                InspectionDate: new DateOnly(2026, 7, 15),
                InspectionTime: "14:30",
                InspectorName: "Ana Vistoriadora",
                AccompaniedBy: "Locatário Avulso",
                ContractReference: "REF-2026",
                ApproximateAreaSqm: 85m,
                IsFurnished: true,
                KeysAndControlsCount: "3 chaves e 1 controle",
                AgreementsAndNotes: "Acordo final assinado"));
        Assert.Equal(HttpStatusCode.OK, agreementsOkResp.StatusCode);
    }

    public void Dispose() => _factory.Dispose();
}
