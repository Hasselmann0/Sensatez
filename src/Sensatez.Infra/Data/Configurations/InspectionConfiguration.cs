using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Sensatez.Domain.Entities;

namespace Sensatez.Infra.Data.Configurations;

public class InspectionConfiguration : IEntityTypeConfiguration<Inspection>
{
    public void Configure(EntityTypeBuilder<Inspection> builder)
    {
        builder.ToTable("Inspections");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Type)
            .IsRequired()
            .HasConversion<string>()
            .HasMaxLength(30);

        builder.Property(x => x.Status)
            .IsRequired()
            .HasConversion<string>()
            .HasMaxLength(30);

        builder.Property(x => x.InspectionDate)
            .IsRequired();

        builder.Property(x => x.InspectionTime)
            .HasMaxLength(10);

        builder.Property(x => x.InspectorName)
            .IsRequired()
            .HasMaxLength(150);

        builder.Property(x => x.AccompaniedBy)
            .HasMaxLength(150);

        builder.Property(x => x.ContractReference)
            .HasMaxLength(100);

        builder.Property(x => x.ApproximateAreaSqm)
            .HasPrecision(10, 2);

        builder.Property(x => x.IsFurnished)
            .IsRequired();

        builder.Property(x => x.KeysAndControlsCount)
            .HasMaxLength(100);

        builder.Property(x => x.AgreementsAndNotes)
            .HasMaxLength(4000);

        builder.Property(x => x.PdfObjectKey)
            .HasMaxLength(500);

        builder.Property(x => x.IsActive)
            .IsRequired();

        builder.Property(x => x.CreatedAt)
            .IsRequired();

        builder.HasIndex(x => x.PropertyId);
        builder.HasIndex(x => x.LeaseContractId);
        builder.HasIndex(x => x.TenantId);
        builder.HasIndex(x => x.Status);

        builder.HasOne(x => x.Property)
            .WithMany()
            .HasForeignKey(x => x.PropertyId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.LeaseContract)
            .WithMany()
            .HasForeignKey(x => x.LeaseContractId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.Tenant)
            .WithMany()
            .HasForeignKey(x => x.TenantId)
            .OnDelete(DeleteBehavior.Restrict);

        builder.HasOne(x => x.InspectorUser)
            .WithMany()
            .HasForeignKey(x => x.InspectorUserId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
