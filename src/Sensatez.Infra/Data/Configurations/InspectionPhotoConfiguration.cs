using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Metadata.Builders;
using Sensatez.Domain.Entities;

namespace Sensatez.Infra.Data.Configurations;

public class InspectionPhotoConfiguration : IEntityTypeConfiguration<InspectionPhoto>
{
    public void Configure(EntityTypeBuilder<InspectionPhoto> builder)
    {
        builder.ToTable("InspectionPhotos");

        builder.HasKey(x => x.Id);

        builder.Property(x => x.ObjectKey)
            .IsRequired()
            .HasMaxLength(500);

        builder.Property(x => x.LocalDetail)
            .IsRequired()
            .HasMaxLength(200);

        builder.Property(x => x.ContentType)
            .IsRequired()
            .HasMaxLength(100);

        builder.Property(x => x.FileSizeBytes)
            .IsRequired();

        builder.Property(x => x.IsComplementary)
            .IsRequired();

        builder.Property(x => x.SortOrder)
            .IsRequired();

        builder.Property(x => x.TakenAt)
            .IsRequired();

        builder.HasIndex(x => new { x.InspectionId, x.InspectionRoomId, x.SortOrder });

        builder.HasIndex(x => x.ObjectKey)
            .IsUnique();

        builder.HasOne(x => x.Inspection)
            .WithMany(i => i.Photos)
            .HasForeignKey(x => x.InspectionId)
            .OnDelete(DeleteBehavior.Cascade);

        builder.HasOne(x => x.InspectionRoom)
            .WithMany(r => r.Photos)
            .HasForeignKey(x => x.InspectionRoomId)
            .OnDelete(DeleteBehavior.Cascade);
    }
}
