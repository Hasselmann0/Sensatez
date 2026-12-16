using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Sensatez.Domain.Entities;

namespace Sensatez.Infra.Data.Configurations;

public class LeaseContractTenantConfiguration : IEntityTypeConfiguration<LeaseContractTenant>
{
    public void Configure(EntityTypeBuilder<LeaseContractTenant> builder)
    {
        builder.ToTable("LeaseContractTenants");

        builder.HasKey(x => new { x.LeaseContractId, x.TenantId });

        builder.Property(x => x.IsPrimary)
            .IsRequired();

        builder.Property(x => x.SortOrder)
            .IsRequired();

        builder.Property(x => x.CreatedAt)
            .IsRequired();

        builder.HasIndex(x => x.TenantId);

        builder.HasOne(x => x.LeaseContract)
            .WithMany(c => c.ContractTenants)
            .HasForeignKey(x => x.LeaseContractId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.Tenant)
            .WithMany(t => t.ContractTenants)
            .HasForeignKey(x => x.TenantId)
            .OnDelete(DeleteBehavior.Restrict);
    }
}
