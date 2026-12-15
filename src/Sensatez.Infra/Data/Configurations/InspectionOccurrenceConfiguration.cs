using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Sensatez.Domain.Entities;

namespace Sensatez.Infra.Data.Configurations;

public class InspectionOccurrenceConfiguration : IEntityTypeConfiguration<InspectionOccurrence>
{
    public void Configure(EntityTypeBuilder<InspectionOccurrence> builder)
    {
        builder.ToTable("InspectionOccurrences");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Location)
            .IsRequired()
            .HasMaxLength(150);

        builder.Property(x => x.Description)
            .IsRequired()
            .HasMaxLength(2000);

        builder.Property(x => x.ActionPlan)
            .HasMaxLength(1000);

        builder.Property(x => x.SortOrder)
            .IsRequired();

        builder.HasIndex(x => new { x.InspectionId, x.SortOrder });

        builder.HasOne(x => x.Inspection)
            .WithMany(i => i.Occurrences)
            .HasForeignKey(x => x.InspectionId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
