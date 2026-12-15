using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Sensatez.Domain.Entities;

namespace Sensatez.Infra.Data.Configurations;

public class InspectionChecklistItemConfiguration : IEntityTypeConfiguration<InspectionChecklistItem>
{
    public void Configure(EntityTypeBuilder<InspectionChecklistItem> builder)
    {
        builder.ToTable("InspectionChecklistItems");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Category)
            .IsRequired()
            .HasMaxLength(150);

        builder.Property(x => x.Condition)
            .IsRequired()
            .HasConversion<string>()
            .HasMaxLength(30);

        builder.Property(x => x.Observations)
            .HasMaxLength(2000);

        builder.Property(x => x.IsAiSuggested)
            .IsRequired();

        builder.Property(x => x.SortOrder)
            .IsRequired();

        builder.HasIndex(x => new { x.InspectionRoomId, x.SortOrder });

        builder.HasOne(x => x.InspectionRoom)
            .WithMany(r => r.ChecklistItems)
            .HasForeignKey(x => x.InspectionRoomId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
