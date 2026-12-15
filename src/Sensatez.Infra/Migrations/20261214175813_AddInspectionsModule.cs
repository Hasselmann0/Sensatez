using System;
using Microsoft.EntityFrameworkCore.Migrations;

#nullable disable

namespace Sensatez.Infra.Migrations
{
    /// <inheritdoc />
    public partial class AddInspectionsModule : Migration
    {
        /// <inheritdoc />
        protected override void Up(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.CreateTable(
                name: "Inspections",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    PropertyId = table.Column<Guid>(type: "TEXT", nullable: false),
                    LeaseContractId = table.Column<Guid>(type: "TEXT", nullable: true),
                    InspectorUserId = table.Column<Guid>(type: "TEXT", nullable: false),
                    Type = table.Column<string>(type: "TEXT", maxLength: 30, nullable: false),
                    Status = table.Column<string>(type: "TEXT", maxLength: 30, nullable: false),
                    InspectionDate = table.Column<DateOnly>(type: "TEXT", nullable: false),
                    InspectionTime = table.Column<string>(type: "TEXT", maxLength: 10, nullable: true),
                    InspectorName = table.Column<string>(type: "TEXT", maxLength: 150, nullable: false),
                    AccompaniedBy = table.Column<string>(type: "TEXT", maxLength: 150, nullable: true),
                    ContractReference = table.Column<string>(type: "TEXT", maxLength: 100, nullable: true),
                    ApproximateAreaSqm = table.Column<decimal>(type: "TEXT", precision: 10, scale: 2, nullable: true),
                    IsFurnished = table.Column<bool>(type: "INTEGER", nullable: false),
                    KeysAndControlsCount = table.Column<string>(type: "TEXT", maxLength: 100, nullable: true),
                    AgreementsAndNotes = table.Column<string>(type: "TEXT", maxLength: 4000, nullable: true),
                    PdfObjectKey = table.Column<string>(type: "TEXT", maxLength: 500, nullable: true),
                    IsActive = table.Column<bool>(type: "INTEGER", nullable: false),
                    CreatedAt = table.Column<DateTime>(type: "TEXT", nullable: false),
                    CompletedAt = table.Column<DateTime>(type: "TEXT", nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_Inspections", x => x.Id);
                    table.ForeignKey(
                        name: "FK_Inspections_LeaseContracts_LeaseContractId",
                        column: x => x.LeaseContractId,
                        principalTable: "LeaseContracts",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Inspections_Properties_PropertyId",
                        column: x => x.PropertyId,
                        principalTable: "Properties",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                    table.ForeignKey(
                        name: "FK_Inspections_Users_InspectorUserId",
                        column: x => x.InspectorUserId,
                        principalTable: "Users",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Restrict);
                });

            migrationBuilder.CreateTable(
                name: "InspectionOccurrences",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    InspectionId = table.Column<Guid>(type: "TEXT", nullable: false),
                    Location = table.Column<string>(type: "TEXT", maxLength: 150, nullable: false),
                    Description = table.Column<string>(type: "TEXT", maxLength: 2000, nullable: false),
                    ActionPlan = table.Column<string>(type: "TEXT", maxLength: 1000, nullable: true),
                    SortOrder = table.Column<int>(type: "INTEGER", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_InspectionOccurrences", x => x.Id);
                    table.ForeignKey(
                        name: "FK_InspectionOccurrences_Inspections_InspectionId",
                        column: x => x.InspectionId,
                        principalTable: "Inspections",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "InspectionRooms",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    InspectionId = table.Column<Guid>(type: "TEXT", nullable: false),
                    Name = table.Column<string>(type: "TEXT", maxLength: 150, nullable: false),
                    RoomTemplateKey = table.Column<string>(type: "TEXT", maxLength: 50, nullable: true),
                    SortOrder = table.Column<int>(type: "INTEGER", nullable: false),
                    InspectorQuickNotes = table.Column<string>(type: "TEXT", maxLength: 2000, nullable: true)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_InspectionRooms", x => x.Id);
                    table.ForeignKey(
                        name: "FK_InspectionRooms_Inspections_InspectionId",
                        column: x => x.InspectionId,
                        principalTable: "Inspections",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "InspectionChecklistItems",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    InspectionRoomId = table.Column<Guid>(type: "TEXT", nullable: false),
                    Category = table.Column<string>(type: "TEXT", maxLength: 150, nullable: false),
                    Condition = table.Column<string>(type: "TEXT", maxLength: 30, nullable: false),
                    Observations = table.Column<string>(type: "TEXT", maxLength: 2000, nullable: true),
                    IsAiSuggested = table.Column<bool>(type: "INTEGER", nullable: false),
                    SortOrder = table.Column<int>(type: "INTEGER", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_InspectionChecklistItems", x => x.Id);
                    table.ForeignKey(
                        name: "FK_InspectionChecklistItems_InspectionRooms_InspectionRoomId",
                        column: x => x.InspectionRoomId,
                        principalTable: "InspectionRooms",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateTable(
                name: "InspectionPhotos",
                columns: table => new
                {
                    Id = table.Column<Guid>(type: "TEXT", nullable: false),
                    InspectionId = table.Column<Guid>(type: "TEXT", nullable: false),
                    InspectionRoomId = table.Column<Guid>(type: "TEXT", nullable: true),
                    ObjectKey = table.Column<string>(type: "TEXT", maxLength: 500, nullable: false),
                    LocalDetail = table.Column<string>(type: "TEXT", maxLength: 200, nullable: false),
                    ContentType = table.Column<string>(type: "TEXT", maxLength: 100, nullable: false),
                    FileSizeBytes = table.Column<long>(type: "INTEGER", nullable: false),
                    IsComplementary = table.Column<bool>(type: "INTEGER", nullable: false),
                    SortOrder = table.Column<int>(type: "INTEGER", nullable: false),
                    TakenAt = table.Column<DateTime>(type: "TEXT", nullable: false)
                },
                constraints: table =>
                {
                    table.PrimaryKey("PK_InspectionPhotos", x => x.Id);
                    table.ForeignKey(
                        name: "FK_InspectionPhotos_InspectionRooms_InspectionRoomId",
                        column: x => x.InspectionRoomId,
                        principalTable: "InspectionRooms",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                    table.ForeignKey(
                        name: "FK_InspectionPhotos_Inspections_InspectionId",
                        column: x => x.InspectionId,
                        principalTable: "Inspections",
                        principalColumn: "Id",
                        onDelete: ReferentialAction.Cascade);
                });

            migrationBuilder.CreateIndex(
                name: "IX_InspectionChecklistItems_InspectionRoomId_SortOrder",
                table: "InspectionChecklistItems",
                columns: new[] { "InspectionRoomId", "SortOrder" });

            migrationBuilder.CreateIndex(
                name: "IX_InspectionOccurrences_InspectionId_SortOrder",
                table: "InspectionOccurrences",
                columns: new[] { "InspectionId", "SortOrder" });

            migrationBuilder.CreateIndex(
                name: "IX_InspectionPhotos_InspectionId_InspectionRoomId_SortOrder",
                table: "InspectionPhotos",
                columns: new[] { "InspectionId", "InspectionRoomId", "SortOrder" });

            migrationBuilder.CreateIndex(
                name: "IX_InspectionPhotos_InspectionRoomId",
                table: "InspectionPhotos",
                column: "InspectionRoomId");

            migrationBuilder.CreateIndex(
                name: "IX_InspectionPhotos_ObjectKey",
                table: "InspectionPhotos",
                column: "ObjectKey",
                unique: true);

            migrationBuilder.CreateIndex(
                name: "IX_InspectionRooms_InspectionId_SortOrder",
                table: "InspectionRooms",
                columns: new[] { "InspectionId", "SortOrder" });

            migrationBuilder.CreateIndex(
                name: "IX_Inspections_InspectorUserId",
                table: "Inspections",
                column: "InspectorUserId");

            migrationBuilder.CreateIndex(
                name: "IX_Inspections_LeaseContractId",
                table: "Inspections",
                column: "LeaseContractId");

            migrationBuilder.CreateIndex(
                name: "IX_Inspections_PropertyId",
                table: "Inspections",
                column: "PropertyId");

            migrationBuilder.CreateIndex(
                name: "IX_Inspections_Status",
                table: "Inspections",
                column: "Status");
        }

        /// <inheritdoc />
        protected override void Down(MigrationBuilder migrationBuilder)
        {
            migrationBuilder.DropTable(
                name: "InspectionChecklistItems");

            migrationBuilder.DropTable(
                name: "InspectionOccurrences");

            migrationBuilder.DropTable(
                name: "InspectionPhotos");

            migrationBuilder.DropTable(
                name: "InspectionRooms");

            migrationBuilder.DropTable(
                name: "Inspections");
        }
    }
}
