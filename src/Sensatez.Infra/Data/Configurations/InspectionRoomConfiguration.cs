using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Sensatez.Domain.Entities;

namespace Sensatez.Infra.Data.Configurations;

public class InspectionRoomConfiguration : IEntityTypeConfiguration<InspectionRoom>
{
    public void Configure(EntityTypeBuilder<InspectionRoom> builder)
    {
        builder.ToTable("InspectionRooms");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.Name)
            .IsRequired()
            .HasMaxLength(150);

        builder.Property(x => x.RoomTemplateKey)
            .HasMaxLength(50);

        builder.Property(x => x.SortOrder)
            .IsRequired();

        builder.Property(x => x.InspectorQuickNotes)
            .HasMaxLength(2000);

        builder.HasIndex(x => new { x.InspectionId, x.SortOrder });

        builder.HasOne(x => x.Inspection)
            .WithMany(i => i.Rooms)
            .HasForeignKey(x => x.InspectionId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
