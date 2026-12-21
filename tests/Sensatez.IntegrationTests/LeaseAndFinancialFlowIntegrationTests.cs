using System.Net;
using System.Net.Http.Json;
using Sensatez.Application.DTOs.Requests;
using Sensatez.Application.DTOs.Responses;
using Sensatez.Domain.Enums;
using Sensatez.IntegrationTests.Infrastructure;

namespace Sensatez.IntegrationTests;

public class LeaseAndFinancialFlowIntegrationTests : IDisposable
{
    private readonly SensatezWebApplicationFactory _factory = new();

    [Fact]
    public async Task FullFinancialLifecycle_ShouldPersistAcrossContractChargesDashboardAndTermination()
    {
        var client = await _factory.CreateAuthenticatedClientAsync();

        // 1. Create Owner
        var ownerResp = await client.PostAsJsonAsync(
            "/api/owners",
            new CreateOwnerRequest(
                FullName: "Carlos Proprietário",
                Document: "52998224725",
                Email: "carlos@test.com",
                Phone: "11991234567",
                PixKey: "52998224725"));
        Assert.Equal(HttpStatusCode.Created, ownerResp.StatusCode);
        var owner = (await ownerResp.Content.ReadFromJsonAsync<OwnerResponse>())!;

        // 2. Create Property
        var propResp = await client.PostAsJsonAsync(
            "/api/properties",
            new CreatePropertyRequest(
                OwnerId: owner.Id,
                Code: "IMO-100",
                Street: "Rua Augusta",
                Number: "500",
                Complement: "Apto 12",
                Neighborhood: "Consolação",
                City: "São Paulo",
                State: "SP",
                ZipCode: "01305000",
                Type: PropertyType.Apartment,
                SuggestedRentAmount: 3000m,
                DefaultCommissionPercentage: 10m));
        Assert.Equal(HttpStatusCode.Created, propResp.StatusCode);
        var property = (await propResp.Content.ReadFromJsonAsync<PropertyResponse>())!;
        Assert.Equal(PropertyStatus.Available, property.Status);

        // 3. Create 2 Tenants
        var t1Resp = await client.PostAsJsonAsync(
            "/api/tenants",
            new CreateTenantRequest("Maria Titular", "11144477735", "maria@test.com", "11988887777"));
        Assert.Equal(HttpStatusCode.Created, t1Resp.StatusCode);
        var tenant1 = (await t1Resp.Content.ReadFromJsonAsync<TenantResponse>())!;

        var t2Resp = await client.PostAsJsonAsync(
            "/api/tenants",
            new CreateTenantRequest("João Coinquilino", "11222333000181", "joao@test.com", "11977776666"));
        Assert.Equal(HttpStatusCode.Created, t2Resp.StatusCode);
        var tenant2 = (await t2Resp.Content.ReadFromJsonAsync<TenantResponse>())!;

        // 4. Create 6-month multi-tenant contract starting next month so all charges are cleanly in the future
        var baseMonth = new DateOnly(DateTime.UtcNow.Year, DateTime.UtcNow.Month, 1).AddMonths(1);
        var startDate = baseMonth;
        var endDate = baseMonth.AddMonths(6).AddDays(-1);

        var contractResp = await client.PostAsJsonAsync(
            "/api/contracts",
            new CreateLeaseContractRequest(
                PropertyId: property.Id,
                TenantIds: [tenant1.Id, tenant2.Id],
                StartDate: startDate,
                EndDate: endDate,
                DueDay: 10,
                RentAmount: 3000m,
                CommissionPercentage: 10m,
                SecurityDepositAmount: 6000m));
        Assert.Equal(HttpStatusCode.Created, contractResp.StatusCode);
        var contract = (await contractResp.Content.ReadFromJsonAsync<LeaseContractResponse>())!;

        Assert.Equal(6, contract.TotalChargesCount);
        Assert.Equal(2, contract.Tenants.Count);
        Assert.Equal(tenant1.Id, contract.Tenants[0].TenantId);
        Assert.True(contract.Tenants[0].IsPrimary);

        // Property must now be Rented
        var rentedProp = await client.GetFromJsonAsync<PropertyResponse>($"/api/properties/{property.Id}");
        Assert.Equal(PropertyStatus.Rented, rentedProp!.Status);

        // Filtering contracts by secondary tenant must find it via LeaseContractTenants
        var bySecondTenant = await client.GetFromJsonAsync<List<LeaseContractResponse>>(
            $"/api/contracts?tenantId={tenant2.Id}");
        Assert.Single(bySecondTenant!);
        Assert.Equal(contract.Id, bySecondTenant![0].Id);

        // 5. Swap primary tenant order via ReplaceContractTenantsAsync on real SQLite
        var updateTenantsResp = await client.PutAsJsonAsync(
            $"/api/contracts/{contract.Id}/tenants",
            new UpdateContractTenantsRequest([tenant2.Id, tenant1.Id]));
        Assert.Equal(HttpStatusCode.OK, updateTenantsResp.StatusCode);
        var updatedContract = (await updateTenantsResp.Content.ReadFromJsonAsync<LeaseContractResponse>())!;
        Assert.Equal(tenant2.Id, updatedContract.TenantId);
        Assert.Equal(tenant2.Id, updatedContract.Tenants[0].TenantId);
        Assert.True(updatedContract.Tenants[0].IsPrimary);

        // 6. Readjust +10% starting from the 4th charge
        var charges = updatedContract.Charges.OrderBy(c => c.DueDate).ToList();
        var readjustResp = await client.PostAsJsonAsync(
            $"/api/contracts/{contract.Id}/readjust",
            new ReadjustContractRequest(10m, charges[3].DueDate, "Reajuste anual"));
        Assert.Equal(HttpStatusCode.OK, readjustResp.StatusCode);
        var readjusted = (await readjustResp.Content.ReadFromJsonAsync<LeaseContractResponse>())!;
        var updatedCharges = readjusted.Charges.OrderBy(c => c.DueDate).ToList();
        Assert.Equal(3000m, updatedCharges[0].TotalAmount);
        Assert.Equal(3300m, updatedCharges[3].TotalAmount);

        // 7. Pay 1st charge individually & transfer to owner
        var firstCharge = updatedCharges[0];
        var payResp = await client.PostAsJsonAsync(
            $"/api/charges/{firstCharge.Id}/pay",
            new PayChargeRequest(
                PaidAt: firstCharge.DueDate.ToDateTime(new TimeOnly(10, 0), DateTimeKind.Utc),
                PaymentMethod: "Pix"));
        Assert.Equal(HttpStatusCode.OK, payResp.StatusCode);

        var transferResp = await client.PostAsJsonAsync(
            $"/api/charges/{firstCharge.Id}/transfer-to-owner",
            new TransferToOwnerRequest(Notes: "Pix enviado"));
        Assert.Equal(HttpStatusCode.OK, transferResp.StatusCode);

        // Verify Dashboard & Owner Statement for the 1st charge's month
        var summary = await client.GetFromJsonAsync<MonthlyDashboardResponse>(
            $"/api/dashboard/summary?year={firstCharge.ReferenceYear}&month={firstCharge.ReferenceMonth}");
        Assert.NotNull(summary);
        Assert.Equal(3000m, summary!.TotalReceivedRent);
        Assert.Equal(300m, summary.RealizedCommission);
        Assert.Equal(2700m, summary.NetOwnerTransferred);
        Assert.Equal(0m, summary.NetOwnerPendingTransfer);

        var statement = await client.GetFromJsonAsync<OwnerStatementResponse>(
            $"/api/dashboard/owner-statement/{owner.Id}?year={firstCharge.ReferenceYear}&month={firstCharge.ReferenceMonth}");
        Assert.NotNull(statement);
        Assert.Equal(2700m, statement!.TotalNetTransferred);

        // 8. Batch pay 2nd & 3rd charges, then batch delete 4th charge
        var batchPayResp = await client.PostAsJsonAsync(
            "/api/charges/batch/pay",
            new BatchPayChargesRequest([updatedCharges[1].Id, updatedCharges[2].Id], "Pix", MarkAsTransferredToOwner: false));
        Assert.Equal(HttpStatusCode.OK, batchPayResp.StatusCode);
        var batchPay = (await batchPayResp.Content.ReadFromJsonAsync<BatchChargeActionResponse>())!;
        Assert.Equal(2, batchPay.ProcessedCount);
        Assert.Equal(6000m, batchPay.TotalAmountProcessed);

        var batchDeleteResp = await client.PostAsJsonAsync(
            "/api/charges/batch/delete",
            new BatchDeleteChargesRequest([updatedCharges[3].Id], "Parcela removida"));
        Assert.Equal(HttpStatusCode.OK, batchDeleteResp.StatusCode);

        // Soft-deleted charge must be filtered out from contract details (5 active charges remaining)
        var afterBatchDelete = await client.GetFromJsonAsync<LeaseContractResponse>($"/api/contracts/{contract.Id}");
        Assert.Equal(5, afterBatchDelete!.TotalChargesCount);

        // 9. Terminate contract -> remaining future pending charges (5th & 6th) become Cancelled and property Available
        var termResp = await client.PostAsJsonAsync(
            $"/api/contracts/{contract.Id}/terminate",
            new TerminateContractRequest("Encerramento antecipado"));
        Assert.Equal(HttpStatusCode.OK, termResp.StatusCode);
        var terminated = (await termResp.Content.ReadFromJsonAsync<LeaseContractResponse>())!;
        Assert.Equal(ContractStatus.Terminated, terminated.Status);
        Assert.Equal(2, terminated.Charges.Count(c => c.Status == ChargeStatus.Cancelled));
        Assert.Equal(3, terminated.Charges.Count(c => c.Status == ChargeStatus.Paid));

        var availableProp = await client.GetFromJsonAsync<PropertyResponse>($"/api/properties/{property.Id}");
        Assert.Equal(PropertyStatus.Available, availableProp!.Status);
    }

    public void Dispose() => _factory.Dispose();
}
