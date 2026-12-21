using Sensatez.Domain.Entities;
using Sensatez.Domain.Enums;

namespace Sensatez.UnitTests;

internal static class TestDataBuilder
{
    public static Owner CreateOwner(Guid? id = null, string name = "Proprietário Teste", bool isActive = true) => new()
    {
        Id = id ?? Guid.NewGuid(),
        FullName = name,
        Document = "52998224725",
        IsActive = isActive
    };

    public static Tenant CreateTenant(Guid? id = null, string name = "Inquilino Teste", string doc = "11144477735", bool isActive = true) => new()
    {
        Id = id ?? Guid.NewGuid(),
        FullName = name,
        Document = doc,
        IsActive = isActive
    };

    public static Property CreateProperty(Guid? id = null, PropertyStatus status = PropertyStatus.Available, bool isActive = true) => new()
    {
        Id = id ?? Guid.NewGuid(),
        Street = "Rua Teste",
        Number = "100",
        Neighborhood = "Centro",
        City = "São Paulo",
        State = "SP",
        ZipCode = "01000000",
        Status = status,
        IsActive = isActive
    };

    public static User CreateUser(Guid? id = null, string name = "Admin Sensatez", string email = "admin@sensatez.com.br", bool isActive = true) => new()
    {
        Id = id ?? Guid.NewGuid(),
        FullName = name,
        Email = email,
        PasswordHash = "hashed-password",
        IsActive = isActive
    };

    public static Inspection CreateInspection(Guid? id = null, InspectionStatus status = InspectionStatus.Draft) => new()
    {
        Id = id ?? Guid.NewGuid(),
        Status = status,
        Type = InspectionType.Entry,
        InspectionDate = new DateOnly(2026, 6, 1),
        InspectorName = "Vistoriador Padrão",
        Property = CreateProperty()
    };

    public static InspectionRoom CreateRoom(Guid inspectionId, Guid? id = null, string name = "Sala") => new()
    {
        Id = id ?? Guid.NewGuid(),
        InspectionId = inspectionId,
        Name = name
    };

    public static InspectionPhoto CreatePhoto(Guid inspectionId, string objectKey) => new()
    {
        InspectionId = inspectionId,
        ObjectKey = objectKey,
        LocalDetail = "Parede",
        ContentType = "image/jpeg",
        FileSizeBytes = 10_000
    };
}
